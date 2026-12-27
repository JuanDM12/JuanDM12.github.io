import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { prisma } from './prisma';

const ACCESS_TTL = '15m';
const REFRESH_DAYS = 30;

function getSecret(name: 'JWT_SECRET' | 'JWT_REFRESH_SECRET') {
  const v = process.env[name];
  if (!v || v.length < 16) throw new Error('Missing ' + name);
  return new TextEncoder().encode(v);
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export function hashToken(token: string) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function createAccessToken(userId: string) {
  return new SignJWT({ sub: userId, type: 'access' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(ACCESS_TTL)
    .sign(getSecret('JWT_SECRET'));
}

export async function createRefreshToken(userId: string, meta?: { userAgent?: string; ipHash?: string }) {
  const jti = crypto.randomUUID();
  const token = await new SignJWT({ sub: userId, type: 'refresh', jti })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(REFRESH_DAYS + 'd')
    .sign(getSecret('JWT_REFRESH_SECRET'));

  const expiresAt = new Date(Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000);
  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt,
      userAgent: meta?.userAgent?.slice(0, 200),
      ipHash: meta?.ipHash,
    },
  });
  return token;
}

export async function verifyAccessToken(token: string) {
  const { payload } = await jwtVerify(token, getSecret('JWT_SECRET'));
  if (payload.type !== 'access' || !payload.sub) throw new Error('Invalid token');
  return payload.sub as string;
}

export async function verifyRefreshToken(token: string) {
  const { payload } = await jwtVerify(token, getSecret('JWT_REFRESH_SECRET'));
  if (payload.type !== 'refresh' || !payload.sub) throw new Error('Invalid token');
  const record = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!record || record.revokedAt || record.expiresAt < new Date() || record.userId !== payload.sub) {
    throw new Error('Invalid refresh token');
  }
  return { userId: payload.sub as string, tokenId: record.id };
}

export async function revokeRefreshToken(token: string) {
  const tokenHash = hashToken(token);
  await prisma.refreshToken.updateMany({ where: { tokenHash, revokedAt: null }, data: { revokedAt: new Date() } });
}

export async function revokeAllRefreshTokens(userId: string) {
  await prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}

export async function setAuthCookies(accessToken: string, refreshToken: string) {
  const jar = await cookies();
  const base = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' };
  jar.set('access_token', accessToken, { ...base, maxAge: 15 * 60 });
  jar.set('refresh_token', refreshToken, { ...base, maxAge: REFRESH_DAYS * 24 * 60 * 60 });
}

export async function clearAuthCookies() {
  const jar = await cookies();
  jar.set('access_token', '', { httpOnly: true, path: '/', maxAge: 0 });
  jar.set('refresh_token', '', { httpOnly: true, path: '/', maxAge: 0 });
}

export async function getAuthUserId(): Promise<string | null> {
  const jar = await cookies();
  const access = jar.get('access_token')?.value;
  if (access) {
    try {
      return await verifyAccessToken(access);
    } catch {
      // fall through to refresh
    }
  }
  const refresh = jar.get('refresh_token')?.value;
  if (!refresh) return null;
  try {
    const { userId } = await verifyRefreshToken(refresh);
    // rotate
    await revokeRefreshToken(refresh);
    const newAccess = await createAccessToken(userId);
    const newRefresh = await createRefreshToken(userId);
    await setAuthCookies(newAccess, newRefresh);
    return userId;
  } catch {
    return null;
  }
}

export async function requireUser() {
  const userId = await getAuthUserId();
  if (!userId) return null;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return null;
  return user;
}

export function getClientMeta(req: Request) {
  const ua = req.headers.get('user-agent') || undefined;
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const ipHash = crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16);
  return { userAgent: ua, ipHash };
}