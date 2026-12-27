import { requireCurrentUser } from '@/lib/session';
import { getDashboardSummary } from '@/lib/dashboard';
import { formatMoney } from '@/lib/money';
import Link from 'next/link';

function money(v: string, currency: string) {
  return formatMoney(v, currency);
}

function badgeForType(type: string) {
  const map: Record<string, string> = { INCOME: 'green', EXPENSE: 'red', DEBT_PAYMENT: 'amber', CARD_PAYMENT: 'amber', TRANSFER_IN: 'gray', TRANSFER_OUT: 'gray' };
  return map[type] || 'gray';
}

function typeLabel(type: string) {
  const map: Record<string, string> = { INCOME: 'Ingreso', EXPENSE: 'Gasto', DEBT_PAYMENT: 'Pago deuda', CARD_PAYMENT: 'Pago tarjeta', TRANSFER_IN: 'Transferencia (entrada)', TRANSFER_OUT: 'Transferencia (salida)' };
  return map[type] || type;
}

export default async function DashboardPage() {
  const user = await requireCurrentUser();
  const data = await getDashboardSummary(user.id);
  const c = data.user.currency;

  const net = Number(data.totals.netSavings);
  const savingsRate = data.totals.savingsRate;

  return (
    <div className="stack" style={{ paddingTop: 8 }}>
      <div className="page-header">
        <div>
          <h1>Panel</h1>
          <p>Periodo actual: <strong>{data.period.label}</strong> ({data.user.incomeFrequency === 'WEEKLY' ? 'semanal' : data.user.incomeFrequency === 'BIWEEKLY' ? 'quincenal' : 'mensual'})</p>
        </div>
        <div className="row">
          <Link href="/transactions" className="btn">+ Registrar movimiento</Link>
        </div>
      </div>

      <div className="grid grid-4">
        <div className="card stat">
          <div className="k">Saldo líquido total</div>
          <div className="v">{money(data.totals.totalLiquidBalance, c)}</div>
          <div className="s">Suma de tus cuentas activas</div>
        </div>
        <div className="card stat">
          <div className="k">Ingresos del periodo</div>
          <div className="v" style={{ color: '#166534' }}>{money(data.totals.income, c)}</div>
          <div className="s">Anterior: {money(data.previousTotals.income, c)}</div>
        </div>
        <div className="card stat">
          <div className="k">Salidas del periodo</div>
          <div className="v" style={{ color: '#b91c1c' }}>{money(data.totals.cashOut, c)}</div>
          <div className="s">Gastos + pagos deuda/tarjeta</div>
        </div>
        <div className="card stat">
          <div className="k">Ahorro neto</div>
          <div className="v" style={{ color: net >= 0 ? '#166534' : '#b91c1c' }}>{money(data.totals.netSavings, c)}</div>
          <div className="s">Tasa de ahorro: {savingsRate != null ? (savingsRate + '%') : 'N/A'}</div>
        </div>
      </div>

      <div className="grid grid-3">
        <div className="card stat">
          <div className="k">Promedio diario de salida</div>
          <div className="v" style={{ fontSize: 22 }}>{money(data.totals.avgDailyExpense, c)}</div>
          <div className="s">{data.totals.daysElapsed} días transcurridos de {data.totals.daysInPeriod}</div>
        </div>
        <div className="card stat">
          <div className="k">Proyección de gasto al cierre</div>
          <div className="v" style={{ fontSize: 22 }}>{money(data.totals.projectedEndExpense, c)}</div>
          <div className="s">Si mantienes el ritmo actual</div>
        </div>
        <div className="card stat">
          <div className="k">Runway (días de margen)</div>
          <div className="v" style={{ fontSize: 22 }}>{data.totals.runwayDays != null ? (data.totals.runwayDays + ' días') : 'N/A'}</div>
          <div className="s">Con tu saldo líquido al ritmo actual</div>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: 18 }}>Movimientos recientes (hasta hoy)</h2>
            <Link href="/transactions" className="btn secondary sm">Ver todos</Link>
          </div>
          {data.recentTransactions.length === 0 ? (
            <div className="empty">Aún no hay movimientos.</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Fecha</th><th>Tipo</th><th>Descripción</th><th>Categoría</th><th>Cuenta</th><th className="right">Monto</th></tr></thead>
                <tbody>
                  {data.recentTransactions.map(t => (
                    <tr key={t.id}>
                      <td>{t.occurredLocalDate}</td>
                      <td><span className={'pill ' + badgeForType(t.type)}>{typeLabel(t.type)}</span></td>
                      <td>{t.description || '-'}</td>
                      <td>{t.categoryName || '-'}</td>
                      <td>{t.accountName}</td>
                      <td className="right mono" style={{ fontWeight: 700 }}>{t.type === 'INCOME' || t.type === 'TRANSFER_IN' ? '+' : '-'}{money(t.amount, c)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div style={{ marginTop: 18 }}>
            <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>Movimientos futuros / pendientes</h3>
              <span className="muted small">No afectan saldos hasta su fecha</span>
            </div>
            {data.plannedIncome && (
              <div className="alert warn" style={{ marginBottom: 10 }}>
                <strong>Ingreso configurado (planificado):</strong> {data.plannedIncome.amount ? money(data.plannedIncome.amount, c) : 'monto no definido'} esperado el {data.plannedIncome.date}.
                <span className="muted"> Esto viene de Ajustes; para que impacte saldos/indicadores, regístralo como ingreso cuando corresponda (puedes registrarlo con fecha futura y quedará pendiente).</span>
              </div>
            )}
            {data.upcomingTransactions.length === 0 ? (
              <div className="empty" style={{ padding: 14 }}>No hay movimientos futuros registrados. Registra un ingreso/gasto con fecha futura para verlo aquí (quedará pendiente).</div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Fecha</th><th>Tipo</th><th>Descripción</th><th className="right">Monto</th><th>Estado</th></tr></thead>
                  <tbody>
                    {data.upcomingTransactions.map(t => (
                      <tr key={t.id}>
                        <td>{t.occurredLocalDate}</td>
                        <td><span className={'pill ' + badgeForType(t.type)}>{typeLabel(t.type)}</span></td>
                        <td>{t.description || t.categoryName || '-'}</td>
                        <td className="right mono" style={{ fontWeight: 700 }}>{t.type === 'INCOME' || t.type === 'TRANSFER_IN' ? '+' : '-'}{money(t.amount, c)}</td>
                        <td><span className="pill amber">Pendiente</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>Deudas activas</h2>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Deuda</th><th>Saldo actual</th><th>Cuota</th><th>Próximo pago</th></tr></thead>
              <tbody>
                {data.upcomingDebts.map(d => (
                  <tr key={d.id}><td style={{ fontWeight: 600 }}>{d.name}</td><td>{money(d.currentBalance, c)}</td><td>{money(d.installmentAmount, c)}</td><td>{d.nextDueDate || '-'}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}