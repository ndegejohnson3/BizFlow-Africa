import React, { useMemo } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { useSupabaseProducts } from '../lib/useSupabaseProducts';
import { useSupabaseCustomers } from '../lib/useSupabaseCustomers';
import { useSupabaseAppointments } from '../lib/useSupabaseAppointments';
import { useSupabaseFollowUps } from '../lib/useSupabaseFollowUps';
import { formatMoney, formatDate, isSameDay } from '../lib/format';
import { daysRemainingFor } from '../lib/inventoryIntel';
import ScreenHeader from '../components/ScreenHeader';
import Card from '../components/Card';
import Badge from '../components/Badge';
import EmptyState from '../components/EmptyState';

interface Alert {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  title: string;
  subtitle: string;
  tone: any;
  // Lower priority number = shown first (more urgent). Ties are broken by
  // score, descending (bigger score = more urgent within the same priority).
  priority: number;
  score: number;
}

export default function NotificationsScreen({ navigation }: any) {
  const t = useTheme();
  const { business, updateBusiness } = useAuth();
  const products = useSupabaseProducts();
const customers = useSupabaseCustomers();
const appointments = useSupabaseAppointments();
const followUps = useSupabaseFollowUps();
  const today = new Date();

  // Alerts are sorted by real business urgency, not by category: already-
  // expired / zero-stock issues surface first, then critical expiries and
  // low stock, then money owed and time-sensitive reminders.
  const alerts = useMemo(() => {
    const list: Alert[] = [];

    if (business?.notifyLowStock) {
      products.items.filter((p) => p.active && !p.isService && p.quantity <= p.reorderLevel).forEach((p) => {
        const outOfStock = p.quantity <= 0;
        list.push({
          icon: 'alert-circle-outline',
          color: t.danger,
          title: outOfStock ? `Out of stock: ${p.name}` : `Low stock: ${p.name}`,
          subtitle: outOfStock ? 'No units remaining \u2014 restock as soon as possible' : `Only ${p.quantity} left \u2014 reorder level is ${p.reorderLevel}`,
          tone: 'danger',
          priority: outOfStock ? 0 : 2,
          score: p.reorderLevel - p.quantity,
        });
      });
    }

    if (business?.notifyExpiry) {
      products.items.filter((p) => p.expiryDate && p.active && !p.isService).forEach((p) => {
        const daysLeft = daysRemainingFor(p.expiryDate) ?? 999;
        if (daysLeft > 30) return;
        const expired = daysLeft < 0;
        list.push({
          icon: expired ? 'close-circle-outline' : 'hourglass-outline',
          color: expired ? t.danger : t.accent,
          title: expired ? `Expired: ${p.name}` : `Expiring soon: ${p.name}`,
          subtitle: expired
            ? `Expired ${Math.abs(daysLeft)} day(s) ago \u00b7 Batch ${p.batchNumber || '-'}`
            : `Expires ${formatDate(p.expiryDate)} (${daysLeft}d) \u00b7 Batch ${p.batchNumber || '-'}`,
          tone: expired ? 'danger' : 'warning',
          priority: expired ? 0 : 1,
          score: p.quantity * p.costPrice, // bigger value at risk = more urgent
        });
      });
    }

    if (business?.notifyFollowups) {
      followUps.items.filter((f) => f.status === 'pending' && new Date(f.dueDate) <= today).forEach((f) => {
        const daysOverdue = Math.max(0, Math.round((today.getTime() - new Date(f.dueDate).getTime()) / 86400000));
        list.push({
          icon: 'alarm-outline',
          color: t.accent,
          title: `Follow-up due: ${f.customerName}`,
          subtitle: daysOverdue > 0 ? `${f.reason} \u00b7 ${daysOverdue}d overdue` : f.reason,
          tone: 'warning',
          priority: daysOverdue > 0 ? 1 : 3,
          score: daysOverdue,
        });
      });
    }

    if (business?.notifyPayments) {
      customers.items.filter((c) => c.outstandingBalance > 0).forEach((c) => {
        list.push({
          icon: 'card-outline',
          color: t.info,
          title: `Outstanding balance: ${c.fullName}`,
          subtitle: `Owes ${formatMoney(c.outstandingBalance, business?.currency)}`,
          tone: 'info',
          priority: 3,
          score: c.outstandingBalance,
        });
      });
    }

    if (business?.notifyAppointments) {
      appointments.items.filter((a) => isSameDay(new Date(a.date), today) && (a.status === 'scheduled' || a.status === 'confirmed')).forEach((a) => {
        list.push({
          icon: 'calendar-outline',
          color: t.purple,
          title: `Appointment today: ${a.customerName}`,
          subtitle: `${a.service} at ${a.time}`,
          tone: 'brand',
          priority: 4,
          score: 0,
        });
      });
    }

    return list.sort((a, b) => a.priority - b.priority || b.score - a.score);
  }, [business, products.items, customers.items, appointments.items, followUps.items]);

  const toggle = (key: 'notifyLowStock' | 'notifyExpiry' | 'notifyPayments' | 'notifyAppointments' | 'notifyFollowups') => {
    updateBusiness({ [key]: !business?.[key] } as any);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScreenHeader title="Notifications" subtitle={`${alerts.length} active alert(s) \u00b7 sorted by urgency`} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
        {alerts.length === 0 ? (
          <EmptyState icon="checkmark-done-circle-outline" title="You're all caught up!" subtitle="No urgent alerts right now." />
        ) : (
          alerts.map((a, idx) => (
            <Card key={idx} style={{ marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                <View style={{ width: 38, height: 38, borderRadius: radius.md, backgroundColor: a.color + '20', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                  <Ionicons name={a.icon} size={18} color={a.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: t.text, fontSize: 13.5 }}>{a.title}</Text>
                  <Text style={{ fontSize: 12, color: t.textMuted, marginTop: 2 }}>{a.subtitle}</Text>
                </View>
                {a.priority === 0 && <Badge label="URGENT" tone="danger" />}
              </View>
            </Card>
          ))
        )}

        <Text style={{ fontWeight: '800', color: t.text, marginTop: spacing.xl, marginBottom: spacing.md }}>Alert Preferences</Text>
        <Card noPad>
          <PrefRow label="Low stock alerts" value={!!business?.notifyLowStock} onChange={() => toggle('notifyLowStock')} theme={t} />
          <PrefRow label="Expiring product alerts" value={!!business?.notifyExpiry} onChange={() => toggle('notifyExpiry')} theme={t} />
          <PrefRow label="Outstanding payment alerts" value={!!business?.notifyPayments} onChange={() => toggle('notifyPayments')} theme={t} />
          <PrefRow label="Appointment reminders" value={!!business?.notifyAppointments} onChange={() => toggle('notifyAppointments')} theme={t} />
          <PrefRow label="Follow-up reminders" value={!!business?.notifyFollowups} onChange={() => toggle('notifyFollowups')} theme={t} last />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

function PrefRow({ label, value, onChange, theme, last }: { label: string; value: boolean; onChange: () => void; theme: any; last?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingVertical: 13, borderBottomWidth: last ? 0 : 1, borderBottomColor: theme.border }}>
      <Text style={{ fontSize: 13.5, color: theme.text, fontWeight: '600', flex: 1 }}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: theme.brand, false: theme.border }} thumbColor="#fff" />
    </View>
  );
}
