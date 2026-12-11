import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { useSupabaseProducts } from '../lib/useSupabaseProducts';
import { useSupabaseExpenses } from '../lib/useSupabaseExpenses';
import { useSupabaseSales } from '../lib/useSupabaseSales';
import { useSupabaseCustomers } from '../lib/useSupabaseCustomers';
import { useSupabaseReturns } from '../lib/useSupabaseReturns';
import { useStaff } from '../lib/useStaff';
import { formatMoney, formatDate, formatDateTime } from '../lib/format';
import { exportCSV, printReport } from '../lib/exportUtils';
import { getExpiryInfo } from '../lib/inventoryIntel';
import {
  getPeriodRange, isTimestampInRange, isDateOnlyInRange, computeFinancialSummary,
  ReportPeriod, REPORT_PERIOD_LABELS,
} from '../lib/financeEngine';
import { Sale, Expense, Product, Customer, SaleReturn, PaymentMethod } from '../lib/types';
import ScreenHeader from '../components/ScreenHeader';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Select from '../components/Select';
import DateField from '../components/DateField';
import EmptyState from '../components/EmptyState';

const REPORTS = [
  'Sales', 'Profit & Loss', 'Payment Reconciliation', 'Credit / Due Invoices', 'Returns & Refunds',
  'Expenses', 'Inventory Valuation', 'Low Stock', 'Expiring Products', 'Best-Selling Products',
  'Customer Purchases', 'Staff Performance',
] as const;

type ReportType = typeof REPORTS[number];

const PERIOD_CHOICES: ReportPeriod[] = ['today', 'yesterday', 'this_week', 'this_month', 'last_month', 'custom', 'all'];

const PAYMENT_LABELS: Record<PaymentMethod, string> = { cash: 'Cash', mpesa: 'M-Pesa', card: 'Card', bank: 'Bank', credit: 'Credit' };

