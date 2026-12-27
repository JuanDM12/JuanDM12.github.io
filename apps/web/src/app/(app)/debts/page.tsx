import { requireCurrentUser } from '@/lib/session';
import { prisma } from '@/lib/prisma';
import DebtsClient from './DebtsClient';

export default async function DebtsPage() {
  const user = await requireCurrentUser();
  const accounts = await prisma.account.findMany({ where: { userId: user.id, deletedAt: null, isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } });
  return <DebtsClient currency={user.currency} accounts={accounts} />;
}