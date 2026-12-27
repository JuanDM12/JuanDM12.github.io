import { requireCurrentUser } from '@/lib/session';
import SettingsClient from './SettingsClient';

export default async function SettingsPage() {
  const user = await requireCurrentUser();
  return <SettingsClient initial={{
    incomeFrequency: user.incomeFrequency,
    biweeklyMode: user.biweeklyMode,
    anchorDay1: user.anchorDay1,
    anchorDay2: user.anchorDay2,
    anchorStartDate: user.anchorStartDate,
    baseIncomeAmount: user.baseIncomeAmount?.toString() ?? '',
    currency: user.currency,
    timezone: user.timezone,
  }} />;
}