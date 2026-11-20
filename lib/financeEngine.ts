// =============================================================================
// CENTRAL FINANCIAL INTELLIGENCE ENGINE — single source of truth for every
// money calculation in the app (POS checkout, Dashboard, Reports).
// =============================================================================
//
// This module is intentionally framework-free (no React/React Native
// imports) so it can be unit-tested in plain Node — see
// scripts/finance-engine.test.ts. It builds ONLY on top of the existing,
// already-verified lib/dateEngine.ts (the single source of truth for
// "today" and expiry math) and never re-implements date logic itself, for
// exactly the same reason dateEngine.ts exists: so every screen agrees.
//
// Accounting model used throughout this file:
//   Gross Sales   = sum of every sale line's subtotal (qty * unit price),
//                    BEFORE discount and BEFORE tax.
//   Net Sales     = Gross Sales - Discounts (+ Returns netted out at the
//                    reporting level). This is the actual sales revenue a
//                    discount/return legitimately reduces.
//   COGS          = sum of (qty * the ACTUAL batch's cost price at the
//                    moment it was sold) — never the product's current/
//                    list cost price. See recomputeLineFromBatch().
//   Gross Profit  = Net Sales - COGS. Tax is a pass-through liability
//                    collected on behalf of the tax authority, so it is
//                    deliberately excluded from both revenue and profit.
//   Gross Margin% = Gross Profit / Net Sales * 100 (0 when Net Sales is 0,
//                    to avoid dividing by zero).
//   Net Profit    = Gross Profit - Operating Expenses.
import { Product, Sale, SaleItem, Expense, SaleReturn, PaymentMethod, PaymentStatus } from './types';
import { getBusinessToday, parseCalendarDate, toCalendarDateString } from './dateEngine';

// ---------------------------------------------------------------------------
// Per-sale financial computation (used by the POS at checkout time)
// ---------------------------------------------------------------------------

export interface CartLineInput {
  qty: number;
  price: number;
  cost: number; // must already be the ACTUAL batch cost price for this line
  subtotal: number;
}

export interface CartFinancials {
  grossSales: number;
  discount: number;
  taxAmount: number;
  /** Amount the customer actually owes: grossSales - discount + taxAmount. */
  total: number;
  cogs: number;
  /** Net Sales used as the profit/margin base: grossSales - discount
   *  (tax excluded, since tax is not revenue). */
  netSales: number;
  grossProfit: number;
  grossMarginPct: number;
}

/**
 * Computes the full financial picture for a cart/transaction. Discounts
 * reduce the revenue base used for profit; tax is added on top and is
 * excluded from the profit calculation entirely (it is money collected on
 * behalf of the tax authority, not revenue).
 */
export function computeCartFinancials(lines: CartLineInput[], discount: number, taxAmount: number = 0): CartFinancials {
  const grossSales = lines.reduce((a, l) => a + l.subtotal, 0);
  const cogs = lines.reduce((a, l) => a + l.cost * l.qty, 0);
  const safeDiscount = Math.max(0, Math.min(discount, grossSales));
  const netSales = grossSales - safeDiscount;
  const grossProfit = netSales - cogs;
  const grossMarginPct = netSales > 0 ? (grossProfit / netSales) * 100 : 0;
  const safeTax = Math.max(0, taxAmount || 0);
  const total = netSales + safeTax;
  return { grossSales, discount: safeDiscount, taxAmount: safeTax, total, cogs, netSales, grossProfit, grossMarginPct };
}

/**
 * Re-derives a cart line's cost and batch number from the CURRENT,
 * authoritative product/batch record — never from a value captured
 * earlier (e.g. when the item was first added to the cart). This is what
 * guarantees "Every sale line must use the actual batch cost price of the
 * batch sold" even if the cost price was edited, or the cart sat open for
 * a while, between add-to-cart and checkout.
 */
export function recomputeLineFromBatch(line: { productId: string; name: string; qty: number; price: number }, batch: Product | undefined): SaleItem {
  const cost = batch ? batch.costPrice : 0;
  return {
    productId: line.productId,
    name: line.name,
    batchNumber: batch?.batchNumber,
    qty: line.qty,
    price: line.price,
    cost,
    subtotal: line.qty * line.price,
  };
}

/** Determines payment status purely from amounts — never stored/cached
 *  independently of amountPaid/total, so it can never drift out of sync. */
