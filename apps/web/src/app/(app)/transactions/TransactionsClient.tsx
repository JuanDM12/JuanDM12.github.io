'use client';

import { useEffect, useMemo, useState } from 'react';

type Bootstrap = {
  accounts: { id: string; name: string; type: string }[];
  categories: { id: string; name: string; kind: 'INCOME' | 'EXPENSE' }[];
  debts: { id: string; name: string }[];
  cards: { id: string; name: string }[];
};
type Tx = { id: string; type: string; status: string; amount: string; occurredLocalDate: string; description: string | null; account: { name: string }; category: { name: string } | null };

const typeOptions = [
  { value: 'EXPENSE', label: 'Gasto' },
  { value: 'INCOME', label: 'Ingreso' },
  { value: 'DEBT_PAYMENT', label: 'Pago de deuda' },
  { value: 'CARD_PAYMENT', label: 'Pago de tarjeta' },
  { value: 'TRANSFER', label: 'Transferencia entre cuentas' },
];

function fmtMoney(amount: string, currency: string) {
  const n = Number(amount);
  try { return new Intl.NumberFormat('es-CO', { style: 'currency', currency, maximumFractionDigits: 2 }).format(n); } catch { return currency + ' ' + n.toFixed(2); }
}

function typeLabel(type: string) {
  const map: Record<string, string> = { INCOME: 'Ingreso', EXPENSE: 'Gasto', DEBT_PAYMENT: 'Pago deuda', CARD_PAYMENT: 'Pago tarjeta', TRANSFER_IN: 'Transf. entrada', TRANSFER_OUT: 'Transf. salida' };
  return map[type] || type;
}
function badge(type: string) { return ({ INCOME:'green', EXPENSE:'red', DEBT_PAYMENT:'amber', CARD_PAYMENT:'amber', TRANSFER_IN:'gray', TRANSFER_OUT:'gray' } as any)[type] || 'gray'; }

