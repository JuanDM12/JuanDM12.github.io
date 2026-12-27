import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { err, handleApiError, ok } from '@/lib/api';
import { amortize } from '@/domain/debt';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const { id } = await ctx.params;
    const debt = await prisma.debt.findFirst({ where: { id, userId: user.id, deletedAt: null } });
    if (!debt) return err('No encontrado', 404, 'NOT_FOUND');
    const schedule = amortize({
      principal: debt.currentBalance.toString(),
      rate: debt.interestRate?.toString() ?? null,
      rateType: (debt.rateType as any) ?? null,
      paymentFrequency: debt.paymentFrequency as any,
      installmentAmount: debt.installmentAmount.toString(),
    });
    return ok({ debt: { ...debt, principalAmount: debt.principalAmount.toString(), currentBalance: debt.currentBalance.toString(), interestRate: debt.interestRate?.toString() ?? null, installmentAmount: debt.installmentAmount.toString() }, schedule });
  } catch (e) { return handleApiError(e); }
}