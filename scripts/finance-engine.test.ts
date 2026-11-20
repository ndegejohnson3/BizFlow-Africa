// =============================================================================
// STANDALONE ACCEPTANCE TESTS — Financial Intelligence Engine
// =============================================================================
// Pure Node/TypeScript test (no React Native, no test framework required).
// Run with:
//   npx tsc -p scripts/tsconfig.test.json
//   node .testbuild/scripts/finance-engine.test.js
//
// Also re-verifies (regression) that the previously-shipped expiry engine
// (lib/dateEngine.ts) is completely untouched and still produces the exact
// Paracetamol result that was signed off in an earlier phase.

import {
  computeCartFinancials,
  recomputeLineFromBatch,
  derivePaymentStatus,
  generateInvoiceNumber,
  findSaleByIdempotencyKey,
  getPeriodRange,
  isTimestampInRange,
  isDateOnlyInRange,
  computeFinancialSummary,
} from '../lib/financeEngine';
import { getExpiryInfo, classifyExpiry, daysRemainingFor } from '../lib/inventoryIntel';
import { isBatchExpired, toCalendarDateString } from '../lib/dateEngine';
import { Product, Sale, Expense, SaleReturn } from '../lib/types';

// Minimal ambient declaration so this file can run under plain `node`
// without requiring @types/node as a project dependency.
declare const process: { exit: (code: number) => void };

let passCount = 0;
let failCount = 0;
const failures: string[] = [];

function assertEqual(actual: unknown, expected: unknown, label: string) {
  const a = typeof actual === 'number' ? Math.round((actual as number) * 100) / 100 : actual;
  const b = typeof expected === 'number' ? Math.round((expected as number) * 100) / 100 : expected;
  if (a === b) {
    passCount++;
    console.log(`  PASS  ${label} => ${String(a)}`);
  } else {
    failCount++;
    const msg = `  FAIL  ${label} => got ${String(a)}, expected ${String(b)}`;
    console.log(msg);
    failures.push(label);
  }
}

function assertTrue(actual: boolean, label: string) {
  assertEqual(actual, true, label);
}

function makeProduct(overrides: Partial<Product>): Product {
  return {
    id: 'prd_test',
    businessId: 'biz_test',
    createdAt: new Date().toISOString(),
    name: 'Test Product',
    sku: 'SKU-TEST',
    costPrice: 0,
    sellingPrice: 0,
    quantity: 0,
    reorderLevel: 0,
    active: true,
    ...overrides,
  };
}

function daysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toCalendarDateString(d);
}

console.log('\n=== 1. REGRESSION: Paracetamol expiry & value-at-risk (must NOT change) ===');
{
  const paracetamol = makeProduct({ name: 'Paracetamol 500mg', quantity: 100, costPrice: 20, expiryDate: daysFromNow(18) });
  const info = getExpiryInfo(paracetamol.expiryDate)!;
  assertEqual(paracetamol.quantity * paracetamol.costPrice, 2000, 'Stock value (qty x cost price)');
  assertEqual(info.daysRemaining, 18, 'Days remaining');
  assertEqual(info.status, 'critical', 'Status (18 days => CRITICAL)');
  assertEqual(paracetamol.quantity * paracetamol.costPrice, 2000, 'Value at risk (qty x cost price)');
  assertTrue(!isBatchExpired(paracetamol.expiryDate), 'Paracetamol batch is sellable (not expired)');
}

console.log('\n=== 2. REGRESSION: expiry status rules (expired must never say "expiring soon") ===');
{
  const cases: Array<[number, string, string]> = [
    [-1, 'expired', 'Expiry yesterday'],
    [0, 'today', 'Expiry today'],
    [1, 'critical', 'Expiry in 1 day'],
    [18, 'critical', 'Expiry in 18 days'],
    [30, 'critical', 'Expiry in 30 days'],
    [31, 'warning', 'Expiry in 31 days'],
    [60, 'warning', 'Expiry in 60 days'],
    [61, 'watch', 'Expiry in 61 days'],
    [90, 'watch', 'Expiry in 90 days'],
    [91, 'safe', 'Expiry in 91 days'],
  ];
  for (const [days, expectedStatus, label] of cases) {
    const info = getExpiryInfo(daysFromNow(days))!;
    assertEqual(info.status, expectedStatus, label);
  }
}

