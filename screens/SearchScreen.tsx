import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { useSupabaseAppointments } from '../lib/useSupabaseAppointments';
import { useSupabaseProducts } from '../lib/useSupabaseProducts';
import { useSupabaseSales } from '../lib/useSupabaseSales';
import { useSupabaseCustomers } from '../lib/useSupabaseCustomers';
import { useStaff } from '../lib/useStaff';
import { formatMoney, formatDate } from '../lib/format';
import { Customer, Product, Sale } from '../lib/types';
import ScreenHeader from '../components/ScreenHeader';
import Input from '../components/Input';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';

export default function SearchScreen({ navigation }: any) {
  const t = useTheme();
  const { business } = useAuth();
 const customers = useSupabaseCustomers();
 const products = useSupabaseProducts();
 const sales = useSupabaseSales();
  const appointments = useSupabaseAppointments();
  const staff = useStaff();
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();

  const results = useMemo(() => {
    if (!q) return null;
    return {
      customers: customers.items.filter((c) => c.fullName.toLowerCase().includes(q) || c.phone.includes(q)).slice(0, 8),
      products: products.items.filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)).slice(0, 8),
      sales: sales.items.filter((s) => s.receiptNo.toLowerCase().includes(q) || (s.customerName || '').toLowerCase().includes(q)).slice(0, 8),
      appointments: appointments.items.filter((a) => a.customerName.toLowerCase().includes(q) || a.service.toLowerCase().includes(q)).slice(0, 8),
      staff: staff.items.filter((s) => s.fullName.toLowerCase().includes(q) || s.email.toLowerCase().includes(q)).slice(0, 8),
    };
  }, [q, customers.items, products.items, sales.items, appointments.items, staff.items]);

  const totalResults = results ? Object.values(results).reduce((a, r) => a + r.length, 0) : 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScreenHeader title="Search" onBack={() => navigation.goBack()} />
      <View style={{ padding: spacing.lg, paddingBottom: 0 }}>
        <Input value={query} onChangeText={setQuery} placeholder="Search customers, products, sales, appointments, staff..." icon="search-outline" autoCapitalize="none" />
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingTop: 0, paddingBottom: spacing.xxl }}>
        {!results ? (
          <EmptyState icon="search-outline" title="Search your whole business" subtitle="Find customers, products, sales receipts, appointments and staff instantly." />
        ) : totalResults === 0 ? (
          <EmptyState icon="close-circle-outline" title="No results found" subtitle={`Nothing matches "${query}"`} />
        ) : (
          <View>
            <ResultSection title="Customers" icon="people-outline" theme={t}>
              {results.customers.map((c) => (
                <ResultRow key={c.id} title={c.fullName} subtitle={c.phone} theme={t} onPress={() => navigation.navigate('CustomersTab', { screen: 'CustomerDetail', params: { customerId: c.id } })} />
              ))}
            </ResultSection>
            <ResultSection title="Products" icon="cube-outline" theme={t}>
              {results.products.map((p) => (
                <ResultRow key={p.id} title={p.name} subtitle={`${p.sku} · ${formatMoney(p.sellingPrice, business?.currency)}`} theme={t} onPress={() => navigation.navigate('InventoryTab', { screen: 'ProductForm', params: { productId: p.id } })} />
              ))}
            </ResultSection>
            <ResultSection title="Sales" icon="receipt-outline" theme={t}>
              {results.sales.map((s) => (
                <ResultRow key={s.id} title={s.receiptNo} subtitle={`${s.customerName || 'Walk-in'} · ${formatMoney(s.total, business?.currency)} · ${formatDate(s.createdAt)}`} theme={t} onPress={() => navigation.navigate('SalesTab', { screen: 'SaleDetail', params: { saleId: s.id, sale: s } })} />
              ))}
            </ResultSection>
            <ResultSection title="Appointments" icon="calendar-outline" theme={t}>
              {results.appointments.map((a) => (
                <ResultRow key={a.id} title={a.customerName} subtitle={`${a.service} · ${formatDate(a.date)} at ${a.time}`} theme={t} onPress={() => navigation.navigate('MoreTab', { screen: 'Appointments' })} />
              ))}
            </ResultSection>
            <ResultSection title="Staff" icon="person-outline" theme={t}>
              {results.staff.map((s) => (
                <ResultRow key={s.id} title={s.fullName} subtitle={s.email} theme={t} onPress={() => navigation.navigate('MoreTab', { screen: 'StaffForm', params: { staffId: s.id } })} />
              ))}
            </ResultSection>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function ResultSection({ title, icon, children, theme }: { title: string; icon: keyof typeof Ionicons.glyphMap; children: React.ReactNode; theme: any }) {
  const hasChildren = React.Children.count(children) > 0;
  if (!hasChildren) return null;
  return (
    <View style={{ marginBottom: spacing.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <Ionicons name={icon} size={16} color={theme.brand} />
        <Text style={{ fontWeight: '800', color: theme.text, fontSize: 13.5 }}>{title}</Text>
      </View>
      <Card noPad>{children}</Card>
    </View>
  );
}

function ResultRow({ title, subtitle, theme, onPress }: { title: string; subtitle: string; theme: any; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.md, borderBottomWidth: 1, borderBottomColor: theme.border }}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: '700', color: theme.text, fontSize: 13.5 }} numberOfLines={1}>{title}</Text>
        <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 2 }} numberOfLines={1}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={theme.textFaint} />
    </Pressable>
  );
}
