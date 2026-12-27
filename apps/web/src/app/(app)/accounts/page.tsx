import { requireCurrentUser } from '@/lib/session';
import AccountsClient from './AccountsClient';

export default async function AccountsPage() {
  const user = await requireCurrentUser();
  return <AccountsClient currency={user.currency} defaultFrequency={user.incomeFrequency} />;
}