import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { budgetSchema } from '@/lib/validators';
import { err, handleApiError, ok, readJson } from '@/lib/api';
import { D, toMoney } from '@/lib/money';

export async function GET() {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const budgets = await prisma.budget.findMany({
      where: { userId: user.id, isActive: true },
      include: { category: true },
      orderBy: { createdAt: 'desc' },
    });
    return ok({ budgets: budgets.map(b => ({ ...b, limitAmount: b.limitAmount.toString() })) });
  } catch (e) { return handleApiError(e); }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const body = budgetSchema.parse(await readJson(req));
    const cat = await prisma.category.findFirst({ where: { id: body.categoryId, userId: user.id, deletedAt: null } });
    if (!cat) return err('Categoría no encontrada', 404, 'NOT_FOUND');
    const budget = await prisma.budget.upsert({
      where: { userId_categoryId_periodFrequency: { userId: user.id, categoryId: body.categoryId, periodFrequency: body.periodFrequency } },
      update: { limitAmount: toMoney(D(body.limitAmount as any)), isActive: body.isActive ?? true },
      create: { userId: user.id, categoryId: body.categoryId, periodFrequency: body.periodFrequency, limitAmount: toMoney(D(body.limitAmount as any)), isActive: body.isActive ?? true },
      include: { category: true },
    });
    return ok({ budget: { ...budget, limitAmount: budget.limitAmount.toString() } }, 201);
  } catch (e) { return handleApiError(e); }
}