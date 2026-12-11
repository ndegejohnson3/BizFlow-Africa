import React, { useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { useSupabaseExpenses } from '../lib/useSupabaseExpenses';
import { Expense, PaymentMethod } from '../lib/types';
import ScreenHeader from '../components/ScreenHeader';
import Input from '../components/Input';
import Select from '../components/Select';
import DateField from '../components/DateField';
import Button from '../components/Button';

const CATEGORIES = ['Rent', 'Electricity', 'Water', 'Transport', 'Supplies', 'Salaries', 'Internet', 'Marketing', 'Repairs', 'Other'].map((c) => ({ label: c, value: c }));
const METHODS: { label: string; value: PaymentMethod }[] = [
  { label: 'Cash', value: 'cash' }, { label: 'M-Pesa', value: 'mpesa' }, { label: 'Card', value: 'card' }, { label: 'Bank', value: 'bank' },
];

export default function ExpenseFormScreen({ navigation }: any) {
  const t = useTheme();
  const { user, addAuditLog } = useAuth();
  const expenses = useSupabaseExpenses();
  const [category, setCategory] = useState('Supplies');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [supplier, setSupplier] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [receiptUri, setReceiptUri] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

 const save = async () => {
  if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) {
    setError('Enter a valid amount.');
    return;
  }

  if (!description.trim()) {
    setError('Enter a short description of what this expense was for.');
    return;
  }

  setSaving(true);
  setError('');

  const amt = Number(amount);

  try {
    await expenses.add({
      category,
      amount: amt,
      date,
      supplier,
      paymentMethod,
      description,
      receiptUri,
      staffId: user?.id,
      staffName: user?.fullName,
      reference,
      notes,
    });
  } catch (err) {
    setError(err instanceof Error ? err.message : 'Failed to save expense.');
    setSaving(false);
    return;
  }

  try {
    await addAuditLog(
      'Recorded expense',
      'Expense',
      `${category} · KES ${amt.toLocaleString()}`
    );
  } catch (auditError) {
    console.error('Expense saved, but audit logging failed:', auditError);
  }

  setSaving(false);
  navigation.goBack();
};

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScreenHeader title="Add Expense" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
        <Select label="Category" value={category} options={CATEGORIES} onChange={setCategory} />
        <Input label="Description" value={description} onChangeText={setDescription} placeholder="What was this expense for?" icon="document-text-outline" />
        <Input label="Amount" value={amount} onChangeText={setAmount} keyboardType="numeric" placeholder="0" icon="cash-outline" />
        <DateField label="Date" value={date} onChange={(v) => setDate(v || date)} />
        <Select label="Payment method" value={paymentMethod} options={METHODS} onChange={(v) => setPaymentMethod(v as PaymentMethod)} />
        <Input label="Recorded by" value={user?.fullName || ''} onChangeText={() => {}} editable={false} icon="person-outline" />
        <Input label="Supplier / Payee (optional)" value={supplier} onChangeText={setSupplier} placeholder="e.g. Kenya Power" icon="business-outline" />
        <Input label="Reference (optional)" value={reference} onChangeText={setReference} placeholder="e.g. Invoice / receipt number" icon="pricetag-outline" />
        <Input label="Receipt attachment reference (optional)" value={receiptUri} onChangeText={setReceiptUri} placeholder="e.g. Filed in folder, receipt #123" icon="attach-outline" />
        <Input label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="Any additional notes" multiline />
        {!!error && <Text style={{ color: t.danger, fontSize: 13, marginBottom: 10 }}>{error}</Text>}
        <Button title="Save Expense" onPress={save} loading={saving} icon="checkmark-circle-outline" />
      </ScrollView>
    </SafeAreaView>
  );
}
