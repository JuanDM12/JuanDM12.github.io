import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { debtSchema, debtPaymentSchema } from '@/lib/validators';
import { err, handleApiError, ok, readJson } from '@/lib/api';
import { D, toMoney, toMoneyStr } from '@/lib/money';
import { createTransaction } from '@/lib/finance-service';

export async function GET() {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const debts = await prisma.debt.findMany({ where: { userId: user.id, deletedAt: null }, orderBy: { createdAt: 'desc' } });
    return ok({ debts: debts.map(d => ({ ...d, principalAmount: d.principalAmount.toString(), currentBalance: d.currentBalance.toString(), interestRate: d.interestRate?.toString() ?? null, installmentAmount: d.installmentAmount.toString() })) });
  } catch (e) { return handleApiError(e); }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const body = debtSchema.parse(await readJson(req));
    const principal = toMoney(D(body.principalAmount as any));
    const current = body.currentBalance != null ? toMoney(D(body.currentBalance as any)) : principal;
    const rate = body.interestRate != null && body.interestRate !== '' ? D(body.interestRate as any) : null;
    const debt = await prisma.debt.create({
      data: {
        userId: user.id,
        name: body.name.trim(),
        principalAmount: principal,
        currentBalance: current,
        interestRate: rate as any,
        rateType: rate != null ? (body.rateType ?? null) : null,
        paymentFrequency: body.paymentFrequency,
        installmentAmount: toMoney(D(body.installmentAmount as any)),
        startDate: body.startDate,
        nextDueDate: body.nextDueDate ?? null,
        termMonths: body.termMonths ?? null,
        notes: body.notes ?? null,
      },
    });
    return ok({ debt: { ...debt, principalAmount: debt.principalAmount.toString(), currentBalance: debt.currentBalance.toString(), interestRate: debt.interestRate?.toString() ?? null, installmentAmount: debt.installmentAmount.toString() } }, 201);
  } catch (e) { return handleApiError(e); }
}