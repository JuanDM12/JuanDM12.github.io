import { loginSchema } from '@/lib/validators';
import { prisma } from '@/lib/prisma';
import { createAccessToken, createRefreshToken, setAuthCookies, verifyPassword, getClientMeta } from '@/lib/auth';
import { err, handleApiError, ok, readJson } from '@/lib/api';

export async function POST(req: Request) {
  try {
    const body = loginSchema.parse(await readJson(req));
    const user = await prisma.user.findUnique({ where: { email: body.email } });
    if (!user) return err('Credenciales inválidas', 401, 'INVALID_CREDENTIALS');
    const valid = await verifyPassword(body.password, user.passwordHash);
    if (!valid) return err('Credenciales inválidas', 401, 'INVALID_CREDENTIALS');

    const meta = getClientMeta(req);
    const access = await createAccessToken(user.id);
    const refresh = await createRefreshToken(user.id, meta);
    await setAuthCookies(access, refresh);

    return ok({
      user: {
        id: user.id, email: user.email, name: user.name, currency: user.currency,
        timezone: user.timezone, incomeFrequency: user.incomeFrequency,
      },
    });
  } catch (e) {
    return handleApiError(e);
  }
}