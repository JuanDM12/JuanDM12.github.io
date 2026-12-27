import { redirect } from 'next/navigation';
import { requireUser } from './auth';

export async function getCurrentUser() {
  return requireUser();
}

export async function requireCurrentUser() {
  const user = await requireUser();
  if (!user) redirect('/login');
  return user;
}
