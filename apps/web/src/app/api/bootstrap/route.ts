import { requireUser } from '@/lib/auth';
import { err, handleApiError, ok } from '@/lib/api';
import { prisma } from '@/lib/prisma';
import { D, toMoneyStr } from '@/lib/money';

export async function GET() {
  try {
    const user = await requireUser();
    if (!user) return err('No autorizado', 401, 'UNAUTHORIZED');
    const [accounts, categories, debts, cards] = await Promise.all([
      prisma.account.findMany({ where: { userId: user.id, deletedAt: null, isActive: true }, orderBy: { name: 'asc' } }),
      prisma.category.findMany({ where: { userId: user.id, deletedAt: null }, orderBy: [{ kind: 'asc' }, { name: 'asc' }] }),
      prisma.debt.findMany({ where: { userId: user.id, deletedAt: null, status: 'ACTIVE' }, orderBy: { name: 'asc' } }),
      prisma.creditCard.findMany({ where: { userId: user.id, deletedAt: null, status: 'ACTIVE' }, orderBy: { name: 'asc' } }),
    ]);
    return ok({
      accounts: accounts.map(a => ({ id: a.id, name: a.name, type: a.type, currentBalance: a.currentBalance.toString() })),
      categories: categories.map(c => ({ id: c.id, name: c.name, kind: c.kind, isFixed: c.isFixed })),
      debts: debts.map(d => ({ id: d.id, name: d.name, currentBalance: d.currentBalance.toString() })),
      cards: cards.map(c => ({ id: c.id, name: c.name, currentBalance: c.currentBalance.toString() })),
    });
  } catch (e) { return handleApiError(e); }
}