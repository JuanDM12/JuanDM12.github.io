import { requireCurrentUser } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import CardsClient from './CardsClient';

export default async function CardsPage() {
  const user = await requireCurrentUser();
  const [accounts, categories] = await Promise.all([
    prisma.account.findMany({ where: { userId: user.id, deletedAt: null, isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.category.findMany({ where: { userId: user.id, deletedAt: null }, select: { id: true, name: true, kind: true }, orderBy: { name: 'asc' } }),
  ]);
  return <CardsClient currency={user.currency} accounts={accounts} categories={categories as any} />;
}