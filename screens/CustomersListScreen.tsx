import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { useSupabaseCustomers } from '../lib/useSupabaseCustomers';
import { formatMoney } from '../lib/format';
import { Customer } from '../lib/types';
import { useIsWideScreen } from '../lib/responsive';
import Input from '../components/Input';
import Avatar from '../components/Avatar';
import Badge from '../components/Badge';
import EmptyState from '../components/EmptyState';
import Button from '../components/Button';
import MobileHeader from '../components/MobileHeader';

export default function CustomersListScreen({ navigation }: any) {
  const t = useTheme();
  const isWide = useIsWideScreen();
  const { business } = useAuth();
 const customers = useSupabaseCustomers();

React.useEffect(() => {
  const unsubscribe = navigation.addListener('focus', () => {
    customers.reload();
  });

  return unsubscribe;
}, [navigation, customers.reload]);

const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...customers.items]
      .filter((c) => !q || c.fullName.toLowerCase().includes(q) || c.phone.includes(q))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [customers.items, search]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      {!isWide && <MobileHeader title="Customers" />}
      <View style={{ padding: spacing.lg, paddingBottom: 0 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md }}>
          <Text style={{ fontSize: 21, fontWeight: '800', color: t.text }}>Customers</Text>
          <Pressable onPress={() => navigation.navigate('CustomerForm')} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: t.brand, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="add" size={24} color="#fff" />
          </Pressable>
        </View>
        <Input value={search} onChangeText={setSearch} placeholder="Search by name or phone" icon="search-outline" />
        <Text style={{ fontSize: 12, color: t.textMuted, marginBottom: 6 }}>{customers.items.length} total customers</Text>
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ padding: spacing.lg, paddingTop: 0, paddingBottom: spacing.xxl }}
        ListEmptyComponent={<EmptyState icon="people-outline" title="No customers yet" subtitle="Add your first customer to start tracking purchases and follow-ups." actionLabel="Add Customer" onAction={() => navigation.navigate('CustomerForm')} />}
        renderItem={({ item }) => (
          <Pressable onPress={() => navigation.navigate('CustomerDetail', { customerId: item.id })} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: t.border }}>
            <Avatar name={item.fullName} />
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ fontWeight: '700', color: t.text, fontSize: 15 }}>{item.fullName}</Text>
              <Text style={{ fontSize: 12.5, color: t.textMuted, marginTop: 2 }}>{item.phone}</Text>
            </View>
            {item.outstandingBalance > 0 && <Badge label={formatMoney(item.outstandingBalance, business?.currency)} tone="warning" />}
            <Ionicons name="chevron-forward" size={18} color={t.textFaint} style={{ marginLeft: 8 }} />
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
