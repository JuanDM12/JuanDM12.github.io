import { prisma } from './prisma';
import { D, toMoney, toMoneyStr } from './money';
import { localDateStr } from './dates';
import { Prisma } from '@prisma/client';

export type TxType = 'INCOME' | 'EXPENSE' | 'TRANSFER_OUT' | 'TRANSFER_IN' | 'DEBT_PAYMENT' | 'CARD_PAYMENT';
export type TxStatus = 'PENDING' | 'CONFIRMED' | 'VOID';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

function asDecimal(v: unknown) {
  const d = D(v as any);
  if (!d.isFinite() || d.lte(0)) throw new Error('BAD_REQUEST:El monto debe ser mayor a 0');
  return toMoney(d);
}

function parseOccurredAt(value: string, timezone: string) {
  // Accept YYYY-MM-DD or ISO datetime
  let date: Date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    // interpret as noon UTC-less local day marker; store as UTC date at 12:00:00Z to avoid day shifts
    date = new Date(value + 'T12:00:00.000Z');
  } else {
    date = new Date(value);
    if (isNaN(date.getTime())) throw new Error('BAD_REQUEST:Fecha inválida');
  }
  const occurredLocalDate = localDateStr(date, timezone);
  return { occurredAt: date, occurredLocalDate };
}

function accountDelta(type: TxType, amount: Prisma.Decimal | DecimalLike) {
  const a = D(amount as any);
  switch (type) {
    case 'INCOME':
    case 'TRANSFER_IN':
      return a;
    case 'EXPENSE':
    case 'TRANSFER_OUT':
    case 'DEBT_PAYMENT':
    case 'CARD_PAYMENT':
      return a.neg();
    default:
      return D(0);
  }
}

type DecimalLike = Prisma.Decimal | number | string;

async function getOwnedAccount(tx: Prisma.TransactionClient, userId: string, accountId: string) {
  const account = await tx.account.findFirst({ where: { id: accountId, userId, deletedAt: null } });
  if (!account) throw new Error('NOT_FOUND');
  return account;
}

async function getOwnedCategory(tx: Prisma.TransactionClient, userId: string, categoryId: string) {
  const category = await tx.category.findFirst({ where: { id: categoryId, userId, deletedAt: null } });
  if (!category) throw new Error('NOT_FOUND');
  return category;
}

export async function createTransaction(input: {
  userId: string;
  timezone: string;
  accountId: string;
  categoryId?: string | null;
  type: 'INCOME' | 'EXPENSE' | 'DEBT_PAYMENT' | 'CARD_PAYMENT';
  amount: unknown;
  occurredAt: string;
  status?: 'PENDING' | 'CONFIRMED';
  description?: string | null;
  notes?: string | null;
  relatedDebtId?: string | null;
  relatedCardId?: string | null;
}) {
  const amount = asDecimal(input.amount);
  const status = input.status ?? 'CONFIRMED';
  const { occurredAt, occurredLocalDate } = parseOccurredAt(input.occurredAt, input.timezone);

  return prisma.$transaction(async (tx) => {
    const account = await getOwnedAccount(tx, input.userId, input.accountId);

    let categoryId: string | null = null;
    if (input.categoryId) {
      const cat = await getOwnedCategory(tx, input.userId, input.categoryId);
      if (input.type === 'INCOME' && cat.kind !== 'INCOME') throw new Error('BAD_REQUEST:La categoría no es de ingreso');
      if (input.type === 'EXPENSE' && cat.kind !== 'EXPENSE') throw new Error('BAD_REQUEST:La categoría no es de gasto');
      categoryId = cat.id;
    } else {
      if (input.type === 'INCOME' || input.type === 'EXPENSE') {
        // allow null but not ideal; keep simple
      }
    }

    if (input.type === 'DEBT_PAYMENT') {
      if (!input.relatedDebtId) throw new Error('BAD_REQUEST:relatedDebtId es requerido para pago de deuda');
      const debt = await tx.debt.findFirst({ where: { id: input.relatedDebtId, userId: input.userId, deletedAt: null } });
      if (!debt) throw new Error('NOT_FOUND');
    }
    if (input.type === 'CARD_PAYMENT') {
      if (!input.relatedCardId) throw new Error('BAD_REQUEST:relatedCardId es requerido para pago de tarjeta');
      const card = await tx.creditCard.findFirst({ where: { id: input.relatedCardId, userId: input.userId, deletedAt: null } });
      if (!card) throw new Error('NOT_FOUND');
    }

    const created = await tx.transaction.create({
      data: {
        userId: input.userId,
        accountId: account.id,
        categoryId,
        type: input.type,
        status,
        amount: amount,
        occurredAt,
        occurredLocalDate,
        description: input.description || null,
        notes: input.notes || null,
        relatedDebtId: input.relatedDebtId || null,
        relatedCardId: input.relatedCardId || null,
      },
    });

    if (status === 'CONFIRMED') {
      await applyTransactionEffect(tx, input.userId, created.id);
    }

    await tx.auditLog.create({
      data: {
        userId: input.userId,
        entityType: 'transaction',
        entityId: created.id,
        action: 'CREATE',
        afterData: JSON.stringify({ type: created.type, amount: toMoneyStr(created.amount as any), status: created.status }),
      },
    });

    const fresh = await tx.transaction.findUnique({ where: { id: created.id }, include: { account: true, category: true } });
    return fresh;
  });
}

