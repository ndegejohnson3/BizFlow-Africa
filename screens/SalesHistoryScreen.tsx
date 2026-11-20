import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { useCollection } from '../lib/useCollection';
import { formatMoney, formatDateTime } from '../lib/format';
import { Sale } from '../lib/types';
import { getPeriodRange, isTimestampInRange, ReportPeriod, REPORT_PERIOD_LABELS } from '../lib/financeEngine';
import ScreenHeader from '../components/ScreenHeader';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Input from '../components/Input';
import EmptyState from '../components/EmptyState';

const PERIODS: ReportPeriod[] = ['today', 'yesterday', 'this_week', 'this_month', 'all'];

export default function SalesHistoryScreen({ navigation }: any) {
  const t = useTheme();
  const { business } = useAuth();
  const sales = useCollection<Sale>('sales');
  const [period, setPeriod] = useState<ReportPeriod>('today');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const range = getPeriodRange(period);
    const q = search.trim().toLowerCase();
    return [...sales.items]
      .filter((s) => isTimestampInRange(s.createdAt, range))
      .filter((s) => !q || s.receiptNo.toLowerCase().includes(q) || (s.customerName || '').toLowerCase().includes(q))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [sales.items, period, search]);

  const totalForPeriod = filtered.reduce((a, s) => a + s.total, 0);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScreenHeader title="Sales History" subtitle={`${filtered.length} transaction(s) \u00b7 ${formatMoney(totalForPeriod, business?.currency)}`} onBack={() => navigation.goBack()} />
      <View style={{ padding: spacing.lg, paddingBottom: 0 }}>
        <Input value={search} onChangeText={setSearch} placeholder="Search by invoice # or customer" icon="search-outline" />
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.sm, flexWrap: 'wrap' }}>
          {PERIODS.map((p) => (
            <Pressable key={p} onPress={() => setPeriod(p)} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.full, backgroundColor: period === p ? t.brand : t.card, borderWidth: 1, borderColor: period === p ? t.brand : t.border }}>
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: period === p ? '#fff' : t.textMuted }}>{REPORT_PERIOD_LABELS[p]}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(s) => s.id}
        contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl }}
        ListEmptyComponent={<EmptyState icon="receipt-outline" title="No transactions in this period" subtitle="Sales completed at the POS will show up here." />}
        renderItem={({ item }) => (
          <Pressable onPress={() => navigation.navigate('SaleDetail', { saleId: item.id })}>
            <Card style={{ marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: t.text }}>{item.receiptNo}</Text>
                  <Text style={{ fontSize: 12, color: t.textMuted, marginTop: 3 }}>{item.customerName || 'Walk-in Customer'} \u00b7 {formatDateTime(item.createdAt)}</Text>
                  <Text style={{ fontSize: 11.5, color: t.textFaint, marginTop: 2 }}>{item.items.length} item(s) \u00b7 by {item.staffName || 'Unknown'}</Text>
                  {(item.totalReturned || 0) > 0 && <Text style={{ fontSize: 11, color: t.danger, marginTop: 2, fontWeight: '700' }}>Returned: {formatMoney(item.totalReturned || 0, business?.currency)}</Text>}
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={{ fontWeight: '800', color: t.text }}>{formatMoney(item.total, business?.currency)}</Text>
                  <Badge label={item.paymentMethod.toUpperCase()} tone={item.paymentMethod === 'credit' ? 'warning' : 'success'} />
                  <Badge label={(item.paymentStatus || 'paid').toUpperCase()} tone={item.paymentStatus === 'unpaid' ? 'danger' : item.paymentStatus === 'partial' ? 'warning' : 'neutral'} />
                </View>
              </View>
            </Card>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
