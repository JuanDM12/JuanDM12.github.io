import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { debtPaymentSchema } from '@/lib/validators';
import { err, handleApiError, ok, readJson } from '@/lib/api';
import { createTransaction } from '@/lib/finance-service';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const { id } = await ctx.params;
    const debt = await prisma.debt.findFirst({ where: { id, userId: user.id, deletedAt: null } });
    if (!debt) return err('No encontrado', 404, 'NOT_FOUND');
    const payments = await prisma.debtPayment.findMany({ where: { userId: user.id, debtId: id }, orderBy: { paidAt: 'desc' } });
    return ok({ payments: payments.map(p => ({ ...p, amount: p.amount.toString(), interestApplied: p.interestApplied.toString(), principalApplied: p.principalApplied.toString(), balanceAfter: p.balanceAfter.toString() })) });
  } catch (e) { return handleApiError(e); }
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const { id } = await ctx.params;
    const debt = await prisma.debt.findFirst({ where: { id, userId: user.id, deletedAt: null } });
    if (!debt) return err('No encontrado', 404, 'NOT_FOUND');
    const body = debtPaymentSchema.parse(await readJson(req));

    if (body.accountId) {
      // create a transaction that will also update debt balance via finance-service
      const tx = await createTransaction({
        userId: user.id,
        timezone: user.timezone,
        accountId: body.accountId,
        categoryId: null,
        type: 'DEBT_PAYMENT',
        amount: body.amount,
        occurredAt: body.paidAt,
        status: 'CONFIRMED',
        description: body.description || ('Pago deuda: ' + debt.name),
        relatedDebtId: debt.id,
      });
      return ok({ ok: true, transactionId: (tx as any).id }, 201);
    }

    // No account: record a direct debt payment (does not touch accounts)
    const amount = body.amount as any;
    const { D, toMoney } = await import('@/lib/money');
    const a = toMoney(D(amount));
    const newBalance = D(debt.currentBalance as any).minus(a);
    const finalBalance = newBalance.isNegative() ? toMoney(D(0)) : toMoney(newBalance);
    const payment = await prisma.$transaction(async (txdb) => {
      const p = await txdb.debtPayment.create({
        data: {
          userId: user.id, debtId: debt.id, paidAt: body.paidAt, amount: a,
          interestApplied: toMoney(D(0)), principalApplied: a, balanceAfter: finalBalance,
        },
      });
      await txdb.debt.update({ where: { id: debt.id }, data: { currentBalance: finalBalance, status: D(finalBalance as any).lte(0) ? 'PAID' : 'ACTIVE' } });
      return p;
    });
    return ok({ payment: { ...payment, amount: payment.amount.toString(), interestApplied: payment.interestApplied.toString(), principalApplied: payment.principalApplied.toString(), balanceAfter: payment.balanceAfter.toString() } }, 201);
  } catch (e) { return handleApiError(e); }
}