async function applyTransactionEffect(tx: Prisma.TransactionClient, userId: string, transactionId: string) {
  const t = await tx.transaction.findFirst({ where: { id: transactionId, userId } });
  if (!t) throw new Error('NOT_FOUND');
  if (t.status !== 'CONFIRMED') return;

  const delta = accountDelta(t.type as TxType, t.amount as any);
  await tx.account.update({
    where: { id: t.accountId },
    data: { currentBalance: { increment: delta as any } },
  });

  // side effects
  if (t.type === 'DEBT_PAYMENT' && t.relatedDebtId) {
    const debt = await tx.debt.findFirst({ where: { id: t.relatedDebtId, userId } });
    if (debt) {
      const paymentAmount = D(t.amount as any);
      // simple: apply to balance; interest split is simplified (no rate schedule on actual payment for MVP)
      const interestApplied = new Prisma.Decimal(0);
      const principalApplied = toMoney(paymentAmount);
      const newBalance = D(debt.currentBalance as any).minus(principalApplied);
      const finalBalance = newBalance.isNegative() ? new Prisma.Decimal(0) : toMoney(newBalance);
      await tx.debt.update({
        where: { id: debt.id },
        data: {
          currentBalance: finalBalance,
          status: D(finalBalance as any).lte(0) ? 'PAID' : 'ACTIVE',
        },
      });
      await tx.debtPayment.create({
        data: {
          userId,
          debtId: debt.id,
          transactionId: t.id,
          paidAt: t.occurredLocalDate,
          amount: toMoney(paymentAmount),
          interestApplied,
          principalApplied,
          balanceAfter: finalBalance,
        },
      });
    }
  }

  if (t.type === 'CARD_PAYMENT' && t.relatedCardId) {
    const card = await tx.creditCard.findFirst({ where: { id: t.relatedCardId, userId } });
    if (card) {
      const paymentAmount = D(t.amount as any);
      const newBalance = D(card.currentBalance as any).minus(paymentAmount);
      const finalBalance = newBalance.isNegative() ? new Prisma.Decimal(0) : toMoney(newBalance);
      await tx.creditCard.update({
        where: { id: card.id },
        data: { currentBalance: finalBalance },
      });
      await tx.cardMovement.create({
        data: {
          userId,
          cardId: card.id,
          transactionId: t.id,
          type: 'PAYMENT',
          amount: toMoney(paymentAmount),
          occurredAt: t.occurredLocalDate,
          occurredLocalDate: t.occurredLocalDate,
          description: t.description || 'Pago de tarjeta',
        },
      });
    }
  }
}

