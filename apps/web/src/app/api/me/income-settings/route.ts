import { requireUser } from '@/lib/auth';
import { incomeSettingsSchema } from '@/lib/validators';
import { prisma } from '@/lib/prisma';
import { err, handleApiError, ok, readJson } from '@/lib/api';
import { D, toMoney } from '@/lib/money';

export async function PATCH(req: Request) {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const body = incomeSettingsSchema.parse(await readJson(req));
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        incomeFrequency: body.incomeFrequency,
        biweeklyMode: body.biweeklyMode ?? null,
        anchorDay1: body.anchorDay1,
        anchorDay2: body.anchorDay2 ?? null,
        anchorStartDate: body.anchorStartDate ?? null,
        baseIncomeAmount: body.baseIncomeAmount != null && body.baseIncomeAmount !== '' ? toMoney(D(body.baseIncomeAmount as any)) : null,
        ...(body.currency ? { currency: body.currency.toUpperCase() } : {}),
        ...(body.timezone ? { timezone: body.timezone } : {}),
      },
      select: { id: true, incomeFrequency: true, biweeklyMode: true, anchorDay1: true, anchorDay2: true, anchorStartDate: true, baseIncomeAmount: true, currency: true, timezone: true },
    });
    return ok({ user: { ...updated, baseIncomeAmount: updated.baseIncomeAmount?.toString() ?? null } });
  } catch (e) { return handleApiError(e); }
}