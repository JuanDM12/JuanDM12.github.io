import { registerSchema } from '@/lib/validators';
import { prisma } from '@/lib/prisma';
import { createAccessToken, createRefreshToken, hashPassword, setAuthCookies, getClientMeta } from '@/lib/auth';
import { err, handleApiError, ok, readJson } from '@/lib/api';

export async function POST(req: Request) {
  try {
    const body = registerSchema.parse(await readJson(req));
    const exists = await prisma.user.findUnique({ where: { email: body.email } });
    if (exists) return err('El correo ya está registrado', 409, 'EMAIL_TAKEN');

    const user = await prisma.user.create({
      data: {
        name: body.name,
        email: body.email,
        passwordHash: await hashPassword(body.password),
        currency: body.currency.toUpperCase(),
        timezone: body.timezone,
        incomeFrequency: body.incomeFrequency,
        // sensible defaults for anchors
        anchorDay1: body.incomeFrequency === 'WEEKLY' ? 1 : 1,
        biweeklyMode: body.incomeFrequency === 'BIWEEKLY' ? 'CALENDAR_DAYS' : null,
        anchorDay2: body.incomeFrequency === 'BIWEEKLY' ? 15 : null,
      },
      select: { id: true, email: true, name: true, currency: true, timezone: true, incomeFrequency: true },
    });

    const meta = getClientMeta(req);
    const access = await createAccessToken(user.id);
    const refresh = await createRefreshToken(user.id, meta);
    await setAuthCookies(access, refresh);

    return ok({ user }, 201);
  } catch (e) {
    return handleApiError(e);
  }
}