async function reverseTransactionEffect(tx: Prisma.TransactionClient, userId: string, transactionId: string) {
  const t = await tx.transaction.findFirst({ where: { id: transactionId, userId } });
  if (!t) throw new Error('NOT_FOUND');
  if (t.status !== 'CONFIRMED') return;

  const delta = accountDelta(t.type as TxType, t.amount as any);
  // reverse
  await tx.account.update({
    where: { id: t.accountId },
    data: { currentBalance: { decrement: delta as any } },
  });

  if (t.type === 'DEBT_PAYMENT' && t.relatedDebtId) {
    const dp = await tx.debtPayment.findFirst({ where: { transactionId: t.id, userId } });
    if (dp) {
      // restore debt balance by adding back principalApplied (what was reduced)
      await tx.debt.update({
        where: { id: t.relatedDebtId },
        data: {
          currentBalance: { increment: dp.principalApplied as any },
          status: 'ACTIVE',
        },
      });
      await tx.debtPayment.delete({ where: { id: dp.id } });
    }
  }

  if (t.type === 'CARD_PAYMENT' && t.relatedCardId) {
    const mov = await tx.cardMovement.findFirst({ where: { transactionId: t.id, userId, type: 'PAYMENT' } });
    if (mov) {
      await tx.creditCard.update({
        where: { id: t.relatedCardId },
        data: { currentBalance: { increment: mov.amount as any } },
      });
      await tx.cardMovement.delete({ where: { id: mov.id } });
    }
  }
}

export async function voidTransaction(userId: string, transactionId: string) {
  return prisma.$transaction(async (tx) => {
    const t = await tx.transaction.findFirst({ where: { id: transactionId, userId, deletedAt: null } });
    if (!t) throw new Error('NOT_FOUND');
    if (t.status === 'VOID') return t;

    if (t.status === 'CONFIRMED') {
      await reverseTransactionEffect(tx, userId, transactionId);
    }

    const updated = await tx.transaction.update({
      where: { id: t.id },
      data: { status: 'VOID', deletedAt: new Date() },
    });
    await tx.auditLog.create({
      data: { userId, entityType: 'transaction', entityId: t.id, action: 'VOID', beforeData: JSON.stringify({ status: t.status }), afterData: JSON.stringify({ status: 'VOID' }) },
    });
    return updated;
  });
}

export async function createTransfer(input: {
  userId: string;
  timezone: string;
  fromAccountId: string;
  toAccountId: string;
  amount: unknown;
  occurredAt: string;
  description?: string | null;
  status?: 'PENDING' | 'CONFIRMED';
}) {
  if (input.fromAccountId === input.toAccountId) throw new Error('BAD_REQUEST:Las cuentas deben ser diferentes');
  const amount = asDecimal(input.amount);
  const status = input.status ?? 'CONFIRMED';
  const { occurredAt, occurredLocalDate } = parseOccurredAt(input.occurredAt, input.timezone);
  const groupId = crypto.randomUUID();

  return prisma.$transaction(async (tx) => {
    const from = await getOwnedAccount(tx, input.userId, input.fromAccountId);
    const to = await getOwnedAccount(tx, input.userId, input.toAccountId);

    const outTx = await tx.transaction.create({
      data: {
        userId: input.userId, accountId: from.id, type: 'TRANSFER_OUT', status, amount,
        occurredAt, occurredLocalDate, description: input.description || 'Transferencia enviada',
        transferGroupId: groupId,
      },
    });
    const inTx = await tx.transaction.create({
      data: {
        userId: input.userId, accountId: to.id, type: 'TRANSFER_IN', status, amount,
        occurredAt, occurredLocalDate, description: input.description || 'Transferencia recibida',
        transferGroupId: groupId,
      },
    });

    if (status === 'CONFIRMED') {
      await tx.account.update({ where: { id: from.id }, data: { currentBalance: { decrement: amount as any } } });
      await tx.account.update({ where: { id: to.id }, data: { currentBalance: { increment: amount as any } } });
    }

    await tx.auditLog.create({
      data: { userId: input.userId, entityType: 'transfer', entityId: groupId, action: 'CREATE', afterData: JSON.stringify({ amount: toMoneyStr(amount), from: from.id, to: to.id }) },
    });

    return { transferGroupId: groupId, out: outTx, in: inTx };
  });
}