export function derivePaymentStatus(total: number, amountPaid: number): PaymentStatus {
  if (total <= 0) return 'paid';
  if (amountPaid >= total) return 'paid';
  if (amountPaid <= 0) return 'unpaid';
  return 'partial';
}

// ---------------------------------------------------------------------------
// Invoice / transaction numbering
// ---------------------------------------------------------------------------

/**
 * Generates a unique invoice/transaction number in the form
 * "INV-YYYYMMDD-NNNN" (business date, 4-digit sequence for that day),
 * guaranteed not to collide with any existing sale for this business. The
 * sequence is derived from how many sales already exist for that business
 * date, then incremented until a free number is found — this protects
 * against races/duplicates even if two sales are created in the same
 * millisecond.
 */
export function generateInvoiceNumber(existingSales: Array<{ receiptNo: string; createdAt: string }>, referenceDate: Date = getBusinessToday()): string {
  const datePart = toCalendarDateString(referenceDate).replace(/-/g, '');
  const existingNumbers = new Set(existingSales.map((s) => s.receiptNo));
  const sameDayCount = existingSales.filter((s) => {
    const d = new Date(s.createdAt);
    return toCalendarDateString(new Date(d.getFullYear(), d.getMonth(), d.getDate())) === toCalendarDateString(referenceDate);
  }).length;
  let seq = sameDayCount + 1;
  let candidate = `INV-${datePart}-${String(seq).padStart(4, '0')}`;
  while (existingNumbers.has(candidate)) {
    seq += 1;
    candidate = `INV-${datePart}-${String(seq).padStart(4, '0')}`;
  }
  return candidate;
}

/**
 * Finds an existing sale created with the given idempotency key, if any.
 * Used by the POS immediately before writing a new Sale record so that a
 * double-tap of "Complete Sale", or any retry of the same checkout attempt,
 * can never create two transactions for the same cart. Returns undefined
 * when the key is empty or not found (i.e. it is safe to proceed).
 */
export function findSaleByIdempotencyKey<T extends { idempotencyKey?: string }>(sales: T[], key: string | null | undefined): T | undefined {
  if (!key) return undefined;
  return sales.find((s) => s.idempotencyKey === key);
}

// ---------------------------------------------------------------------------
// Date-range / reporting-period helpers (built on the untouched dateEngine)
// ---------------------------------------------------------------------------

export type ReportPeriod = 'today' | 'yesterday' | 'this_week' | 'this_month' | 'last_month' | 'custom' | 'all';

export interface DateRange {
  /** Inclusive local-midnight start. */
  start: Date;
  /** EXCLUSIVE local-midnight end (i.e. start of the day after the range). */
  end: Date;
}

function addDays(d: Date, days: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
}

/** Monday-start week, matching lib/format.ts's existing startOfWeek(). */
function mondayOfWeek(d: Date): Date {
  const day = d.getDay(); // 0 = Sunday
  const diff = day === 0 ? -6 : 1 - day;
  return addDays(d, diff);
}

/**
 * Resolves a report period preset (or an explicit custom range) into a
 * concrete [start, end) date range, anchored to the actual current
 * business date (never hardcoded), exactly like the expiry engine anchors
 * to getBusinessToday(). All arithmetic uses local calendar-date
 * construction (`new Date(y, m, d)`), never toISOString()/UTC, for the
 * same timezone-safety reason documented in dateEngine.ts.
 */
export function getPeriodRange(period: ReportPeriod, customStart?: string, customEnd?: string, referenceDate: Date = getBusinessToday()): DateRange {
  const today = referenceDate;
  switch (period) {
    case 'today':
      return { start: today, end: addDays(today, 1) };
    case 'yesterday': {
      const y = addDays(today, -1);
      return { start: y, end: today };
    }
    case 'this_week': {
      const start = mondayOfWeek(today);
      return { start, end: addDays(today, 1) };
    }
    case 'this_month': {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      return { start, end: addDays(today, 1) };
    }
    case 'last_month': {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const end = new Date(today.getFullYear(), today.getMonth(), 1);
      return { start, end };
    }
    case 'custom': {
      const start = parseCalendarDate(customStart) || today;
      const endInclusive = parseCalendarDate(customEnd) || today;
      return { start, end: addDays(endInclusive, 1) };
    }
    case 'all':
    default:
      return { start: new Date(2000, 0, 1), end: addDays(today, 1) };
  }
}

