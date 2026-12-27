import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { err, handleApiError, ok } from '@/lib/api';
import { D, toMoneyStr } from '@/lib/money';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const { id } = await ctx.params;
    const card = await prisma.creditCard.findFirst({ where: { id, userId: user.id, deletedAt: null } });
    if (!card) return err('No encontrado', 404, 'NOT_FOUND');
    const limit = D(card.creditLimit as any);
    const balance = D(card.currentBalance as any);
    const available = limit.minus(balance);
    const utilization = limit.gt(0) ? balance.div(limit).times(100).toNumber() : 0;
    return ok({
      card: { ...card, creditLimit: card.creditLimit.toString(), currentBalance: card.currentBalance.toString(), interestRate: card.interestRate?.toString() ?? null, minPaymentValue: card.minPaymentValue.toString() },
      metrics: { available: toMoneyStr(available.isNegative() ? 0 : available), utilizationPct: Math.round(utilization * 10) / 10 },
    });
  } catch (e) { return handleApiError(e); }
}