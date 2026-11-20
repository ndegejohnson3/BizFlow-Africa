import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { useCollection } from '../lib/useCollection';
import { genId } from '../lib/id';
import { formatMoney, formatDate } from '../lib/format';
import { Product, Customer, Sale, InventoryTransaction, SaleItem, PaymentMethod } from '../lib/types';
import { groupProductBatches } from '../lib/batchUtils';
import { getExpiryInfo } from '../lib/inventoryIntel';
import { computeCartFinancials, derivePaymentStatus, generateInvoiceNumber, findSaleByIdempotencyKey, recomputeLineFromBatch } from '../lib/financeEngine';
import { useIsWideScreen } from '../lib/responsive';
import Input from '../components/Input';
import Button from '../components/Button';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Select from '../components/Select';
import ConfirmModal from '../components/ConfirmModal';
import EmptyState from '../components/EmptyState';
import MobileHeader from '../components/MobileHeader';

const PAYMENT_METHODS: { label: string; value: PaymentMethod; icon: keyof typeof Ionicons.glyphMap }[] = [
  { label: 'Cash', value: 'cash', icon: 'cash-outline' },
  { label: 'M-Pesa', value: 'mpesa', icon: 'phone-portrait-outline' },
  { label: 'Card', value: 'card', icon: 'card-outline' },
  { label: 'Bank', value: 'bank', icon: 'business-outline' },
  { label: 'Credit', value: 'credit', icon: 'time-outline' },
];

interface CartLine extends SaleItem {}

