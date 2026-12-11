import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { useSupabaseInventoryTransactions } from '../lib/useSupabaseInventoryTransactions';
import { formatMoney, formatDate, formatDateTime } from '../lib/format';
import { useSupabaseProducts } from '../lib/useSupabaseProducts';
import { Product, InventoryTransaction, InventoryTxType } from '../lib/types';
import { computeMoneyAtRisk, RiskStatus, RISK_LABELS, RiskItem, formatDaysRemainingLabel } from '../lib/inventoryIntel';
import ScreenHeader from '../components/ScreenHeader';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Select from '../components/Select';
import Input from '../components/Input';
import EmptyState from '../components/EmptyState';

const TABS = ['Low Stock', 'Expiring', 'Valuation', 'Transactions'] as const;

const TX_TYPES: { label: string; value: InventoryTxType }[] = [
  { label: 'Stock In (received)', value: 'stock_in' },
  { label: 'Stock Out (used/removed)', value: 'stock_out' },
  { label: 'Adjustment', value: 'adjustment' },
  { label: 'Transfer', value: 'transfer' },
  { label: 'Damaged', value: 'damaged' },
  { label: 'Expired', value: 'expired' },
];

const RISK_TONE: Record<RiskStatus, 'danger' | 'warning' | 'info'> = {
  expired: 'danger',
  critical: 'danger',
  warning: 'warning',
  watch: 'info',
};

