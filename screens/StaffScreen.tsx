import React from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { useStaff } from '../lib/useStaff';
import { ROLE_LABELS, SUBSCRIPTION_PLANS } from '../lib/types';
import ScreenHeader from '../components/ScreenHeader';
import Avatar from '../components/Avatar';
import Badge from '../components/Badge';
import EmptyState from '../components/EmptyState';

export default function StaffScreen({ navigation }: any) {
  const t = useTheme();
  const { business } = useAuth();
  const staff = useStaff();
  const limit = SUBSCRIPTION_PLANS[business?.subscriptionTier || 'FREE'].limits.maxUsers;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScreenHeader
        title="Staff & Team"
        subtitle={`${staff.items.length} of ${limit >= 999 ? 'unlimited' : limit} users used`}
        onBack={() => navigation.goBack()}
        right={<Pressable onPress={() => navigation.navigate('StaffForm')}><Ionicons name="add-circle" size={28} color={t.brand} /></Pressable>}
      />
      <FlatList
        data={staff.items}
        keyExtractor={(s) => s.id}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}
        ListEmptyComponent={<EmptyState icon="people-circle-outline" title="No team members yet" subtitle="Add staff to give them access with the right permissions." actionLabel="Add Staff" onAction={() => navigation.navigate('StaffForm')} />}
        renderItem={({ item }) => (
          <Pressable onPress={() => navigation.navigate('StaffForm', { staffId: item.id })} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: t.border }}>
            <Avatar name={item.fullName} color={item.avatarColor} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ fontWeight: '700', color: t.text, fontSize: 14.5 }}>{item.fullName}</Text>
              <Text style={{ fontSize: 12, color: t.textMuted, marginTop: 2 }}>{item.email}</Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Badge label={ROLE_LABELS[item.role]} tone="brand" />
              {!item.active && <Badge label="INACTIVE" tone="neutral" />}
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