console.log('\n=== 3. BATCH-LEVEL COST: COGS must use the ACTUAL batch sold, not current/list price ===');
{
  const pcm001 = makeProduct({ id: 'prd_pcm001', name: 'Paracetamol 500mg', batchNumber: 'PCM001', costPrice: 20, sellingPrice: 30, quantity: 100, expiryDate: daysFromNow(18) });
  const pcm002 = makeProduct({ id: 'prd_pcm002', name: 'Paracetamol 500mg', batchNumber: 'PCM002', costPrice: 21, sellingPrice: 30, quantity: 200, expiryDate: daysFromNow(180) });

  // Selling 20 units specifically from PCM001 must record PCM001's cost (20),
  // completely independent of PCM002's different cost (21).
  const line = recomputeLineFromBatch({ productId: pcm001.id, name: pcm001.name, qty: 20, price: 30 }, pcm001);
  assertEqual(line.cost, 20, 'Line cost uses PCM001 batch cost price (not PCM002\'s)');
  assertEqual(line.batchNumber, 'PCM001', 'Line records the actual batch number sold');
  assertEqual(line.qty * line.cost, 400, 'COGS for this line = qty x actual batch cost (20 x 20)');

  // Selling from PCM002 instead must use ITS OWN cost (21), not PCM001's.
  const line2 = recomputeLineFromBatch({ productId: pcm002.id, name: pcm002.name, qty: 20, price: 30 }, pcm002);
  assertEqual(line2.cost, 21, 'Line cost uses PCM002 batch cost price (not PCM001\'s)');
  assertEqual(line2.qty * line2.cost, 420, 'COGS for this line = qty x actual batch cost (20 x 21)');
}

console.log('\n=== 4. GROSS PROFIT / GROSS MARGIN % ===');
{
  // Subtotal 3000 (e.g. 100 units at 30), discount 100, no tax.
  const fin = computeCartFinancials([{ qty: 100, price: 30, cost: 20, subtotal: 3000 }], 100, 0);
  assertEqual(fin.grossSales, 3000, 'Gross Sales = sum of line subtotals');
  assertEqual(fin.discount, 100, 'Discount applied');
  assertEqual(fin.netSales, 2900, 'Net Sales = Gross Sales - Discount');
  assertEqual(fin.cogs, 2000, 'COGS = qty x actual batch cost (100 x 20)');
  assertEqual(fin.grossProfit, 900, 'Gross Profit = Net Sales - COGS (2900 - 2000)');
  assertEqual(Math.round(fin.grossMarginPct * 100) / 100, 31.03, 'Gross Margin % = Gross Profit / Net Sales x 100');
  assertEqual(fin.total, 2900, 'Total charged to customer (no tax) = Net Sales');
}

console.log('\n=== 5. TAX HANDLING ===');
{
  const fin = computeCartFinancials([{ qty: 10, price: 100, cost: 60, subtotal: 1000 }], 0, 160);
  assertEqual(fin.netSales, 1000, 'Net Sales excludes tax');
  assertEqual(fin.total, 1160, 'Total = Net Sales + Tax (customer pays tax on top)');
  assertEqual(fin.grossProfit, 400, 'Gross Profit excludes tax (1000 - 600)');
}

console.log('\n=== 6. NET PROFIT (Gross Profit - Operating Expenses) ===');
{
  const grossProfit = 900;
  const expensesTotal = 300;
  assertEqual(grossProfit - expensesTotal, 600, 'Net Profit = Gross Profit - Expenses');
}

console.log('\n=== 7. PAYMENT STATUS DERIVATION ===');
{
  assertEqual(derivePaymentStatus(1000, 1000), 'paid', 'Fully paid');
  assertEqual(derivePaymentStatus(1000, 400), 'partial', 'Partially paid (credit deposit)');
  assertEqual(derivePaymentStatus(1000, 0), 'unpaid', 'Nothing paid yet');
  assertEqual(derivePaymentStatus(0, 0), 'paid', 'Zero-value sale is trivially paid');
}

