import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { useCollection } from '../lib/useCollection';
import { formatMoney, formatDateTime } from '../lib/format';
import { Sale, SaleReturn, ReturnItem, Product, InventoryTransaction, Customer, PaymentMethod, hasPermission } from '../lib/types';
import ScreenHeader from '../components/ScreenHeader';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Input from '../components/Input';
import Select from '../components/Select';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';

const REFUND_METHODS: { label: string; value: PaymentMethod }[] = [
  { label: 'Cash', value: 'cash' },
  { label: 'M-Pesa', value: 'mpesa' },
  { label: 'Card', value: 'card' },
  { label: 'Bank', value: 'bank' },
];

export default function SaleDetailScreen({ navigation, route }: any) {
  const t = useTheme();
  const { business, user, addAuditLog } = useAuth();
  const sales = useCollection<Sale>('sales');
  const returns = useCollection<SaleReturn>('saleReturns');
  const products = useCollection<Product>('products');
  const invTx = useCollection<InventoryTransaction>('inventoryTransactions');
  const customers = useCollection<Customer>('customers');

  const saleId: string | undefined = route.params?.saleId;
  const passedSale: Sale | undefined = route.params?.sale;
  const sale = sales.items.find((s) => s.id === saleId) || passedSale;

  const [returnModal, setReturnModal] = useState(false);
  const [returnProductId, setReturnProductId] = useState('');
  const [returnQty, setReturnQty] = useState('1');
  const [returnReason, setReturnReason] = useState('');
  const [refundMethod, setRefundMethod] = useState<PaymentMethod>(sale?.paymentMethod === 'credit' ? 'cash' : (sale?.paymentMethod || 'cash'));
  const [returnError, setReturnError] = useState('');
  const [processingReturn, setProcessingReturn] = useState(false);
  const [confirmInfo, setConfirmInfo] = useState<{ title: string; message: string } | null>(null);

  const saleReturns = useMemo(() => returns.items.filter((r) => r.saleId === sale?.id).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()), [returns.items, sale?.id]);

  // How much of each line has already been returned, so we never allow
  // returning more than was actually sold on this transaction.
  const returnedQtyByProduct = useMemo(() => {
    const map = new Map<string, number>();
    saleReturns.forEach((r) => r.items.forEach((it) => map.set(it.productId, (map.get(it.productId) || 0) + it.qty)));
    return map;
  }, [saleReturns]);

  const returnableLines = useMemo(() => {
    if (!sale) return [];
    return sale.items
      .map((line) => {
        const alreadyReturned = returnedQtyByProduct.get(line.productId) || 0;
        const remaining = line.qty - alreadyReturned;
        return { line, remaining };
      })
      .filter((r) => r.remaining > 0);
  }, [sale, returnedQtyByProduct]);

  const canProcessReturns = !!user && hasPermission(user.role, 'returns');

  if (!sale) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
        <ScreenHeader title="Transaction" onBack={() => navigation.goBack()} />
        <EmptyState icon="receipt-outline" title="Transaction not found" />
      </SafeAreaView>
    );
  }

  const selectedLine = returnableLines.find((r) => r.line.productId === returnProductId);
  const maxReturnable = selectedLine?.remaining || 0;

  const openReturnModal = () => {
    setReturnProductId(returnableLines[0]?.line.productId || '');
    setReturnQty('1');
    setReturnReason('');
    setRefundMethod(sale.paymentMethod === 'credit' ? 'cash' : sale.paymentMethod);
    setReturnError('');
    setReturnModal(true);
  };

  const submitReturn = async () => {
    setReturnError('');
    const qty = Number(returnQty);
    const chosen = returnableLines.find((r) => r.line.productId === returnProductId);
    if (!chosen) { setReturnError('Select an item to return.'); return; }
    if (!qty || qty <= 0) { setReturnError('Enter a valid quantity.'); return; }
    if (qty > chosen.remaining) { setReturnError(`Only ${chosen.remaining} unit(s) of this item can still be returned.`); return; }
    if (!returnReason.trim()) { setReturnError('Enter a reason for this return.'); return; }

    setProcessingReturn(true);
    try {
      const line = chosen.line;
      // Refund is calculated from the ORIGINAL sale price and the ORIGINAL
      // batch's cost price recorded at the time of sale — never today's
      // price/cost — so refunds and COGS reversal are always accurate to
      // what actually happened.
      const returnItem: ReturnItem = {
        productId: line.productId,
        name: line.name,
        batchNumber: line.batchNumber,
        qty,
        price: line.price,
        cost: line.cost,
        subtotal: qty * line.price,
      };
      const totalRefunded = returnItem.subtotal;
      const costReversed = qty * line.cost;

      // Restock: add the returned quantity back onto the SAME batch
      // (Product row) it was sold from, if that batch still exists. If the
      // batch is by now expired, the restocked units correctly show as
      // expired/unsellable through the existing ExpiryGuard engine — no
      // special-casing needed here.
      const freshProducts = await products.getAllRaw();
      const originalBatch = freshProducts.find((p) => p.id === line.productId && p.businessId === business?.id);
      let restocked = false;
      if (originalBatch) {
        await products.update(originalBatch.id, { quantity: originalBatch.quantity + qty });
        await invTx.add({ productId: originalBatch.id, productName: originalBatch.name, type: 'return', quantity: qty, reason: `Return against ${sale.receiptNo}: ${returnReason.trim()}`, staffName: user?.fullName });
        restocked = true;
      }

      await returns.add({
        saleId: sale.id,
        saleReceiptNo: sale.receiptNo,
        items: [returnItem],
        totalRefunded,
        costReversed,
        reason: returnReason.trim(),
        staffId: user?.id,
        staffName: user?.fullName,
        refundMethod,
        restocked,
      });

      // The original sale's line items are NEVER rewritten — only this
      // rollup field changes, preserving full historical/audit integrity.
      await sales.update(sale.id, { totalReturned: (sale.totalReturned || 0) + totalRefunded });

      // If this sale was sold on credit/partially paid, the customer now
      // legitimately owes less. A fully-paid sale's refund is a cash/method
      // reversal that does not touch the customer's account balance.
      if (sale.customerId && sale.balance > 0) {
        const customer = customers.items.find((c) => c.id === sale.customerId);
        if (customer) {
          const reduction = Math.min(customer.outstandingBalance, totalRefunded);
          await customers.update(customer.id, { outstandingBalance: Math.max(0, customer.outstandingBalance - reduction) });
        }
      }

      await addAuditLog('Processed return', 'Sale', `${sale.receiptNo} \u00b7 ${line.name} x${qty} \u00b7 ${formatMoney(totalRefunded, business?.currency)}`);

      setReturnModal(false);
      setConfirmInfo({ title: 'Return processed', message: `${formatMoney(totalRefunded, business?.currency)} refunded for ${qty} x ${line.name}.${restocked ? ' Stock has been added back to inventory.' : ' The original batch no longer exists, so no stock was restocked.'}` });
    } finally {
      setProcessingReturn(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScreenHeader title={sale.receiptNo} subtitle={formatDateTime(sale.createdAt)} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
        <Card style={{ marginBottom: spacing.lg }}>
          <DetailRow label="Business" value={business?.name || '-'} theme={t} />
          <DetailRow label="Cashier" value={sale.staffName || 'Unknown'} theme={t} />
          <DetailRow label="Customer" value={sale.customerName || 'Walk-in Customer'} theme={t} />
          <DetailRow label="Payment method" value={sale.paymentMethod.toUpperCase()} theme={t} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }}>
            <Text style={{ color: t.textMuted, fontSize: 13 }}>Payment status</Text>
            <Badge label={(sale.paymentStatus || 'paid').toUpperCase()} tone={sale.paymentStatus === 'unpaid' ? 'danger' : sale.paymentStatus === 'partial' ? 'warning' : 'success'} />
          </View>
        </Card>

        <Text style={{ fontWeight: '800', fontSize: 15, color: t.text, marginBottom: 10 }}>Items Sold ({sale.items.length})</Text>
        <Card noPad style={{ marginBottom: spacing.lg }}>
          {sale.items.map((line, idx) => {
            const returned = returnedQtyByProduct.get(line.productId) || 0;
            return (
              <View key={idx} style={{ padding: spacing.md, borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: t.border }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontWeight: '700', color: t.text, flex: 1 }} numberOfLines={1}>{line.qty} x {line.name}</Text>
                  <Text style={{ fontWeight: '700', color: t.text }}>{formatMoney(line.subtotal, business?.currency)}</Text>
                </View>
                <Text style={{ fontSize: 11.5, color: t.textMuted, marginTop: 3 }}>
                  {line.batchNumber ? `Batch: ${line.batchNumber} \u00b7 ` : ''}Cost/unit: {formatMoney(line.cost, business?.currency)}
                </Text>
                {returned > 0 && <Text style={{ fontSize: 11, color: t.danger, marginTop: 2, fontWeight: '700' }}>{returned} unit(s) returned</Text>}
              </View>
            );
          })}
        </Card>

        <Card style={{ marginBottom: spacing.lg }}>
          <DetailRow label="Gross Sales" value={formatMoney(sale.subtotal, business?.currency)} theme={t} />
          <DetailRow label="Discount" value={`- ${formatMoney(sale.discount, business?.currency)}`} theme={t} />
          {(sale.taxAmount || 0) > 0 && <DetailRow label="Tax" value={`+ ${formatMoney(sale.taxAmount || 0, business?.currency)}`} theme={t} />}
          <View style={{ height: 1, backgroundColor: t.border, marginVertical: 6 }} />
          <DetailRow label="Total" value={formatMoney(sale.total, business?.currency)} theme={t} bold />
          <DetailRow label="Amount Paid" value={formatMoney(sale.amountPaid, business?.currency)} theme={t} />
          {sale.balance > 0 && <DetailRow label="Balance (Credit)" value={formatMoney(sale.balance, business?.currency)} theme={t} warn />}
          <View style={{ height: 1, backgroundColor: t.border, marginVertical: 6 }} />
          <DetailRow label="COGS (actual batch cost)" value={formatMoney(sale.cost, business?.currency)} theme={t} />
          <DetailRow label="Gross Profit" value={formatMoney(sale.profit, business?.currency)} theme={t} bold />
          <DetailRow label="Gross Margin %" value={`${(sale.grossMarginPct ?? (sale.total > 0 ? (sale.profit / sale.total) * 100 : 0)).toFixed(1)}%`} theme={t} />
          {(sale.totalReturned || 0) > 0 && <DetailRow label="Total Returned" value={formatMoney(sale.totalReturned || 0, business?.currency)} theme={t} warn />}
        </Card>

        {canProcessReturns && (
          <View style={{ marginBottom: spacing.lg }}>
            <Button
              title={returnableLines.length === 0 ? 'All items already returned' : 'Process Return / Refund'}
              onPress={openReturnModal}
              variant="outline"
              icon="arrow-undo-outline"
              disabled={returnableLines.length === 0}
            />
          </View>
        )}

        <Text style={{ fontWeight: '800', fontSize: 15, color: t.text, marginBottom: 10 }}>Returns for this Transaction ({saleReturns.length})</Text>
        {saleReturns.length === 0 ? (
          <EmptyState icon="arrow-undo-outline" title="No returns recorded" subtitle="Returns processed against this transaction will appear here." />
        ) : (
          saleReturns.map((r) => (
            <Card key={r.id} style={{ marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontWeight: '700', color: t.text }}>{r.items.map((i) => `${i.qty} x ${i.name}`).join(', ')}</Text>
                <Text style={{ fontWeight: '800', color: t.danger }}>-{formatMoney(r.totalRefunded, business?.currency)}</Text>
              </View>
              <Text style={{ fontSize: 12, color: t.textMuted, marginTop: 3 }}>{r.reason} \u00b7 {formatDateTime(r.createdAt)} \u00b7 by {r.staffName || 'Unknown'}</Text>
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
                <Badge label={`Refunded via ${r.refundMethod.toUpperCase()}`} tone="neutral" />
                {r.restocked ? <Badge label="Restocked" tone="success" /> : <Badge label="Not restocked" tone="warning" />}
              </View>
            </Card>
          ))
        )}
      </ScrollView>

      <Modal visible={returnModal} transparent animationType="fade" onRequestClose={() => setReturnModal(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl }}>
          <View style={{ backgroundColor: t.card, borderRadius: radius.lg, padding: spacing.xl, width: '100%', maxWidth: 440 }}>
            <Text style={{ fontSize: 17, fontWeight: '800', color: t.text, marginBottom: spacing.md }}>Process Return / Refund</Text>
            <Select
              label="Item to return"
              value={returnProductId}
              options={returnableLines.map((r) => ({ label: `${r.line.name} (up to ${r.remaining} returnable)`, value: r.line.productId }))}
              onChange={setReturnProductId}
            />
            <Input label={`Quantity to return (max ${maxReturnable})`} value={returnQty} onChangeText={setReturnQty} keyboardType="numeric" placeholder="1" />
            <Input label="Reason" value={returnReason} onChangeText={setReturnReason} placeholder="e.g. Customer changed mind, wrong item" multiline />
            <Select label="Refund method" value={refundMethod} options={REFUND_METHODS} onChange={(v) => setRefundMethod(v as PaymentMethod)} />
            {!!returnError && <Text style={{ color: t.danger, fontSize: 12.5, marginBottom: 8 }}>{returnError}</Text>}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: spacing.sm }}>
              <Button title="Cancel" onPress={() => setReturnModal(false)} variant="outline" small style={{ flex: 1 }} />
              <Button title="Confirm Return" onPress={submitReturn} loading={processingReturn} small style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmModal
        visible={!!confirmInfo}
        title={confirmInfo?.title || ''}
        message={confirmInfo?.message}
        confirmLabel="OK"
        onConfirm={() => setConfirmInfo(null)}
        onCancel={() => setConfirmInfo(null)}
      />
    </SafeAreaView>
  );
}

function DetailRow({ label, value, theme, bold, warn }: { label: string; value: string; theme: any; bold?: boolean; warn?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }}>
      <Text style={{ color: theme.textMuted, fontSize: bold ? 14.5 : 13 }}>{label}</Text>
      <Text style={{ color: warn ? theme.accent : theme.text, fontSize: bold ? 16 : 13, fontWeight: bold ? '800' : '600' }}>{value}</Text>
    </View>
  );
}
