import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { err, handleApiError, ok } from '@/lib/api';
import { D, toMoney, toMoneyStr } from '@/lib/money';
import { periodicRate } from '@/domain/debt';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const { id } = await ctx.params;
    const card = await prisma.creditCard.findFirst({ where: { id, userId: user.id, deletedAt: null } });
    if (!card) return err('No encontrado', 404, 'NOT_FOUND');

    const balance = D(card.currentBalance as any);
    const limit = D(card.creditLimit as any);
    const rate = card.interestRate ? D(card.interestRate as any) : D(0);
    const rateType = (card.rateType as any) || 'MV';
    const r = rate.gt(0) ? periodicRate(rate, rateType, 'MONTHLY') : D(0);

    // minimum payment
    let minPayment = D(0);
    const minVal = D(card.minPaymentValue as any);
    if (card.minPaymentType === 'PERCENT_OF_BALANCE') {
      minPayment = toMoney(balance.times(minVal.div(100)));
    } else if (card.minPaymentType === 'FIXED') {
      minPayment = toMoney(minVal);
    } else {
      // MIN_AMOUNT_PLUS_INTEREST
      minPayment = toMoney(balance.times(minVal.div(100)).plus(balance.times(r)));
    }
    if (minPayment.gt(balance)) minPayment = toMoney(balance);
    const floor = D(1);
    if (balance.gt(0) && minPayment.lt(floor)) minPayment = toMoney(DecimalMin(balance, floor));

    // projection paying minimum only (no new purchases)
    let simBalance = balance;
    let totalInterest = D(0);
    let totalPaid = D(0);
    let months = 0;
    let warning: string | null = null;
    const maxMonths = 600;
    while (simBalance.gt(0.01) && months < maxMonths) {
      months++;
      const interest = toMoney(simBalance.times(r));
      let payment = minPaymentForBalance(simBalance, card.minPaymentType, minVal, r);
      if (payment.lt(interest.plus(0.01)) && simBalance.gt(0)) {
        // non-amortizing
        warning = 'El pago mínimo no cubre los intereses; la deuda no se amortiza con este pago.';
        // force a minimal amortization for projection display
        payment = toMoney(interest.plus(DecimalMin(simBalance.minus(interest), simBalance.times(0.01).plus(1))));
      }
      if (payment.gt(simBalance.plus(interest))) payment = toMoney(simBalance.plus(interest));
      const principal = toMoney(payment.minus(interest));
      simBalance = toMoney(simBalance.minus(principal));
      if (simBalance.lt(0)) simBalance = D(0);
      totalInterest = totalInterest.plus(interest);
      totalPaid = totalPaid.plus(payment);
      // recompute min for next month if percent based
      if (card.minPaymentType === 'PERCENT_OF_BALANCE') {
        minPayment = toMoney(simBalance.times(minVal.div(100)));
      }
      if (months === maxMonths && simBalance.gt(0.01)) {
        warning = (warning ? warning + ' ' : '') + 'Se alcanzó el límite de proyección.';
      }
    }

    const utilization = limit.gt(0) ? balance.div(limit).times(100).toNumber() : 0;
    return ok({
      cardId: card.id,
      balance: toMoneyStr(balance),
      limit: toMoneyStr(limit),
      available: toMoneyStr(limit.minus(balance).isNegative() ? 0 : limit.minus(balance)),
      utilizationPct: Math.round(utilization * 10) / 10,
      monthlyRate: r.toString(),
      estimatedMonthlyInterest: toMoneyStr(balance.times(r)),
      minimumPayment: toMoneyStr(minPaymentForBalance(balance, card.minPaymentType, minVal, r)),
      payoffIfMinimumOnly: {
        months,
        totalInterest: toMoneyStr(totalInterest),
        totalPaid: toMoneyStr(totalPaid),
        warning,
      },
    });
  } catch (e) { return handleApiError(e); }
}

function DecimalMin(a: any, b: any) { const da = D(a); const db = D(b); return da.lt(db) ? da : db; }

function minPaymentForBalance(balance: any, type: string, minVal: any, r: any) {
  const b = D(balance);
  const mv = D(minVal);
  let min = D(0);
  if (type === 'PERCENT_OF_BALANCE') min = toMoney(b.times(mv.div(100)));
  else if (type === 'FIXED') min = toMoney(mv);
  else min = toMoney(b.times(mv.div(100)).plus(b.times(r)));
  if (min.gt(b)) min = toMoney(b);
  if (b.gt(0) && min.lt(1)) min = toMoney(DecimalMin(b, D(1)));
  return min;
}