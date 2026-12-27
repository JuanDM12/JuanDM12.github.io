import { requireUser } from '@/lib/auth';
import { err, handleApiError, ok } from '@/lib/api';
import { getDashboardSummary } from '@/lib/dashboard';

export async function GET() {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const summary = await getDashboardSummary(user.id);
    return ok(summary);
  } catch (e) { return handleApiError(e); }
}