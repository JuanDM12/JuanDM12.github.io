import { requireCurrentUser } from '@/lib/session';
import { AppNav } from '@/components/AppNav';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireCurrentUser();
  return (
    <>
      <AppNav userName={user.name} />
      <main className="container" style={{ paddingBottom: 40 }}>{children}</main>
    </>
  );
}