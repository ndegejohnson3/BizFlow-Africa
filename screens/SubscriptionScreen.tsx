import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { useSupabaseSubscriptions } from '../lib/useSupabaseSubscriptions';
import { useSupabaseCustomers } from '../lib/useSupabaseCustomers';
import { useSupabaseProducts } from '../lib/useSupabaseProducts';
import { useStaff } from '../lib/useStaff';
import { SUBSCRIPTION_PLANS, SubscriptionTier } from '../lib/types';
import ScreenHeader from '../components/ScreenHeader';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import ConfirmModal from '../components/ConfirmModal';

export default function SubscriptionScreen({ navigation }: any) {
  const t = useTheme();
  const { business, updateBusiness } = useAuth();
 const subs = useSupabaseSubscriptions();
  const customers = useSupabaseCustomers();
const products = useSupabaseProducts();
  const staff = useStaff();
  const [pendingTier, setPendingTier] = useState<SubscriptionTier | null>(null);

  const currentTier = business?.subscriptionTier || 'FREE';
  const currentPlan = SUBSCRIPTION_PLANS[currentTier];

  const confirmUpgrade = async () => {
    if (!pendingTier) return;
    await updateBusiness({ subscriptionTier: pendingTier });
    await subs.add({ tier: pendingTier, status: 'active', startedAt: new Date().toISOString() });
    setPendingTier(null);
  };

  const usage = [
    { label: 'Staff Users', used: staff.items.length + 1, limit: currentPlan.limits.maxUsers },
    { label: 'Customers', used: customers.items.length, limit: currentPlan.limits.maxCustomers },
    { label: 'Products', used: products.items.filter((p) => !p.isService).length, limit: currentPlan.limits.maxProducts },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScreenHeader title="Subscription & Billing" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
        <Card style={{ marginBottom: spacing.lg, backgroundColor: t.brandDark, borderColor: t.brandDark }}>
          <Text style={{ color: '#CFFAFE', fontSize: 12 }}>Current Plan</Text>
          <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 4 }}>{currentPlan.name}</Text>
          <Text style={{ color: '#A7F3D0', fontSize: 12.5, marginTop: 4 }}>{currentPlan.price === 0 ? 'Free forever' : `KSh ${currentPlan.price.toLocaleString()} / month`}</Text>
        </Card>

        <Text style={{ fontWeight: '800', color: t.text, marginBottom: spacing.md }}>Your Usage</Text>
        <Card style={{ marginBottom: spacing.lg }}>
          {usage.map((u) => {
            const pct = u.limit >= 999 ? 0.15 : Math.min(1, u.used / u.limit);
            return (
              <View key={u.label} style={{ marginBottom: 14 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={{ fontSize: 13, color: t.text, fontWeight: '600' }}>{u.label}</Text>
                  <Text style={{ fontSize: 12, color: t.textMuted }}>{u.used} / {u.limit >= 999 ? '∞' : u.limit}</Text>
                </View>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: t.bg, overflow: 'hidden' }}>
                  <View style={{ height: 8, width: `${pct * 100}%`, backgroundColor: pct > 0.85 ? t.danger : t.brand, borderRadius: 4 }} />
                </View>
              </View>
            );
          })}
        </Card>

        <Text style={{ fontWeight: '800', color: t.text, marginBottom: spacing.md }}>Available Plans</Text>
        {(Object.keys(SUBSCRIPTION_PLANS) as SubscriptionTier[]).map((key) => {
          const plan = SUBSCRIPTION_PLANS[key];
          const isCurrent = key === currentTier;
          return (
            <Card key={key} style={{ marginBottom: spacing.md, borderColor: isCurrent ? t.brand : t.border, borderWidth: isCurrent ? 2 : 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View>
                  <Text style={{ fontWeight: '800', fontSize: 16, color: t.text }}>{plan.name}</Text>
                  <Text style={{ fontSize: 12, color: t.textMuted, marginTop: 2 }}>{plan.blurb}</Text>
                </View>
                {isCurrent && <Badge label="CURRENT" tone="brand" />}
              </View>
              <Text style={{ fontSize: 20, fontWeight: '800', color: t.text, marginTop: 10 }}>{plan.price === 0 ? 'Free' : `KSh ${plan.price.toLocaleString()}/mo`}</Text>
              <Text style={{ fontSize: 12, color: t.textMuted, marginTop: 6 }}>
                Up to {plan.limits.maxUsers >= 999 ? 'unlimited' : plan.limits.maxUsers} users · {plan.limits.maxCustomers >= 999999 ? 'unlimited' : plan.limits.maxCustomers.toLocaleString()} customers · {plan.limits.maxProducts >= 999999 ? 'unlimited' : plan.limits.maxProducts.toLocaleString()} products
              </Text>
              {!isCurrent && (
                <View style={{ marginTop: spacing.md }}>
                  <Button title={plan.price === 0 ? 'Downgrade to Free' : 'Upgrade to ' + plan.name} onPress={() => setPendingTier(key)} variant={plan.price === 0 ? 'outline' : 'primary'} small />
                </View>
              )}
            </Card>
          );
        })}

        <Card style={{ marginTop: spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <Ionicons name="phone-portrait-outline" size={16} color={t.success} />
            <Text style={{ fontWeight: '700', color: t.text, fontSize: 13 }}>M-Pesa payments coming soon</Text>
          </View>
          <Text style={{ fontSize: 12, color: t.textMuted, lineHeight: 18 }}>
            The subscription system is fully architected for real billing. Plan changes here simulate the upgrade flow while M-Pesa STK Push and card payments are being integrated.
          </Text>
        </Card>
      </ScrollView>

      <ConfirmModal
        visible={!!pendingTier}
        title={`Switch to ${pendingTier ? SUBSCRIPTION_PLANS[pendingTier].name : ''}?`}
        message="This simulates a plan change for demo purposes. In production this step would trigger secure M-Pesa or card payment."
        confirmLabel="Confirm"
        onConfirm={confirmUpgrade}
        onCancel={() => setPendingTier(null)}
      />
    </SafeAreaView>
  );
}