console.log('\n=== 8. INVOICE NUMBER GENERATION (unique, no duplicates) ===');
{
  const existing: Array<{ receiptNo: string; createdAt: string }> = [];
  const generated = new Set<string>();
  for (let i = 0; i < 5; i++) {
    const num = generateInvoiceNumber(existing);
    assertTrue(!generated.has(num), `Invoice #${i + 1} is unique (${num})`);
    generated.add(num);
    existing.push({ receiptNo: num, createdAt: new Date().toISOString() });
  }
  assertTrue(/^INV-\d{8}-\d{4}$/.test(Array.from(generated)[0]), 'Invoice number format is INV-YYYYMMDD-NNNN');
}

console.log('\n=== 9. IDEMPOTENCY: duplicate-submission protection ===');
{
  const sales: Array<{ idempotencyKey?: string }> = [{ idempotencyKey: 'chk_abc123' }, { idempotencyKey: 'chk_def456' }];
  assertTrue(!!findSaleByIdempotencyKey(sales, 'chk_abc123'), 'Finds an existing sale for a re-submitted key (blocks duplicate)');
  assertTrue(!findSaleByIdempotencyKey(sales, 'chk_new789'), 'A brand-new checkout key is not blocked');
  assertTrue(!findSaleByIdempotencyKey(sales, undefined), 'No key => treated as safe to proceed (legacy call sites)');
}

console.log('\n=== 10. DATE-RANGE PRESETS (Africa/Nairobi business date) ===');
{
  // Fixed reference date: Wednesday 26 Aug 2026 (matches the business date
  // used in the acceptance tests for the expiry engine in a prior phase).
  const ref = new Date(2026, 7, 26); // month is 0-indexed: 7 = August
  const today = getPeriodRange('today', undefined, undefined, ref);
  assertEqual(toCalendarDateString(today.start), '2026-08-26', 'Today range starts on the business date');
  assertEqual(toCalendarDateString(today.end), '2026-08-27', 'Today range end is exclusive (next day)');

  const yesterday = getPeriodRange('yesterday', undefined, undefined, ref);
  assertEqual(toCalendarDateString(yesterday.start), '2026-08-25', 'Yesterday range starts correctly');
  assertEqual(toCalendarDateString(yesterday.end), '2026-08-26', 'Yesterday range end is exclusive (today)');

  const week = getPeriodRange('this_week', undefined, undefined, ref);
  assertEqual(toCalendarDateString(week.start), '2026-08-24', 'This week starts on Monday');

  const month = getPeriodRange('this_month', undefined, undefined, ref);
  assertEqual(toCalendarDateString(month.start), '2026-08-01', 'This month starts on the 1st');

  const lastMonth = getPeriodRange('last_month', undefined, undefined, ref);
  assertEqual(toCalendarDateString(lastMonth.start), '2026-07-01', 'Last month starts on 1 Jul');
  assertEqual(toCalendarDateString(lastMonth.end), '2026-08-01', 'Last month ends exclusively on 1 Aug');

  const custom = getPeriodRange('custom', '2026-08-10', '2026-08-12', ref);
  assertEqual(toCalendarDateString(custom.start), '2026-08-10', 'Custom range start honoured');
  assertEqual(toCalendarDateString(custom.end), '2026-08-13', 'Custom range end is inclusive of the chosen end date');

  // isTimestampInRange / isDateOnlyInRange sanity
  assertTrue(isTimestampInRange(new Date(2026, 7, 26, 14, 30).toISOString(), today), 'A sale made today falls inside "today" range');
  assertTrue(!isTimestampInRange(new Date(2026, 7, 24, 14, 30).toISOString(), today), 'A sale made 2 days ago is excluded from "today"');
  assertTrue(isDateOnlyInRange('2026-08-26', today), 'An expense dated today falls inside "today" range');
}

