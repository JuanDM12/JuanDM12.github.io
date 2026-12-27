import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { transactionSchema } from '@/lib/validators';
import { err, handleApiError, ok, readJson } from '@/lib/api';
import { createTransaction, voidTransaction } from '@/lib/finance-service';

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const { searchParams } = new URL(req.url);
    const from = searchParams.get('from') || undefined;
    const to = searchParams.get('to') || undefined;
    const accountId = searchParams.get('accountId') || undefined;
    const categoryId = searchParams.get('categoryId') || undefined;
    const type = searchParams.get('type') || undefined;
    const limit = Math.min(Number(searchParams.get('limit') || 50), 200);

    const txs = await prisma.transaction.findMany({
      where: {
        userId: user.id,
        deletedAt: null,
        ...(accountId ? { accountId } : {}),
        ...(categoryId ? { categoryId } : {}),
        ...(type ? { type } : {}),
        ...(from || to ? { occurredLocalDate: { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) } } : {}),
      },
      include: { account: true, category: true },
      orderBy: [{ occurredLocalDate: 'desc' }, { createdAt: 'desc' }],
      take: limit,
    });

    return ok({ transactions: txs.map(t => ({ ...t, amount: t.amount.toString() })) });
  } catch (e) { return handleApiError(e); }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const body = transactionSchema.parse(await readJson(req));
    const tx = await createTransaction({
      userId: user.id,
      timezone: user.timezone,
      accountId: body.accountId,
      categoryId: body.categoryId ?? null,
      type: body.type,
      amount: body.amount,
      occurredAt: body.occurredAt,
      status: body.status ?? 'CONFIRMED',
      description: body.description ?? null,
      notes: body.notes ?? null,
      relatedDebtId: body.relatedDebtId ?? null,
      relatedCardId: body.relatedCardId ?? null,
    });
    return ok({ transaction: { ...tx, amount: (tx as any).amount.toString() } }, 201);
  } catch (e) { return handleApiError(e); }
}