export default function InventoryScreen({ navigation, route }: any) {
  const t = useTheme();
  const { business } = useAuth();
  const products = useSupabaseProducts();
  const invTx = useSupabaseInventoryTransactions();
  const [tab, setTab] = useState<typeof TABS[number]>(route?.params?.initialTab || 'Low Stock');
  const [expiryFilter, setExpiryFilter] = useState<RiskStatus | undefined>(route?.params?.filterStatus);
  const [modalOpen, setModalOpen] = useState(false);

  // Keep in sync if navigated to again with different params (e.g. tapping another dashboard alert)
  useEffect(() => {
    if (route?.params?.initialTab) setTab(route.params.initialTab);
    setExpiryFilter(route?.params?.filterStatus);
  }, [route?.params?.initialTab, route?.params?.filterStatus]);

  const [txType, setTxType] = useState<InventoryTxType>('stock_in');
  const [productId, setProductId] = useState('');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const lowStock = useMemo(() => products.items.filter((p) => p.active && !p.isService && p.quantity <= p.reorderLevel).sort((a, b) => a.quantity - b.quantity), [products.items]);
  const moneyAtRisk = useMemo(() => computeMoneyAtRisk(products.items), [products.items]);
  const totalValue = useMemo(() => products.items.reduce((a, p) => a + p.quantity * p.costPrice, 0), [products.items]);
  const sortedTx = useMemo(() => [...invTx.items].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()), [invTx.items]);

  const productOptions = products.items.filter((p) => !p.isService).map((p) => ({ label: `${p.name} (${p.quantity} in stock)`, value: p.id }));

  const submitTx = async () => {
    const product = products.items.find((p) => p.id === productId);
    const q = Number(qty);
    if (!product) { setError('Select a product.'); return; }
    if (!q || q <= 0) { setError('Enter a valid quantity.'); return; }
    setSaving(true);
    const isNegative = ['stock_out', 'transfer', 'damaged', 'expired'].includes(txType);
    const delta = isNegative ? -q : q;
    const newQty = Math.max(0, product.quantity + delta);
    await products.update(product.id, { quantity: newQty });
    await invTx.add({ productId: product.id, productName: product.name, type: txType, quantity: delta, reason, staffName: undefined });
    setSaving(false);
    setModalOpen(false);
    setQty(''); setReason(''); setProductId('');
  };

  const bucketsToShow: RiskStatus[] = expiryFilter ? [expiryFilter] : ['expired', 'critical', 'warning', 'watch'];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScreenHeader
        title="Inventory Control"
        onBack={() => navigation.goBack()}
        right={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Pressable onPress={() => navigation.navigate('SalesTab', { screen: 'POSHome' })} hitSlop={8}><Ionicons name="cart-outline" size={23} color={t.text} /></Pressable>
            <Pressable onPress={() => setModalOpen(true)} hitSlop={8}><Ionicons name="add-circle" size={26} color={t.brand} /></Pressable>
          </View>
        }
      />
      <View style={{ flexDirection: 'row', paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: 8, flexWrap: 'wrap' }}>
        {TABS.map((tb) => (
          <Pressable key={tb} onPress={() => { setTab(tb); if (tb !== 'Expiring') setExpiryFilter(undefined); }} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.full, backgroundColor: tab === tb ? t.brand : t.card, borderWidth: 1, borderColor: tab === tb ? t.brand : t.border }}>
            <Text style={{ color: tab === tb ? '#fff' : t.textMuted, fontSize: 12.5, fontWeight: '700' }}>{tb}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
        {tab === 'Low Stock' && (
          lowStock.length === 0 ? <EmptyState icon="checkmark-circle-outline" title="No low stock items" subtitle="All your products are well stocked." /> :
          lowStock.map((p) => (
            <Card key={p.id} style={{ marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: t.text }}>{p.name}</Text>
                  <Text style={{ fontSize: 12, color: t.textMuted, marginTop: 3 }}>Reorder level: {p.reorderLevel}</Text>
                </View>
                <Badge label={`${p.quantity} left`} tone="danger" />
              </View>
            </Card>
          ))
        )}

        {tab === 'Expiring' && (
          <View>
            <Card style={{ marginBottom: spacing.md, backgroundColor: t.danger + '10', borderColor: t.danger + '40' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <Text style={{ fontSize: 12, color: t.textMuted }}>Total Money At Risk (≤90 days)</Text>
                <Badge label="ExpiryGuard" tone="danger" />
              </View>
              <Text style={{ fontSize: 22, fontWeight: '800', color: t.danger }}>{formatMoney(moneyAtRisk.totalValue, business?.currency)}</Text>
              <Text style={{ fontSize: 11.5, color: t.textMuted, marginTop: 2 }}>{moneyAtRisk.totalCount} item(s) across all urgency levels</Text>
            </Card>

            {expiryFilter ? (
              <Pressable onPress={() => setExpiryFilter(undefined)} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md }}>
                <Ionicons name="close-circle" size={16} color={t.brand} />
                <Text style={{ color: t.brand, fontWeight: '700', fontSize: 12.5, marginLeft: 6 }}>Showing "{RISK_LABELS[expiryFilter]}" only — tap to view all</Text>
              </Pressable>
            ) : null}

            {bucketsToShow.map((status) => {
              const bucket = moneyAtRisk[status];
              return (
                <View key={status} style={{ marginBottom: spacing.lg }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <Text style={{ fontWeight: '800', color: t.text }}>{RISK_LABELS[status]} ({bucket.count})</Text>
                    <Text style={{ fontWeight: '700', color: t.textMuted, fontSize: 12.5 }}>{formatMoney(bucket.value, business?.currency)}</Text>
                  </View>
                  {bucket.items.length === 0 ? (
                    <Text style={{ color: t.textMuted, fontSize: 13 }}>Nothing in this category.</Text>
                  ) : (
                    bucket.items.map((item: RiskItem) => (
                      <Pressable key={item.product.id} onPress={() => navigation.navigate('ProductForm', { productId: item.product.id })}>
                        <Card style={{ marginBottom: 8 }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                            <Text style={{ fontWeight: '700', color: t.text, flex: 1 }} numberOfLines={1}>{item.product.name}</Text>
                            <Badge label={formatDate(item.product.expiryDate)} tone={RISK_TONE[status]} />
                          </View>
                          <Text style={{ fontSize: 12, color: t.textMuted, marginTop: 3 }}>Batch: {item.product.batchNumber || '-'} · Qty: {item.product.quantity} · {formatDaysRemainingLabel(item.daysRemaining)}</Text>
                          <Text style={{ fontSize: 12, color: t.text, marginTop: 4, fontWeight: '700' }}>Value at risk: {formatMoney(item.costValue, business?.currency)}</Text>
                        </Card>
                      </Pressable>
                    ))
                  )}
                </View>
              );
            })}
          </View>
        )}

        {tab === 'Valuation' && (
          <View>
            <Card style={{ marginBottom: spacing.md, alignItems: 'center', paddingVertical: spacing.xl }}>
              <Text style={{ fontSize: 26, fontWeight: '800', color: t.text }}>{formatMoney(totalValue, business?.currency)}</Text>
              <Text style={{ fontSize: 12.5, color: t.textMuted, marginTop: 6 }}>Total Inventory Value (qty × cost price)</Text>
            </Card>
            {products.items.filter((p) => !p.isService).sort((a, b) => b.quantity * b.costPrice - a.quantity * a.costPrice).map((p) => (
              <Card key={p.id} style={{ marginBottom: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontWeight: '700', color: t.text }} numberOfLines={1}>{p.name}</Text>
                  <Text style={{ fontWeight: '800', color: t.text }}>{formatMoney(p.quantity * p.costPrice, business?.currency)}</Text>
                </View>
                <Text style={{ fontSize: 11.5, color: t.textMuted, marginTop: 3 }}>{p.quantity} units × {formatMoney(p.costPrice, business?.currency)}</Text>
              </Card>
            ))}
          </View>
        )}

        {tab === 'Transactions' && (
          sortedTx.length === 0 ? <EmptyState icon="swap-vertical-outline" title="No stock movements recorded" /> :
          sortedTx.map((tx) => (
            <Card key={tx.id} style={{ marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: t.text }}>{tx.productName}</Text>
                  <Text style={{ fontSize: 11.5, color: t.textMuted, marginTop: 3 }}>{formatDateTime(tx.createdAt)} {tx.reason ? `· ${tx.reason}` : ''}</Text>
                </View>
                <Badge label={`${tx.quantity > 0 ? '+' : ''}${tx.quantity}`} tone={tx.quantity > 0 ? 'success' : 'danger'} />
              </View>
            </Card>
          ))
        )}
      </ScrollView>

      <Modal visible={modalOpen} transparent animationType="fade" onRequestClose={() => setModalOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl }}>
          <View style={{ backgroundColor: t.card, borderRadius: radius.lg, padding: spacing.xl, width: '100%', maxWidth: 420 }}>
            <Text style={{ fontSize: 17, fontWeight: '800', color: t.text, marginBottom: spacing.md }}>Record Stock Movement</Text>
            <Select label="Movement type" value={txType} options={TX_TYPES} onChange={(v) => setTxType(v as InventoryTxType)} />
            <Select label="Product" value={productId} options={productOptions} onChange={setProductId} placeholder="Select a product" />
            <Input label="Quantity" value={qty} onChangeText={setQty} keyboardType="numeric" placeholder="0" />
            <Input label="Reason / note" value={reason} onChangeText={setReason} placeholder="e.g. New delivery from supplier" />
            {!!error && <Text style={{ color: t.danger, fontSize: 12.5, marginBottom: 8 }}>{error}</Text>}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: spacing.sm }}>
              <Button title="Cancel" onPress={() => setModalOpen(false)} variant="outline" small style={{ flex: 1 }} />
              <Button title="Save" onPress={submitTx} loading={saving} small style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
