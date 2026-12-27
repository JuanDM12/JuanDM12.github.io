'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Error al iniciar sesión');
      router.push('/dashboard');
      router.refresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card" style={{ padding: 28 }}>
      <div style={{ marginBottom: 20 }}>
        <div className="brand" style={{ marginBottom: 8 }}>Mis Finanzas</div>
        <h1 style={{ margin: 0, fontSize: 28 }}>Iniciar sesión</h1>
        <p className="muted" style={{ marginTop: 6 }}>Controla tus ingresos, gastos, deudas y tarjetas.</p>
      </div>
      {error && <div className="alert error" style={{ marginBottom: 14 }}>{error}</div>}
      <form onSubmit={onSubmit} className="stack" style={{ gap: 14 }}>
        <div>
          <label className="label">Correo</label>
          <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="tu@correo.com" />
        </div>
        <div>
          <label className="label">Contraseña</label>
          <input className="input" type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="Tu contraseña" />
        </div>
        <button className="btn" type="submit" disabled={loading} style={{ width: '100%' }}>{loading ? 'Ingresando...' : 'Ingresar'}</button>
      </form>
      <p className="muted" style={{ marginTop: 16, fontSize: 14 }}>
        ¿No tienes cuenta? <Link href="/register" style={{ color: 'var(--brand)', fontWeight: 700 }}>Crear cuenta</Link>
      </p>
    </div>
  );
}