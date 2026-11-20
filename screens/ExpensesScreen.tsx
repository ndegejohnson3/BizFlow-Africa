import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { useCollection } from '../lib/useCollection';
import { formatMoney, formatDate } from '../lib/format';
import { Expense } from '../lib/types';
import { getPeriodRange, isDateOnlyInRange, ReportPeriod, REPORT_PERIOD_LABELS } from '../lib/financeEngine';
import ScreenHeader from '../components/ScreenHeader';
import Card from '../components/Card';
import Badge from '../components/Badge';
import EmptyState from '../components/EmptyState';

const FILTERS: ReportPeriod[] = ['today', 'this_week', 'this_month', 'last_month', 'all'];

export default function ExpensesScreen({ navigation }: any) {
  const t = useTheme();
  const { business } = useAuth();
  const expenses = useCollection<Expense>('expenses');
  const [filter, setFilter] = useState<ReportPeriod>('this_month');

  const filtered = useMemo(() => {
    const range = getPeriodRange(filter);
    return [...expenses.items]
      .filter((e) => isDateOnlyInRange(e.date, range))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [expenses.items, filter]);

  const total = filtered.reduce((a, e) => a + e.amount, 0);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScreenHeader
        title="Expenses"
        onBack={() => navigation.goBack()}
        right={<Pressable onPress={() => navigation.navigate('ExpenseForm')}><Ionicons name="add-circle" size={28} color={t.brand} /></Pressable>}
      />
      <View style={{ padding: spacing.lg, paddingBottom: 0 }}>
        <Card style={{ marginBottom: spacing.md, alignItems: 'center' }}>
          <Text style={{ fontSize: 22, fontWeight: '800', color: t.danger }}>{formatMoney(total, business?.currency)}</Text>
          <Text style={{ fontSize: 12, color: t.textMuted, marginTop: 4 }}>Total expenses — {REPORT_PERIOD_LABELS[filter]}</Text>
        </Card>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.sm, flexWrap: 'wrap' }}>
          {FILTERS.map((f) => (
            <Pressable key={f} onPress={() => setFilter(f)} style={{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.full, backgroundColor: filter === f ? t.brand : t.card, borderWidth: 1, borderColor: filter === f ? t.brand : t.border }}>
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: filter === f ? '#fff' : t.textMuted }}>{REPORT_PERIOD_LABELS[f]}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl }}
        ListEmptyComponent={<EmptyState icon="wallet-outline" title="No expenses recorded" subtitle="Log your business spending to track true profit." actionLabel="Add Expense" onAction={() => navigation.navigate('ExpenseForm')} />}
        renderItem={({ item }) => (
          <Card style={{ marginBottom: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', color: t.text }}>{item.category}</Text>
                <Text style={{ fontSize: 12, color: t.textMuted, marginTop: 3 }}>{formatDate(item.date)}{item.supplier ? ` · ${item.supplier}` : ''}</Text>
                {item.description ? <Text style={{ fontSize: 12, color: t.textFaint, marginTop: 3 }}>{item.description}</Text> : null}
                <Text style={{ fontSize: 11, color: t.textFaint, marginTop: 3 }}>
                  {item.staffName ? `Recorded by ${item.staffName}` : ''}{item.reference ? ` \u00b7 Ref: ${item.reference}` : ''}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontWeight: '800', color: t.danger }}>{formatMoney(item.amount, business?.currency)}</Text>
                <View style={{ marginTop: 6 }}><Badge label={item.paymentMethod.toUpperCase()} tone="neutral" /></View>
              </View>
            </View>
          </Card>
        )}
      />
    </SafeAreaView>
  );
}
