'use client';
import { useEffect, useState } from 'react';

type Debt = { id:string; name:string; currentBalance:string; principalAmount:string; installmentAmount:string; interestRate:string|null; rateType:string|null; paymentFrequency:string; nextDueDate:string|null; status:string };

function fmt(n:string, currency:string){ const v=Number(n); try{return new Intl.NumberFormat('es-CO',{style:'currency',currency,maximumFractionDigits:2}).format(v);}catch{return currency + ' ' + v.toFixed(2);} }

export default function DebtsClient({ currency, accounts }: { currency:string; accounts:{id:string;name:string}[] }) {
  const [debts,setDebts]=useState<Debt[]>([]);
  const [form,setForm]=useState({name:'', principalAmount:'', currentBalance:'', interestRate:'', rateType:'EA', paymentFrequency:'MONTHLY', installmentAmount:'', startDate:new Date().toISOString().slice(0,10), nextDueDate:''});
  const [pay,setPay]=useState({debtId:'', amount:'', paidAt:new Date().toISOString().slice(0,10), accountId:'', description:''});
  const [msg,setMsg]=useState<string|null>(null); const [err,setErr]=useState<string|null>(null);
  const [schedule,setSchedule]=useState<any>(null); const [scheduleDebt,setScheduleDebt]=useState<string|null>(null);

  async function load(){ const r=await fetch('/api/debts'); const d=await r.json(); if(d.debts) setDebts(d.debts); }
  useEffect(()=>{ load(); },[]);
  function setF(k:string,v:any){ setForm(f=>({...f,[k]:v})); }
  function setP(k:string,v:any){ setPay(f=>({...f,[k]:v})); }

  async function createDebt(e:React.FormEvent){ e.preventDefault(); setErr(null); setMsg(null);
    const payload:any={...form, principalAmount:Number(form.principalAmount), installmentAmount:Number(form.installmentAmount), currentBalance: form.currentBalance===''?undefined:Number(form.currentBalance), interestRate: form.interestRate===''?null:Number(form.interestRate), rateType: form.interestRate===''?null:form.rateType, nextDueDate: form.nextDueDate||null };
    const res=await fetch('/api/debts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    const d=await res.json(); if(!res.ok){setErr(d?.error?.message||'Error');return;} setMsg('Deuda creada.'); setForm({name:'',principalAmount:'',currentBalance:'',interestRate:'',rateType:'EA',paymentFrequency:'MONTHLY',installmentAmount:'',startDate:new Date().toISOString().slice(0,10),nextDueDate:''}); load(); }

  async function payDebt(e:React.FormEvent){ e.preventDefault(); setErr(null); setMsg(null);
    if(!pay.debtId) { setErr('Selecciona una deuda'); return; }
    const payload:any={ amount:Number(pay.amount), paidAt:pay.paidAt, accountId: pay.accountId||null, description: pay.description||null };
    const res=await fetch('/api/debts/' + pay.debtId + '/payments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    const d=await res.json(); if(!res.ok){setErr(d?.error?.message||'Error');return;} setMsg('Pago registrado. Saldo de deuda actualizado.'); setPay(p=>({...p,amount:'',description:''})); load(); }

  async function viewSchedule(id:string){ setScheduleDebt(id); setSchedule(null);
    const r=await fetch('/api/debts/' + id + '/schedule'); const d=await r.json(); if(!r.ok){setErr(d?.error?.message||'Error');return;} setSchedule(d.schedule); }

  return (
    <div className="stack" style={{paddingTop:8}}>
      <div className="page-header"><div><h1>Deudas</h1><p>Registra deudas a largo plazo, ve cuánto falta y simula el pago con interés (opcional).</p></div></div>
      {err && <div className="alert error">{err}</div>}
      {msg && <div className="alert success">{msg}</div>}

      <div className="grid grid-2">
        <div className="card">
          <h2 style={{margin:'0 0 12px',fontSize:18}}>Nueva deuda</h2>
          <form onSubmit={createDebt} className="stack" style={{gap:12}}>
            <div><label className="label">Nombre / acreedor</label><input className="input" value={form.name} onChange={e=>setF('name',e.target.value)} required placeholder="Ej: Préstamo banco, Familiar..." /></div>
            <div className="form-grid">
              <div><label className="label">Saldo inicial</label><input className="input" type="number" step="0.01" value={form.principalAmount} onChange={e=>setF('principalAmount',e.target.value)} required /></div>
              <div><label className="label">Saldo actual (opcional)</label><input className="input" type="number" step="0.01" value={form.currentBalance} onChange={e=>setF('currentBalance',e.target.value)} placeholder="Por defecto = inicial" /></div>
            </div>
            <div className="form-grid">
              <div><label className="label">Frecuencia de pago</label><select className="input" value={form.paymentFrequency} onChange={e=>setF('paymentFrequency',e.target.value)}><option value="WEEKLY">Semanal</option><option value="BIWEEKLY">Quincenal</option><option value="MONTHLY">Mensual</option></select></div>
              <div><label className="label">Valor de cuota</label><input className="input" type="number" step="0.01" value={form.installmentAmount} onChange={e=>setF('installmentAmount',e.target.value)} required /></div>
            </div>
            <div className="form-grid">
              <div><label className="label">Tasa de interés (opcional, decimal)</label><input className="input" type="number" step="0.000001" value={form.interestRate} onChange={e=>setF('interestRate',e.target.value)} placeholder="Ej: 0.25 = 25%" /></div>
              <div><label className="label">Tipo de tasa</label><select className="input" value={form.rateType} onChange={e=>setF('rateType',e.target.value)} disabled={!form.interestRate}><option value="EA">Efectiva anual (EA)</option><option value="MV">Mensual vencida (MV)</option><option value="NOMINAL_ANNUAL">Nominal anual</option><option value="PERIODIC">Periódica (del periodo de pago)</option></select></div>
            </div>
            <div className="form-grid">
              <div><label className="label">Fecha inicio</label><input className="input" type="date" value={form.startDate} onChange={e=>setF('startDate',e.target.value)} required /></div>
              <div><label className="label">Próximo pago (opcional)</label><input className="input" type="date" value={form.nextDueDate} onChange={e=>setF('nextDueDate',e.target.value)} /></div>
            </div>
            <button className="btn" type="submit">Guardar deuda</button>
          </form>
          <p className="muted" style={{fontSize:12,marginTop:10}}>La tasa es opcional. Si la ingresas, se calcula amortización e intereses. Usa formato decimal (25% = 0.25).</p>
        </div>

        <div className="card">
          <h2 style={{margin:'0 0 12px',fontSize:18}}>Registrar pago de deuda</h2>
          <form onSubmit={payDebt} className="stack" style={{gap:12}}>
            <div><label className="label">Deuda</label><select className="input" value={pay.debtId} onChange={e=>setP('debtId',e.target.value)} required><option value="">Selecciona</option>{debts.filter(d=>d.status==='ACTIVE').map(d=><option key={d.id} value={d.id}>{d.name} (saldo {fmt(d.currentBalance,currency)})</option>)}</select></div>
            <div className="form-grid">
              <div><label className="label">Monto</label><input className="input" type="number" step="0.01" value={pay.amount} onChange={e=>setP('amount',e.target.value)} required /></div>
              <div><label className="label">Fecha</label><input className="input" type="date" value={pay.paidAt} onChange={e=>setP('paidAt',e.target.value)} required /></div>
            </div>
            <div><label className="label">Pagar desde cuenta (opcional, recomendado)</label><select className="input" value={pay.accountId} onChange={e=>setP('accountId',e.target.value)}><option value="">No descontar de cuenta (solo registrar)</option>{accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
            <div><label className="label">Nota</label><input className="input" value={pay.description} onChange={e=>setP('description',e.target.value)} placeholder="Opcional" /></div>
            <button className="btn" type="submit">Registrar pago</button>
          </form>
        </div>
      </div>

      <div className="card">
        <h2 style={{margin:'0 0 12px',fontSize:18}}>Tus deudas</h2>
        {debts.length===0 ? <div className="empty">No tienes deudas registradas.</div> : (
          <div className="table-wrap"><table><thead><tr><th>Nombre</th><th>Saldo actual</th><th>Cuota</th><th>Tasa</th><th>Frecuencia</th><th>Próximo pago</th><th>Estado</th><th></th></tr></thead><tbody>
            {debts.map(d=> (
              <tr key={d.id}>
                <td style={{fontWeight:600}}>{d.name}</td>
                <td>{fmt(d.currentBalance,currency)}</td>
                <td>{fmt(d.installmentAmount,currency)}</td>
                <td>{d.interestRate ? ((Number(d.interestRate)*100).toFixed(4) + '% ' + (d.rateType||'')) : 'Sin interés'}</td>
                <td>{d.paymentFrequency==='WEEKLY'?'Semanal':d.paymentFrequency==='BIWEEKLY'?'Quincenal':'Mensual'}</td>
                <td>{d.nextDueDate||'-'}</td>
                <td><span className={'pill ' + (d.status==='PAID'?'green':d.status==='ACTIVE'?'amber':'gray')}>{d.status}</span></td>
                <td><button className="btn secondary sm" onClick={()=>viewSchedule(d.id)}>Ver amortización</button></td>
              </tr>
            ))}
          </tbody></table></div>
        )}
      </div>

      {schedule && (
        <div className="card">
          <div className="row" style={{justifyContent:'space-between', marginBottom:12}}>
            <h2 style={{margin:0,fontSize:18}}>Amortización proyectada</h2>
            <button className="btn secondary sm" onClick={()=>{setSchedule(null); setScheduleDebt(null);}}>Cerrar</button>
          </div>
          {schedule.error ? (
            <div className="alert warn">{schedule.message || schedule.error}</div>
          ) : (
            <>
              <div className="row" style={{gap:16, marginBottom:12, flexWrap:'wrap'}}>
                <span className="pill gray">Cuotas: {schedule.periods}</span>
                <span className="pill gray">Interés total: {fmt(schedule.totalInterest,currency)}</span>
                <span className="pill gray">Total a pagar: {fmt(schedule.totalPaid,currency)}</span>
              </div>
              <div className="table-wrap" style={{maxHeight:360, overflow:'auto'}}>
                <table><thead><tr><th>#</th><th>Cuota</th><th>Interés</th><th>Capital</th><th>Saldo</th></tr></thead><tbody>
                  {schedule.rows.map((r:any)=>(<tr key={r.period}><td>{r.period}</td><td>{fmt(r.payment,currency)}</td><td>{fmt(r.interest,currency)}</td><td>{fmt(r.principal,currency)}</td><td>{fmt(r.balance,currency)}</td></tr>))}
                </tbody></table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}