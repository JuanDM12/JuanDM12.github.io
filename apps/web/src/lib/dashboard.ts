import { prisma } from '@/lib/prisma';
import { D, toMoneyStr } from '@/lib/money';
import { getPeriodForDate, getPreviousPeriod, periodLabelEs, getNextIncomeOccurrence } from '@/domain/period';
import { todayLocal, diffDaysYMD } from '@/lib/dates';

function n(v: any) { return D(v?.toString?.() ?? v ?? 0); }

export async function getDashboardSummary(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error('NOT_FOUND');

  const ref = todayLocal(user.timezone);
  const periodCfg = {
    frequency: user.incomeFrequency as any,
    biweeklyMode: (user.biweeklyMode as any) ?? null,
    anchorDay1: user.anchorDay1,
    anchorDay2: user.anchorDay2,
    anchorStartDate: user.anchorStartDate,
  };
  const period = getPeriodForDate(periodCfg, ref);
  const prev = getPreviousPeriod(periodCfg, period);

  const [accounts, txs, prevTxs, cardMoves, prevCardMoves, budgets, debts, cards] = await Promise.all([
    prisma.account.findMany({ where: { userId, deletedAt: null, isActive: true } }),
    prisma.transaction.findMany({
      where: { userId, deletedAt: null, status: 'CONFIRMED', occurredLocalDate: { gte: period.start, lt: period.end } },
      include: { category: true },
    }),
    prisma.transaction.findMany({
      where: { userId, deletedAt: null, status: 'CONFIRMED', occurredLocalDate: { gte: prev.start, lt: prev.end } },
      include: { category: true },
    }),
    prisma.cardMovement.findMany({
      where: { userId, occurredLocalDate: { gte: period.start, lt: period.end }, type: { in: ['PURCHASE', 'FEE', 'INTEREST', 'ADJUSTMENT'] } },
      include: { category: true },
    }),
    prisma.cardMovement.findMany({
      where: { userId, occurredLocalDate: { gte: prev.start, lt: prev.end }, type: { in: ['PURCHASE', 'FEE', 'INTEREST', 'ADJUSTMENT'] } },
      include: { category: true },
    }),
    prisma.budget.findMany({ where: { userId, isActive: true, periodFrequency: user.incomeFrequency }, include: { category: true } }),
    prisma.debt.findMany({ where: { userId, deletedAt: null, status: 'ACTIVE' }, orderBy: { nextDueDate: 'asc' } }),
    prisma.creditCard.findMany({ where: { userId, deletedAt: null, status: 'ACTIVE' }, orderBy: { createdAt: 'asc' } }),
  ]);

  const sumBy = (arr: typeof txs, pred: (t: any) => boolean) => arr.filter(pred).reduce((acc, t) => acc.plus(n(t.amount)), D(0));

  const incomeTotal = sumBy(txs, t => t.type === 'INCOME');
  const expenseTxTotal = sumBy(txs, t => t.type === 'EXPENSE');
  const cardPurchaseTotal = cardMoves.filter(m => m.type === 'PURCHASE' || m.type === 'FEE' || m.type === 'INTEREST').reduce((acc, m) => acc.plus(n(m.amount)), D(0));
  const expenseTotal = expenseTxTotal.plus(cardPurchaseTotal);
  const debtPaymentsTotal = sumBy(txs, t => t.type === 'DEBT_PAYMENT');
  const cardPaymentsTotal = sumBy(txs, t => t.type === 'CARD_PAYMENT');
  // cash out = money that left accounts (expenses from accounts + debt payments + card payments). Card purchases don't leave account now.
  const cashOut = expenseTxTotal.plus(debtPaymentsTotal).plus(cardPaymentsTotal);
  const netSavings = incomeTotal.minus(cashOut);

  const prevIncome = sumBy(prevTxs, t => t.type === 'INCOME');
  const prevExpenseTx = sumBy(prevTxs, t => t.type === 'EXPENSE');
  const prevCardPurch = prevCardMoves.filter(m => m.type === 'PURCHASE' || m.type === 'FEE' || m.type === 'INTEREST').reduce((acc, m) => acc.plus(n(m.amount)), D(0));
  const prevDebt = sumBy(prevTxs, t => t.type === 'DEBT_PAYMENT');
  const prevCard = sumBy(prevTxs, t => t.type === 'CARD_PAYMENT');
  const prevCashOut = prevExpenseTx.plus(prevDebt).plus(prevCard);
  const prevNet = prevIncome.minus(prevCashOut);

  const totalLiquidBalance = accounts.reduce((acc, a) => acc.plus(n(a.currentBalance)), D(0));

  const daysElapsed = Math.max(1, diffDaysYMD(period.start, ref) + 1);
  const daysInPeriod = Math.max(1, period.daysInPeriod);
  const daysRemaining = Math.max(0, diffDaysYMD(ref, period.end) - 1);
  const avgDailyExpense = cashOut.div(daysElapsed);
  const projectedEndExpense = avgDailyExpense.times(daysInPeriod);
  const runwayDays = avgDailyExpense.gt(0) ? totalLiquidBalance.div(avgDailyExpense).floor().toNumber() : null;

  // by category (expenses from tx + card purchases)
  const byCategoryMap = new Map<string, { categoryId: string; name: string; color: string | null; amount: ReturnType<typeof D> }>();
  for (const t of txs) {
    if (t.type !== 'EXPENSE' || !t.category) continue;
    const key = t.category.id;
    const prevItem = byCategoryMap.get(key);
    if (prevItem) prevItem.amount = prevItem.amount.plus(n(t.amount));
    else byCategoryMap.set(key, { categoryId: key, name: t.category.name, color: t.category.color, amount: n(t.amount) });
  }
  for (const m of cardMoves) {
    if (!m.category) continue;
    const key = m.category.id;
    const prevItem = byCategoryMap.get(key);
    if (prevItem) prevItem.amount = prevItem.amount.plus(n(m.amount));
    else byCategoryMap.set(key, { categoryId: key, name: m.category.name, color: m.category.color, amount: n(m.amount) });
  }
  const byCategory = Array.from(byCategoryMap.values()).map(x => ({ ...x, amount: toMoneyStr(x.amount) })).sort((a,b)=> Number(b.amount)-Number(a.amount));

  const budgetUsage = budgets.filter(b => b.category.kind === 'EXPENSE').map(b => {
    const spent = byCategoryMap.get(b.categoryId)?.amount ?? D(0);
    const limit = n(b.limitAmount);
    const pct = limit.gt(0) ? spent.div(limit).times(100).toNumber() : null;
    return {
      budgetId: b.id,
      categoryId: b.categoryId,
      categoryName: b.category.name,
      limit: toMoneyStr(limit),
      spent: toMoneyStr(spent),
      remaining: toMoneyStr(limit.minus(spent)),
      pct: pct != null ? Math.round(pct * 10) / 10 : null,
    };
  }).sort((a,b)=> (b.pct ?? 0)-(a.pct ?? 0));

  const upcomingDebts = debts.slice(0, 5).map(d => ({
    id: d.id, name: d.name, nextDueDate: d.nextDueDate, installmentAmount: toMoneyStr(d.installmentAmount), currentBalance: toMoneyStr(d.currentBalance),
  }));

  const cardSummaries = cards.map(c => {
    const limit = n(c.creditLimit);
    const balance = n(c.currentBalance);
    const available = limit.minus(balance);
    const utilization = limit.gt(0) ? balance.div(limit).times(100).toNumber() : 0;
    return {
      id: c.id, name: c.name,
      limit: toMoneyStr(limit), balance: toMoneyStr(balance),
      available: toMoneyStr(available.isNegative() ? 0 : available),
      utilizationPct: Math.round(utilization * 10) / 10,
      cutoffDay: c.cutoffDay, dueDay: c.dueDay,
    };
  });

  const recentTx = await prisma.transaction.findMany({
    where: { userId, deletedAt: null, occurredLocalDate: { lte: ref } },
    include: { account: true, category: true },
    orderBy: [{ occurredLocalDate: 'desc' }, { createdAt: 'desc' }],
    take: 8,
  });

  const upcomingTx = await prisma.transaction.findMany({
    where: { userId, deletedAt: null, status: { in: ['PENDING', 'CONFIRMED'] }, occurredLocalDate: { gt: ref } },
    include: { account: true, category: true },
    orderBy: [{ occurredLocalDate: 'asc' }, { createdAt: 'asc' }],
    take: 8,
  });

  const nextIncome = getNextIncomeOccurrence({
    frequency: user.incomeFrequency as any,
    biweeklyMode: (user.biweeklyMode as any) ?? null,
    anchorDay1: user.anchorDay1,
    anchorDay2: user.anchorDay2,
    anchorStartDate: user.anchorStartDate,
    baseIncomeAmount: user.baseIncomeAmount?.toString() ?? null,
  }, ref);

  return {
    user: { currency: user.currency, timezone: user.timezone, incomeFrequency: user.incomeFrequency, name: user.name },
    period: { ...period, label: periodLabelEs(period), refDate: ref },
    previousPeriod: { ...prev, label: periodLabelEs(prev) },
    plannedIncome: nextIncome,
    totals: {
      income: toMoneyStr(incomeTotal),
      expenses: toMoneyStr(expenseTotal),
      expenseTx: toMoneyStr(expenseTxTotal),
      cardPurchases: toMoneyStr(cardPurchaseTotal),
      debtPayments: toMoneyStr(debtPaymentsTotal),
      cardPayments: toMoneyStr(cardPaymentsTotal),
      cashOut: toMoneyStr(cashOut),
      netSavings: toMoneyStr(netSavings),
      savingsRate: incomeTotal.gt(0) ? Math.round(netSavings.div(incomeTotal).times(1000).toNumber()) / 10 : null,
      totalLiquidBalance: toMoneyStr(totalLiquidBalance),
      avgDailyExpense: toMoneyStr(avgDailyExpense),
      projectedEndExpense: toMoneyStr(projectedEndExpense),
      runwayDays,
      daysElapsed,
      daysInPeriod,
      daysRemaining,
    },
    previousTotals: {
      income: toMoneyStr(prevIncome),
      cashOut: toMoneyStr(prevCashOut),
      netSavings: toMoneyStr(prevNet),
    },
    accounts: accounts.map(a => ({ id: a.id, name: a.name, type: a.type, currentBalance: toMoneyStr(a.currentBalance) })),
    byCategory,
    budgetUsage,
    upcomingDebts,
    cardSummaries,
    recentTransactions: recentTx.map(t => ({
      id: t.id, type: t.type, status: t.status, amount: toMoneyStr(t.amount),
      occurredLocalDate: t.occurredLocalDate, description: t.description,
      accountName: t.account.name, categoryName: t.category?.name ?? null,
    })),
    upcomingTransactions: upcomingTx.map(t => ({
      id: t.id, type: t.type, status: t.status, amount: toMoneyStr(t.amount),
      occurredLocalDate: t.occurredLocalDate, description: t.description,
      accountName: t.account.name, categoryName: t.category?.name ?? null,
    })),
  };
}