import React, { useMemo } from 'react';
import { RefreshControl, ScrollView, Text, View, Pressable } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useSupabaseProducts } from '../lib/useSupabaseProducts';
import { useSupabaseSales } from '../lib/useSupabaseSales';
import { useSupabaseCustomers } from '../lib/useSupabaseCustomers';
import { useSupabaseReturns } from '../lib/useSupabaseReturns';
import { useSupabaseExpenses } from '../lib/useSupabaseExpenses';
import { useSupabaseAppointments } from '../lib/useSupabaseAppointments';
import { useSupabaseFollowUps } from '../lib/useSupabaseFollowUps';
import { useAuth } from '../lib/AuthContext';
import { formatMoney, formatDateTime, formatDate, isSameDay } from '../lib/format';
import { Sale, Expense, Customer, Product, Appointment, FollowUp, SaleReturn } from '../lib/types';
import { computeMoneyAtRisk, getAttentionItems, RiskStatus, daysRemainingFor, classifyExpiry, formatDaysRemainingLabel } from '../lib/inventoryIntel';
import { computeFinancialSummary, getPeriodRange } from '../lib/financeEngine';
import { useIsWideScreen } from '../lib/responsive';
import StatCard from '../components/StatCard';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Avatar from '../components/Avatar';
import BarChart from '../components/BarChart';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';
import MobileHeader from '../components/MobileHeader';

