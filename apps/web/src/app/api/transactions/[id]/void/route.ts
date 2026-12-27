import { requireUser } from '@/lib/auth';
import { err, handleApiError, ok } from '@/lib/api';
import { voidTransaction } from '@/lib/finance-service';

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const { id } = await ctx.params;
    const tx = await voidTransaction(user.id, id);
    return ok({ transaction: { ...tx, amount: tx.amount.toString() } });
  } catch (e) { return handleApiError(e); }
}