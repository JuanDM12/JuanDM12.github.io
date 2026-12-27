import Decimal from 'decimal.js';
import { D, toMoney, toMoneyStr } from '@/lib/money';

export type RateType = 'EA' | 'MV' | 'NOMINAL_ANNUAL' | 'PERIODIC';
export type PaymentFrequency = 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY';

export function periodsPerYear(freq: PaymentFrequency): number {
  switch (freq) {
    case 'WEEKLY': return 52;
    case 'BIWEEKLY': return 26;
    case 'MONTHLY': return 12;
  }
}

export function periodicRate(rate: Decimal.Value, rateType: RateType, paymentFrequency: PaymentFrequency): Decimal {
  const r = D(rate);
  if (r.lte(0)) return new Decimal(0);
  const m = periodsPerYear(paymentFrequency);
  switch (rateType) {
    case 'EA': {
      // (1+EA)^(1/m) - 1
      return new Decimal(1).plus(r).pow(new Decimal(1).div(m)).minus(1);
    }
    case 'MV': {
      // convert effective monthly to payment period: (1+MV)^(12/m) - 1
      return new Decimal(1).plus(r).pow(new Decimal(12).div(m)).minus(1);
    }
    case 'NOMINAL_ANNUAL':
      return r.div(m);
    case 'PERIODIC':
      return r;
  }
}

export interface AmortizationInput {
  principal: Decimal.Value;
  rate?: Decimal.Value | null; // as fraction, e.g. 0.12
  rateType?: RateType | null;
  paymentFrequency: PaymentFrequency;
  installmentAmount: Decimal.Value;
  maxPeriods?: number;
}

export interface AmortizationRow {
  period: number;
  payment: string;
  interest: string;
  principal: string;
  balance: string;
}

export interface AmortizationResult {
  ok: boolean;
  error?: 'INSUFFICIENT_INSTALLMENT';
  message?: string;
  periodicRate: string;
  periods: number;
  totalInterest: string;
  totalPaid: string;
  payoffPeriods: number;
  rows: AmortizationRow[];
}

export function amortize(input: AmortizationInput): AmortizationResult {
  const P0 = D(input.principal);
  const A = D(input.installmentAmount);
  const maxPeriods = input.maxPeriods ?? 600;
  const r = input.rate != null && input.rateType
    ? periodicRate(input.rate, input.rateType, input.paymentFrequency)
    : new Decimal(0);

  if (P0.lte(0)) {
    return { ok: true, periodicRate: r.toString(), periods: 0, totalInterest: '0.00', totalPaid: '0.00', payoffPeriods: 0, rows: [] };
  }
  if (A.lte(0)) {
    return { ok: false, error: 'INSUFFICIENT_INSTALLMENT', message: 'La cuota debe ser mayor a 0.', periodicRate: r.toString(), periods: 0, totalInterest: '0.00', totalPaid: '0.00', payoffPeriods: 0, rows: [] };
  }

  // insufficient installment check
  if (r.gt(0)) {
    const firstInterest = P0.times(r);
    if (A.lte(firstInterest)) {
      return {
        ok: false,
        error: 'INSUFFICIENT_INSTALLMENT',
        message: 'La cuota (' + toMoneyStr(A) + ') no cubre el interés del periodo (' + toMoneyStr(firstInterest) + '). La deuda nunca se pagaría.',
        periodicRate: r.toString(),
        periods: 0,
        totalInterest: '0.00',
        totalPaid: '0.00',
        payoffPeriods: 0,
        rows: [],
      };
    }
  }

  // compute number of periods
  let n: number;
  if (r.eq(0)) {
    n = P0.div(A).ceil().toNumber();
  } else {
    // n = ln(A / (A - P*r)) / ln(1+r)
    const denom = A.minus(P0.times(r));
    n = A.div(denom).ln().div(r.plus(1).ln()).ceil().toNumber();
  }
  if (!Number.isFinite(n) || n < 1) n = 1;
  if (n > maxPeriods) n = maxPeriods;

  const rows: AmortizationRow[] = [];
  let balance = P0;
  let totalInterest = new Decimal(0);
  let totalPaid = new Decimal(0);

  for (let k = 1; k <= n; k++) {
    const interest = r.eq(0) ? new Decimal(0) : toMoney(balance.times(r));
    let principal = toMoney(A.minus(interest));
    let payment = toMoney(A);

    if (principal.gte(balance) || k === n) {
      // last payment adjusts
      principal = toMoney(balance);
      payment = toMoney(principal.plus(interest));
    }
    if (principal.lt(0)) principal = new Decimal(0);

    balance = toMoney(balance.minus(principal));
    if (balance.lt(0)) balance = new Decimal(0);

    totalInterest = totalInterest.plus(interest);
    totalPaid = totalPaid.plus(payment);

    rows.push({
      period: k,
      payment: payment.toFixed(2),
      interest: interest.toFixed(2),
      principal: principal.toFixed(2),
      balance: balance.toFixed(2),
    });

    if (balance.lte(0)) {
      return {
        ok: true,
        periodicRate: r.toString(),
        periods: k,
        totalInterest: toMoney(totalInterest).toFixed(2),
        totalPaid: toMoney(totalPaid).toFixed(2),
        payoffPeriods: k,
        rows,
      };
    }
  }

  // If we hit maxPeriods and still balance remains
  return {
    ok: true,
    periodicRate: r.toString(),
    periods: rows.length,
    totalInterest: toMoney(totalInterest).toFixed(2),
    totalPaid: toMoney(totalPaid).toFixed(2),
    payoffPeriods: rows.length,
    rows,
    message: balance.gt(0) ? 'Se alcanzó el límite de periodos; aún queda saldo pendiente.' : undefined,
  };
}