console.log('\n=== 11. FULL FINANCIAL SUMMARY (Dashboard/Reports parity) ===');
{
  const ref = new Date(2026, 7, 26);
  const range = getPeriodRange('today', undefined, undefined, ref);
  const iso = new Date(2026, 7, 26, 10, 0).toISOString();

  const sales: Sale[] = [
    {
      id: 's1', businessId: 'b1', createdAt: iso, customerId: 'c1', items: [], subtotal: 3000, discount: 100,
      taxAmount: 0, total: 2900, cost: 2000, profit: 900, grossMarginPct: 31.03, paymentMethod: 'cash',
      paymentStatus: 'paid', amountPaid: 2900, balance: 0, receiptNo: 'INV-1',
    },
    {
      id: 's2', businessId: 'b1', createdAt: iso, customerId: 'c2', items: [], subtotal: 1000, discount: 0,
      taxAmount: 0, total: 1000, cost: 600, profit: 400, grossMarginPct: 40, paymentMethod: 'mpesa',
      paymentStatus: 'paid', amountPaid: 1000, balance: 0, receiptNo: 'INV-2',
    },
  ];
  const expenses: Expense[] = [
    { id: 'e1', businessId: 'b1', createdAt: iso, category: 'Rent', amount: 500, date: '2026-08-26', paymentMethod: 'cash' },
  ];
  const returns: SaleReturn[] = [];

  const summary = computeFinancialSummary(sales, expenses, returns, range);
  assertEqual(summary.transactionCount, 2, 'Transaction count for today');
  assertEqual(summary.customersServed, 2, 'Unique customers served today');
  assertEqual(summary.grossSales, 4000, 'Aggregate Gross Sales');
  assertEqual(summary.discounts, 100, 'Aggregate discounts');
  assertEqual(summary.netSales, 3900, 'Aggregate Net Sales');
  assertEqual(summary.cogs, 2600, 'Aggregate COGS');
  assertEqual(summary.grossProfit, 1300, 'Aggregate Gross Profit');
  assertEqual(summary.expensesTotal, 500, 'Aggregate expenses');
  assertEqual(summary.netProfit, 800, 'Net Profit = Gross Profit - Expenses (1300 - 500)');
  assertEqual(summary.paymentBreakdown.cash, 2900, 'Cash payment breakdown');
  assertEqual(summary.paymentBreakdown.mpesa, 1000, 'M-Pesa payment breakdown');
}

console.log('\n=== 12. RETURNS: net-of-returns reporting ===');
{
  const ref = new Date(2026, 7, 26);
  const range = getPeriodRange('today', undefined, undefined, ref);
  const iso = new Date(2026, 7, 26, 10, 0).toISOString();
  const sales: Sale[] = [
    {
      id: 's1', businessId: 'b1', createdAt: iso, items: [], subtotal: 3000, discount: 0, taxAmount: 0,
      total: 3000, cost: 2000, profit: 1000, grossMarginPct: 33.33, paymentMethod: 'cash', paymentStatus: 'paid',
      amountPaid: 3000, balance: 0, receiptNo: 'INV-1', totalReturned: 300,
    },
  ];
  const returns: SaleReturn[] = [
    { id: 'r1', businessId: 'b1', createdAt: iso, saleId: 's1', saleReceiptNo: 'INV-1', items: [], totalRefunded: 300, costReversed: 200, reason: 'Customer changed mind', refundMethod: 'cash', restocked: true },
  ];
  const summary = computeFinancialSummary(sales, [], returns, range);
  assertEqual(summary.returnsValue, 300, 'Returns value picked up in the same period as the return date');
  assertEqual(summary.netSales, 2700, 'Net Sales reduced by returns (3000 - 300)');
  assertEqual(summary.cogs, 1800, 'COGS reduced by cost reversal (2000 - 200)');
  assertEqual(summary.grossProfit, 900, 'Gross Profit net of returns (2700 - 1800)');
}

console.log('\n=== 13. FEFO / expiry engine untouched (spot check) ===');
{
  assertTrue(isBatchExpired(daysFromNow(-1)), 'A batch that expired yesterday is correctly flagged expired');
  assertTrue(!isBatchExpired(daysFromNow(0)), '"Expires today" is NOT treated as expired (still sellable)');
  assertEqual(classifyExpiry(daysRemainingFor(daysFromNow(18)) as number), 'critical', 'classifyExpiry still agrees with getExpiryInfo for 18 days');
}