export default function ReportsScreen({ navigation }: any) {
  const t = useTheme();
  const { business } = useAuth();
  const sales = useSupabaseSales();
  const expenses = useSupabaseExpenses();
  const products = useSupabaseProducts();
  const customers = useSupabaseCustomers();
  const returns = useSupabaseReturns();
  const staff = useStaff();
  const [report, setReport] = useState<ReportType>('Sales');
  const [period, setPeriod] = useState<ReportPeriod>('today');
  const [customStart, setCustomStart] = useState(new Date().toISOString().slice(0, 10));
  const [customEnd, setCustomEnd] = useState(new Date().toISOString().slice(0, 10));
  const currency = business?.currency;
  useEffect(() => {
  const unsubscribe = navigation.addListener('focus', () => {
    expenses.reload().catch((error) => {
      console.error('Failed to reload expenses:', error);
    });
  });

  return unsubscribe;
}, [navigation, expenses.reload]);

  // ALL date-filterable reports resolve through the same central engine
  // (lib/financeEngine.ts) used by the Dashboard, anchored to the
  // Africa/Nairobi business date — so Reports and Dashboard can never
  // disagree for the same period.
  const range = useMemo(() => getPeriodRange(period, customStart, customEnd), [period, customStart, customEnd]);
  const usesDateFilter = report !== 'Low Stock' && report !== 'Expiring Products' && report !== 'Inventory Valuation';

  const data = useMemo(() => {
    switch (report) {
      case 'Sales': {
        const rows = sales.items.filter((s) => isTimestampInRange(s.createdAt, range)).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        return {
          headers: ['Invoice #', 'Date/Time', 'Customer', 'Cashier', 'Payment', 'Status', 'Total'],
          rows: rows.map((s) => [s.receiptNo, formatDateTime(s.createdAt), s.customerName || 'Walk-in', s.staffName || '-', PAYMENT_LABELS[s.paymentMethod], (s.paymentStatus || 'paid').toUpperCase(), formatMoney(s.total, currency)]),
          summary: `${rows.length} transaction(s) totalling ${formatMoney(rows.reduce((a, s) => a + s.total, 0), currency)}`,
        };
      }
      case 'Profit & Loss': {
        const summary = computeFinancialSummary(sales.items, expenses.items, returns.items, range);
        return {
          headers: ['Metric', 'Amount'],
          rows: [
            ['Gross Sales', formatMoney(summary.grossSales, currency)],
            ['Discounts', `- ${formatMoney(summary.discounts, currency)}`],
            ['Returns & Refunds', `- ${formatMoney(summary.returnsValue, currency)}`],
            ['Net Sales', formatMoney(summary.netSales, currency)],
            ['Cost of Goods Sold (actual batch cost)', `- ${formatMoney(summary.cogs, currency)}`],
            ['Gross Profit', formatMoney(summary.grossProfit, currency)],
            ['Gross Margin %', `${summary.grossMarginPct.toFixed(1)}%`],
            ['Operating Expenses', `- ${formatMoney(summary.expensesTotal, currency)}`],
            ['Net Profit', formatMoney(summary.netProfit, currency)],
            ['Tax Collected (pass-through, not profit)', formatMoney(summary.taxCollected, currency)],
          ],
          summary: `Net Profit for ${REPORT_PERIOD_LABELS[period]}: ${formatMoney(summary.netProfit, currency)}`,
        };
      }
      case 'Payment Reconciliation': {
        const summary = computeFinancialSummary(sales.items, expenses.items, returns.items, range);
        const methods: PaymentMethod[] = ['cash', 'mpesa', 'card', 'bank', 'credit'];
        const rows = methods.map((m) => [PAYMENT_LABELS[m], formatMoney(summary.paymentBreakdown[m], currency)]);
        const totalAll = methods.reduce((a, m) => a + summary.paymentBreakdown[m], 0);
        return { headers: ['Payment Method', 'Total Collected'], rows, summary: `Total across all methods: ${formatMoney(totalAll, currency)} \u00b7 ${summary.transactionCount} transaction(s)` };
      }
      case 'Credit / Due Invoices': {
        const rows = sales.items
          .filter((s) => s.paymentMethod === 'credit' || (s.paymentStatus && s.paymentStatus !== 'paid'))
          .filter((s) => isTimestampInRange(s.createdAt, range))
          .sort((a, b) => b.balance - a.balance);
        return {
          headers: ['Invoice #', 'Customer', 'Total', 'Paid', 'Balance', 'Due Status'],
          rows: rows.map((s) => [s.receiptNo, s.customerName || 'Walk-in', formatMoney(s.total, currency), formatMoney(s.amountPaid, currency), formatMoney(s.balance, currency), (s.paymentStatus || (s.balance > 0 ? 'partial' : 'paid')).toUpperCase()]),
          summary: `${rows.length} credit invoice(s) \u00b7 Total outstanding: ${formatMoney(rows.reduce((a, s) => a + s.balance, 0), currency)}`,
        };
      }
      case 'Returns & Refunds': {
        const rows = returns.items.filter((r) => isTimestampInRange(r.createdAt, range)).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        return {
          headers: ['Original Invoice', 'Item(s)', 'Refunded', 'COGS Reversed', 'Method', 'Restocked', 'Date'],
          rows: rows.map((r) => [r.saleReceiptNo, r.items.map((i) => `${i.qty}x ${i.name}`).join(', '), formatMoney(r.totalRefunded, currency), formatMoney(r.costReversed, currency), PAYMENT_LABELS[r.refundMethod], r.restocked ? 'Yes' : 'No', formatDate(r.createdAt)]),
          summary: `${rows.length} return(s) \u00b7 Total refunded: ${formatMoney(rows.reduce((a, r) => a + r.totalRefunded, 0), currency)}`,
        };
      }
      case 'Expenses': {
        const rows = expenses.items.filter((e) => isDateOnlyInRange(e.date, range)).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        return {
          headers: ['Category', 'Description', 'Date', 'Amount', 'Method', 'Recorded By'],
          rows: rows.map((e) => [e.category, e.description || '-', formatDate(e.date), formatMoney(e.amount, currency), PAYMENT_LABELS[e.paymentMethod], e.staffName || '-']),
          summary: `Total expenses: ${formatMoney(rows.reduce((a, e) => a + e.amount, 0), currency)}`,
        };
      }
      case 'Inventory Valuation': {
        const rows = products.items.filter((p) => !p.isService);
        return { headers: ['Product', 'Batch', 'Qty', 'Cost Price', 'Value'], rows: rows.map((p) => [p.name, p.batchNumber || '-', String(p.quantity), formatMoney(p.costPrice, currency), formatMoney(p.quantity * p.costPrice, currency)]), summary: `Total inventory value: ${formatMoney(rows.reduce((a, p) => a + p.quantity * p.costPrice, 0), currency)}` };
      }
      case 'Low Stock': {
        const rows = products.items.filter((p) => p.active && !p.isService && p.quantity <= p.reorderLevel);
        return { headers: ['Product', 'Qty', 'Reorder Level'], rows: rows.map((p) => [p.name, String(p.quantity), String(p.reorderLevel)]), summary: `${rows.length} item(s) at or below reorder level` };
      }
      case 'Expiring Products': {
        // Central expiry engine, sorted by urgency: Expired first, then
        // Critical, Warning, Watch — so the most urgent stock is always at
        // the top of the report, and an expired batch is always correctly
        // labelled EXPIRED rather than "expiring soon".
        const withInfo = products.items
          .filter((p) => p.expiryDate && !p.isService)
          .map((p) => ({ p, info: getExpiryInfo(p.expiryDate) }))
          .filter((r): r is { p: Product; info: NonNullable<ReturnType<typeof getExpiryInfo>> } => !!r.info && r.info.daysRemaining <= 90);
        const urgencyRank: Record<string, number> = { expired: 0, today: 0, critical: 1, warning: 2, watch: 3, safe: 4 };
        const rows = withInfo.sort((a, b) => (urgencyRank[a.info.status] - urgencyRank[b.info.status]) || (a.info.daysRemaining - b.info.daysRemaining));
        return {
          headers: ['Product', 'Batch', 'Expiry Date', 'Qty', 'Status'],
          rows: rows.map(({ p, info }) => [p.name, p.batchNumber || '-', formatDate(p.expiryDate), String(p.quantity), `${info.badge} (${info.label})`]),
          summary: `${rows.length} item(s) expired or expiring within 90 days`,
        };
      }
      case 'Best-Selling Products': {
        const qualifyingSales = sales.items.filter((s) => isTimestampInRange(s.createdAt, range));
        const map = new Map<string, { qty: number; revenue: number; cogs: number }>();
        qualifyingSales.forEach((s) => s.items.forEach((i) => {
          const cur = map.get(i.name) || { qty: 0, revenue: 0, cogs: 0 };
          map.set(i.name, { qty: cur.qty + i.qty, revenue: cur.revenue + i.subtotal, cogs: cur.cogs + i.qty * i.cost });
        }));
        const rows = Array.from(map.entries()).sort((a, b) => b[1].revenue - a[1].revenue);
        return { headers: ['Product', 'Units Sold', 'Revenue', 'Gross Profit'], rows: rows.map(([name, v]) => [name, String(v.qty), formatMoney(v.revenue, currency), formatMoney(v.revenue - v.cogs, currency)]), summary: `${rows.length} product(s) sold` };
      }
      case 'Customer Purchases': {
        const qualifyingSales = sales.items.filter((s) => isTimestampInRange(s.createdAt, range));
        const rows = customers.items.map((c) => {
          const total = qualifyingSales.filter((s) => s.customerId === c.id).reduce((a, s) => a + s.total, 0);
          return { c, total };
        }).filter((r) => r.total > 0).sort((a, b) => b.total - a.total);
        return { headers: ['Customer', 'Phone', 'Total Spent', 'Outstanding'], rows: rows.map((r) => [r.c.fullName, r.c.phone, formatMoney(r.total, currency), formatMoney(r.c.outstandingBalance, currency)]), summary: `${rows.length} paying customer(s)` };
      }
      case 'Staff Performance': {
        const qualifyingSales = sales.items.filter((s) => isTimestampInRange(s.createdAt, range));
        const rows = staff.items.map((s) => {
          const staffSales = qualifyingSales.filter((sale) => sale.staffId === s.id);
          return { name: s.fullName, count: staffSales.length, total: staffSales.reduce((a, sale) => a + sale.total, 0), profit: staffSales.reduce((a, sale) => a + sale.profit, 0) };
        }).sort((a, b) => b.total - a.total);
        return { headers: ['Staff', 'Sales Count', 'Revenue', 'Gross Profit'], rows: rows.map((r) => [r.name, String(r.count), formatMoney(r.total, currency), formatMoney(r.profit, currency)]), summary: `${rows.length} team member(s)` };
      }
      default:
        return { headers: [], rows: [], summary: '' };
    }
  }, [report, range, sales.items, expenses.items, products.items, customers.items, returns.items, staff.items, currency, period]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScreenHeader title="Reports" onBack={() => navigation.goBack()} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: 8 }}>
        {REPORTS.map((r) => (
          <Pressable key={r} onPress={() => setReport(r)} style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.full, backgroundColor: report === r ? t.brand : t.card, borderWidth: 1, borderColor: report === r ? t.brand : t.border }}>
            <Text style={{ fontSize: 12.5, fontWeight: '700', color: report === r ? '#fff' : t.textMuted }}>{r}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {usesDateFilter && (
        <View style={{ paddingHorizontal: spacing.lg, marginBottom: spacing.sm }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {PERIOD_CHOICES.map((p) => (
              <Pressable key={p} onPress={() => setPeriod(p)} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.full, backgroundColor: period === p ? t.brandDark : t.bgAlt, borderWidth: 1, borderColor: period === p ? t.brandDark : t.border }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: period === p ? '#fff' : t.textMuted }}>{REPORT_PERIOD_LABELS[p]}</Text>
              </Pressable>
            ))}
          </ScrollView>
          {period === 'custom' && (
            <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.sm }}>
              <View style={{ flex: 1 }}><DateField label="From" value={customStart} onChange={(v) => setCustomStart(v || customStart)} /></View>
              <View style={{ flex: 1 }}><DateField label="To" value={customEnd} onChange={(v) => setCustomEnd(v || customEnd)} /></View>
            </View>
          )}
        </View>
      )}

      <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: spacing.lg, marginBottom: spacing.sm }}>
        <Button title="Export CSV" onPress={() => exportCSV(report.replace(/\s|\//g, '_'), data.headers, data.rows)} variant="outline" small icon="download-outline" style={{ flex: 1 }} />
        <Button title="Print" onPress={printReport} variant="outline" small icon="print-outline" style={{ flex: 1 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingTop: 0, paddingBottom: spacing.xxl }}>
        <Card style={{ marginBottom: spacing.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ fontWeight: '700', color: t.text }}>{report}</Text>
            {usesDateFilter && <Badge label={period === 'custom' ? `${formatDate(customStart)} \u2013 ${formatDate(customEnd)}` : REPORT_PERIOD_LABELS[period]} tone="brand" />}
          </View>
          <Text style={{ fontSize: 12.5, color: t.textMuted, marginTop: 4 }}>{data.summary}</Text>
        </Card>

        {data.rows.length === 0 ? (
          <EmptyState icon="document-text-outline" title="No data for this report yet" />
        ) : (
          <Card noPad style={{ overflow: 'hidden' }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ minWidth: 560 }}>
                <View style={{ flexDirection: 'row', padding: spacing.md, backgroundColor: t.bg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg }}>
                  {data.headers.map((h, i) => (
                    <Text key={i} style={{ width: 130, fontSize: 11, fontWeight: '800', color: t.textMuted, textTransform: 'uppercase' }}>{h}</Text>
                  ))}
                </View>
                {data.rows.map((row, idx) => (
                  <View key={idx} style={{ flexDirection: 'row', padding: spacing.md, borderTopWidth: 1, borderTopColor: t.border }}>
                    {row.map((cell, ci) => (
                      <Text key={ci} style={{ width: 130, fontSize: 12.5, color: t.text }} numberOfLines={2}>
                        {cell}
                      </Text>
                    ))}
                  </View>
                ))}
              </View>
            </ScrollView>
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
