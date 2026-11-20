import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { getTable, setTable } from '../lib/storage';
import { Business, User, SubscriptionRecord, SupportRequest, AuditLog, SUBSCRIPTION_PLANS } from '../lib/types';
import { formatDate, formatDateTime } from '../lib/format';
import Card from '../components/Card';
import Badge from '../components/Badge';
import StatCard from '../components/StatCard';
import BarChart from '../components/BarChart';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';

export default function AdminScreen() {
  const t = useTheme();
  const { user, logout } = useAuth();
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [subs, setSubs] = useState<SubscriptionRecord[]>([]);
  const [support, setSupport] = useState<SupportRequest[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const load = async () => {
    setRefreshing(true);
    const [b, u, s, sr, al] = await Promise.all([
      getTable<Business>('businesses'), getTable<User>('users'), getTable<SubscriptionRecord>('subscriptions'), getTable<SupportRequest>('supportRequests'), getTable<AuditLog>('auditLogs'),
    ]);
    setBusinesses(b); setUsers(u); setSubs(s); setSupport(sr); setLogs(al);
    setRefreshing(false);
  };

  useEffect(() => { load(); }, []);

  const activeCount = subs.filter((s) => s.status === 'active').length;
  const trialCount = subs.filter((s) => s.status === 'trial').length;
  const monthlyRevenue = businesses.reduce((a, b) => a + SUBSCRIPTION_PLANS[b.subscriptionTier].price, 0);
  const totalUsers = users.filter((u) => u.role !== 'platform_admin').length;

  const growthChart = useMemo(() => {
    const months = [] as { label: string; value: number }[];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(); d.setMonth(d.getMonth() - i);
      const count = businesses.filter((b) => {
        const bd = new Date(b.createdAt);
        return bd.getFullYear() === d.getFullYear() && bd.getMonth() === d.getMonth();
      }).length;
      months.push({ label: d.toLocaleDateString('en-GB', { month: 'short' }), value: count });
    }
    return months;
  }, [businesses]);

  const resolveSupport = async (id: string) => {
    const updated = support.map((s) => (s.id === id ? { ...s, status: 'resolved' as const } : s));
    setSupport(updated);
    await setTable('supportRequests', updated);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={t.brand} />}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.lg }}>
          <View>
            <Text style={{ fontSize: 12, color: t.textMuted }}>Platform Admin</Text>
            <Text style={{ fontSize: 20, fontWeight: '800', color: t.text }}>{user?.fullName}</Text>
          </View>
          <Pressable onPress={() => setConfirmLogout(true)} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="log-out-outline" size={19} color={t.danger} />
          </Pressable>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginBottom: spacing.lg }}>
          <StatCard label="Registered Businesses" value={String(businesses.length)} icon="business-outline" color={t.brand} />
          <StatCard label="Active Subscriptions" value={String(activeCount)} icon="checkmark-circle-outline" color={t.success} />
          <StatCard label="Trial Accounts" value={String(trialCount)} icon="hourglass-outline" color={t.accent} />
          <StatCard label="Monthly Revenue (est.)" value={`KSh ${monthlyRevenue.toLocaleString()}`} icon="cash-outline" color={t.info} />
          <StatCard label="Total Platform Users" value={String(totalUsers)} icon="people-outline" color={t.purple} />
          <StatCard label="Open Support Requests" value={String(support.filter((s) => s.status === 'open').length)} icon="help-buoy-outline" color={t.danger} />
        </View>

        <Card style={{ marginBottom: spacing.lg }}>
          <Text style={{ fontWeight: '700', color: t.text, marginBottom: 14 }}>Business Growth (last 6 months)</Text>
          <BarChart data={growthChart} color={t.brand} />
        </Card>

        <Text style={{ fontWeight: '800', color: t.text, marginBottom: spacing.md }}>Registered Businesses</Text>
        <Card noPad style={{ marginBottom: spacing.lg }}>
          {businesses.map((b, idx) => {
            const sub = subs.filter((s) => s.businessId === b.id).sort((a, c) => new Date(c.startedAt).getTime() - new Date(a.startedAt).getTime())[0];
            return (
              <View key={b.id} style={{ padding: spacing.md, borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: t.border }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '700', color: t.text }}>{b.name}{b.isDemo ? '  🔹' : ''}</Text>
                    <Text style={{ fontSize: 11.5, color: t.textMuted, marginTop: 2 }}>{b.type} · {b.country} · Joined {formatDate(b.createdAt)}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Badge label={SUBSCRIPTION_PLANS[b.subscriptionTier].name} tone="brand" />
                    <Badge label={(sub?.status || 'active').toUpperCase()} tone={sub?.status === 'trial' ? 'warning' : 'success'} />
                  </View>
                </View>
              </View>
            );
          })}
        </Card>

        <Text style={{ fontWeight: '800', color: t.text, marginBottom: spacing.md }}>Support Requests</Text>
        {support.length === 0 ? <EmptyState icon="help-buoy-outline" title="No support requests" /> : support.map((s) => (
          <Card key={s.id} style={{ marginBottom: 8 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '700', color: t.text }}>{s.subject}</Text>
                <Text style={{ fontSize: 12, color: t.textMuted, marginTop: 3 }}>{s.businessName} · {formatDate(s.createdAt)}</Text>
                <Text style={{ fontSize: 12.5, color: t.text, marginTop: 6 }}>{s.message}</Text>
              </View>
              <Badge label={s.status.toUpperCase()} tone={s.status === 'open' ? 'warning' : 'success'} />
            </View>
            {s.status === 'open' && (
              <View style={{ marginTop: 10 }}>
                <Button title="Mark Resolved" onPress={() => resolveSupport(s.id)} small variant="outline" icon="checkmark-outline" />
              </View>
            )}
          </Card>
        ))}

        <Text style={{ fontWeight: '800', color: t.text, marginVertical: spacing.md }}>Recent System Activity</Text>
        {logs.length === 0 ? <EmptyState icon="pulse-outline" title="No activity recorded yet" /> : [...logs].reverse().slice(0, 15).map((l) => (
          <Card key={l.id} style={{ marginBottom: 6 }}>
            <Text style={{ fontSize: 12.5, color: t.text }}><Text style={{ fontWeight: '700' }}>{l.userName}</Text> {l.action} · {l.entity}</Text>
            <Text style={{ fontSize: 11, color: t.textFaint, marginTop: 3 }}>{formatDateTime(l.createdAt)}</Text>
          </Card>
        ))}
      </ScrollView>
      <ConfirmModal visible={confirmLogout} title="Log out?" confirmLabel="Log Out" danger onConfirm={logout} onCancel={() => setConfirmLogout(false)} />
    </SafeAreaView>
  );
}