export default function TransactionsClient({ currency }: { currency: string }) {
  const [boot, setBoot] = useState<Bootstrap | null>(null);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const [type, setType] = useState('EXPENSE');
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState('');
  const [occurredAt, setOccurredAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [relatedDebtId, setRelatedDebtId] = useState('');
  const [relatedCardId, setRelatedCardId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const todayStr = (() => {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  })();

  async function loadAll() {
    setLoading(true);
    try {
      const [bRes, tRes] = await Promise.all([fetch('/api/bootstrap'), fetch('/api/transactions?limit=100')]);
      const b = await bRes.json(); const t = await tRes.json();
      if (!bRes.ok) throw new Error(b?.error?.message || 'Error cargando datos');
      if (!tRes.ok) throw new Error(t?.error?.message || 'Error cargando movimientos');
      setBoot(b);
      setTxs(t.transactions || []);
      if (!accountId && b.accounts[0]) setAccountId(b.accounts[0].id);
      if (!toAccountId && b.accounts[1]) setToAccountId(b.accounts[1].id);
    } catch (e: any) { setError(e.message); } finally { setLoading(false); }
  }

  useEffect(() => { loadAll(); }, []);

  const filteredCategories = useMemo(() => {
    if (!boot) return [];
    if (type === 'INCOME') return boot.categories.filter(c => c.kind === 'INCOME');
    if (type === 'EXPENSE') return boot.categories.filter(c => c.kind === 'EXPENSE');
    return boot.categories;
  }, [boot, type]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null); setOkMsg(null); setSubmitting(true);
    try {
      let res: Response;
      if (type === 'TRANSFER') {
        res = await fetch('/api/transactions/transfer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fromAccountId: accountId, toAccountId, amount, occurredAt, description: description || null }) });
      } else {
        const isFuture = occurredAt > todayStr;
        const payload: any = { accountId, type, amount, occurredAt, description: description || null, status: isFuture ? 'PENDING' : 'CONFIRMED' };
        if ((type === 'INCOME' || type === 'EXPENSE') && categoryId) payload.categoryId = categoryId;
        if (type === 'DEBT_PAYMENT') payload.relatedDebtId = relatedDebtId || null;
        if (type === 'CARD_PAYMENT') payload.relatedCardId = relatedCardId || null;
        res = await fetch('/api/transactions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'No se pudo guardar');
      setAmount(''); setDescription('');
      const isFuture = occurredAt > todayStr;
      setOkMsg(isFuture ? 'Movimiento futuro registrado como pendiente. No afecta saldos hasta su fecha.' : 'Movimiento registrado. Saldos e indicadores actualizados.');
      await loadAll();
    } catch (e: any) { setError(e.message); } finally { setSubmitting(false); }
  }

  async function voidTx(id: string) {
    if (!confirm('¿Anular este movimiento? Esto revertirá su efecto en saldos.')) return;
    const res = await fetch('/api/transactions/' + id + '/void', { method: 'POST' });
    const data = await res.json();
    if (!res.ok) { setError(data?.error?.message || 'No se pudo anular'); return; }
    setOkMsg('Movimiento anulado.');
    await loadAll();
  }

  return (
    <div className="stack" style={{ paddingTop: 8 }}>
      <div className="page-header">
        <div>
          <h1>Movimientos</h1>
          <p>Registra ingresos, gastos, transferencias y pagos. Cada acción actualiza tus saldos.</p>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}
      {okMsg && <div className="alert success">{okMsg}</div>}

      <div className="grid grid-2">
        <div className="card">
          <h2 style={{ margin: '0 0 14px', fontSize: 18 }}>Nuevo movimiento</h2>
          {!boot ? <div className="muted">Cargando...</div> : boot.accounts.length === 0 ? (
            <div className="empty">Primero crea una cuenta en la sección <a href="/accounts" style={{ color: 'var(--brand)', fontWeight: 700 }}>Cuentas</a>.</div>
          ) : (
            <form onSubmit={submit} className="stack" style={{ gap: 12 }}>
              <div className="form-grid">
                <div>
                  <label className="label">Tipo</label>
                  <select className="input" value={type} onChange={e => { setType(e.target.value); setCategoryId(''); }}>
                    {typeOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Monto</label>
                  <input className="input" type="number" min="0.01" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} required placeholder="0.00" />
                </div>
              </div>

              <div className="form-grid">
                <div>
                  <label className="label">{type === 'TRANSFER' ? 'Cuenta origen' : 'Cuenta'}</label>
                  <select className="input" value={accountId} onChange={e=>setAccountId(e.target.value)} required>
                    {boot.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                </div>
                {type === 'TRANSFER' ? (
                  <div>
                    <label className="label">Cuenta destino</label>
                    <select className="input" value={toAccountId} onChange={e=>setToAccountId(e.target.value)} required>
                      {boot.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="label">Fecha</label>
                    <input className="input" type="date" value={occurredAt} onChange={e=>setOccurredAt(e.target.value)} required />
                    <div className="muted" style={{fontSize:12, marginTop:6}}>{occurredAt > todayStr ? 'Se registrará como PENDIENTE (no afecta saldos hasta la fecha).' : 'Se registrará como confirmado y afectará saldos/indicadores.'}</div>
                  </div>
                )}
              </div>

              {type === 'TRANSFER' && (
                <div>
                  <label className="label">Fecha</label>
                  <input className="input" type="date" value={occurredAt} onChange={e=>setOccurredAt(e.target.value)} required />
                </div>
              )}

              {(type === 'INCOME' || type === 'EXPENSE') && (
                <div>
                  <label className="label">Categoría {type === 'EXPENSE' ? '(recomendado para presupuesto)' : ''}</label>
                  <select className="input" value={categoryId} onChange={e=>setCategoryId(e.target.value)}>
                    <option value="">Sin categoría</option>
                    {filteredCategories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              )}

              {type === 'DEBT_PAYMENT' && (
                <div>
                  <label className="label">Deuda</label>
                  <select className="input" value={relatedDebtId} onChange={e=>setRelatedDebtId(e.target.value)} required>
                    <option value="">Selecciona una deuda</option>
                    {boot.debts.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              )}

              {type === 'CARD_PAYMENT' && (
                <div>
                  <label className="label">Tarjeta</label>
                  <select className="input" value={relatedCardId} onChange={e=>setRelatedCardId(e.target.value)} required>
                    <option value="">Selecciona una tarjeta</option>
                    {boot.cards.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
              )}

              <div>
                <label className="label">Descripción (opcional)</label>
                <input className="input" value={description} onChange={e=>setDescription(e.target.value)} placeholder="Ej: Mercado, salario, arriendo..." />
              </div>

              <button className="btn" type="submit" disabled={submitting}>{submitting ? 'Guardando...' : 'Guardar movimiento'}</button>
            </form>
          )}
        </div>

        <div className="card">
          <h2 style={{ margin: '0 0 14px', fontSize: 18 }}>Consejo rápido</h2>
          <ul style={{ margin: 0, paddingLeft: 18, color: '#475569', lineHeight: 1.8 }}>
            <li><strong>Gasto/Ingreso</strong>: afecta saldo de la cuenta y el presupuesto del periodo.</li>
            <li><strong>Transferencia</strong>: mueve dinero entre tus cuentas (no cuenta como gasto).</li>
            <li><strong>Pago de deuda</strong>: descuenta de la cuenta y baja el saldo de la deuda.</li>
            <li><strong>Pago de tarjeta</strong>: descuenta de la cuenta y baja el saldo de la tarjeta.</li>
            <li>Las compras con tarjeta se registran en la sección <strong>Tarjetas</strong> (afectan cupo y presupuesto por categoría).</li>
          </ul>
          {boot && boot.categories.length === 0 && (
            <div className="alert warn" style={{ marginTop: 14 }}>
              No tienes categorías. Crea algunas en <a href="/accounts" style={{ fontWeight: 700 }}>Cuentas/Categorías</a> para ver reportes por categoría y presupuestos.
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Movimientos futuros / pendientes</h2>
          <button className="btn secondary sm" onClick={loadAll} disabled={loading}>{loading ? 'Cargando...' : 'Actualizar'}</button>
        </div>
        {(() => { const upcoming = txs.filter(t => t.status !== 'VOID' && t.occurredLocalDate > todayStr); return upcoming.length === 0 ? (
          <div className="empty">No hay movimientos futuros. Si registras un ingreso (ej. tu salario) con fecha futura, aparecerá aquí como pendiente y no afectará tus saldos hasta esa fecha.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Fecha</th><th>Tipo</th><th>Descripción</th><th>Categoría</th><th>Cuenta</th><th>Monto</th><th>Estado</th></tr></thead>
              <tbody>
                {upcoming.map(t => (
                  <tr key={t.id}>
                    <td>{t.occurredLocalDate}</td>
                    <td><span className={'pill ' + badge(t.type)}>{typeLabel(t.type)}</span></td>
                    <td>{t.description || '-'}</td>
                    <td>{t.category?.name || '-'}</td>
                    <td>{t.account?.name || '-'}</td>
                    <td style={{ fontWeight: 700 }}>{t.type === 'INCOME' || t.type === 'TRANSFER_IN' ? '+' : '-'}{fmtMoney(t.amount, currency)}</td>
                    <td><span className="pill amber">Pendiente</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ); })()}
      </div>

      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Movimientos recientes (hasta hoy)</h2>
        </div>
        {(() => { const recent = txs.filter(t => t.occurredLocalDate <= todayStr); return recent.length === 0 ? (
          <div className="empty">No hay movimientos registrados.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Fecha</th><th>Tipo</th><th>Descripción</th><th>Categoría</th><th>Cuenta</th><th>Monto</th><th></th></tr></thead>
              <tbody>
                {recent.map(t => (
                  <tr key={t.id}>
                    <td>{t.occurredLocalDate}</td>
                    <td><span className={'pill ' + badge(t.type)}>{typeLabel(t.type)}</span></td>
                    <td>{t.description || '-'}</td>
                    <td>{t.category?.name || '-'}</td>
                    <td>{t.account?.name || '-'}</td>
                    <td style={{ fontWeight: 700 }}>{t.type === 'INCOME' || t.type === 'TRANSFER_IN' ? '+' : '-'}{fmtMoney(t.amount, currency)}</td>
                    <td>{t.status === 'CONFIRMED' && !t.type.startsWith('TRANSFER') ? <button className="btn danger sm" onClick={() => voidTx(t.id)}>Anular</button> : <span className="muted" style={{fontSize:12}}>{t.status === 'VOID' ? 'Anulado' : ''}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ); })()}
      </div>
    </div>
  );
}