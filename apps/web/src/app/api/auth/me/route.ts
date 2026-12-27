import { requireUser } from '@/lib/auth';
import { handleApiError, ok, err } from '@/lib/api';

export async function GET() {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    return ok({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        currency: user.currency,
        timezone: user.timezone,
        incomeFrequency: user.incomeFrequency,
        biweeklyMode: user.biweeklyMode,
        anchorDay1: user.anchorDay1,
        anchorDay2: user.anchorDay2,
        anchorStartDate: user.anchorStartDate,
        baseIncomeAmount: user.baseIncomeAmount?.toString() ?? null,
      },
    });
  } catch (e) {
    return handleApiError(e);
  }
}