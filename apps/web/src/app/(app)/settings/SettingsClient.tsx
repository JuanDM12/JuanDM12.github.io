'use client';
import { useEffect, useState } from 'react';

export default function SettingsClient({ initial }: { initial: any }) {
  const [form, setForm] = useState({
    incomeFrequency: initial.incomeFrequency || 'MONTHLY',
    biweeklyMode: initial.biweeklyMode || 'CALENDAR_DAYS',
    anchorDay1: initial.anchorDay1 ?? 1,
    anchorDay2: initial.anchorDay2 ?? 15,
    anchorStartDate: initial.anchorStartDate || new Date().toISOString().slice(0,10),
    baseIncomeAmount: initial.baseIncomeAmount ?? '',
    currency: initial.currency || 'COP',
    timezone: initial.timezone || 'America/Bogota',
  });
  const [msg,setMsg]=useState<string|null>(null);
  const [err,setErr]=useState<string|null>(null);
  const [saving,setSaving]=useState(false);

  function set<K extends keyof typeof form>(k:K,v:any){ setForm(f=>({...f,[k]:v})); }

  async function save(e:React.FormEvent){
    e.preventDefault(); setMsg(null); setErr(null); setSaving(true);
    try {
      const payload: any = {
        incomeFrequency: form.incomeFrequency,
        anchorDay1: Number(form.anchorDay1),
        currency: form.currency,
        timezone: form.timezone,
        baseIncomeAmount: form.baseIncomeAmount === '' ? null : Number(form.baseIncomeAmount),
      };
      if (form.incomeFrequency === 'BIWEEKLY') {
        payload.biweeklyMode = form.biweeklyMode;
        if (form.biweeklyMode === 'CALENDAR_DAYS') payload.anchorDay2 = Number(form.anchorDay2);
        if (form.biweeklyMode === 'EVERY_14_DAYS') payload.anchorStartDate = form.anchorStartDate;
      } else {
        payload.biweeklyMode = null;
        payload.anchorDay2 = null;
        payload.anchorStartDate = null;
      }
      const res = await fetch('/api/me/income-settings', { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
      const data = await res.json();
      if(!res.ok) throw new Error(data?.error?.message || 'Error al guardar');
      setMsg('Ajustes guardados. El panel y los presupuestos usarán esta configuración de periodo.');
    } catch(e:any){ setErr(e.message); } finally { setSaving(false); }
  }

  return (
    <div className="stack" style={{paddingTop:8}}>
      <div className="page-header"><div><h1>Ajustes</h1><p>Configura tu frecuencia de ingreso y el periodo con el que se calculan tus indicadores.</p></div></div>
      {err && <div className="alert error">{err}</div>}
      {msg && <div className="alert success">{msg}</div>}
      <div className="card" style={{maxWidth:820}}>
        <h2 style={{margin:'0 0 14px',fontSize:18}}>Ingreso y periodo</h2>
        <form onSubmit={save} className="stack" style={{gap:14}}>
          <div className="form-grid">
            <div>
              <label className="label">Frecuencia de ingreso</label>
              <select className="input" value={form.incomeFrequency} onChange={e=>set('incomeFrequency',e.target.value)}>
                <option value="WEEKLY">Semanal</option>
                <option value="BIWEEKLY">Quincenal</option>
                <option value="MONTHLY">Mensual</option>
              </select>
            </div>
            <div>
              <label className="label">Ingreso base del periodo (planificado, opcional)</label>
              <input className="input" type="number" step="0.01" value={form.baseIncomeAmount} onChange={e=>set('baseIncomeAmount',e.target.value)} placeholder="Ej: 2000000" />
            </div>
          </div>

          {form.incomeFrequency === 'MONTHLY' && (
            <div>
              <label className="label">Día del mes en que recibes el ingreso (1-31)</label>
              <input className="input" type="number" min={1} max={31} value={form.anchorDay1} onChange={e=>set('anchorDay1',e.target.value)} />
              <p className="muted" style={{fontSize:12,marginTop:6}}>Si el mes no tiene ese día, se usa el último día del mes.</p>
            </div>
          )}

          {form.incomeFrequency === 'WEEKLY' && (
            <div>
              <label className="label">Día de pago (semana)</label>
              <select className="input" value={form.anchorDay1} onChange={e=>set('anchorDay1',Number(e.target.value))}>
                <option value={1}>Lunes</option><option value={2}>Martes</option><option value={3}>Miércoles</option><option value={4}>Jueves</option><option value={5}>Viernes</option><option value={6}>Sábado</option><option value={7}>Domingo</option>
              </select>
            </div>
          )}

          {form.incomeFrequency === 'BIWEEKLY' && (
            <>
              <div>
                <label className="label">Tipo de quincena</label>
                <select className="input" value={form.biweeklyMode} onChange={e=>set('biweeklyMode',e.target.value)}>
                  <option value="CALENDAR_DAYS">Dos días al mes (ej. 1 y 15)</option>
                  <option value="EVERY_14_DAYS">Cada 14 días (desde una fecha)</option>
                </select>
              </div>
              {form.biweeklyMode === 'CALENDAR_DAYS' ? (
                <div className="form-grid">
                  <div><label className="label">Primer día de corte</label><input className="input" type="number" min={1} max={31} value={form.anchorDay1} onChange={e=>set('anchorDay1',e.target.value)} /></div>
                  <div><label className="label">Segundo día de corte</label><input className="input" type="number" min={1} max={31} value={form.anchorDay2} onChange={e=>set('anchorDay2',e.target.value)} /></div>
                </div>
              ) : (
                <div>
                  <label className="label">Fecha de referencia (un día que te pagaron)</label>
                  <input className="input" type="date" value={form.anchorStartDate} onChange={e=>set('anchorStartDate',e.target.value)} />
                </div>
              )}
            </>
          )}

          <div className="form-grid">
            <div>
              <label className="label">Moneda</label>
              <select className="input" value={form.currency} onChange={e=>set('currency',e.target.value)}>
                <option value="COP">COP</option><option value="USD">USD</option><option value="EUR">EUR</option><option value="MXN">MXN</option><option value="PEN">PEN</option><option value="ARS">ARS</option><option value="CLP">CLP</option>
              </select>
            </div>
            <div>
              <label className="label">Zona horaria</label>
              <select className="input" value={form.timezone} onChange={e=>set('timezone',e.target.value)}>
                <option value="America/Bogota">America/Bogota</option>
                <option value="America/Mexico_City">America/Mexico_City</option>
                <option value="America/Lima">America/Lima</option>
                <option value="America/Santiago">America/Santiago</option>
                <option value="America/Argentina/Buenos_Aires">America/Buenos_Aires</option>
                <option value="America/New_York">America/New_York</option>
                <option value="Europe/Madrid">Europe/Madrid</option>
                <option value="UTC">UTC</option>
              </select>
            </div>
          </div>

          <div className="row">
            <button className="btn" type="submit" disabled={saving}>{saving ? 'Guardando...' : 'Guardar ajustes'}</button>
          </div>
        </form>
      </div>

      <div className="card" style={{maxWidth:820}}>
        <h2 style={{margin:'0 0 8px',fontSize:18}}>Seguridad y datos</h2>
        <p className="muted" style={{margin:0,fontSize:14}}>
          Tu cuenta es personal. Las contraseñas se almacenan con hash seguro (Argon2/bcrypt), las sesiones usan cookies HttpOnly y cada consulta filtra por tu usuario.
          Para producción se recomienda usar PostgreSQL gestionado, HTTPS, backups automáticos y variables de entorno seguras.
        </p>
      </div>
    </div>
  );
}