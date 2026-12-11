import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { ROLE_LABELS, SUBSCRIPTION_PLANS } from '../lib/types';
import { useIsWideScreen } from '../lib/responsive';
import Card from '../components/Card';
import ListRow from '../components/ListRow';
import Avatar from '../components/Avatar';
import Badge from '../components/Badge';
import MobileHeader from '../components/MobileHeader';

export default function MoreMenuScreen({ navigation }: any) {
  const t = useTheme();
  const isWide = useIsWideScreen();
  const { user, business, hasProductFeature } = useAuth();

  const menu: { icon: keyof typeof Ionicons.glyphMap; label: string; subtitle: string; screen: string; color: string }[] = [
  { icon: 'receipt-outline', label: 'Sales History', subtitle: 'Every transaction, invoice & return', screen: 'SalesHistory', color: t.brand },
  { icon: 'wallet-outline', label: 'Expenses', subtitle: 'Track spending & receipts', screen: 'Expenses', color: t.danger },
  { icon: 'calendar-outline', label: 'Appointments', subtitle: 'Bookings calendar & schedule', screen: 'Appointments', color: t.purple },
  { icon: 'alarm-outline', label: 'Follow-ups', subtitle: 'Reminders due for customers', screen: 'FollowUps', color: t.accent },
  { icon: 'people-circle-outline', label: 'Staff', subtitle: 'Manage your team & roles', screen: 'Staff', color: t.info },
  { icon: 'notifications-outline', label: 'Notifications', subtitle: 'Smart alerts & reminders', screen: 'Notifications', color: t.accent },
  { icon: 'search-outline', label: 'Search', subtitle: 'Find anything across your business', screen: 'Search', color: t.textMuted },
  { icon: 'card-outline', label: 'Subscription & Billing', subtitle: 'Manage your plan', screen: 'Subscription', color: t.success },
  { icon: 'settings-outline', label: 'Settings', subtitle: 'Business profile & preferences', screen: 'Settings', color: t.textMuted },
];

if (business?.productPackage === 'CLINIC_HMS') {
  menu.splice(0, 0, {
    icon: 'medkit-outline',
    label: 'Clinic HMS',
    subtitle: 'Patients, visits & clinical records',
    screen: 'ClinicHMS',
    color: t.purple,
  });

  if (user?.role === 'owner' || user?.role === 'manager') {
    menu.splice(1, 0, {
      icon: 'pricetags-outline',
      label: 'Billing Configuration',
      subtitle: 'Manage clinic services & prices',
      screen: 'BillingConfiguration',
      color: t.success,
    });
  }
}

if (user?.role === 'owner' || user?.role === 'manager' || user?.role === 'accountant') {
  menu.splice(5, 0, {
    icon: 'bar-chart-outline',
    label: 'Reports',
    subtitle: 'Sales, profit & inventory reports',
    screen: 'Reports',
    color: t.brand,
  });
}

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      {!isWide && <MobileHeader title="More" />}
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
        <Text style={{ fontSize: 21, fontWeight: '800', color: t.text, marginBottom: spacing.lg }}>More</Text>

        <Card style={{ marginBottom: spacing.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Avatar name={user?.fullName || '?'} size={52} color={user?.avatarColor} />
            <View style={{ marginLeft: 12, flex: 1 }}>
              <Text style={{ fontWeight: '800', color: t.text, fontSize: 15.5 }}>{user?.fullName}</Text>
              <Text style={{ fontSize: 12.5, color: t.textMuted, marginTop: 2 }}>{business?.name}</Text>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                <Badge label={ROLE_LABELS[user?.role || 'owner']} tone="brand" />
                <Badge label={SUBSCRIPTION_PLANS[business?.subscriptionTier || 'FREE'].name + ' plan'} tone="info" />
              </View>
            </View>
          </View>
        </Card>

        <Card noPad>
          {menu.map((m, i) => (
            <View key={m.screen} style={{ paddingHorizontal: spacing.lg }}>
              <ListRow
                title={m.label}
                subtitle={m.subtitle}
                left={<View style={{ width: 38, height: 38, borderRadius: radius.md, backgroundColor: m.color + '20', alignItems: 'center', justifyContent: 'center' }}><Ionicons name={m.icon} size={19} color={m.color} /></View>}
                showChevron
                onPress={() => (m.screen === 'SalesHistory' ? navigation.navigate('SalesTab', { screen: 'SalesHistory' }) : navigation.navigate(m.screen))}
              />
            </View>
          ))}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}