export default function DashboardScreen({ navigation }: any) {
  
  const t = useTheme();
  const isWide = useIsWideScreen();
  const { user, business, updateBusiness } = useAuth();
const sales = useSupabaseSales();
const expenses = useSupabaseExpenses();
const customers = useSupabaseCustomers();
const products = useSupabaseProducts();
const appointments = useSupabaseAppointments();
const followUps = useSupabaseFollowUps();
const returns = useSupabaseReturns();


  const [refreshing, setRefreshing] = React.useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([sales.reload(), expenses.reload(), customers.reload(), products.reload(), appointments.reload(), followUps.reload(), returns.reload()]);
    setRefreshing(false);
  };

  // Central financial engine: identical formulas used by the Dashboard and
  // by Reports, so the two screens can never disagree for the same period.
  const finSummary = useMemo(
    () => computeFinancialSummary(sales.items, expenses.items, returns.items, getPeriodRange('today')),
    [sales.items, expenses.items, returns.items]
  );

  const currency = business?.currency;
  const today = new Date();

  const metrics = useMemo(() => {
    const todaySales = sales.items.filter((s) => isSameDay(new Date(s.createdAt), today));
    const todayExpenses = expenses.items.filter((e) => isSameDay(new Date(e.date), today));
    const todaySalesTotal = todaySales.reduce((a, s) => a + s.total, 0);
    const todayExpensesTotal = todayExpenses.reduce((a, e) => a + e.amount, 0);
    const todayCost = todaySales.reduce((a, s) => a + s.cost, 0);
    const grossProfit = todaySalesTotal - todayCost - todayExpensesTotal;
    const uniqueCustomers = new Set(todaySales.filter((s) => s.customerId).map((s) => s.customerId)).size;
    const pendingAppointments = appointments.items.filter((a) => (a.status === 'scheduled' || a.status === 'confirmed')).length;
    const followUpsDue = followUps.items.filter((f) => f.status === 'pending' && new Date(f.dueDate) <= today).length;
    const lowStock = products.items.filter((p) => p.active && !p.isService && p.quantity <= p.reorderLevel);
    // Uses the central expiry engine (lib/inventoryIntel -> lib/dateEngine)
    // so "expiring" here always agrees with Money At Risk / Inventory /
    // POS / Notifications. Already-expired items are intentionally
    // EXCLUDED from this specific "expiring" count (they are reported
    // separately under moneyAtRisk.expired), so expired stock is never
    // double-counted as "expiring soon".
    const expiring = products.items.filter((p) => {
      if (!p.active || p.isService || !p.expiryDate) return false;
      const days = daysRemainingFor(p.expiryDate);
      if (days === null) return false;
      const status = classifyExpiry(days);
      return status === 'critical' || status === 'warning' || status === 'watch';
    });
    const outstandingCredit = customers.items.reduce((a, c) => a + (c.outstandingBalance || 0), 0);
    const inventoryValue = products.items.filter((p) => !p.isService).reduce((a, p) => a + p.quantity * p.costPrice, 0);
    return { todaySalesTotal, todayExpensesTotal, grossProfit, uniqueCustomers, pendingAppointments, followUpsDue, lowStock, expiring, outstandingCredit, inventoryValue };
  }, [sales.items, expenses.items, customers.items, products.items, appointments.items, followUps.items]);

  // Money At Risk: live calculation from actual product records (quantity x cost price),
  // bucketed by expiry urgency. Never hardcoded.
  const moneyAtRisk = useMemo(() => computeMoneyAtRisk(products.items), [products.items]);
  const attentionItems = useMemo(() => getAttentionItems(products.items, 8), [products.items]);
  const expiringSoonCount = moneyAtRisk.critical.count + moneyAtRisk.warning.count + moneyAtRisk.watch.count;

  const goToInventory = (filterStatus?: RiskStatus) => {
    navigation.navigate('InventoryTab', { screen: 'InventoryLog', params: { initialTab: 'Expiring', filterStatus } });
  };

  const weekChart = useMemo(() => {
    const days = [] as { label: string; value: number }[];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const total = sales.items.filter((s) => isSameDay(new Date(s.createdAt), d)).reduce((a, s) => a + s.total, 0);
      days.push({ label: d.toLocaleDateString('en-GB', { weekday: 'short' })[0], value: total });
    }
    return days;
  }, [sales.items]);

  const monthChart = useMemo(() => {
    const weeks = [] as { label: string; value: number }[];
    for (let w = 3; w >= 0; w--) {
      const end = new Date(); end.setDate(end.getDate() - w * 7);
      const start = new Date(end); start.setDate(start.getDate() - 6);
      const total = sales.items.filter((s) => { const d = new Date(s.createdAt); return d >= start && d <= end; }).reduce((a, s) => a + s.total, 0);
      weeks.push({ label: `Wk ${4 - w}`, value: total });
    }
    return weeks;
  }, [sales.items]);

  const profitTrend = useMemo(() => {
    const days = [] as { label: string; value: number }[];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const daySales = sales.items.filter((s) => isSameDay(new Date(s.createdAt), d));
      const dayExpenses = expenses.items.filter((e) => isSameDay(new Date(e.date), d)).reduce((a, e) => a + e.amount, 0);
      const profit = daySales.reduce((a, s) => a + s.profit, 0) - dayExpenses;
      days.push({ label: d.toLocaleDateString('en-GB', { weekday: 'short' })[0], value: Math.max(0, profit) });
    }
    return days;
  }, [sales.items, expenses.items]);

  const topProducts = useMemo(() => {
    const map = new Map<string, number>();
    sales.items.forEach((s) => s.items.forEach((it) => map.set(it.name, (map.get(it.name) || 0) + it.subtotal)));
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, value]) => ({ label: name.split(' ')[0], value }));
  }, [sales.items]);

  const expenseByCategory = useMemo(() => {
    const map = new Map<string, number>();
    expenses.items.forEach((e) => map.set(e.category, (map.get(e.category) || 0) + e.amount));
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([label, value]) => ({ label, value }));
  }, [expenses.items]);

  const recentSales = useMemo(() => [...sales.items].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 5), [sales.items]);

  const showChecklist = !business?.firstSaleDone && sales.items.length === 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      {!isWide && <MobileHeader title="Dashboard" />}
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl * 2 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.brand} />}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, color: t.textMuted }}>Welcome back,</Text>
            <Text style={{ fontSize: 21, fontWeight: '800', color: t.text }}>{user?.fullName?.split(' ')[0]} — {business?.name}</Text>
            {business?.isDemo && <View style={{ marginTop: 6 }}><Badge label="DEMO DASHBOARD" tone="warning" /></View>}
          </View>
          <Pressable onPress={() => navigation.navigate('MoreTab', { screen: 'Notifications' })} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="notifications-outline" size={20} color={t.text} />
            {(metrics.lowStock.length + metrics.followUpsDue + moneyAtRisk.totalCount) > 0 && <View style={{ position: 'absolute', top: 8, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: t.danger }} />}
          </Pressable>
        </View>

        {/* Prominent quick action — POS/sales is a primary function, so it
            gets a highly visible entry point right at the top of the
            dashboard in addition to the always-available POS tab. */}
        <Pressable
          onPress={() => navigation.navigate('SalesTab', { screen: 'POSHome' })}
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: t.brand, borderRadius: radius.md, paddingVertical: 15, marginBottom: spacing.lg, shadowColor: t.brand, shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3 }}
        >
          <Ionicons name="cart" size={19} color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15.5 }}>+ New Sale · Open POS</Text>
        </Pressable>

        {showChecklist && (
          <Card style={{ marginBottom: spacing.lg, backgroundColor: t.brandLight, borderColor: t.brand }}>
            <Text style={{ fontWeight: '800', color: t.brandDark, fontSize: 15, marginBottom: 8 }}>🚀 Get your business ready in 5 minutes</Text>
            <ChecklistItem done={products.items.length > 0} label="Add your first product or service" onPress={() => navigation.navigate('InventoryTab', { screen: 'ProductForm' })} theme={t} />
            <ChecklistItem done={customers.items.length > 0} label="Add your first customer" onPress={() => navigation.navigate('CustomersTab', { screen: 'CustomerForm' })} theme={t} />
            <ChecklistItem done={sales.items.length > 0} label="Complete your first sale" onPress={() => navigation.navigate('SalesTab')} theme={t} />
          </Card>
        )}

        {/* Financial Intelligence (Today) — powered by lib/financeEngine.ts,
            the same engine used by Reports, so figures always agree. */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginBottom: spacing.md }}>
          <StatCard label="Today's Sales" value={formatMoney(finSummary.netSales, currency)} icon="cash-outline" color={t.success} />
          <StatCard label="Today's COGS" value={formatMoney(finSummary.cogs, currency)} icon="cube-outline" color={t.purple} />
          <StatCard label="Today's Gross Profit" value={formatMoney(finSummary.grossProfit, currency)} icon="trending-up-outline" color={t.brand} />
          <StatCard label="Today's Expenses" value={formatMoney(finSummary.expensesTotal, currency)} icon="receipt-outline" color={t.danger} />
          <StatCard label="Today's Net Profit" value={formatMoney(finSummary.netProfit, currency)} icon="wallet-outline" color={finSummary.netProfit >= 0 ? t.success : t.danger} />
          <StatCard label="Gross Margin %" value={`${finSummary.grossMarginPct.toFixed(1)}%`} icon="analytics-outline" color={t.info} />
          <StatCard label="Transactions" value={String(finSummary.transactionCount)} icon="swap-horizontal-outline" color={t.info} onPress={() => navigation.navigate('SalesTab', { screen: 'SalesHistory' })} />
          <StatCard label="Customers Served" value={String(finSummary.customersServed)} icon="people-outline" color={t.info} />
        </View>

        {/* Inventory intelligence — unchanged ExpiryGuard figures, with the
            explicitly-requested "Expired Stock" card added alongside them. */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginBottom: spacing.md }}>
          <StatCard label="Money At Risk" value={formatMoney(moneyAtRisk.totalValue, currency)} icon="warning-outline" color={t.danger} hint={`${moneyAtRisk.totalCount} item(s)`} onPress={() => goToInventory(undefined)} />
          <StatCard label="Low Stock Items" value={String(metrics.lowStock.length)} icon="alert-circle-outline" color={t.accent} onPress={() => navigation.navigate('InventoryTab', { screen: 'InventoryLog', params: { initialTab: 'Low Stock' } })} />
          <StatCard label="Expired Stock" value={String(moneyAtRisk.expired.count)} icon="close-circle-outline" color={t.danger} hint={formatMoney(moneyAtRisk.expired.value, currency)} onPress={() => goToInventory('expired')} />
          <StatCard label="Expiring Soon" value={String(expiringSoonCount)} icon="hourglass-outline" color={t.purple} hint="Within 90 days" onPress={() => goToInventory(undefined)} />
          <StatCard label="Inventory Value" value={formatMoney(metrics.inventoryValue, currency)} icon="cube-outline" color={t.info} onPress={() => navigation.navigate('InventoryTab', { screen: 'InventoryLog', params: { initialTab: 'Valuation' } })} />
        </View>

        {/* Other supporting stats (unchanged) */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginBottom: spacing.lg }}>
          <StatCard label="Pending Appointments" value={String(metrics.pendingAppointments)} icon="calendar-outline" color={t.purple} onPress={() => navigation.navigate('MoreTab', { screen: 'Appointments' })} />
          <StatCard label="Follow-ups Due" value={String(metrics.followUpsDue)} icon="alarm-outline" color={t.accent} onPress={() => navigation.navigate('MoreTab', { screen: 'FollowUps' })} />
          <StatCard label="Outstanding Credit" value={formatMoney(metrics.outstandingCredit, currency)} icon="card-outline" color={t.info} />
        </View>

        {/* MONEY AT RISK deep-dive (powered by the ExpiryGuard engine) */}
        <Card style={{ marginBottom: spacing.lg, borderColor: moneyAtRisk.totalValue > 0 ? t.danger : t.border }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="shield-checkmark-outline" size={18} color={t.danger} />
              <Text style={{ fontSize: 15, fontWeight: '800', color: t.text }}>Money At Risk</Text>
              <Badge label="ExpiryGuard" tone="danger" />
            </View>
            <Text style={{ fontSize: 18, fontWeight: '800', color: t.danger }}>{formatMoney(moneyAtRisk.totalValue, currency)}</Text>
          </View>
          <Text style={{ fontSize: 12, color: t.textMuted, marginBottom: spacing.md }}>Cost value of stock expiring within 90 days — Value At Risk = Quantity × Cost Price</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <RiskBucketCard label="Expired" count={moneyAtRisk.expired.count} value={moneyAtRisk.expired.value} tone="danger" theme={t} currency={currency} onPress={() => goToInventory('expired')} />
            <RiskBucketCard label="Critical" sublabel="≤30 days" count={moneyAtRisk.critical.count} value={moneyAtRisk.critical.value} tone="danger" theme={t} currency={currency} onPress={() => goToInventory('critical')} />
            <RiskBucketCard label="Warning" sublabel="31–60 days" count={moneyAtRisk.warning.count} value={moneyAtRisk.warning.value} tone="warning" theme={t} currency={currency} onPress={() => goToInventory('warning')} />
            <RiskBucketCard label="Watch" sublabel="61–90 days" count={moneyAtRisk.watch.count} value={moneyAtRisk.watch.value} tone="info" theme={t} currency={currency} onPress={() => goToInventory('watch')} />
          </View>
        </Card>

        {/* EXPIRY ALERTS */}
        <Text style={{ fontSize: 16, fontWeight: '800', color: t.text, marginBottom: spacing.md }}>Expiry Alerts</Text>
        <Card noPad style={{ marginBottom: spacing.lg }}>
          <AlertRow icon="close-circle-outline" label="Expired" count={moneyAtRisk.expired.count} tone="danger" theme={t} onPress={() => goToInventory('expired')} last={false} />
          <AlertRow icon="alert-circle-outline" label="Expires within 30 days" count={moneyAtRisk.critical.count} tone="danger" theme={t} onPress={() => goToInventory('critical')} last={false} />
          <AlertRow icon="hourglass-outline" label="Expires within 60 days" count={moneyAtRisk.warning.count} tone="warning" theme={t} onPress={() => goToInventory('warning')} last={false} />
          <AlertRow icon="calendar-outline" label="Expires within 90 days" count={moneyAtRisk.watch.count} tone="info" theme={t} onPress={() => goToInventory('watch')} last />
        </Card>

        {/* STOCK THAT NEEDS ATTENTION */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: t.text }}>Stock That Needs Attention</Text>
          {attentionItems.length > 0 && (
            <Pressable onPress={() => goToInventory(undefined)}>
              <Text style={{ fontSize: 12.5, color: t.brand, fontWeight: '700' }}>View All</Text>
            </Pressable>
          )}
        </View>
        {attentionItems.length === 0 ? (
          <Card style={{ marginBottom: spacing.lg }}>
            <EmptyState icon="checkmark-done-circle-outline" title="Nothing urgent right now" subtitle="Products nearing expiry or already expired will show up here." />
          </Card>
        ) : (
          <View style={{ marginBottom: spacing.lg, gap: 8 }}>
            {attentionItems.map((item) => (
              <Pressable key={item.product.id} onPress={() => navigation.navigate('InventoryTab', { screen: 'ProductForm', params: { productId: item.product.id } })}>
                <Card>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flex: 1, marginRight: 10 }}>
                      <Text style={{ fontWeight: '700', color: t.text, fontSize: 14 }} numberOfLines={1}>{item.product.name}</Text>
                      <Text style={{ fontSize: 11.5, color: t.textMuted, marginTop: 3 }}>Batch: {item.product.batchNumber || '-'} · Qty: {item.product.quantity}</Text>
                      <Text style={{ fontSize: 11.5, color: t.textMuted, marginTop: 2 }}>
                        Expiry: {formatDate(item.product.expiryDate)} · {formatDaysRemainingLabel(item.daysRemaining)}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <RiskStatusBadge status={item.status} />
                      <Text style={{ fontWeight: '800', color: t.text, fontSize: 13, marginTop: 8 }}>{formatMoney(item.costValue, currency)}</Text>
                    </View>
                  </View>
                </Card>
              </Pressable>
            ))}
          </View>
        )}

        <ChartCard title="Sales This Week" theme={t}>
          <BarChart data={weekChart} color={t.brand} formatValue={(v) => (v > 999 ? `${Math.round(v / 1000)}k` : String(v))} />
        </ChartCard>
        <ChartCard title="Sales This Month (by week)" theme={t}>
          <BarChart data={monthChart} color={t.info} formatValue={(v) => (v > 999 ? `${Math.round(v / 1000)}k` : String(v))} />
        </ChartCard>
        <ChartCard title="Profit Trend (7 days)" theme={t}>
          <BarChart data={profitTrend} color={t.success} formatValue={(v) => (v > 999 ? `${Math.round(v / 1000)}k` : String(v))} />
        </ChartCard>
        <ChartCard title="Top Products & Services" theme={t}>
          {topProducts.length ? <BarChart data={topProducts} color={t.purple} formatValue={(v) => (v > 999 ? `${Math.round(v / 1000)}k` : String(v))} /> : <EmptyState icon="cube-outline" title="No sales yet" subtitle="Top products will appear once you make sales." />}
        </ChartCard>
        <ChartCard title="Expenses by Category" theme={t}>
          {expenseByCategory.length ? <BarChart data={expenseByCategory} color={t.danger} formatValue={(v) => (v > 999 ? `${Math.round(v / 1000)}k` : String(v))} /> : <EmptyState icon="wallet-outline" title="No expenses recorded" subtitle="Track spending to see the breakdown here." />}
        </ChartCard>

        <Text style={{ fontSize: 16, fontWeight: '800', color: t.text, marginTop: spacing.md, marginBottom: spacing.md }}>Recent Transactions</Text>
        <Card noPad>
          {recentSales.length === 0 ? (
            <View style={{ padding: spacing.lg }}>
              <EmptyState icon="receipt-outline" title="No transactions yet" subtitle="Sales from the POS will show up here." actionLabel="Go to Sales" onAction={() => navigation.navigate('SalesTab')} />
            </View>
          ) : (
            recentSales.map((s, idx) => (
              <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderBottomWidth: idx === recentSales.length - 1 ? 0 : 1, borderBottomColor: t.border }}>
                <Avatar name={s.customerName || 'Walk-in'} size={38} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={{ fontWeight: '700', color: t.text, fontSize: 14 }}>{s.customerName || 'Walk-in Customer'}</Text>
                  <Text style={{ fontSize: 12, color: t.textMuted, marginTop: 2 }}>{formatDateTime(s.createdAt)} · {s.receiptNo}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ fontWeight: '800', color: t.text }}>{formatMoney(s.total, currency)}</Text>
                  <Badge label={s.paymentMethod.toUpperCase()} tone={s.paymentMethod === 'credit' ? 'warning' : 'success'} />
                </View>
              </View>
            ))
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

