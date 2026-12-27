import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { creditCardSchema } from '@/lib/validators';
import { err, handleApiError, ok, readJson } from '@/lib/api';
import { D, toMoney } from '@/lib/money';

export async function GET() {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const cards = await prisma.creditCard.findMany({ where: { userId: user.id, deletedAt: null }, orderBy: { createdAt: 'desc' } });
    return ok({ cards: cards.map(c => ({ ...c, creditLimit: c.creditLimit.toString(), currentBalance: c.currentBalance.toString(), interestRate: c.interestRate?.toString() ?? null, minPaymentValue: c.minPaymentValue.toString() })) });
  } catch (e) { return handleApiError(e); }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const body = creditCardSchema.parse(await readJson(req));
    const card = await prisma.creditCard.create({
      data: {
        userId: user.id,
        name: body.name.trim(),
        creditLimit: toMoney(D(body.creditLimit as any)),
        currentBalance: toMoney(D((body.currentBalance ?? 0) as any)),
        interestRate: body.interestRate != null && body.interestRate !== '' ? (D(body.interestRate as any) as any) : null,
        rateType: body.interestRate != null && body.interestRate !== '' ? (body.rateType ?? null) : null,
        cutoffDay: body.cutoffDay,
        dueDay: body.dueDay,
        minPaymentType: body.minPaymentType,
        minPaymentValue: D(body.minPaymentValue as any) as any,
      },
    });
    return ok({ card: { ...card, creditLimit: card.creditLimit.toString(), currentBalance: card.currentBalance.toString(), interestRate: card.interestRate?.toString() ?? null, minPaymentValue: card.minPaymentValue.toString() } }, 201);
  } catch (e) { return handleApiError(e); }
}