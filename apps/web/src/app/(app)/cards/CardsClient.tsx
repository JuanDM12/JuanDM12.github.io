'use client';
import { useEffect, useState } from 'react';

type Card = { id:string; name:string; creditLimit:string; currentBalance:string; interestRate:string|null; rateType:string|null; cutoffDay:number; dueDay:number; minPaymentType:string; minPaymentValue:string; status:string };

function fmt(n:string, currency:string){ const v=Number(n); try{return new Intl.NumberFormat('es-CO',{style:'currency',currency,maximumFractionDigits:2}).format(v);}catch{return currency + ' ' + v.toFixed(2);} }

export default function CardsClient({ currency, accounts, categories }: { currency:string; accounts:{id:string;name:string}[]; categories:{id:string;name:string;kind:string}[] }) {
  const [cards,setCards]=useState<Card[]>([]);
  const [form,setForm]=useState({name:'',creditLimit:'',currentBalance:'0',interestRate:'',rateType:'MV',cutoffDay:'1',dueDay:'15',minPaymentType:'PERCENT_OF_BALANCE',minPaymentValue:'5'});
  const [mov,setMov]=useState({cardId:'', type:'PURCHASE', amount:'', occurredAt:new Date().toISOString().slice(0,10), description:'', accountId:'', categoryId:''});
  const [projection,setProjection]=useState<any>(null);
  const [msg,setMsg]=useState<string|null>(null); const [err,setErr]=useState<string|null>(null);
  const [loading,setLoading]=useState(false);

  async function load(){ const r=await fetch('/api/credit-cards'); const d=await r.json(); if(d.cards) setCards(d.cards); }
  useEffect(()=>{ load(); },[]);
  function setF(k:string,v:any){ setForm(f=>({...f,[k]:v})); }
  function setM(k:string,v:any){ setMov(f=>({...f,[k]:v})); }

  async function createCard(e:React.FormEvent){ e.preventDefault(); setErr(null); setMsg(null);
    const payload:any={...form, creditLimit:Number(form.creditLimit), currentBalance:Number(form.currentBalance||0), cutoffDay:Number(form.cutoffDay), dueDay:Number(form.dueDay), minPaymentValue:Number(form.minPaymentValue), interestRate: form.interestRate===''?null:Number(form.interestRate), rateType: form.interestRate===''?null:form.rateType };
    const res=await fetch('/api/credit-cards',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    const d=await res.json(); if(!res.ok){setErr(d?.error?.message||'Error');return;} setMsg('Tarjeta creada.'); setForm({name:'',creditLimit:'',currentBalance:'0',interestRate:'',rateType:'MV',cutoffDay:'1',dueDay:'15',minPaymentType:'PERCENT_OF_BALANCE',minPaymentValue:'5'}); load();
  }

  async function addMovement(e:React.FormEvent){ e.preventDefault(); setErr(null); setMsg(null); setLoading(true);
    try{
      if(!mov.cardId) throw new Error('Selecciona una tarjeta');
      const payload:any={ type: mov.type, amount:Number(mov.amount), occurredAt: mov.occurredAt, description: mov.description||null, accountId: mov.accountId||null, categoryId: mov.categoryId||null };
      const res=await fetch('/api/credit-cards/' + mov.cardId + '/movements',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const d=await res.json(); if(!res.ok) throw new Error(d?.error?.message||'Error');
      setMsg(mov.type==='PAYMENT' ? 'Pago registrado. Saldo de tarjeta y cuenta actualizados.' : 'Movimiento registrado. Cupo y presupuesto actualizados.');
      setMov(m=>({...m, amount:'', description:''})); load();
    }catch(e:any){ setErr(e.message); } finally{ setLoading(false); }
  }

  async function loadProjection(id:string){ setErr(null); setProjection(null);
    const r=await fetch('/api/credit-cards/' + id + '/projection'); const d=await r.json(); if(!r.ok){setErr(d?.error?.message||'Error'); return;} setProjection(d); }

  const expenseCats = categories.filter(c=>c.kind==='EXPENSE');

  return (
    <div className="stack" style={{paddingTop:8}}>
      <div className="page-header"><div><h1>Tarjetas de crédito</h1><p>Administra cupos, compras, pagos, tasas y proyección de intereses.</p></div></div>
      {err && <div className="alert error">{err}</div>}
      {msg && <div className="alert success">{msg}</div>}

      <div className="grid grid-2">
        <div className="card">
          <h2 style={{margin:'0 0 12px',fontSize:18}}>Nueva tarjeta</h2>
          <form onSubmit={createCard} className="stack" style={{gap:12}}>
            <div><label className="label">Nombre</label><input className="input" value={form.name} onChange={e=>setF('name',e.target.value)} required placeholder="Ej: Visa Bancolombia" /></div>
            <div className="form-grid">
              <div><label className="label">Cupo total</label><input className="input" type="number" step="0.01" value={form.creditLimit} onChange={e=>setF('creditLimit',e.target.value)} required /></div>
              <div><label className="label">Saldo usado actual</label><input className="input" type="number" step="0.01" value={form.currentBalance} onChange={e=>setF('currentBalance',e.target.value)} /></div>
            </div>
            <div className="form-grid">
              <div><label className="label">Día de corte (1-31)</label><input className="input" type="number" min={1} max={31} value={form.cutoffDay} onChange={e=>setF('cutoffDay',e.target.value)} required /></div>
              <div><label className="label">Día de pago (1-31)</label><input className="input" type="number" min={1} max={31} value={form.dueDay} onChange={e=>setF('dueDay',e.target.value)} required /></div>
            </div>
            <div className="form-grid">
              <div><label className="label">Tasa (opcional, decimal)</label><input className="input" type="number" step="0.000001" value={form.interestRate} onChange={e=>setF('interestRate',e.target.value)} placeholder="Ej: 0.029 = 2.9%" /></div>
              <div><label className="label">Tipo tasa</label><select className="input" value={form.rateType} onChange={e=>setF('rateType',e.target.value)} disabled={!form.interestRate}><option value="MV">Mensual vencida (MV)</option><option value="EA">Efectiva anual (EA)</option><option value="NOMINAL_ANNUAL">Nominal anual</option></select></div>
            </div>
            <div className="form-grid">
              <div><label className="label">Tipo pago mínimo</label><select className="input" value={form.minPaymentType} onChange={e=>setF('minPaymentType',e.target.value)}><option value="PERCENT_OF_BALANCE">% del saldo</option><option value="FIXED">Valor fijo</option><option value="MIN_AMOUNT_PLUS_INTEREST">% + interés</option></select></div>
              <div><label className="label">Valor pago mínimo</label><input className="input" type="number" step="0.01" value={form.minPaymentValue} onChange={e=>setF('minPaymentValue',e.target.value)} placeholder="Ej: 5 = 5%" /></div>
            </div>
            <button className="btn" type="submit">Guardar tarjeta</button>
          </form>
        </div>

        <div className="card">
          <h2 style={{margin:'0 0 12px',fontSize:18}}>Registrar movimiento de tarjeta</h2>
          <form onSubmit={addMovement} className="stack" style={{gap:12}}>
            <div><label className="label">Tarjeta</label><select className="input" value={mov.cardId} onChange={e=>setM('cardId',e.target.value)} required><option value="">Selecciona</option>{cards.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            <div className="form-grid">
              <div><label className="label">Tipo</label><select className="input" value={mov.type} onChange={e=>setM('type',e.target.value)}><option value="PURCHASE">Compra</option><option value="PAYMENT">Pago a tarjeta</option><option value="FEE">Comisión / cargo</option><option value="INTEREST">Interés</option><option value="ADJUSTMENT">Ajuste</option></select></div>
              <div><label className="label">Monto</label><input className="input" type="number" step="0.01" value={mov.amount} onChange={e=>setM('amount',e.target.value)} required /></div>
            </div>
            <div className="form-grid">
              <div><label className="label">Fecha</label><input className="input" type="date" value={mov.occurredAt} onChange={e=>setM('occurredAt',e.target.value)} required /></div>
              <div><label className="label">Descripción</label><input className="input" value={mov.description} onChange={e=>setM('description',e.target.value)} placeholder="Opcional" /></div>
            </div>
            {mov.type === 'PAYMENT' && (
              <div>
                <label className="label">Pagar desde cuenta (recomendado)</label>
                <select className="input" value={mov.accountId} onChange={e=>setM('accountId',e.target.value)}>
                  <option value="">No descontar de cuenta</option>
                  {accounts.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
                <p className="muted" style={{fontSize:12,marginTop:6}}>Si eliges cuenta, se descuenta el saldo de la cuenta y baja la deuda de la tarjeta.</p>
              </div>
            )}
            {(mov.type === 'PURCHASE' || mov.type === 'FEE' || mov.type === 'INTEREST') && (
              <div>
                <label className="label">Categoría (para presupuesto/reportes)</label>
                <select className="input" value={mov.categoryId} onChange={e=>setM('categoryId',e.target.value)}>
                  <option value="">Sin categoría</option>
                  {expenseCats.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <p className="muted" style={{fontSize:12,marginTop:6}}>La compra afecta el cupo de la tarjeta y (si eliges categoría) tu presupuesto del periodo.</p>
              </div>
            )}
            <button className="btn" type="submit" disabled={loading}>{loading?'Guardando...':'Registrar movimiento'}</button>
          </form>
        </div>
      </div>

      <div className="card">
        <h2 style={{margin:'0 0 12px',fontSize:18}}>Tus tarjetas</h2>
        {cards.length===0 ? <div className="empty">No tienes tarjetas registradas.</div> : (
          <div className="table-wrap"><table><thead><tr><th>Tarjeta</th><th>Cupo</th><th>Usado</th><th>Disponible</th><th>Uso</th><th>Corte/Pago</th><th>Tasa</th><th></th></tr></thead><tbody>
            {cards.map(c=>{
              const limit=Number(c.creditLimit); const bal=Number(c.currentBalance); const avail=Math.max(0,limit-bal); const pct=limit>0?(bal/limit*100):0;
              return (
                <tr key={c.id}>
                  <td style={{fontWeight:600}}>{c.name}</td>
                  <td>{fmt(c.creditLimit,currency)}</td>
                  <td>{fmt(c.currentBalance,currency)}</td>
                  <td>{fmt(String(avail),currency)}</td>
                  <td><span className={'pill ' + (pct>=70?'red':pct>=30?'amber':'green')}>{pct.toFixed(1)}%</span></td>
                  <td>{c.cutoffDay} / {c.dueDay}</td>
                  <td>{c.interestRate ? ((Number(c.interestRate)*100).toFixed(4) + '% ' + (c.rateType||'')) : '-'}</td>
                  <td><button className="btn secondary sm" onClick={()=>loadProjection(c.id)}>Proyección</button></td>
                </tr>
              );
            })}
          </tbody></table></div>
        )}
      </div>

      {projection && (
        <div className="card">
          <div className="row" style={{justifyContent:'space-between', marginBottom:12}}>
            <h2 style={{margin:0,fontSize:18}}>Proyección de tarjeta</h2>
            <button className="btn secondary sm" onClick={()=>setProjection(null)}>Cerrar</button>
          </div>
          <div className="grid grid-4">
            <div className="stat"><div className="k">Saldo</div><div className="v" style={{fontSize:20}}>{fmt(projection.balance,currency)}</div></div>
            <div className="stat"><div className="k">Pago mínimo estimado</div><div className="v" style={{fontSize:20}}>{fmt(projection.minimumPayment,currency)}</div></div>
            <div className="stat"><div className="k">Interés mensual estimado</div><div className="v" style={{fontSize:20}}>{fmt(projection.estimatedMonthlyInterest,currency)}</div></div>
            <div className="stat"><div className="k">Uso de cupo</div><div className="v" style={{fontSize:20}}>{projection.utilizationPct}%</div></div>
          </div>
          <div className="alert warn" style={{marginTop:12}}>
            <strong>Si solo pagas el mínimo:</strong> {projection.payoffIfMinimumOnly.months} meses, interés total estimado {fmt(projection.payoffIfMinimumOnly.totalInterest,currency)}, total pagado {fmt(projection.payoffIfMinimumOnly.totalPaid,currency)}.
            {projection.payoffIfMinimumOnly.warning ? <div style={{marginTop:6}}>{projection.payoffIfMinimumOnly.warning}</div> : null}
          </div>
          <p className="muted" style={{fontSize:12,marginTop:10}}>Estimación basada en tasa configurada y sin nuevas compras. El cálculo real del banco puede variar (saldo promedio diario, comisiones, seguros).</p>
        </div>
      )}
    </div>
  );
}