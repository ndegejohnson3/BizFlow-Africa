import React, { useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing } from '../lib/theme';
import { useSupabaseAppointments } from '../lib/useSupabaseAppointments';
import { useSupabaseCustomers } from '../lib/useSupabaseCustomers';
import { useStaff } from '../lib/useStaff';
import ScreenHeader from '../components/ScreenHeader';
import Input from '../components/Input';
import Select from '../components/Select';
import DateField from '../components/DateField';
import Button from '../components/Button';

const TIME_SLOTS = Array.from({ length: 20 }, (_, i) => {
  const hour = 8 + Math.floor(i / 2);
  const min = i % 2 === 0 ? '00' : '30';
  return `${hour}:${min}`;
});

export default function AppointmentFormScreen({ navigation }: any) {
  const t = useTheme();
  const appointments = useSupabaseAppointments();
const customers = useSupabaseCustomers();
  const staff = useStaff();

  const [customerId, setCustomerId] = useState('');
  const [customerNameManual, setCustomerNameManual] = useState('');
  const [staffId, setStaffId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState('9:00');
  const [service, setService] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const customerOptions = [{ label: 'Walk-in (type name below)', value: '' }, ...customers.items.map((c) => ({ label: c.fullName, value: c.id }))];
  const staffOptions = [{ label: 'Unassigned', value: '' }, ...staff.items.map((s) => ({ label: s.fullName, value: s.id }))];

  const save = async () => {
    const customer = customers.items.find((c) => c.id === customerId);
    const name = customer?.fullName || customerNameManual;
    if (!name.trim()) { setError('Select a customer or enter a name.'); return; }
    if (!service.trim()) { setError('Enter the service or reason for the visit.'); return; }
    setSaving(true);
    const staffMember = staff.items.find((s) => s.id === staffId);
    await appointments.add({
      customerId: customer?.id, customerName: name, staffId: staffMember?.id, staffName: staffMember?.fullName,
      date, time, service, status: 'scheduled', notes,
    });
    setSaving(false);
    navigation.goBack();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScreenHeader title="Schedule Appointment" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
        <Select label="Customer" value={customerId} options={customerOptions} onChange={setCustomerId} placeholder="Walk-in" />
        {!customerId && <Input label="Customer name" value={customerNameManual} onChangeText={setCustomerNameManual} placeholder="Enter customer name" />}
        <Select label="Assign staff member" value={staffId} options={staffOptions} onChange={setStaffId} placeholder="Unassigned" />
        <DateField label="Date" value={date} onChange={(v) => setDate(v || date)} />
        <Select label="Time" value={time} options={TIME_SLOTS.map((s) => ({ label: s, value: s }))} onChange={setTime} />
        <Input label="Service / Reason" value={service} onChangeText={setService} placeholder="e.g. General Consultation, Haircut" icon="briefcase-outline" />
        <Input label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="Any additional notes" multiline />
        {!!error && <Text style={{ color: t.danger, fontSize: 13, marginBottom: 10 }}>{error}</Text>}
        <Button title="Schedule Appointment" onPress={save} loading={saving} icon="calendar-outline" />
      </ScrollView>
    </SafeAreaView>
  );
}
