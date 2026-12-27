import { requireCurrentUser } from '@/lib/session';
import TransactionsClient from './TransactionsClient';

export default async function TransactionsPage() {
  const user = await requireCurrentUser();
  return <TransactionsClient currency={user.currency} />;
}