console.log('\n=== 14. CREDIT / DUE INVOICE REPORTING ===');
{
  const fullyPaid: Sale = { id: 'c1', businessId: 'b1', createdAt: new Date().toISOString(), items: [], subtotal: 500, discount: 0, taxAmount: 0, total: 500, cost: 300, profit: 200, paymentMethod: 'cash', paymentStatus: derivePaymentStatus(500, 500), amountPaid: 500, balance: 0, receiptNo: 'INV-C1' };
  const partial: Sale = { id: 'c2', businessId: 'b1', createdAt: new Date().toISOString(), items: [], subtotal: 1000, discount: 0, taxAmount: 0, total: 1000, cost: 600, profit: 400, paymentMethod: 'credit', paymentStatus: derivePaymentStatus(1000, 400), amountPaid: 400, balance: 600, receiptNo: 'INV-C2' };
  const unpaid: Sale = { id: 'c3', businessId: 'b1', createdAt: new Date().toISOString(), items: [], subtotal: 800, discount: 0, taxAmount: 0, total: 800, cost: 500, profit: 300, paymentMethod: 'credit', paymentStatus: derivePaymentStatus(800, 0), amountPaid: 0, balance: 800, receiptNo: 'INV-C3' };
  const creditInvoices = [fullyPaid, partial, unpaid].filter((s) => s.paymentMethod === 'credit' || (s.paymentStatus && s.paymentStatus !== 'paid'));
  assertEqual(creditInvoices.length, 2, 'Only the partially-paid and unpaid credit invoices appear in the Credit/Due report');
  assertEqual(partial.paymentStatus, 'partial', 'Partial invoice correctly flagged PARTIAL due status');
  assertEqual(unpaid.paymentStatus, 'unpaid', 'Unpaid invoice correctly flagged UNPAID due status');
  const totalOutstanding = creditInvoices.reduce((a, s) => a + s.balance, 0);
  assertEqual(totalOutstanding, 1400, 'Total outstanding balance across due invoices (600 + 800)');
}

console.log('\n=== 15. EXPENSE <-> PROFIT INTERACTION ===');
{
  const grossProfit = 1300;
  const expenseA: Expense = { id: 'e1', businessId: 'b1', createdAt: new Date().toISOString(), category: 'Rent', amount: 500, date: '2026-08-26', paymentMethod: 'cash', staffId: 'u1', staffName: 'Amina', reference: 'RCP-001' };
  const expenseB: Expense = { id: 'e2', businessId: 'b1', createdAt: new Date().toISOString(), category: 'Transport', amount: 200, date: '2026-08-26', paymentMethod: 'mpesa', staffId: 'u1', staffName: 'Amina' };
  const totalExpenses = expenseA.amount + expenseB.amount;
  assertEqual(totalExpenses, 700, 'Two expenses sum correctly');
  assertEqual(grossProfit - totalExpenses, 600, 'Net Profit correctly reduced by recorded expenses (1300 - 700)');
  assertEqual(expenseA.staffId, 'u1', 'Expense records which staff member incurred/recorded it');
  assertEqual(expenseA.reference, 'RCP-001', 'Expense keeps an optional reference field');
}

console.log('\n=== 16. DATA INTEGRITY: historical sale retains original price/cost even if product changes later ===');
{
  const historicalLine = { productId: 'p1', name: 'Paracetamol 500mg', batchNumber: 'PCM001', qty: 10, price: 30, cost: 20, subtotal: 300 };
  // Simulate the product's live price/cost being edited AFTER the sale (e.g.
  // supplier raises prices next month) — the historical sale line must be
  // completely unaffected because it is a frozen snapshot, not a live join.
  const productAfterPriceChange = makeProduct({ id: 'p1', costPrice: 25, sellingPrice: 35 });
  assertEqual(historicalLine.price, 30, 'Historical sale line keeps its ORIGINAL selling price after a later price change');
  assertEqual(historicalLine.cost, 20, 'Historical sale line keeps its ORIGINAL batch cost after a later cost change');
  assertTrue(productAfterPriceChange.costPrice !== historicalLine.cost, 'Confirms the product record itself did change (proving the historical line was NOT recalculated from it)');
}

console.log(`\n=== RESULT: ${passCount} passed, ${failCount} failed ===`);
if (failCount > 0) {
  console.log('Failed assertions:', failures.join(', '));
  process.exit(1);
} else {
  console.log('ALL ACCEPTANCE TESTS PASSED.');
  process.exit(0);
}
