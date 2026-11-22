import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { useSupabaseProducts } from '../lib/useSupabaseProducts';
import { formatMoney, formatDate } from '../lib/format';
import { Product } from '../lib/types';
import { groupProductBatches } from '../lib/batchUtils';
import { getExpiryInfo } from '../lib/inventoryIntel';
import { useIsWideScreen } from '../lib/responsive';
import Input from '../components/Input';
import Badge from '../components/Badge';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import MobileHeader from '../components/MobileHeader';

export default function ProductsListScreen({ navigation }: any) {
  const t = useTheme();
  const isWide = useIsWideScreen();
  const { business } = useAuth();
  const products = useSupabaseProducts();

  React.useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      products.reload();
    });

    return unsubscribe;
  }, [navigation, products.reload]);

  const [search, setSearch] = useState('');
  const totalValue = useMemo(() => products.items.reduce((a, p) => a + p.quantity * p.costPrice, 0), [products.items]);
  const lowStockCount = useMemo(() => products.items.filter((p) => p.active && !p.isService && p.quantity <= p.reorderLevel).length, [products.items]);
  // Central expiry engine (never an ad-hoc `<= today+30days` check): this is
  // what previously caused already-EXPIRED items to be mislabelled
  // "Expiring soon" because that older check never excluded past dates.
  const expiringCount = useMemo(
    () => products.items.filter((p) => {
      if (!p.active || p.isService) return false;
      const info = getExpiryInfo(p.expiryDate);
      return !!info && !info.isExpired && info.daysRemaining <= 30;
    }).length,
    [products.items]
  );
  const expiredCount = useMemo(
    () => products.items.filter((p) => {
      if (!p.active || p.isService) return false;
      const info = getExpiryInfo(p.expiryDate);
      return !!info && info.isExpired;
    }).length,
    [products.items]
  );

  // Group batches of the same product together (FEFO order within each
  // group) so multi-batch products are easy to scan, while services and
  // single-batch products still render as plain rows.
  const batchGroups = useMemo(() => groupProductBatches(products.items), [products.items]);
  const multiBatchKeys = useMemo(() => new Set(batchGroups.filter((g) => g.batchCount > 1).map((g) => g.key)), [batchGroups]);
  const services = useMemo(() => products.items.filter((p) => p.isService), [products.items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matchesQuery = (p: Product) => !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
    // Flatten groups back into a single ordered list: multi-batch groups keep
    // their FEFO order (sellable + soonest-expiring batch first, expired
    // batches last); everything else is alphabetical by name.
    const rows: Product[] = [];
    batchGroups.forEach((g) => {
      g.batches.forEach((p) => { if (matchesQuery(p)) rows.push(p); });
    });
    services.filter(matchesQuery).forEach((p) => rows.push(p));
    return rows.sort((a, b) => {
      const aKey = a.name.trim().toLowerCase();
      const bKey = b.name.trim().toLowerCase();
      if (aKey !== bKey) return aKey.localeCompare(bKey);
      return 0; // preserve FEFO order for same-name batches (stable sort)
    });
  }, [batchGroups, services, search]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      {!isWide && <MobileHeader title="Inventory" />}
      <View style={{ padding: spacing.lg, paddingBottom: 0 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md }}>
          <Text style={{ fontSize: 21, fontWeight: '800', color: t.text }}>Products & Inventory</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Pressable onPress={() => navigation.navigate('SalesTab', { screen: 'POSHome' })} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="cart-outline" size={19} color={t.text} />
            </Pressable>
            <Pressable onPress={() => navigation.navigate('InventoryLog')} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="swap-vertical-outline" size={20} color={t.text} />
            </Pressable>
            <Pressable onPress={() => navigation.navigate('ProductForm')} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: t.brand, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="add" size={24} color="#fff" />
            </Pressable>
          </View>
        </View>

        {/* Controlled 2-column grid on narrow phones (wraps), 4-across on
            wider screens — never a fixed-width row that could overflow a
            320–414px viewport. */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md }}>
          <Card style={{ flexGrow: 1, flexBasis: isWide ? 0 : '45%' }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: t.text }} numberOfLines={1}>{formatMoney(totalValue, business?.currency)}</Text>
            <Text style={{ fontSize: 11, color: t.textMuted, marginTop: 3 }}>Inventory Value</Text>
          </Card>
          <Card style={{ flexGrow: 1, flexBasis: isWide ? 0 : '45%' }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: lowStockCount > 0 ? t.danger : t.text }}>{lowStockCount}</Text>
            <Text style={{ fontSize: 11, color: t.textMuted, marginTop: 3 }}>Low Stock</Text>
          </Card>
          <Card style={{ flexGrow: 1, flexBasis: isWide ? 0 : '45%' }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: expiredCount > 0 ? t.danger : t.text }}>{expiredCount}</Text>
            <Text style={{ fontSize: 11, color: t.textMuted, marginTop: 3 }}>Expired</Text>
          </Card>
          <Card style={{ flexGrow: 1, flexBasis: isWide ? 0 : '45%' }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: expiringCount > 0 ? t.accent : t.text }} numberOfLines={1}>{expiringCount}</Text>
            <Text style={{ fontSize: 11, color: t.textMuted, marginTop: 3 }}>Expiring ≤ 30d</Text>
          </Card>
        </View>

        <Input value={search} onChangeText={setSearch} placeholder="Search products or SKU" icon="search-outline" />
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: spacing.lg, paddingTop: 0, paddingBottom: spacing.xxl }}
        ListEmptyComponent={<EmptyState icon="cube-outline" title="No products yet" subtitle="Add your products or services to start selling and tracking stock." actionLabel="Add Product" onAction={() => navigation.navigate('ProductForm')} />}
        renderItem={({ item, index }) => {
          const low = !item.isService && item.quantity <= item.reorderLevel;
          // Central expiry engine — the expired check is always resolved
          // BEFORE "expiring soon", so an already-expired batch can never
          // show "Expiring soon" again.
          const expiry = getExpiryInfo(item.expiryDate);
          const isExpired = !!expiry && expiry.isExpired;
          const isExpiringSoon = !!expiry && !expiry.isExpired && expiry.daysRemaining <= 30;
          const groupKey = item.name.trim().toLowerCase();
          const isMultiBatch = multiBatchKeys.has(groupKey);
          const prevItem = index > 0 ? filtered[index - 1] : undefined;
          const isFirstOfGroup = !prevItem || prevItem.name.trim().toLowerCase() !== groupKey;
          // Never recommend an expired batch as the one to sell first.
          const isFefoPick = isMultiBatch && isFirstOfGroup && !isExpired;
          return (
            <Pressable onPress={() => navigation.navigate('ProductForm', { productId: item.id })} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: t.border }}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ fontWeight: '700', color: t.text, fontSize: 14.5 }} numberOfLines={1}>{item.name}</Text>
                  {isMultiBatch && isFirstOfGroup && <Badge label="Multiple batches" tone="info" />}
                </View>
                <Text style={{ fontSize: 12, color: t.textMuted, marginTop: 2 }}>
                  {item.sku} · {item.category || 'General'}{item.batchNumber ? ` · Batch: ${item.batchNumber}` : ''}
                </Text>
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                  {!item.active && <Badge label="INACTIVE" tone="neutral" />}
                  {low && <Badge label={`Low: ${item.quantity}`} tone="danger" />}
                  {isExpired ? (
                    <Badge label={`EXPIRED \u00b7 ${expiry!.label}`} tone="danger" />
                  ) : isExpiringSoon ? (
                    <Badge label={`Expiring soon \u00b7 ${expiry!.label}`} tone="warning" />
                  ) : null}
                  {item.prescriptionRequired && <Badge label="Rx" tone="info" />}
                  {isFefoPick && <Badge label="FEFO: Sell This First" tone="success" />}
                </View>
                {isExpired && <Text style={{ fontSize: 10.5, color: t.danger, marginTop: 4, fontWeight: '700' }}>Cannot be sold</Text>}
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontWeight: '800', color: t.text }}>{formatMoney(item.sellingPrice, business?.currency)}</Text>
                {!item.isService && <Text style={{ fontSize: 11.5, color: t.textMuted, marginTop: 3 }}>Qty: {item.quantity}</Text>}
                {item.expiryDate && <Text style={{ fontSize: 10.5, color: isExpired ? t.danger : t.textFaint, marginTop: 2 }}>Exp: {formatDate(item.expiryDate)}</Text>}
              </View>
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}
