import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email().toLowerCase(),
  password: z.string().min(8).max(100),
  currency: z.string().length(3).default('COP'),
  timezone: z.string().min(2).default('America/Bogota'),
  incomeFrequency: z.enum(['WEEKLY','BIWEEKLY','MONTHLY']).default('MONTHLY'),
});

export const loginSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(1),
});

export const incomeSettingsSchema = z.object({
  incomeFrequency: z.enum(['WEEKLY','BIWEEKLY','MONTHLY']),
  biweeklyMode: z.enum(['CALENDAR_DAYS','EVERY_14_DAYS']).nullable().optional(),
  anchorDay1: z.number().int().min(1).max(31),
  anchorDay2: z.number().int().min(1).max(31).nullable().optional(),
  anchorStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  baseIncomeAmount: z.union([z.number(), z.string()]).nullable().optional(),
  currency: z.string().length(3).optional(),
  timezone: z.string().min(2).optional(),
}).superRefine((v, ctx) => {
  if (v.incomeFrequency === 'WEEKLY' && (v.anchorDay1 < 1 || v.anchorDay1 > 7)) {
    ctx.addIssue({ code: 'custom', message: 'Para frecuencia semanal, anchorDay1 debe ser 1 (Lun) a 7 (Dom)', path: ['anchorDay1'] });
  }
  if (v.incomeFrequency === 'BIWEEKLY') {
    const mode = v.biweeklyMode || 'CALENDAR_DAYS';
    if (mode === 'CALENDAR_DAYS' && (v.anchorDay2 == null)) {
      ctx.addIssue({ code: 'custom', message: 'Para quincena por calendario se requiere anchorDay2', path: ['anchorDay2'] });
    }
    if (mode === 'EVERY_14_DAYS' && !v.anchorStartDate) {
      ctx.addIssue({ code: 'custom', message: 'Para quincena cada 14 días se requiere anchorStartDate', path: ['anchorStartDate'] });
    }
  }
});

export const accountSchema = z.object({
  name: z.string().min(1).max(80),
  type: z.enum(['CASH','BANK','WALLET','OTHER']),
  openingBalance: z.union([z.number(), z.string()]).optional().default(0),
  isActive: z.boolean().optional(),
});

export const categorySchema = z.object({
  name: z.string().min(1).max(80),
  kind: z.enum(['INCOME','EXPENSE']),
  isFixed: z.boolean().optional().default(false),
  color: z.string().max(16).nullable().optional(),
  icon: z.string().max(40).nullable().optional(),
});

export const budgetSchema = z.object({
  categoryId: z.string().min(1),
  periodFrequency: z.enum(['WEEKLY','BIWEEKLY','MONTHLY']),
  limitAmount: z.union([z.number(), z.string()]),
  isActive: z.boolean().optional().default(true),
});

export const transactionSchema = z.object({
  accountId: z.string().min(1),
  categoryId: z.string().min(1).nullable().optional(),
  type: z.enum(['INCOME','EXPENSE','DEBT_PAYMENT','CARD_PAYMENT']),
  amount: z.union([z.number(), z.string()]),
  occurredAt: z.string().min(1), // ISO datetime or YYYY-MM-DD
  status: z.enum(['PENDING','CONFIRMED']).optional().default('CONFIRMED'),
  description: z.string().max(200).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
  relatedDebtId: z.string().nullable().optional(),
  relatedCardId: z.string().nullable().optional(),
});

export const transferSchema = z.object({
  fromAccountId: z.string().min(1),
  toAccountId: z.string().min(1),
  amount: z.union([z.number(), z.string()]),
  occurredAt: z.string().min(1),
  description: z.string().max(200).nullable().optional(),
  status: z.enum(['PENDING','CONFIRMED']).optional().default('CONFIRMED'),
});

export const debtSchema = z.object({
  name: z.string().min(1).max(100),
  principalAmount: z.union([z.number(), z.string()]),
  currentBalance: z.union([z.number(), z.string()]).optional(),
  interestRate: z.union([z.number(), z.string()]).nullable().optional(),
  rateType: z.enum(['EA','MV','NOMINAL_ANNUAL','PERIODIC']).nullable().optional(),
  paymentFrequency: z.enum(['WEEKLY','BIWEEKLY','MONTHLY']),
  installmentAmount: z.union([z.number(), z.string()]),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  nextDueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  termMonths: z.number().int().positive().nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
});

export const debtPaymentSchema = z.object({
  amount: z.union([z.number(), z.string()]),
  paidAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  accountId: z.string().nullable().optional(), // if paid from an account
  description: z.string().max(200).nullable().optional(),
});

export const creditCardSchema = z.object({
  name: z.string().min(1).max(100),
  creditLimit: z.union([z.number(), z.string()]),
  currentBalance: z.union([z.number(), z.string()]).optional().default(0),
  interestRate: z.union([z.number(), z.string()]).nullable().optional(),
  rateType: z.enum(['EA','MV','NOMINAL_ANNUAL','PERIODIC']).nullable().optional(),
  cutoffDay: z.number().int().min(1).max(31),
  dueDay: z.number().int().min(1).max(31),
  minPaymentType: z.enum(['PERCENT_OF_BALANCE','FIXED','MIN_AMOUNT_PLUS_INTEREST']).default('PERCENT_OF_BALANCE'),
  minPaymentValue: z.union([z.number(), z.string()]).default(5),
});

export const cardMovementSchema = z.object({
  type: z.enum(['PURCHASE','PAYMENT','FEE','INTEREST','ADJUSTMENT']),
  amount: z.union([z.number(), z.string()]),
  occurredAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().max(200).nullable().optional(),
  accountId: z.string().nullable().optional(), // for payments from account
  categoryId: z.string().nullable().optional(), // for purchase expense categorization
});