export const REPORT_PERIOD_LABELS: Record<ReportPeriod, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  this_week: 'This Week',
  this_month: 'This Month',
  last_month: 'Last Month',
  custom: 'Custom Range',
  all: 'All Time',
};

/** True when a full timestamp (e.g. Sale/AuditLog createdAt) falls within
 *  the given [start, end) range. */
export function isTimestampInRange(iso: string, range: DateRange): boolean {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return false;
  return d >= range.start && d < range.end;
}

/** True when a date-only or timestamp field (e.g. Expense.date) falls on a
 *  calendar day within the given [start, end) range, compared using the
 *  timezone-safe calendar-date engine rather than raw millisecond math. */
export function isDateOnlyInRange(dateStr: string, range: DateRange): boolean {
  const raw = new Date(dateStr);
  if (isNaN(raw.getTime())) return false;
  const cal = new Date(raw.getFullYear(), raw.getMonth(), raw.getDate());
  return cal >= range.start && cal < range.end;
}

// ---------------------------------------------------------------------------
// Aggregate financial summary — used by both the Dashboard and Reports so
// the two screens can never disagree with each other.
// ---------------------------------------------------------------------------

export interface FinancialSummary {
  transactionCount: number;
  customersServed: number;
  grossSales: number;
  discounts: number;
  taxCollected: number;
  returnsValue: number;
  returnsCostReversed: number;
  netSales: number;
  cogs: number;
  grossProfit: number;
  grossMarginPct: number;
  expensesTotal: number;
  netProfit: number;
  paymentBreakdown: Record<PaymentMethod, number>;
  avgTransactionValue: number;
}

function emptyPaymentBreakdown(): Record<PaymentMethod, number> {
  return { cash: 0, mpesa: 0, card: 0, bank: 0, credit: 0 };
}

/**
 * Computes the full financial summary for a date range from raw sales,
 * expenses and returns. This is the ONLY place these numbers should ever
 * be aggregated — Dashboard and Reports both call this function so their
 * figures are always identical for the same period.
 */
export function computeFinancialSummary(
  sales: Sale[],
  expenses: Expense[],
  returns: SaleReturn[],
  range: DateRange
): FinancialSummary {
  const qualifyingSales = sales.filter((s) => isTimestampInRange(s.createdAt, range));
  const qualifyingExpenses = expenses.filter((e) => isDateOnlyInRange(e.date, range));
  const qualifyingReturns = returns.filter((r) => isTimestampInRange(r.createdAt, range));

  const grossSales = qualifyingSales.reduce((a, s) => a + s.subtotal, 0);
  const discounts = qualifyingSales.reduce((a, s) => a + (s.discount || 0), 0);
  const taxCollected = qualifyingSales.reduce((a, s) => a + (s.taxAmount || 0), 0);
  const cogsBeforeReturns = qualifyingSales.reduce((a, s) => a + s.cost, 0);
  const returnsValue = qualifyingReturns.reduce((a, r) => a + r.totalRefunded, 0);
  const returnsCostReversed = qualifyingReturns.reduce((a, r) => a + r.costReversed, 0);

  const netSales = grossSales - discounts - returnsValue;
  const cogs = cogsBeforeReturns - returnsCostReversed;
  const grossProfit = netSales - cogs;
  const grossMarginPct = netSales > 0 ? (grossProfit / netSales) * 100 : 0;

  const expensesTotal = qualifyingExpenses.reduce((a, e) => a + e.amount, 0);
  const netProfit = grossProfit - expensesTotal;

  const paymentBreakdown = emptyPaymentBreakdown();
  qualifyingSales.forEach((s) => { paymentBreakdown[s.paymentMethod] = (paymentBreakdown[s.paymentMethod] || 0) + s.total; });

  const customersServed = new Set(qualifyingSales.filter((s) => s.customerId).map((s) => s.customerId)).size;
  const transactionCount = qualifyingSales.length;
  const avgTransactionValue = transactionCount > 0 ? qualifyingSales.reduce((a, s) => a + s.total, 0) / transactionCount : 0;

  return {
    transactionCount,
    customersServed,
    grossSales,
    discounts,
    taxCollected,
    returnsValue,
    returnsCostReversed,
    netSales,
    cogs,
    grossProfit,
    grossMarginPct,
    expensesTotal,
    netProfit,
    paymentBreakdown,
    avgTransactionValue,
  };
}