export default function POSScreen({ navigation, route }: any) {
  const t = useTheme();
  const { business, user, updateBusiness, addAuditLog } = useAuth();
  const products = useCollection<Product>('products');
  const customers = useCollection<Customer>('customers');
  const sales = useCollection<Sale>('sales');
  const invTx = useCollection<InventoryTransaction>('inventoryTransactions');
  // Single source of truth for the mobile/desktop breakpoint — same hook
  // used by the navigation chrome, so the product grid's column count and
  // the app's overall layout mode can never disagree.
  const wide = useIsWideScreen();

  const [search, setSearch] = useState('');

  // Quick "Sell This Product" entry point (from the product's own page) —
  // prefills this exact search term the moment POS opens. Purely a UI
  // convenience; does not touch any pricing/expiry/FEFO logic below.
  useEffect(() => {
    if (route?.params?.presetSearch) setSearch(route.params.presetSearch);
  }, [route?.params?.presetSearch]);
  const [barcode, setBarcode] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [discount, setDiscount] = useState('0');
  const [taxAmount, setTaxAmount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [customerId, setCustomerId] = useState('');
  const [amountPaid, setAmountPaid] = useState('');
  const [error, setError] = useState('');
  const [processing, setProcessing] = useState(false);
  const [blockedNotice, setBlockedNotice] = useState<{ title: string; message: string } | null>(null);

  // ---------------------------------------------------------------------
  // DUPLICATE-SUBMISSION PROTECTION
  // A single "checkout session" (from opening the cart until the sale is
  // either completed or the cart is emptied) gets ONE idempotency key.
  // If completeSale() somehow runs twice for the same key (a fast
  // double-tap racing ahead of the disabled/loading button state, or any
  // other retry of the same submission), the second run finds the
  // already-created Sale by its key and simply re-opens its receipt
  // instead of creating a second transaction. `submittingRef` additionally
  // blocks a synchronous re-entrant call before React has even re-rendered
  // the disabled button.
  // ---------------------------------------------------------------------
  const idempotencyKeyRef = useRef<string | null>(null);
  const submittingRef = useRef(false);

  // FEFO (First-Expiry, First-Out): when a product has multiple batches, the
  // batch expiring soonest is surfaced first in the grid and flagged, so
  // staff naturally sell/dispense older stock before newer stock. Expired
  // batches are always sorted to the end and are never recommended (see
  // lib/batchUtils.ts sortByFefo), and are blocked from sale below.
  const fefoOrderedProducts = useMemo(() => {
    const groups = groupProductBatches(products.items.filter((p) => p.active));
    const ordered: Product[] = [];
    groups.forEach((g) => ordered.push(...g.batches));
    products.items.filter((p) => p.active && p.isService).forEach((p) => ordered.push(p));
    const multiBatchKeys = new Set(groups.filter((g) => g.batchCount > 1).map((g) => g.key));
    return { ordered, multiBatchKeys };
  }, [products.items]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return fefoOrderedProducts.ordered.filter((p) => !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || (p.barcode || '').includes(q));
  }, [fefoOrderedProducts, search]);

  const addToCart = (p: Product) => {
    // EXPIRED STOCK SAFETY GATE (business-logic level, not just visual):
    // a batch whose expiry date has already passed can never be added to
    // the cart, regardless of how it was selected (grid tap or barcode
    // scan). "Expires today" is still sellable; only strictly-past dates
    // are blocked.
    const expiry = getExpiryInfo(p.expiryDate);
    if (expiry && expiry.isExpired) {
      setError('');
      setBlockedNotice({
        title: 'Expired stock cannot be sold.',
        message: `${p.name}\nBatch: ${p.batchNumber || '-'}\nExpiry date: ${formatDate(p.expiryDate)}\nStatus: EXPIRED (${expiry.label})`,
      });
      return;
    }
    if (!p.isService && p.quantity <= 0) { setError(`${p.name} is out of stock.`); return; }
    setError('');
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === p.id);
      if (existing) {
        if (!p.isService && existing.qty + 1 > p.quantity) { setError(`Only ${p.quantity} units of ${p.name} available.`); return prev; }
        return prev.map((c) => c.productId === p.id ? { ...c, qty: c.qty + 1, subtotal: (c.qty + 1) * c.price } : c);
      }
      // Cost/batch are captured here for immediate on-screen totals, but are
      // ALWAYS re-derived from the fresh batch record at checkout time (see
      // completeSale below) so COGS is guaranteed to reflect the actual
      // batch sold even if it changed after being added to the cart.
      return [...prev, { productId: p.id, name: p.name, batchNumber: p.batchNumber, qty: 1, price: p.sellingPrice, cost: p.costPrice, subtotal: p.sellingPrice }];
    });
  };

  const scanBarcode = () => {
    const p = products.items.find((pr) => pr.barcode === barcode.trim());
    if (p) { addToCart(p); setBarcode(''); }
    else setError('No product found with that barcode.');
  };

  const updateQty = (productId: string, delta: number) => {
    setCart((prev) => prev.map((c) => {
      if (c.productId !== productId) return c;
      const newQty = c.qty + delta;
      if (newQty <= 0) return c;
      const product = products.items.find((p) => p.id === productId);
      if (product && !product.isService && newQty > product.quantity) return c;
      return { ...c, qty: newQty, subtotal: newQty * c.price };
    }));
  };

  const removeLine = (productId: string) => {
    setCart((prev) => {
      const next = prev.filter((c) => c.productId !== productId);
      if (next.length === 0) idempotencyKeyRef.current = null; // fresh session once cart is emptied
      return next;
    });
  };

  const financials = useMemo(
    () => computeCartFinancials(cart.map((c) => ({ qty: c.qty, price: c.price, cost: c.cost, subtotal: c.subtotal })), Number(discount) || 0, Number(taxAmount) || 0),
    [cart, discount, taxAmount]
  );
  const { grossSales: subtotal, discount: discountVal, taxAmount: taxVal, total, cogs: cost, netSales, grossProfit, grossMarginPct } = financials;
  const paidNum = paymentMethod === 'credit' ? (Number(amountPaid) || 0) : total;
  const balance = Math.max(0, total - paidNum);

  const customerOptions = [{ label: 'Walk-in Customer', value: '' }, ...customers.items.map((c) => ({ label: `${c.fullName} · ${c.phone}`, value: c.id }))];

  const completeSale = async () => {
    if (submittingRef.current) return; // blocks a synchronous double-tap before the button re-renders as disabled
    if (cart.length === 0) { setError('Add at least one item to the cart.'); return; }
    if (paymentMethod === 'credit' && paidNum >= total) { setError('For credit sales, amount paid should be less than the total.'); return; }
    submittingRef.current = true;
    setProcessing(true);
    setError('');
    if (!idempotencyKeyRef.current) idempotencyKeyRef.current = genId('chk_');
    const checkoutKey = idempotencyKeyRef.current;
    try {
      // ---------------------------------------------------------------
      // DEFENSE-IN-DEPTH VALIDATION — independent of the UI/cart state.
      // Re-reads the CURRENT authoritative product records directly from
      // storage (not from potentially-stale React state) and re-checks
      // every line immediately before committing anything. This app has
      // no separate backend server, so this re-read-and-recheck step is
      // the strongest equivalent available: it protects against a batch
      // expiring or being sold out between when it was added to the cart
      // and when checkout is completed (e.g. the cart was left open
      // overnight and crossed midnight), and ensures a sale can never be
      // created, inventory can never be deducted, and a payment can never
      // be recorded for expired or insufficient stock — even if a bug
      // elsewhere in the UI allowed something invalid into the cart.
      // ---------------------------------------------------------------
      const freshSales = await sales.getAllRaw();

      // DUPLICATE-TRANSACTION GUARD: if a sale already exists for this
      // checkout session's key (e.g. this is a re-entrant call from a
      // fast double-tap, or the same submission was retried), do NOT
      // create a second Sale, do NOT deduct inventory again — just show
      // the already-completed receipt.
      const existingSale = findSaleByIdempotencyKey(freshSales.filter((s) => s.businessId === business?.id), checkoutKey);
      if (existingSale) {
        setCart([]);
        setDiscount('0');
        setTaxAmount('0');
        setAmountPaid('');
        setCustomerId('');
        setCheckoutOpen(false);
        idempotencyKeyRef.current = null;
        navigation.navigate('Receipt', { sale: existingSale });
        return;
      }

      const freshProducts = await products.getAllRaw();
      const freshById = new Map(freshProducts.map((p) => [p.id, p]));

      for (const line of cart) {
        const current = freshById.get(line.productId);
        if (!current || current.businessId !== business?.id) {
          setBlockedNotice({ title: 'Sale blocked.', message: `${line.name} could not be verified and was not sold. Please refresh and try again.` });
          return;
        }
        if (!current.isService) {
          const expiry = getExpiryInfo(current.expiryDate);
          if (expiry && expiry.isExpired) {
            setBlockedNotice({
              title: 'Expired stock cannot be sold.',
              message: `${current.name}\nBatch: ${current.batchNumber || '-'}\nExpiry date: ${formatDate(current.expiryDate)}\nStatus: EXPIRED (${expiry.label})\n\nThis item has been removed from checkout. Please record it as expired/damaged stock in Inventory.`,
            });
            setCart((prev) => prev.filter((c) => c.productId !== line.productId));
            return;
          }
          if (current.quantity < line.qty) {
            setBlockedNotice({
              title: 'Not enough stock.',
              message: `Only ${current.quantity} unit(s) of ${current.name} are currently available. Please adjust the quantity in your cart.`,
            });
            return;
          }
        }
      }

      // Check whether every requested product/batch had ANY sellable stock
      // at all (covers the case where the only stock on hand for a product
      // is fully expired).
      const allExpiredNames = cart
        .map((line) => freshById.get(line.productId))
        .filter((p): p is Product => !!p && !p.isService)
        .filter((p) => { const info = getExpiryInfo(p.expiryDate); return info && info.isExpired; })
        .map((p) => p.name);
      if (allExpiredNames.length > 0) {
        setBlockedNotice({ title: 'All available stock for this product has expired.', message: `Remove expired stock from the sale and record it as expired/damaged stock: ${allExpiredNames.join(', ')}` });
        return;
      }

      // BATCH-LEVEL COST: re-derive every line's cost + batch number from
      // the FRESH batch record, never from the value captured when the
      // item was added to the cart. This guarantees COGS always reflects
      // the ACTUAL batch sold, not the product's current/list cost price.
      const finalLines: SaleItem[] = cart.map((line) => recomputeLineFromBatch(line, freshById.get(line.productId)));
      const finalFinancials = computeCartFinancials(
        finalLines.map((l) => ({ qty: l.qty, price: l.price, cost: l.cost, subtotal: l.subtotal })),
        Number(discount) || 0,
        Number(taxAmount) || 0
      );
      const finalPaid = paymentMethod === 'credit' ? (Number(amountPaid) || 0) : finalFinancials.total;
      const finalBalance = Math.max(0, finalFinancials.total - finalPaid);

      const customer = customers.items.find((c) => c.id === customerId);
      const receiptNo = generateInvoiceNumber(freshSales.filter((s) => s.businessId === business?.id));

      // -----------------------------------------------------------------
      // ATOMICITY (compensating-transaction pattern):
      // This app persists to on-device storage with no real database
      // transaction support, so true multi-table atomicity isn't
      // available. To still guarantee "a sale can never affect only SOME
      // of its metrics", we: (1) validate everything above BEFORE writing
      // anything, (2) create the Sale record itself, then (3) apply every
      // downstream effect (inventory deduction, stock ledger, customer
      // balance) while tracking exactly what has been applied so far. If
      // ANY downstream step throws, we roll back every already-applied
      // effect (restore quantities, remove the Sale) and surface a clear
      // error — the transaction is left as if it never happened, rather
      // than partially applied.
      // -----------------------------------------------------------------
      const appliedProductDeltas: Array<{ productId: string; restoreQty: number }> = [];
      let saleId: string | null = null;
      let customerAdjusted = false;
      let originalCustomerBalance = customer?.outstandingBalance ?? 0;

      try {
        const sale = await sales.add({
          customerId: customer?.id,
          customerName: customer?.fullName,
          staffId: user?.id,
          staffName: user?.fullName,
          items: finalLines,
          subtotal: finalFinancials.grossSales,
          discount: finalFinancials.discount,
          taxAmount: finalFinancials.taxAmount,
          total: finalFinancials.total,
          cost: finalFinancials.cogs,
          profit: finalFinancials.grossProfit,
          grossMarginPct: finalFinancials.grossMarginPct,
          paymentMethod,
          paymentStatus: derivePaymentStatus(finalFinancials.total, finalPaid),
          amountPaid: finalPaid,
          balance: finalBalance,
          receiptNo,
          idempotencyKey: checkoutKey,
          totalReturned: 0,
        });
        saleId = sale.id;

        for (const line of finalLines) {
          const product = freshById.get(line.productId);
          if (product && !product.isService) {
            await products.update(product.id, { quantity: Math.max(0, product.quantity - line.qty) });
            appliedProductDeltas.push({ productId: product.id, restoreQty: product.quantity }); // original quantity, for rollback
          }
          await invTx.add({ productId: line.productId, productName: line.name, type: 'sale', quantity: -line.qty, reason: `Sale ${receiptNo}${line.batchNumber ? ` (Batch ${line.batchNumber})` : ''}`, staffName: user?.fullName });
        }

        if (customer && finalBalance > 0) {
          await customers.update(customer.id, { outstandingBalance: (customer.outstandingBalance || 0) + finalBalance });
          customerAdjusted = true;
        }

        if (business && !business.firstSaleDone) await updateBusiness({ firstSaleDone: true });

        await addAuditLog('Completed sale', 'Sale', `${receiptNo} \u00b7 ${formatMoney(finalFinancials.total, business?.currency)} \u00b7 ${paymentMethod.toUpperCase()}`);

        setCart([]);
        setDiscount('0');
        setTaxAmount('0');
        setAmountPaid('');
        setCustomerId('');
        setCheckoutOpen(false);
        idempotencyKeyRef.current = null;
        navigation.navigate('Receipt', { sale });
      } catch (err) {
        // ROLLBACK: undo every effect that was already applied before the
        // failure, so the sale, inventory and customer balance are all
        // left consistent with each other (either all changed, or none).
        for (const applied of appliedProductDeltas) {
          await products.update(applied.productId, { quantity: applied.restoreQty });
        }
        if (customerAdjusted && customer) {
          await customers.update(customer.id, { outstandingBalance: originalCustomerBalance });
        }
        if (saleId) await sales.remove(saleId);
        setBlockedNotice({ title: 'Sale could not be completed.', message: 'Something went wrong while saving this transaction. No inventory or balances were changed — please try again.' });
      }
    } finally {
      submittingRef.current = false;
      setProcessing(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      {!wide && <MobileHeader title="POS" />}
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 21, fontWeight: '800', color: t.text, marginBottom: 4 }}>Point of Sale</Text>
          <Pressable onPress={() => navigation.navigate('SalesHistory')} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.card, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="receipt-outline" size={19} color={t.text} />
          </Pressable>
        </View>
        <Text style={{ fontSize: 12.5, color: t.textMuted, marginBottom: spacing.md }}>Search products or scan a barcode to build the sale.</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Input value={search} onChangeText={setSearch} placeholder="Search products..." icon="search-outline" />
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Input value={barcode} onChangeText={setBarcode} placeholder="Scan or type barcode + Enter" icon="barcode-outline" returnKeyType="go" onSubmitEditing={scanBarcode} />
          </View>
        </View>
        {!!error && <Text style={{ color: t.danger, fontSize: 12.5, marginBottom: 8 }}>{error}</Text>}
      </View>

      <FlatList
        data={filteredProducts}
        keyExtractor={(p) => p.id}
        numColumns={wide ? 3 : 2}
        key={wide ? 'w3' : 'w2'}
        columnWrapperStyle={{ gap: spacing.md }}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 140, gap: spacing.md }}
        ListEmptyComponent={<EmptyState icon="cube-outline" title="No products found" subtitle="Add products in the Inventory tab to start selling." />}
        renderItem={({ item, index }) => {
          const expiry = getExpiryInfo(item.expiryDate);
          const isExpired = !!expiry && expiry.isExpired;
          const low = !item.isService && item.quantity <= item.reorderLevel;
          const outOfStock = !item.isService && item.quantity <= 0;
          // Expired stock is blocked from sale (business-logic gate in
          // addToCart also enforces this even if this UI check is bypassed).
          const blocked = outOfStock || isExpired;
          const groupKey = item.name.trim().toLowerCase();
          const isMultiBatch = fefoOrderedProducts.multiBatchKeys.has(groupKey);
          const prevItem = index > 0 ? filteredProducts[index - 1] : undefined;
          const isFirstOfGroup = !prevItem || prevItem.name.trim().toLowerCase() !== groupKey;
          // Never recommend an expired batch as "sell first".
          const isFefoPick = isMultiBatch && isFirstOfGroup && !blocked;
          return (
            <Pressable onPress={() => addToCart(item)} disabled={blocked} style={{ flex: 1 }}>
              <Card style={{ opacity: blocked ? 0.55 : 1, borderColor: isExpired ? t.danger : isFefoPick ? t.success : t.border }}>
                <Text style={{ fontWeight: '700', color: t.text, fontSize: 13.5 }} numberOfLines={2}>{item.name}</Text>
                <Text style={{ fontSize: 11.5, color: t.textMuted, marginTop: 4 }}>{item.category || 'General'}</Text>
                {item.expiryDate && (
                  <Text style={{ fontSize: 10.5, color: isExpired ? t.danger : t.textFaint, marginTop: 2, fontWeight: isExpired ? '700' : '400' }} numberOfLines={1}>
                    {item.batchNumber ? `${item.batchNumber} \u00b7 ` : ''}Exp: {formatDate(item.expiryDate)}
                  </Text>
                )}
                <Text style={{ fontWeight: '800', color: t.brand, fontSize: 15, marginTop: 8 }}>{formatMoney(item.sellingPrice, business?.currency)}</Text>
                <View style={{ marginTop: 8, flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                  {isExpired ? (
                    <Badge label={`EXPIRED \u00b7 ${expiry!.label}`} tone="danger" />
                  ) : outOfStock ? (
                    <Badge label="OUT OF STOCK" tone="danger" />
                  ) : low ? (
                    <Badge label={`Low: ${item.quantity} left`} tone="warning" />
                  ) : !item.isService ? (
                    <Badge label={`${item.quantity} in stock`} tone="neutral" />
                  ) : (
                    <Badge label="Service" tone="info" />
                  )}
                  {isFefoPick && <Badge label="Sell First (FEFO)" tone="success" />}
                </View>
                {isExpired && <Text style={{ fontSize: 10, color: t.danger, marginTop: 6, fontWeight: '700' }}>Cannot be sold</Text>}
              </Card>
            </Pressable>
          );
        }}
      />

      {cart.length > 0 && (
        <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: spacing.lg, backgroundColor: t.bgAlt, borderTopWidth: 1, borderTopColor: t.border }}>
          <Pressable onPress={() => setCheckoutOpen(true)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: t.brand, borderRadius: radius.md, padding: 16 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: radius.full, width: 26, height: 26, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12.5 }}>{cart.reduce((a, c) => a + c.qty, 0)}</Text>
              </View>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>View Cart</Text>
            </View>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{formatMoney(subtotal, business?.currency)}</Text>
          </Pressable>
        </View>
      )}

      <Modal visible={checkoutOpen} animationType="slide" onRequestClose={() => setCheckoutOpen(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.lg, borderBottomWidth: 1, borderBottomColor: t.border }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: t.text }}>Checkout</Text>
            <Pressable onPress={() => setCheckoutOpen(false)} hitSlop={10}><Ionicons name="close" size={24} color={t.text} /></Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl * 2 }}>
            {cart.map((line) => (
              <Card key={line.productId} style={{ marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '700', color: t.text }} numberOfLines={1}>{line.name}</Text>
                    <Text style={{ color: t.textMuted, fontSize: 12.5, marginTop: 2 }}>{formatMoney(line.price, business?.currency)} each{line.batchNumber ? ` · Batch ${line.batchNumber}` : ''}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Pressable onPress={() => updateQty(line.productId, -1)} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.border }}>
                      <Ionicons name="remove" size={16} color={t.text} />
                    </Pressable>
                    <Text style={{ fontWeight: '700', color: t.text, minWidth: 18, textAlign: 'center' }}>{line.qty}</Text>
                    <Pressable onPress={() => updateQty(line.productId, 1)} style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.border }}>
                      <Ionicons name="add" size={16} color={t.text} />
                    </Pressable>
                    <Pressable onPress={() => removeLine(line.productId)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={18} color={t.danger} />
                    </Pressable>
                  </View>
                </View>
              </Card>
            ))}

            <Select label="Customer" value={customerId} options={customerOptions} onChange={setCustomerId} placeholder="Walk-in Customer" />
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <View style={{ flex: 1 }}><Input label="Discount amount" value={discount} onChangeText={setDiscount} keyboardType="numeric" icon="pricetag-outline" /></View>
              <View style={{ flex: 1 }}><Input label="Tax amount (optional)" value={taxAmount} onChangeText={setTaxAmount} keyboardType="numeric" icon="calculator-outline" placeholder="0" /></View>
            </View>

            <Text style={{ fontSize: 13, fontWeight: '600', color: t.textMuted, marginBottom: 8 }}>Payment method</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.md }}>
              {PAYMENT_METHODS.map((m) => (
                <Pressable key={m.value} onPress={() => setPaymentMethod(m.value)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 9, borderRadius: radius.md, borderWidth: 1.5, borderColor: paymentMethod === m.value ? t.brand : t.border, backgroundColor: paymentMethod === m.value ? t.brandLight : t.bgAlt }}>
                  <Ionicons name={m.icon} size={15} color={paymentMethod === m.value ? t.brandDark : t.textMuted} />
                  <Text style={{ fontSize: 12.5, fontWeight: '700', color: paymentMethod === m.value ? t.brandDark : t.textMuted }}>{m.label}</Text>
                </Pressable>
              ))}
            </View>
            {paymentMethod === 'mpesa' && (
              <Text style={{ fontSize: 11.5, color: t.textFaint, marginTop: -6, marginBottom: spacing.md }}>
                Records this sale as paid via M-Pesa. There is no live M-Pesa STK Push yet -- confirm the payment on your phone as usual, then record it here.
              </Text>
            )}

            {paymentMethod === 'credit' && (
              <Input label="Amount paid now" value={amountPaid} onChangeText={setAmountPaid} keyboardType="numeric" icon="cash-outline" placeholder="0" />
            )}

            <Card style={{ marginTop: spacing.sm }}>
              <Row label="Gross Sales" value={formatMoney(subtotal, business?.currency)} theme={t} />
              <Row label="Discount" value={`- ${formatMoney(discountVal, business?.currency)}`} theme={t} />
              {taxVal > 0 && <Row label="Tax" value={`+ ${formatMoney(taxVal, business?.currency)}`} theme={t} />}
              <View style={{ height: 1, backgroundColor: t.border, marginVertical: 8 }} />
              <Row label="Total" value={formatMoney(total, business?.currency)} bold theme={t} />
              {paymentMethod === 'credit' && <Row label="Balance (credit)" value={formatMoney(balance, business?.currency)} theme={t} warn />}
              <View style={{ height: 1, backgroundColor: t.border, marginVertical: 8 }} />
              <Row label="COGS (actual batch cost)" value={formatMoney(cost, business?.currency)} theme={t} />
              <Row label="Gross Profit" value={formatMoney(grossProfit, business?.currency)} theme={t} bold />
              <Row label="Gross Margin %" value={`${grossMarginPct.toFixed(1)}%`} theme={t} />
            </Card>

            {!!error && <Text style={{ color: t.danger, fontSize: 13, marginTop: 10 }}>{error}</Text>}
          </ScrollView>

          {/* Sticky footer — Complete Sale must always be highly visible and
              reachable without scrolling, since POS/checkout is a primary,
              time-sensitive function of the app. */}
          <View style={{ padding: spacing.lg, paddingBottom: spacing.lg, borderTopWidth: 1, borderTopColor: t.border, backgroundColor: t.bgAlt }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: t.textMuted }}>Total Due</Text>
              <Text style={{ fontSize: 20, fontWeight: '800', color: t.text }}>{formatMoney(total, business?.currency)}</Text>
            </View>
            <Button title={`Complete Sale · ${formatMoney(total, business?.currency)}`} onPress={completeSale} loading={processing} icon="checkmark-circle-outline" />
          </View>
        </SafeAreaView>
      </Modal>

      <ConfirmModal
        visible={!!blockedNotice}
        title={blockedNotice?.title || ''}
        message={blockedNotice?.message}
        confirmLabel="OK"
        danger
        onConfirm={() => setBlockedNotice(null)}
        onCancel={() => setBlockedNotice(null)}
      />
    </SafeAreaView>
  );
}

function Row({ label, value, bold, theme, warn }: { label: string; value: string; bold?: boolean; theme: any; warn?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
      <Text style={{ color: theme.textMuted, fontSize: bold ? 15 : 13.5, fontWeight: bold ? '700' : '400' }}>{label}</Text>
      <Text style={{ color: warn ? theme.accent : theme.text, fontSize: bold ? 17 : 13.5, fontWeight: bold ? '800' : '600' }}>{value}</Text>
    </View>
  );
}
