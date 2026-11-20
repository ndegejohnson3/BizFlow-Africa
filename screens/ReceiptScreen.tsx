import React from 'react';
import { Platform, ScrollView, Share, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { formatMoney, formatDateTime } from '../lib/format';
import { Sale } from '../lib/types';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';

export default function ReceiptScreen({ route, navigation }: any) {
  const sale: Sale = route.params.sale;
  const t = useTheme();
  const { business } = useAuth();

  const shareReceipt = async () => {
    const lines = sale.items.map((i) => `${i.qty} x ${i.name} — ${formatMoney(i.subtotal, business?.currency)}`).join('\n');
    const text = `${business?.name}\nReceipt: ${sale.receiptNo}\n${formatDateTime(sale.createdAt)}\n\n${lines}\n\nSubtotal: ${formatMoney(sale.subtotal, business?.currency)}\nDiscount: ${formatMoney(sale.discount, business?.currency)}\nTotal: ${formatMoney(sale.total, business?.currency)}\nPaid via: ${sale.paymentMethod.toUpperCase()}\n\nThank you for your business!`;
    if (Platform.OS === 'web') {
      try {
        // @ts-ignore
        if (typeof window !== 'undefined' && window.print) window.print();
      } catch (e) {}
    } else {
      try { await Share.share({ message: text }); } catch (e) {}
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={{ padding: spacing.xl, alignItems: 'center' }}>
        <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: t.success + '20', alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg }}>
          <Ionicons name="checkmark-circle" size={44} color={t.success} />
        </View>
        <Text style={{ fontSize: 20, fontWeight: '800', color: t.text }}>Sale Completed!</Text>
        <Text style={{ fontSize: 13, color: t.textMuted, marginTop: 4, marginBottom: spacing.lg }}>Inventory and dashboard have been updated.</Text>

        <Card style={{ width: '100%', maxWidth: 420 }}>
          <View style={{ alignItems: 'center', marginBottom: spacing.md }}>
            <Text style={{ fontWeight: '800', fontSize: 16, color: t.text }}>{business?.name}</Text>
            <Text style={{ fontSize: 11.5, color: t.textMuted, marginTop: 2 }}>{business?.location || 'Kenya'}</Text>
            <Text style={{ fontSize: 11.5, color: t.textMuted, marginTop: 6 }}>Receipt No: {sale.receiptNo}</Text>
            <Text style={{ fontSize: 11.5, color: t.textMuted }}>{formatDateTime(sale.createdAt)}</Text>
            <Text style={{ fontSize: 11.5, color: t.textMuted }}>Customer: {sale.customerName || 'Walk-in'}</Text>
          </View>
          <View style={{ height: 1, backgroundColor: t.border, marginBottom: spacing.sm }} />
          {sale.items.map((i, idx) => (
            <View key={idx} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }}>
              <Text style={{ color: t.text, fontSize: 13, flex: 1 }} numberOfLines={1}>{i.qty} x {i.name}</Text>
              <Text style={{ color: t.text, fontSize: 13, fontWeight: '600' }}>{formatMoney(i.subtotal, business?.currency)}</Text>
            </View>
          ))}
          <View style={{ height: 1, backgroundColor: t.border, marginVertical: spacing.sm }} />
          <RowLine label="Subtotal" value={formatMoney(sale.subtotal, business?.currency)} theme={t} />
          <RowLine label="Discount" value={`- ${formatMoney(sale.discount, business?.currency)}`} theme={t} />
          <RowLine label="Total" value={formatMoney(sale.total, business?.currency)} bold theme={t} />
          <RowLine label="Amount Paid" value={formatMoney(sale.amountPaid, business?.currency)} theme={t} />
          {sale.balance > 0 && <RowLine label="Balance (Credit)" value={formatMoney(sale.balance, business?.currency)} theme={t} warn />}
          <View style={{ marginTop: spacing.sm, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: t.textMuted, fontSize: 12 }}>Payment Method</Text>
            <Badge label={sale.paymentMethod.toUpperCase()} tone="brand" />
          </View>
          <Text style={{ textAlign: 'center', color: t.textFaint, fontSize: 11, marginTop: spacing.lg }}>Thank you for your business!</Text>
        </Card>

        <View style={{ width: '100%', maxWidth: 420, marginTop: spacing.xl, gap: 10 }}>
          <Button title="Print / Share Receipt" onPress={shareReceipt} icon="print-outline" variant="outline" />
          <Button title="New Sale" onPress={() => navigation.navigate('POSHome')} icon="add-circle-outline" />
          <Button title="Back to Dashboard" onPress={() => navigation.navigate('HomeTab')} variant="ghost" />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function RowLine({ label, value, bold, theme, warn }: { label: string; value: string; bold?: boolean; theme: any; warn?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
      <Text style={{ color: theme.textMuted, fontSize: bold ? 14.5 : 13 }}>{label}</Text>
      <Text style={{ color: warn ? theme.accent : theme.text, fontSize: bold ? 16 : 13, fontWeight: bold ? '800' : '600' }}>{value}</Text>
    </View>
  );
}
