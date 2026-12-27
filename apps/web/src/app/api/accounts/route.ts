import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { accountSchema } from '@/lib/validators';
import { err, handleApiError, ok, readJson } from '@/lib/api';
import { D, toMoney } from '@/lib/money';

export async function GET() {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const accounts = await prisma.account.findMany({
      where: { userId: user.id, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
    return ok({ accounts: accounts.map(a => ({ ...a, openingBalance: a.openingBalance.toString(), currentBalance: a.currentBalance.toString() })) });
  } catch (e) { return handleApiError(e); }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const body = accountSchema.parse(await readJson(req));
    const opening = toMoney(D(body.openingBalance as any));
    const account = await prisma.account.create({
      data: {
        userId: user.id,
        name: body.name.trim(),
        type: body.type,
        openingBalance: opening,
        currentBalance: opening,
        isActive: body.isActive ?? true,
      },
    });
    return ok({ account: { ...account, openingBalance: account.openingBalance.toString(), currentBalance: account.currentBalance.toString() } }, 201);
  } catch (e) { return handleApiError(e); }
}