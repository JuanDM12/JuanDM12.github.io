'use client';
import { useEffect, useState } from 'react';

type Account = { id:string; name:string; type:string; currentBalance:string; openingBalance:string; isActive:boolean };
type Category = { id:string; name:string; kind:'INCOME'|'EXPENSE'; isFixed:boolean };
type Budget = { id:string; categoryId:string; periodFrequency:string; limitAmount:string; category:{name:string; kind:string} };

function fmt(n:string, currency:string){ const v=Number(n); try{return new Intl.NumberFormat('es-CO',{style:'currency',currency,maximumFractionDigits:2}).format(v);}catch{return currency + ' ' + v.toFixed(2);} }

export default function AccountsClient({ currency, defaultFrequency }: { currency: string; defaultFrequency: string }) {
  const [accounts,setAccounts]=useState<Account[]>([]);
  const [categories,setCategories]=useState<Category[]>([]);
  const [budgets,setBudgets]=useState<Budget[]>([]);
  const [msg,setMsg]=useState<string|null>(null); const [err,setErr]=useState<string|null>(null);
  const [accForm,setAccForm]=useState({name:'',type:'BANK',openingBalance:'0'});
  const [catForm,setCatForm]=useState({name:'',kind:'EXPENSE',isFixed:false});
  const [budForm,setBudForm]=useState({categoryId:'',periodFrequency:defaultFrequency,limitAmount:''});

  async function load(){
    const [a,c,b]=await Promise.all([fetch('/api/accounts').then(r=>r.json()), fetch('/api/categories').then(r=>r.json()), fetch('/api/budgets').then(r=>r.json())]);
    if(a.accounts) setAccounts(a.accounts);
    if(c.categories) setCategories(c.categories);
    if(b.budgets) setBudgets(b.budgets);
  }
  useEffect(()=>{ load(); },[]);

  async function createAccount(e:React.FormEvent){ e.preventDefault(); setErr(null); setMsg(null);
    const res=await fetch('/api/accounts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...accForm, openingBalance:Number(accForm.openingBalance||0)})});
    const d=await res.json(); if(!res.ok){setErr(d?.error?.message||'Error');return;} setMsg('Cuenta creada.'); setAccForm({name:'',type:'BANK',openingBalance:'0'}); load(); }
  async function createCategory(e:React.FormEvent){ e.preventDefault(); setErr(null); setMsg(null);
    const res=await fetch('/api/categories',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(catForm)});
    const d=await res.json(); if(!res.ok){setErr(d?.error?.message||'Error');return;} setMsg('Categoría creada.'); setCatForm({name:'',kind:'EXPENSE',isFixed:false}); load(); }
  async function createBudget(e:React.FormEvent){ e.preventDefault(); setErr(null); setMsg(null);
    const res=await fetch('/api/budgets',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...budForm, limitAmount:Number(budForm.limitAmount)})});
    const d=await res.json(); if(!res.ok){setErr(d?.error?.message||'Error');return;} setMsg('Presupuesto guardado.'); setBudForm(f=>({...f,limitAmount:''})); load(); }

  const expenseCats = categories.filter(c=>c.kind==='EXPENSE');

  return (
    <div className="stack" style={{paddingTop:8}}>
      <div className="page-header"><div><h1>Cuentas y categorías</h1><p>Configura tus cuentas, categorías y presupuestos por periodo.</p></div></div>
      {err && <div className="alert error">{err}</div>}
      {msg && <div className="alert success">{msg}</div>}

      <div className="grid grid-2">
        <div className="card">
          <h2 style={{margin:'0 0 12px',fontSize:18}}>Nueva cuenta</h2>
          <form onSubmit={createAccount} className="stack" style={{gap:12}}>
            <div><label className="label">Nombre</label><input className="input" value={accForm.name} onChange={e=>setAccForm({...accForm,name:e.target.value})} required placeholder="Ej: Nequi, Bancolombia, Efectivo" /></div>
            <div className="form-grid">
              <div><label className="label">Tipo</label><select className="input" value={accForm.type} onChange={e=>setAccForm({...accForm,type:e.target.value})}><option value="BANK">Banco</option><option value="CASH">Efectivo</option><option value="WALLET">Billetera digital</option><option value="OTHER">Otro</option></select></div>
              <div><label className="label">Saldo inicial</label><input className="input" type="number" step="0.01" value={accForm.openingBalance} onChange={e=>setAccForm({...accForm,openingBalance:e.target.value})} /></div>
            </div>
            <button className="btn" type="submit">Crear cuenta</button>
          </form>
          <div style={{marginTop:16}}>
            <h3 style={{fontSize:15, margin:'0 0 8px'}}>Tus cuentas</h3>
            {accounts.length===0 ? <div className="empty">Sin cuentas aún.</div> : (
              <div className="table-wrap"><table><thead><tr><th>Nombre</th><th>Tipo</th><th>Saldo actual</th></tr></thead><tbody>
                {accounts.map(a=>(<tr key={a.id}><td style={{fontWeight:600}}>{a.name}</td><td>{a.type}</td><td style={{fontWeight:700}}>{fmt(a.currentBalance,currency)}</td></tr>))}
              </tbody></table></div>
            )}
          </div>
        </div>

        <div className="card">
          <h2 style={{margin:'0 0 12px',fontSize:18}}>Nueva categoría</h2>
          <form onSubmit={createCategory} className="stack" style={{gap:12}}>
            <div><label className="label">Nombre</label><input className="input" value={catForm.name} onChange={e=>setCatForm({...catForm,name:e.target.value})} required placeholder="Ej: Comida, Arriendo, Salario" /></div>
            <div className="form-grid">
              <div><label className="label">Tipo</label><select className="input" value={catForm.kind} onChange={e=>setCatForm({...catForm,kind:e.target.value as any})}><option value="EXPENSE">Gasto</option><option value="INCOME">Ingreso</option></select></div>
              <div style={{display:'flex',alignItems:'flex-end',paddingBottom:10}}><label style={{display:'flex',gap:8,alignItems:'center',fontSize:14}}><input type="checkbox" checked={catForm.isFixed} onChange={e=>setCatForm({...catForm,isFixed:e.target.checked})} /> Gasto fijo</label></div>
            </div>
            <button className="btn" type="submit">Crear categoría</button>
          </form>
          <div style={{marginTop:16}}>
            <h3 style={{fontSize:15, margin:'0 0 8px'}}>Categorías</h3>
            {categories.length===0 ? <div className="empty">Sin categorías aún.</div> : (
              <div className="table-wrap"><table><thead><tr><th>Nombre</th><th>Tipo</th><th>Fijo</th></tr></thead><tbody>
                {categories.map(c=>(<tr key={c.id}><td>{c.name}</td><td><span className={'pill ' + (c.kind==='INCOME'?'green':'red')}>{c.kind==='INCOME'?'Ingreso':'Gasto'}</span></td><td>{c.isFixed?'Sí':'No'}</td></tr>))}
              </tbody></table></div>
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <h2 style={{margin:'0 0 12px',fontSize:18}}>Presupuesto por categoría</h2>
        <p className="muted" style={{marginTop:0,fontSize:14}}>Define cuánto planeas gastar por categoría en cada periodo ({defaultFrequency==='WEEKLY'?'semanal':defaultFrequency==='BIWEEKLY'?'quincenal':'mensual'}).</p>
        <form onSubmit={createBudget} className="row" style={{alignItems:'flex-end', marginBottom:16}}>
          <div style={{flex:2,minWidth:180}}><label className="label">Categoría (gasto)</label><select className="input" value={budForm.categoryId} onChange={e=>setBudForm({...budForm,categoryId:e.target.value})} required><option value="">Selecciona</option>{expenseCats.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div style={{flex:1,minWidth:140}}><label className="label">Frecuencia</label><select className="input" value={budForm.periodFrequency} onChange={e=>setBudForm({...budForm,periodFrequency:e.target.value})}><option value="WEEKLY">Semanal</option><option value="BIWEEKLY">Quincenal</option><option value="MONTHLY">Mensual</option></select></div>
          <div style={{flex:1,minWidth:140}}><label className="label">Límite</label><input className="input" type="number" step="0.01" min="0" value={budForm.limitAmount} onChange={e=>setBudForm({...budForm,limitAmount:e.target.value})} required /></div>
          <button className="btn" type="submit">Guardar</button>
        </form>
        {budgets.length===0 ? <div className="empty">Sin presupuestos.</div> : (
          <div className="table-wrap"><table><thead><tr><th>Categoría</th><th>Frecuencia</th><th>Límite</th></tr></thead><tbody>
            {budgets.map(b=>(<tr key={b.id}><td>{b.category?.name}</td><td>{b.periodFrequency==='WEEKLY'?'Semanal':b.periodFrequency==='BIWEEKLY'?'Quincenal':'Mensual'}</td><td style={{fontWeight:700}}>{fmt(b.limitAmount,currency)}</td></tr>))}
          </tbody></table></div>
        )}
      </div>
    </div>
  );
}