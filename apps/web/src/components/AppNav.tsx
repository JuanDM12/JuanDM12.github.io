'use client';

import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ThemeToggle } from './ThemeToggle';

const links = [
  { href: '/dashboard', label: 'Panel' },
  { href: '/transactions', label: 'Movimientos' },
  { href: '/accounts', label: 'Cuentas' },
  { href: '/debts', label: 'Deudas' },
  { href: '/cards', label: 'Tarjetas' },
  { href: '/settings', label: 'Ajustes' },
];

export function AppNav({ userName }: { userName: string }) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  return (
    <header className="nav">
      <div className="nav-inner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
          <Link href="/dashboard" className="brand">Mis Finanzas</Link>
          <nav className="nav-links">
            {links.map(l => (
              <Link key={l.href} href={l.href} className={pathname.startsWith(l.href) ? 'active' : ''}>{l.label}</Link>
            ))}
          </nav>
        </div>
        <div className="row">
          <ThemeToggle />
          <span className="muted" style={{ fontSize: 14 }}>{userName}</span>
          <button className="btn secondary sm" onClick={logout}>Salir</button>
        </div>
      </div>
    </header>
  );
}
