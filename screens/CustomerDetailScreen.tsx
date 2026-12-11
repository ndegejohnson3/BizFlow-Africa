import React, { useMemo, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Modal, Pressable, ScrollView, Text, View, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { useSupabaseSales } from '../lib/useSupabaseSales';
import { useSupabaseFollowUps } from '../lib/useSupabaseFollowUps';
import { useSupabaseCustomers } from '../lib/useSupabaseCustomers';
import { useSupabaseAppointments } from '../lib/useSupabaseAppointments';
import { formatMoney, formatDate, formatDateTime } from '../lib/format';
import { Customer, Sale, Appointment, FollowUp } from '../lib/types';
import ScreenHeader from '../components/ScreenHeader';
import Avatar from '../components/Avatar';
import Badge from '../components/Badge';
import Card from '../components/Card';
import Button from '../components/Button';
import Input from '../components/Input';
import DateField from '../components/DateField';
import EmptyState from '../components/EmptyState';
import ConfirmModal from '../components/ConfirmModal';

export default function CustomerDetailScreen({ navigation, route }: any) {
  const t = useTheme();
  const { business, user, addAuditLog } = useAuth();
  const appointments = useSupabaseAppointments();
  const followUps = useSupabaseFollowUps();
const customers = useSupabaseCustomers();
const sales = useSupabaseSales();

const customer = customers.items.find(
  (c) => c.id === route.params.customerId
);
  const [followModal, setFollowModal] = useState(false);
  const [reason, setReason] = useState('Follow-up check-in');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [paymentModal, setPaymentModal] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentError, setPaymentError] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  const customerSales = useMemo(() => sales.items.filter((s) => s.customerId === customer?.id).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()), [sales.items, customer?.id]);
  const customerAppointments = useMemo(() => appointments.items.filter((a) => a.customerId === customer?.id).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()), [appointments.items, customer?.id]);
  const totalSpent = customerSales.reduce((a, s) => a + s.total, 0);

  if (!customer) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
        <ScreenHeader title="Customer" onBack={() => navigation.goBack()} />
        <EmptyState icon="person-remove-outline" title="Customer not found" />
      </SafeAreaView>
    );
  }

  const saveFollowUp = async () => {
    await followUps.add({ customerId: customer.id, customerName: customer.fullName, reason, dueDate: new Date(dueDate).toISOString(), status: 'pending' });
    setFollowModal(false);
  };

    const deleteCustomer = async () => {
  if (customer.outstandingBalance > 0) {
    setConfirmDelete(false);
    Alert.alert(
      'Customer has outstanding balance',
      `You cannot delete ${customer.fullName} while they still owe ${formatMoney(customer.outstandingBalance, business?.currency)}. Record the payment first.`
    );
    return;
  }

  try {
    await customers.remove(customer.id);
    setConfirmDelete(false);
    navigation.goBack();
  } catch (error) {
    console.error('Failed to delete customer:', error);

    Alert.alert(
      'Unable to delete customer',
      error instanceof Error
        ? error.message
        : 'You do not have permission to delete customers.'
    );
  }
};
  const recordPayment = async () => {
    setPaymentError('');
    const amount = Number(paymentAmount);
    if (!amount || amount <= 0) { setPaymentError('Enter a valid amount.'); return; }
    if (amount > customer.outstandingBalance) { setPaymentError(`Amount cannot exceed the outstanding balance of ${formatMoney(customer.outstandingBalance, business?.currency)}.`); return; }
    setSavingPayment(true);
    await customers.update(customer.id, { outstandingBalance: Math.max(0, customer.outstandingBalance - amount) });
    await addAuditLog('Recorded customer payment', 'Customer', `${customer.fullName} \u00b7 ${formatMoney(amount, business?.currency)}`);
    setSavingPayment(false);
    setPaymentModal(false);
    setPaymentAmount('');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScreenHeader
        title={customer.fullName}
        onBack={() => navigation.goBack()}
        right={
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <Pressable onPress={() => navigation.navigate('CustomerForm', { customerId: customer.id })}><Ionicons name="create-outline" size={22} color={t.text} /></Pressable>
            <Pressable onPress={() => setConfirmDelete(true)}><Ionicons name="trash-outline" size={22} color={t.danger} /></Pressable>
          </View>
        }
      />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
        <View style={{ alignItems: 'center', marginBottom: spacing.lg }}>
          <Avatar name={customer.fullName} size={64} />
          <Text style={{ fontSize: 18, fontWeight: '800', color: t.text, marginTop: 10 }}>{customer.fullName}</Text>
          <Text style={{ fontSize: 13, color: t.textMuted, marginTop: 2 }}>{customer.phone}{customer.email ? ` · ${customer.email}` : ''}</Text>
          <Text style={{ fontSize: 12, color: t.textFaint, marginTop: 2 }}>Customer since {formatDate(customer.createdAt)}</Text>
        </View>

        <View style={{ flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg }}>
          <Card style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontSize: 17, fontWeight: '800', color: t.text }}>{formatMoney(totalSpent, business?.currency)}</Text>
            <Text style={{ fontSize: 11.5, color: t.textMuted, marginTop: 4 }}>Total Purchases</Text>
          </Card>
          <Card style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontSize: 17, fontWeight: '800', color: customer.outstandingBalance > 0 ? t.danger : t.text }}>{formatMoney(customer.outstandingBalance, business?.currency)}</Text>
            <Text style={{ fontSize: 11.5, color: t.textMuted, marginTop: 4 }}>Outstanding Balance</Text>
          </Card>
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginBottom: spacing.lg }}>
          <Button title="Record Follow-up" onPress={() => setFollowModal(true)} icon="alarm-outline" small style={{ flex: 1 }} variant="secondary" />
          <Button title="New Sale" onPress={() => navigation.navigate('SalesTab')} icon="cart-outline" small style={{ flex: 1 }} variant="outline" />
        </View>
        {customer.outstandingBalance > 0 && (
          <View style={{ marginBottom: spacing.lg }}>
            <Button title="Record Payment Toward Balance" onPress={() => { setPaymentAmount(''); setPaymentError(''); setPaymentModal(true); }} icon="cash-outline" small variant="secondary" />
          </View>
        )}

        {customer.gender || customer.dob || customer.address ? (
          <Card style={{ marginBottom: spacing.lg }}>
            <Text style={{ fontWeight: '700', color: t.text, marginBottom: 10 }}>Details</Text>
            {customer.gender && <DetailRow label="Gender" value={customer.gender} theme={t} />}
            {customer.dob && <DetailRow label="Date of birth" value={formatDate(customer.dob)} theme={t} />}
            {customer.address && <DetailRow label="Address" value={customer.address} theme={t} />}
            {customer.followUpDate && <DetailRow label="Next follow-up" value={formatDate(customer.followUpDate)} theme={t} />}
          </Card>
        ) : null}

        {business?.type === 'clinic' && customer.patient && (
          <Card style={{ marginBottom: spacing.lg }}>
            <Text style={{ fontWeight: '700', color: t.text, marginBottom: 10 }}>Patient Information</Text>
            {customer.patient.bloodGroup && <DetailRow label="Blood group" value={customer.patient.bloodGroup} theme={t} />}
            {customer.patient.allergies && <DetailRow label="Allergies" value={customer.patient.allergies} theme={t} />}
            {customer.patient.conditions && <DetailRow label="Conditions" value={customer.patient.conditions} theme={t} />}
          </Card>
        )}

        {customer.notes ? (
          <Card style={{ marginBottom: spacing.lg }}>
            <Text style={{ fontWeight: '700', color: t.text, marginBottom: 6 }}>Notes</Text>
            <Text style={{ color: t.textMuted, fontSize: 13.5, lineHeight: 19 }}>{customer.notes}</Text>
          </Card>
        ) : null}

        <Text style={{ fontWeight: '800', fontSize: 15, color: t.text, marginBottom: 10 }}>Purchase History ({customerSales.length})</Text>
        {customerSales.length === 0 ? (
          <EmptyState icon="cart-outline" title="No purchases yet" />
        ) : (
          customerSales.slice(0, 10).map((s) => (
            <Pressable key={s.id} onPress={() => navigation.navigate('SalesTab', { screen: 'SaleDetail', params: { saleId: s.id, sale: s } })}>
              <Card style={{ marginBottom: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontWeight: '700', color: t.text }}>{s.receiptNo}</Text>
                  <Text style={{ fontWeight: '800', color: t.text }}>{formatMoney(s.total, business?.currency)}</Text>
                </View>
                <Text style={{ fontSize: 12, color: t.textMuted, marginTop: 3 }}>{formatDateTime(s.createdAt)} · {s.items.length} item(s)</Text>
              </Card>
            </Pressable>
          ))
        )}

        <Text style={{ fontWeight: '800', fontSize: 15, color: t.text, marginTop: spacing.md, marginBottom: 10 }}>Appointments ({customerAppointments.length})</Text>
        {customerAppointments.length === 0 ? (
          <EmptyState icon="calendar-outline" title="No appointments yet" />
        ) : (
          customerAppointments.map((a) => (
            <Card key={a.id} style={{ marginBottom: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View>
                  <Text style={{ fontWeight: '700', color: t.text }}>{a.service}</Text>
                  <Text style={{ fontSize: 12, color: t.textMuted, marginTop: 3 }}>{formatDate(a.date)} at {a.time}</Text>
                </View>
                <Badge label={a.status.replace('_', ' ').toUpperCase()} tone={a.status === 'completed' ? 'success' : a.status === 'cancelled' || a.status === 'no_show' ? 'danger' : 'info'} />
              </View>
            </Card>
          ))
        )}
      </ScrollView>

      <Modal visible={followModal} transparent animationType="fade" onRequestClose={() => setFollowModal(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl }}>
          <View style={{ backgroundColor: t.card, borderRadius: radius.lg, padding: spacing.xl, width: '100%', maxWidth: 400 }}>
            <Text style={{ fontSize: 17, fontWeight: '800', color: t.text, marginBottom: spacing.md }}>Record Follow-up</Text>
            <Input label="Reason" value={reason} onChangeText={setReason} placeholder="e.g. Medication refill" />
            <DateField label="Due date" value={dueDate} onChange={(v) => setDueDate(v || dueDate)} />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: spacing.sm }}>
              <Button title="Cancel" onPress={() => setFollowModal(false)} variant="outline" small style={{ flex: 1 }} />
              <Button title="Save" onPress={saveFollowUp} small style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmModal
        visible={confirmDelete}
        title="Delete customer?"
        message={`This will remove ${customer.fullName} from your records. This cannot be undone.`}
        confirmLabel="Delete"
        danger
        onConfirm={deleteCustomer}
        onCancel={() => setConfirmDelete(false)}
      />

      <Modal visible={paymentModal} transparent animationType="fade" onRequestClose={() => setPaymentModal(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl }}>
          <View style={{ backgroundColor: t.card, borderRadius: radius.lg, padding: spacing.xl, width: '100%', maxWidth: 400 }}>
            <Text style={{ fontSize: 17, fontWeight: '800', color: t.text, marginBottom: 4 }}>Record Payment</Text>
            <Text style={{ fontSize: 12.5, color: t.textMuted, marginBottom: spacing.md }}>Outstanding balance: {formatMoney(customer.outstandingBalance, business?.currency)}</Text>
            <Input label="Amount received" value={paymentAmount} onChangeText={setPaymentAmount} keyboardType="numeric" placeholder="0" icon="cash-outline" />
            {!!paymentError && <Text style={{ color: t.danger, fontSize: 12.5, marginBottom: 8 }}>{paymentError}</Text>}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: spacing.sm }}>
              <Button title="Cancel" onPress={() => setPaymentModal(false)} variant="outline" small style={{ flex: 1 }} />
              <Button title="Save" onPress={recordPayment} loading={savingPayment} small style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function DetailRow({ label, value, theme }: { label: string; value: string; theme: any }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5 }}>
      <Text style={{ color: theme.textMuted, fontSize: 13 }}>{label}</Text>
      <Text style={{ color: theme.text, fontSize: 13, fontWeight: '600' }}>{value}</Text>
    </View>
  );
}
