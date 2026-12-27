import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { cardMovementSchema } from '@/lib/validators';
import { err, handleApiError, ok, readJson } from '@/lib/api';
import { D, toMoney } from '@/lib/money';
import { createTransaction } from '@/lib/finance-service';

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const { id } = await ctx.params;
    const card = await prisma.creditCard.findFirst({ where: { id, userId: user.id, deletedAt: null } });
    if (!card) return err('No encontrado', 404, 'NOT_FOUND');
    const movements = await prisma.cardMovement.findMany({ where: { userId: user.id, cardId: id }, orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }], take: 100 });
    return ok({ movements: movements.map(m => ({ ...m, amount: m.amount.toString() })) });
  } catch (e) { return handleApiError(e); }
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const { id } = await ctx.params;
    const card = await prisma.creditCard.findFirst({ where: { id, userId: user.id, deletedAt: null } });
    if (!card) return err('No encontrado', 404, 'NOT_FOUND');
    const body = cardMovementSchema.parse(await readJson(req));
    const amount = toMoney(D(body.amount as any));

    // If it's a payment from a real account, use the transaction flow (which also updates card balance + creates movement)
    if (body.type === 'PAYMENT' && body.accountId) {
      const tx = await createTransaction({
        userId: user.id,
        timezone: user.timezone,
        accountId: body.accountId,
        categoryId: null,
        type: 'CARD_PAYMENT',
        amount: amount,
        occurredAt: body.occurredAt,
        status: 'CONFIRMED',
        description: body.description || ('Pago tarjeta: ' + card.name),
        relatedCardId: card.id,
      });
      return ok({ ok: true, transactionId: (tx as any).id }, 201);
    }

    // Purchase/Fee/Interest/Adjustment (or payment without account): record as card movement and update card balance
    const result = await prisma.$transaction(async (txdb) => {
      let delta = D(0);
      if (body.type === 'PURCHASE' || body.type === 'FEE' || body.type === 'INTEREST' || body.type === 'ADJUSTMENT') {
        delta = D(amount); // increases balance
      } else if (body.type === 'PAYMENT') {
        delta = D(amount).neg(); // decreases balance
      }
      const newBalance = D(card.currentBalance as any).plus(delta);
      const finalBalance = newBalance.isNegative() ? toMoney(D(0)) : toMoney(newBalance);
      await txdb.creditCard.update({ where: { id: card.id }, data: { currentBalance: finalBalance } });

      // If it's a purchase and user provided accountId+categoryId we also record a budget expense without touching account balance?
      // MVP approach: record an EXPENSE transaction only when a real account is specified for a purchase paid immediately (debit-like) - not typical for credit card.
      // For credit card purchases: we create a EXPENSE transaction linked to a special "virtual" handling is complex; instead we store category on movement via description convention is not enough.
      // Simpler: if categoryId provided, create a CONFIRMED EXPENSE transaction on a dummy? No. We'll keep budget impact via dashboard cardMoves (already included).
      // So just store movement. (categoryId is accepted but only used if we later extend; for now we persist via description note)
      const movement = await txdb.cardMovement.create({
        data: {
          userId: user.id,
          cardId: card.id,
          type: body.type,
          amount,
          occurredAt: body.occurredAt,
          occurredLocalDate: body.occurredAt,
          description: body.description || null,
          categoryId: body.categoryId || null,
        },
      });
      return movement;
    });

    // If purchase with categoryId, also create a zero-impact EXPENSE? No - would double count cash out.
    // Instead: store category on movement (schema supports it) and dashboard counts it. OK.

    return ok({ movement: { ...result, amount: result.amount.toString() } }, 201);
  } catch (e) { return handleApiError(e); }
}