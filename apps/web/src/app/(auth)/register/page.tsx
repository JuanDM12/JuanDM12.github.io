'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', password: '', currency: 'COP', timezone: 'America/Bogota', incomeFrequency: 'MONTHLY' });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function set<K extends keyof typeof form>(k: K, v: string) { setForm(f => ({ ...f, [k]: v })); }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Error al registrar');
      router.push('/dashboard');
      router.refresh();
    } catch (e: any) { setError(e.message); } finally { setLoading(false); }
  }

  return (
    <div className="card" style={{ padding: 28 }}>
      <div style={{ marginBottom: 20 }}>
        <div className="brand" style={{ marginBottom: 8 }}>Mis Finanzas</div>
        <h1 style={{ margin: 0, fontSize: 28 }}>Crear cuenta</h1>
        <p className="muted" style={{ marginTop: 6 }}>Tu espacio personal. Tus datos son solo tuyos.</p>
      </div>
      {error && <div className="alert error" style={{ marginBottom: 14 }}>{error}</div>}
      <form onSubmit={onSubmit} className="stack" style={{ gap: 14 }}>
        <div><label className="label">Nombre</label><input className="input" value={form.name} onChange={e=>set('name',e.target.value)} required placeholder="Tu nombre" /></div>
        <div><label className="label">Correo</label><input className="input" type="email" value={form.email} onChange={e=>set('email',e.target.value)} required placeholder="tu@correo.com" /></div>
        <div><label className="label">Contraseña</label><input className="input" type="password" value={form.password} onChange={e=>set('password',e.target.value)} required minLength={8} placeholder="Mínimo 8 caracteres" /></div>
        <div className="form-grid">
          <div>
            <label className="label">Moneda</label>
            <select className="input" value={form.currency} onChange={e=>set('currency',e.target.value)}>
              <option value="COP">COP (Peso colombiano)</option>
              <option value="USD">USD (Dólar)</option>
              <option value="EUR">EUR (Euro)</option>
              <option value="MXN">MXN (Peso mexicano)</option>
              <option value="PEN">PEN (Sol peruano)</option>
              <option value="ARS">ARS (Peso argentino)</option>
              <option value="CLP">CLP (Peso chileno)</option>
            </select>
          </div>
          <div>
            <label className="label">¿Cada cuánto te pagan?</label>
            <select className="input" value={form.incomeFrequency} onChange={e=>set('incomeFrequency',e.target.value)}>
              <option value="WEEKLY">Semanal</option>
              <option value="BIWEEKLY">Quincenal</option>
              <option value="MONTHLY">Mensual</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label">Zona horaria</label>
          <select className="input" value={form.timezone} onChange={e=>set('timezone',e.target.value)}>
            <option value="America/Bogota">America/Bogota (Colombia)</option>
            <option value="America/Mexico_City">America/Mexico_City (México)</option>
            <option value="America/Lima">America/Lima (Perú)</option>
            <option value="America/Santiago">America/Santiago (Chile)</option>
            <option value="America/Argentina/Buenos_Aires">America/Buenos_Aires (Argentina)</option>
            <option value="America/New_York">America/New_York (EE.UU. Este)</option>
            <option value="Europe/Madrid">Europe/Madrid (España)</option>
            <option value="UTC">UTC</option>
          </select>
        </div>
        <button className="btn" type="submit" disabled={loading} style={{ width: '100%' }}>{loading ? 'Creando cuenta...' : 'Crear cuenta'}</button>
      </form>
      <p className="muted" style={{ marginTop: 16, fontSize: 14 }}>
        ¿Ya tienes cuenta? <Link href="/login" style={{ color: 'var(--brand)', fontWeight: 700 }}>Inicia sesión</Link>
      </p>
    </div>
  );
}