function ChecklistItem({ done, label, onPress, theme }: { done: boolean; label: string; onPress: () => void; theme: any }) {
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 7 }}>
      <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={done ? theme.success : theme.brandDark} />
      <Text style={{ marginLeft: 10, fontSize: 13.5, color: theme.brandDark, fontWeight: '600', textDecorationLine: done ? 'line-through' : 'none' }}>{label}</Text>
    </Pressable>
  );
}

function ChartCard({ title, children, theme }: { title: string; children: React.ReactNode; theme: any }) {
  return (
    <Card style={{ marginBottom: spacing.md }}>
      <Text style={{ fontSize: 14.5, fontWeight: '700', color: theme.text, marginBottom: 14 }}>{title}</Text>
      {children}
    </Card>
  );
}

function RiskBucketCard({ label, sublabel, count, value, tone, theme, currency, onPress }: { label: string; sublabel?: string; count: number; value: number; tone: 'danger' | 'warning' | 'info'; theme: any; currency?: string; onPress: () => void }) {
  const toneColor = tone === 'danger' ? theme.danger : tone === 'warning' ? theme.accent : theme.info;
  return (
    <Pressable onPress={onPress} style={{ flex: 1, minWidth: 140 }}>
      <View style={{ backgroundColor: toneColor + '15', borderRadius: radius.md, borderWidth: 1, borderColor: toneColor + '40', padding: spacing.md }}>
        <Text style={{ fontSize: 12.5, fontWeight: '800', color: toneColor }}>{label}</Text>
        {sublabel ? <Text style={{ fontSize: 10.5, color: theme.textMuted, marginTop: 1 }}>{sublabel}</Text> : null}
        <Text style={{ fontSize: 15, fontWeight: '800', color: theme.text, marginTop: 8 }}>{formatMoney(value, currency)}</Text>
        <Text style={{ fontSize: 11, color: theme.textMuted, marginTop: 2 }}>{count} item(s)</Text>
      </View>
    </Pressable>
  );
}

