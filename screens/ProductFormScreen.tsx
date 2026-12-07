import React, { useMemo, useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { useSupabaseProducts } from '../lib/useSupabaseProducts';
import { formatMoney, formatDate } from '../lib/format';
import { Product } from '../lib/types';
import { daysRemainingFor, classifyExpiry, RISK_LABELS, formatDaysRemainingLabel } from '../lib/inventoryIntel';
import { normalizeProductKey, suggestNextBatchNumber } from '../lib/batchUtils';
import ScreenHeader from '../components/ScreenHeader';
import Input from '../components/Input';
import DateField from '../components/DateField';
import Button from '../components/Button';
import Card from '../components/Card';
import Badge from '../components/Badge';
import ConfirmModal from '../components/ConfirmModal';

export default function ProductFormScreen({ navigation, route }: any) {
  const t = useTheme();
  const { business } = useAuth();
  const products = useSupabaseProducts();
  const editing = route.params?.productId ? products.items.find((p) => p.id === route.params.productId) : undefined;
  // When adding a new batch of an existing product, we prefill shared fields
  // (name/sku family, category, supplier, pricing) from the source product
  // but deliberately leave stock, batch number, expiry and barcode blank so
  // this always creates a brand new, separate Product row — batches of the
  // same product are never merged.
  const duplicateFrom = !editing && route.params?.duplicateFromId ? products.items.find((p) => p.id === route.params.duplicateFromId) : undefined;
  const isPharmacy = business?.type === 'pharmacy';

  const siblingBatches = useMemo(() => {
    const source = editing || duplicateFrom;
    if (!source) return [] as Product[];
    const key = normalizeProductKey(source.name);
    return products.items.filter((p) => normalizeProductKey(p.name) === key && !p.isService);
  }, [editing?.id, duplicateFrom?.id, products.items]);

  const [name, setName] = useState(editing?.name || duplicateFrom?.name || '');
  const [sku, setSku] = useState(editing?.sku || (duplicateFrom ? duplicateFrom.sku : 'SKU-' + Math.floor(1000 + Math.random() * 8999)));
  const [category, setCategory] = useState(editing?.category || duplicateFrom?.category || '');
  const [supplier, setSupplier] = useState(editing?.supplier || duplicateFrom?.supplier || '');
  const [brand, setBrand] = useState(editing?.brand || duplicateFrom?.brand || '');
  const [description, setDescription] = useState(editing?.description || duplicateFrom?.description || '');
  const [tags, setTags] = useState(editing?.tags || duplicateFrom?.tags || '');
  const [unitType, setUnitType] = useState(editing?.unitType || duplicateFrom?.unitType || '');
  const [packSize, setPackSize] = useState(editing ? String(editing.packSize ?? '') : duplicateFrom ? String(duplicateFrom.packSize ?? '') : '');
  const [wholesalePrice, setWholesalePrice] = useState(editing ? String(editing.wholesalePrice ?? '') : duplicateFrom ? String(duplicateFrom.wholesalePrice ?? '') : '');
  const [genericName, setGenericName] = useState(editing?.genericName || duplicateFrom?.genericName || '');
  const [strength, setStrength] = useState(editing?.strength || duplicateFrom?.strength || '');
  const [dosageForm, setDosageForm] = useState(editing?.dosageForm || duplicateFrom?.dosageForm || '');
  const [costPrice, setCostPrice] = useState(editing ? String(editing.costPrice) : duplicateFrom ? String(duplicateFrom.costPrice) : '');
  const [sellingPrice, setSellingPrice] = useState(editing ? String(editing.sellingPrice) : duplicateFrom ? String(duplicateFrom.sellingPrice) : '');
  const [quantity, setQuantity] = useState(editing ? String(editing.quantity) : '0');
  const [reorderLevel, setReorderLevel] = useState(editing ? String(editing.reorderLevel) : duplicateFrom ? String(duplicateFrom.reorderLevel) : '10');
  const [barcode, setBarcode] = useState(editing?.barcode || String(Math.floor(1000000000000 + Math.random() * 8999999999999)));
  const [batchNumber, setBatchNumber] = useState(editing?.batchNumber || (duplicateFrom ? suggestNextBatchNumber(siblingBatches) : ''));
  const [expiryDate, setExpiryDate] = useState(editing?.expiryDate || '');
  const [isService, setIsService] = useState(editing?.isService || false);
  const [prescriptionRequired, setPrescriptionRequired] = useState(editing?.prescriptionRequired || duplicateFrom?.prescriptionRequired || false);
  const [active, setActive] = useState(editing?.active ?? true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  React.useEffect(() => {
  if (!editing) return;

  setName(editing.name || '');
  setSku(editing.sku || '');
  setCategory(editing.category || '');
  setSupplier(editing.supplier || '');
  setBrand(editing.brand || '');
  setDescription(editing.description || '');
  setTags(editing.tags || '');
  setUnitType(editing.unitType || '');
  setPackSize(String(editing.packSize ?? ''));
  setWholesalePrice(String(editing.wholesalePrice ?? ''));
  setGenericName(editing.genericName || '');
  setStrength(editing.strength || '');
  setDosageForm(editing.dosageForm || '');
  setCostPrice(String(editing.costPrice ?? ''));
  setSellingPrice(String(editing.sellingPrice ?? ''));
  setQuantity(String(editing.quantity ?? '0'));
  setReorderLevel(String(editing.reorderLevel ?? '0'));
  setBarcode(editing.barcode || '');
  setBatchNumber(editing.batchNumber || '');
  setExpiryDate(editing.expiryDate || '');
  setIsService(editing.isService ?? false);
  setPrescriptionRequired(editing.prescriptionRequired ?? false);
  setActive(editing.active ?? true);
}, [editing?.id]);

  // Live, database-accurate preview shown as the user fills the form, so the
  // stock value and expiry status are never a guess — they are calculated
  // the exact same way the Dashboard and Inventory screens calculate them.
  const previewQty = Number(quantity) || 0;
  const previewCost = Number(costPrice) || 0;
  const stockValue = previewQty * previewCost;
  const daysRemaining = daysRemainingFor(expiryDate || undefined);
  const riskStatus = daysRemaining !== null ? classifyExpiry(daysRemaining) : null;

  const save = async () => {
  if (!name.trim()) {
    setError('Product name is required.');
    return;
  }

  if (!sellingPrice || isNaN(Number(sellingPrice))) {
    setError('Enter a valid selling price.');
    return;
  }

  if (!isService && isPharmacy && expiryDate && batchNumber.trim() === '') {
    setError('Enter a batch number so this batch can be tracked separately.');
    return;
  }

  setError('');
  setSaving(true);

  try {
    const payload: Omit<Product, 'id' | 'businessId' | 'createdAt'> = {
      name,
      sku,
      category,
      supplier,
      brand,
      description,
      tags,
      unitType,
      packSize: packSize ? Number(packSize) : undefined,
      wholesalePrice: wholesalePrice ? Number(wholesalePrice) : undefined,
      genericName: isPharmacy ? genericName : undefined,
      strength: isPharmacy ? strength : undefined,
      dosageForm: isPharmacy ? dosageForm : undefined,
      costPrice: Number(costPrice) || 0,
      sellingPrice: Number(sellingPrice) || 0,
      quantity: isService ? 0 : Number(quantity) || 0,
      reorderLevel: Number(reorderLevel) || 0,
      barcode,
      batchNumber: isPharmacy ? batchNumber : undefined,
      expiryDate: isPharmacy ? expiryDate : undefined,
      isService,
      prescriptionRequired: isPharmacy ? prescriptionRequired : false,
      active,
    };

    // Editing updates the existing row; adding creates a new row.
    if (editing) {
      await products.update(editing.id, payload);
    } else {
      await products.add(payload);
    }

    navigation.goBack();
  } catch (error) {
    console.error('Failed to save product:', error);

    setError(
      error instanceof Error
        ? error.message
        : 'Failed to save product. Please try again.'
    );
  } finally {
    setSaving(false);
  }
};

  const remove = async () => {
  if (!editing) return;

  setError('');
  
  try {
    await products.remove(editing.id);
    setConfirmDelete(false);
    navigation.goBack();
  } catch (error) {
    console.error('Failed to delete product:', error);

    setError(
      error instanceof Error
        ? error.message
        : 'Failed to delete product. Please try again.'
    );
  }
};

  const addAnotherBatch = () => {
    if (!editing) return;
    navigation.push('ProductForm', { duplicateFromId: editing.id });
  };

  // Quick entry point into the POS straight from a product's own page —
  // prefills the POS search with this product's name so staff can jump
  // straight from "looking at a product" to "selling it" in one tap.
  // Existing expiry/FEFO/batch blocking logic in the POS is untouched;
  // this only prefills the search box.
  const sellThisProduct = () => {
    if (!editing) return;
    navigation.navigate('SalesTab', { screen: 'POSHome', params: { presetSearch: editing.name } });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScreenHeader
        title={editing ? 'Edit Product' : duplicateFrom ? `Add New Batch \u2014 ${duplicateFrom.name}` : 'Add Product / Service'}
        subtitle={siblingBatches.length > 1 ? `${siblingBatches.length} batches tracked for this product` : undefined}
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
        {duplicateFrom && (
          <Card style={{ marginBottom: spacing.md, backgroundColor: t.brandLight, borderColor: t.brand }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="layers-outline" size={18} color={t.brandDark} />
              <Text style={{ color: t.brandDark, fontWeight: '700', fontSize: 13 }}>Creating a separate batch</Text>
            </View>
            <Text style={{ color: t.brandDark, fontSize: 12, marginTop: 4, lineHeight: 17 }}>
              Product details are pre-filled from "{duplicateFrom.name}". This will be saved as its own batch with its own quantity and expiry date — it will not merge with the existing stock.
            </Text>
          </Card>
        )}

        {siblingBatches.length > 1 && (
          <Card style={{ marginBottom: spacing.md }}>
            <Text style={{ fontWeight: '700', color: t.text, fontSize: 13, marginBottom: 8 }}>Existing batches of this product</Text>
            {siblingBatches.map((b) => (
              <View key={b.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5 }}>
                <Text style={{ fontSize: 12, color: t.textMuted }}>{b.batchNumber || 'No batch #'} {b.id === editing?.id ? '(editing)' : ''}</Text>
                <Text style={{ fontSize: 12, color: t.text, fontWeight: '600' }}>{b.quantity} units {b.expiryDate ? `\u00b7 exp ${formatDate(b.expiryDate)}` : ''}</Text>
              </View>
            ))}
          </Card>
        )}

        <Input label="Name" value={name} onChangeText={setName} placeholder="e.g. Paracetamol 500mg" icon="pricetag-outline" />

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, marginBottom: spacing.sm }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: t.text }}>This is a service (no stock tracking)</Text>
          <Switch value={isService} onValueChange={setIsService} trackColor={{ true: t.brand, false: t.border }} thumbColor="#fff" />
        </View>

        <Input label="SKU" value={sku} onChangeText={setSku} icon="barcode-outline" />
        <Input label="Category" value={category} onChangeText={setCategory} placeholder="e.g. Painkillers" icon="albums-outline" />
        <Input label="Supplier" value={supplier} onChangeText={setSupplier} placeholder="e.g. Beta Healthcare" icon="business-outline" />
          <Input label="Brand" value={brand} onChangeText={setBrand} placeholder="Brand or manufacturer" />
          <Input label="Description" value={description} onChangeText={setDescription} placeholder="Short product description" multiline />
          <Input label="Tags / Preferred Name" value={tags} onChangeText={setTags} placeholder="e.g. painkiller, fast-moving" />
          <Input label="Unit Type" value={unitType} onChangeText={setUnitType} placeholder="e.g. piece, bottle, box, pack" />
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <View style={{ flex: 1 }}>
              <Input label="Pack Size" value={packSize} onChangeText={setPackSize} keyboardType="numeric" placeholder="e.g. 10" />
            </View>
            <View style={{ flex: 1 }}>
              <Input label="Wholesale Price" value={wholesalePrice} onChangeText={setWholesalePrice} keyboardType="numeric" placeholder="0" />
            </View>
          </View>

        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <View style={{ flex: 1 }}><Input label="Cost price" value={costPrice} onChangeText={setCostPrice} keyboardType="numeric" placeholder="0" /></View>
          <View style={{ flex: 1 }}><Input label="Selling price" value={sellingPrice} onChangeText={setSellingPrice} keyboardType="numeric" placeholder="0" /></View>
        </View>

        {!isService && (
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <View style={{ flex: 1 }}><Input label="Quantity in stock" value={quantity} onChangeText={setQuantity} keyboardType="numeric" placeholder="0" /></View>
            <View style={{ flex: 1 }}><Input label="Reorder level" value={reorderLevel} onChangeText={setReorderLevel} keyboardType="numeric" placeholder="10" /></View>
          </View>
        )}

        <Input label="Barcode" value={barcode} onChangeText={setBarcode} keyboardType="numeric" icon="barcode-outline" />

        {isPharmacy && !isService && (
          <>
            <Input label="Generic / API Name" value={genericName} onChangeText={setGenericName} placeholder="e.g. Paracetamol" />
              <Input label="Strength" value={strength} onChangeText={setStrength} placeholder="e.g. 500 mg" />
              <Input label="Dosage Form" value={dosageForm} onChangeText={setDosageForm} placeholder="e.g. Tablet, Syrup, Cream" />
              <Input label="Batch number" value={batchNumber} onChangeText={setBatchNumber} placeholder="e.g. BATCH-102" icon="albums-outline" />
            <DateField label="Expiry date" value={expiryDate} onChange={setExpiryDate} />
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 }}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: t.text }}>Requires prescription</Text>
              <Switch value={prescriptionRequired} onValueChange={setPrescriptionRequired} trackColor={{ true: t.brand, false: t.border }} thumbColor="#fff" />
            </View>
          </>
        )}

        {!isService && (
          <Card style={{ marginTop: spacing.sm, marginBottom: spacing.md, backgroundColor: t.bg }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: t.textMuted, marginBottom: 8 }}>LIVE PREVIEW — calculated from the values above</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <Text style={{ fontSize: 13, color: t.text }}>Stock value (qty × cost price)</Text>
              <Text style={{ fontSize: 14, fontWeight: '800', color: t.text }}>{formatMoney(stockValue, business?.currency)}</Text>
            </View>
            {expiryDate ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ fontSize: 13, color: t.text }}>Expiry status</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ fontSize: 12, color: t.textMuted }}>{daysRemaining !== null ? formatDaysRemainingLabel(daysRemaining) : ''}</Text>
                  {riskStatus && <Badge label={RISK_LABELS[riskStatus]} tone={riskStatus === 'watch' ? 'info' : riskStatus === 'warning' ? 'warning' : 'danger'} />}
                  {!riskStatus && <Badge label="Not at risk yet" tone="success" />}
                </View>
              </View>
            ) : isPharmacy ? (
              <Text style={{ fontSize: 12, color: t.textFaint }}>Add an expiry date to see this batch's risk status.</Text>
            ) : null}
          </Card>
        )}

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, marginBottom: spacing.md }}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: t.text }}>Active (visible in POS)</Text>
          <Switch value={active} onValueChange={setActive} trackColor={{ true: t.brand, false: t.border }} thumbColor="#fff" />
        </View>

        {!!error && <Text style={{ color: t.danger, fontSize: 13, marginBottom: 10 }}>{error}</Text>}
        <Button title={editing ? 'Save Changes' : duplicateFrom ? 'Save New Batch' : 'Add Product'} onPress={save} loading={saving} icon="checkmark-circle-outline" />

        {editing && !isService && (
          <View style={{ marginTop: spacing.md }}>
            <Button title="Sell This Product · Open POS" onPress={sellThisProduct} icon="cart-outline" />
          </View>
        )}
        {editing && !isService && (
          <View style={{ marginTop: spacing.md }}>
            <Button title="Add Another Batch of This Product" onPress={addAnotherBatch} variant="secondary" icon="layers-outline" />
          </View>
        )}
        {editing && (
          <View style={{ marginTop: spacing.md }}>
            <Button title="Delete Product" onPress={() => setConfirmDelete(true)} variant="danger" icon="trash-outline" />
          </View>
        )}
      </ScrollView>
      <ConfirmModal
        visible={confirmDelete}
        title="Delete this product?"
        message="This will remove the product permanently. Past sales records will be kept."
        confirmLabel="Delete"
        danger
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </SafeAreaView>
  );
}






