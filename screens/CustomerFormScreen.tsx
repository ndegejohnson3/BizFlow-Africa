import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { useCollection } from '../lib/useCollection';
import { Customer } from '../lib/types';
import ScreenHeader from '../components/ScreenHeader';
import Input from '../components/Input';
import Select from '../components/Select';
import DateField from '../components/DateField';
import Button from '../components/Button';
import Card from '../components/Card';

export default function CustomerFormScreen({ navigation, route }: any) {
  const t = useTheme();
  const { business } = useAuth();
  const customers = useCollection<Customer>('customers');
  const editing = route.params?.customerId ? customers.items.find((c) => c.id === route.params.customerId) : undefined;
  const isClinic = business?.type === 'clinic';

  const [fullName, setFullName] = useState(editing?.fullName || '');
  const [phone, setPhone] = useState(editing?.phone || '');
  const [email, setEmail] = useState(editing?.email || '');
  const [gender, setGender] = useState(editing?.gender || 'Male');
  const [dob, setDob] = useState(editing?.dob || '');
  const [address, setAddress] = useState(editing?.address || '');
  const [notes, setNotes] = useState(editing?.notes || '');
  const [followUpDate, setFollowUpDate] = useState(editing?.followUpDate || '');
  const [bloodGroup, setBloodGroup] = useState(editing?.patient?.bloodGroup || '');
  const [allergies, setAllergies] = useState(editing?.patient?.allergies || '');
  const [conditions, setConditions] = useState(editing?.patient?.conditions || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!fullName.trim() || !phone.trim()) { setError('Full name and phone number are required.'); return; }
    setSaving(true);
    const payload: any = {
      fullName, phone, email, gender, dob, address, notes, followUpDate,
      outstandingBalance: editing?.outstandingBalance || 0,
    };
    if (isClinic) payload.patient = { bloodGroup, allergies, conditions };
    if (editing) await customers.update(editing.id, payload);
    else await customers.add(payload);
    setSaving(false);
    navigation.goBack();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScreenHeader title={editing ? 'Edit Customer' : 'Add Customer'} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
        <Input label="Full name" value={fullName} onChangeText={setFullName} placeholder="e.g. John Mwangi" icon="person-outline" />
        <Input label="Phone number" value={phone} onChangeText={setPhone} placeholder="+254 7XX XXX XXX" icon="call-outline" keyboardType="phone-pad" />
        <Input label="Email (optional)" value={email} onChangeText={setEmail} placeholder="email@example.com" icon="mail-outline" keyboardType="email-address" autoCapitalize="none" />
        <Select label="Gender" value={gender} options={[{ label: 'Male', value: 'Male' }, { label: 'Female', value: 'Female' }, { label: 'Other', value: 'Other' }]} onChange={(v) => setGender(v as any)} />
        <DateField label="Date of birth" value={dob} onChange={setDob} />
        <Input label="Address" value={address} onChangeText={setAddress} placeholder="e.g. Nairobi, Kenya" icon="location-outline" />
        <DateField label="Next follow-up date (optional)" value={followUpDate} onChange={setFollowUpDate} />
        <Input label="Notes" value={notes} onChangeText={setNotes} placeholder="Any notes about this customer" multiline icon="document-text-outline" />

        {isClinic && (
          <Card style={{ marginTop: spacing.sm, marginBottom: spacing.md }}>
            <Text style={{ fontWeight: '700', color: t.text, marginBottom: spacing.md }}>Patient information (clinic only)</Text>
            <Input label="Blood group" value={bloodGroup} onChangeText={setBloodGroup} placeholder="e.g. O+" />
            <Input label="Known allergies" value={allergies} onChangeText={setAllergies} placeholder="e.g. Penicillin, None known" />
            <Input label="Chronic conditions" value={conditions} onChangeText={setConditions} placeholder="e.g. Hypertension, Diabetes" />
          </Card>
        )}

        {!!error && <Text style={{ color: t.danger, fontSize: 13, marginBottom: 10 }}>{error}</Text>}
        <Button title={editing ? 'Save Changes' : 'Add Customer'} onPress={save} loading={saving} icon="checkmark-circle-outline" />
      </ScrollView>
    </SafeAreaView>
  );
}