function AlertRow({ icon, label, count, tone, theme, onPress, last }: { icon: keyof typeof Ionicons.glyphMap; label: string; count: number; tone: 'danger' | 'warning' | 'info'; theme: any; onPress: () => void; last?: boolean }) {
  const toneColor = tone === 'danger' ? theme.danger : tone === 'warning' ? theme.accent : theme.info;
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: 14, borderBottomWidth: last ? 0 : 1, borderBottomColor: theme.border }}>
      <View style={{ width: 36, height: 36, borderRadius: radius.md, backgroundColor: toneColor + '20', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
        <Ionicons name={icon} size={18} color={toneColor} />
      </View>
      <Text style={{ flex: 1, fontSize: 13.5, fontWeight: '600', color: theme.text }}>{label}</Text>
      <Badge label={`${count}`} tone={count > 0 ? tone : 'neutral'} />
      <Ionicons name="chevron-forward" size={17} color={theme.textFaint} style={{ marginLeft: 8 }} />
    </Pressable>
  );
}

function RiskStatusBadge({ status }: { status: RiskStatus }) {
  const map: Record<RiskStatus, { label: string; tone: 'danger' | 'warning' | 'info' }> = {
    expired: { label: 'EXPIRED', tone: 'danger' },
    critical: { label: 'CRITICAL', tone: 'danger' },
    warning: { label: 'WARNING', tone: 'warning' },
    watch: { label: 'WATCH', tone: 'info' },
  };
  const cfg = map[status];
  return <Badge label={cfg.label} tone={cfg.tone} />;
}