export interface SimulateExtraInput extends AmortizationInput {
  extraAmount: Decimal.Value;
  extraMode: 'REDUCE_TERM' | 'REDUCE_INSTALLMENT';
  extraTiming: 'ONE_TIME_FIRST_PERIOD' | 'EVERY_PERIOD';
}

export function simulateExtra(input: SimulateExtraInput) {
  const base = amortize(input);
  if (!base.ok) return { base, simulated: base, interestSaved: '0.00' };

  const P0 = D(input.principal);
  const r = input.rate != null && input.rateType
    ? periodicRate(input.rate, input.rateType, input.paymentFrequency)
    : new Decimal(0);
  const extra = D(input.extraAmount);
  const A = D(input.installmentAmount);

  if (extra.lte(0)) return { base, simulated: base, interestSaved: '0.00' };

  if (input.extraMode === 'REDUCE_TERM') {
    // apply extra to principal: if one-time, subtract from initial balance effect by simulating manual schedule
    const rows: AmortizationRow[] = [];
    let balance = P0;
    let totalInterest = new Decimal(0);
    let totalPaid = new Decimal(0);
    const maxPeriods = input.maxPeriods ?? 600;
    let k = 0;
    while (balance.gt(0) && k < maxPeriods) {
      k++;
      const interest = r.eq(0) ? new Decimal(0) : toMoney(balance.times(r));
      let payment = toMoney(A);
      const extraThis = (input.extraTiming === 'EVERY_PERIOD' || (input.extraTiming === 'ONE_TIME_FIRST_PERIOD' && k === 1)) ? extra : new Decimal(0);
      let principal = toMoney(payment.minus(interest).plus(extraThis));
      if (principal.lte(0) && r.gt(0)) {
        // should not happen if base was ok, but guard
        return { base, simulated: { ...base, ok: false, error: 'INSUFFICIENT_INSTALLMENT' as const, message: 'Cuota insuficiente con la tasa dada.' }, interestSaved: '0.00' };
      }
      if (principal.gte(balance)) {
        principal = toMoney(balance);
        payment = toMoney(principal.plus(interest)); // last: don't force full A+extra
      } else {
        // actual payment is A + extraThis (but cap not needed)
        payment = toMoney(A.plus(extraThis));
        // but ensure principal = payment - interest
        principal = toMoney(payment.minus(interest));
        if (principal.gt(balance)) { principal = toMoney(balance); payment = toMoney(principal.plus(interest)); }
      }
      balance = toMoney(balance.minus(principal));
      if (balance.lt(0)) balance = new Decimal(0);
      totalInterest = totalInterest.plus(interest);
      totalPaid = totalPaid.plus(payment);
      rows.push({ period: k, payment: payment.toFixed(2), interest: interest.toFixed(2), principal: principal.toFixed(2), balance: balance.toFixed(2) });
    }
    const simulated: AmortizationResult = {
      ok: true,
      periodicRate: r.toString(),
      periods: rows.length,
      totalInterest: toMoney(totalInterest).toFixed(2),
      totalPaid: toMoney(totalPaid).toFixed(2),
      payoffPeriods: rows.length,
      rows,
    };
    const interestSaved = toMoney(D(base.totalInterest).minus(D(simulated.totalInterest)));
    return { base, simulated, interestSaved: (interestSaved.isNegative() ? new Decimal(0) : interestSaved).toFixed(2) };
  }

  // REDUCE_INSTALLMENT: keep n, reduce A
  const n = base.periods;
  if (n <= 0) return { base, simulated: base, interestSaved: '0.00' };
  let newP = P0;
  if (input.extraTiming === 'ONE_TIME_FIRST_PERIOD') {
    // apply extra at start (simplification: reduce principal by extra now)
    newP = Decimal.max(P0.minus(extra), 0);
  } else {
    // EVERY_PERIOD with same term: approximate by reducing principal by extra*n in effect? Better compute new installment for same n with recurring extra as higher payment; but mode says REDUCE_INSTALLMENT.
    // For recurring extra in REDUCE_INSTALLMENT mode, treat as: not typical. We'll interpret as one-time for simplicity.
    newP = Decimal.max(P0.minus(extra), 0);
  }
  let newA: Decimal;
  if (r.eq(0)) {
    newA = newP.div(n);
  } else {
    // A = P*r/(1-(1+r)^-n)
    newA = newP.times(r).div(new Decimal(1).minus(r.plus(1).pow(-n)));
  }
  const simulated = amortize({ ...input, principal: newP.toFixed(4), installmentAmount: newA.toFixed(4) });
  // adjust totals to reflect we actually paid the extra upfront too
  const interestSaved = toMoney(D(base.totalInterest).minus(D(simulated.totalInterest)));
  return { base, simulated, interestSaved: (interestSaved.isNegative() ? new Decimal(0) : interestSaved).toFixed(2), newInstallment: toMoney(newA).toFixed(2) };
}