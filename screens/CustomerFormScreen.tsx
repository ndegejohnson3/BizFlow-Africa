
import React, { useEffect, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { useSupabaseCustomers } from '../lib/useSupabaseCustomers';
import ScreenHeader from '../components/ScreenHeader';
import Input from '../components/Input';
import Select from '../components/Select';
import DateField from '../components/DateField';
import Button from '../components/Button';
import Card from '../components/Card';

export default function CustomerFormScreen({ navigation, route }: any) {
  const t = useTheme();
  const { business, hasProductFeature } = useAuth();
  const customers = useSupabaseCustomers();

  const editing = route.params?.customerId
    ? customers.items.find((c) => c.id === route.params.customerId)
    : undefined;

  const isClinic = hasProductFeature('CLINIC_HMS');

  const [fullName, setFullName] = useState(editing?.fullName || '');
  const [phone, setPhone] = useState(editing?.phone || '');
  const [email, setEmail] = useState(editing?.email || '');
  const [gender, setGender] = useState(editing?.gender || 'Male');
  const [dob, setDob] = useState(editing?.dob || '');
  const [address, setAddress] = useState(editing?.address || '');
  const [notes, setNotes] = useState(editing?.notes || '');
  const [followUpDate, setFollowUpDate] = useState(editing?.followUpDate || '');

  const [bloodGroup, setBloodGroup] = useState(
    editing?.patient?.bloodGroup || ''
  );
  const [allergies, setAllergies] = useState(
    editing?.patient?.allergies || ''
  );
  const [conditions, setConditions] = useState(
    editing?.patient?.conditions || ''
  );
  const [nationalId, setNationalId] = useState(
    editing?.patient?.nationalId || ''
  );
  const [insuranceProvider, setInsuranceProvider] = useState(
    editing?.patient?.insuranceProvider || ''
  );
  const [insuranceMemberNumber, setInsuranceMemberNumber] = useState(
    editing?.patient?.insuranceMemberNumber || ''
  );
  const [emergencyContactName, setEmergencyContactName] = useState(
    editing?.patient?.emergencyContactName || ''
  );
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(
    editing?.patient?.emergencyContactPhone || ''
  );
  const [emergencyContactRelationship, setEmergencyContactRelationship] =
    useState(editing?.patient?.emergencyContactRelationship || '');

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editing) return;

    setFullName(editing.fullName || '');
    setPhone(editing.phone || '');
    setEmail(editing.email || '');
    setGender(editing.gender || 'Male');
    setDob(editing.dob || '');
    setAddress(editing.address || '');
    setNotes(editing.notes || '');
    setFollowUpDate(editing.followUpDate || '');

    setBloodGroup(editing.patient?.bloodGroup || '');
    setAllergies(editing.patient?.allergies || '');
    setConditions(editing.patient?.conditions || '');
    setNationalId(editing.patient?.nationalId || '');
    setInsuranceProvider(editing.patient?.insuranceProvider || '');
    setInsuranceMemberNumber(editing.patient?.insuranceMemberNumber || '');
    setEmergencyContactName(editing.patient?.emergencyContactName || '');
    setEmergencyContactPhone(editing.patient?.emergencyContactPhone || '');
    setEmergencyContactRelationship(
      editing.patient?.emergencyContactRelationship || ''
    );
  }, [editing]);

  const save = async () => {
    setError('');

    if (!fullName.trim() || !phone.trim()) {
      setError('Full name and phone number are required.');
      return;
    }

    setSaving(true);

    const payload: any = {
      fullName,
      phone,
      email: email || null,
      gender: gender || null,
      dob: dob || null,
      address: address || null,
      notes: notes || null,
      followUpDate: followUpDate || null,
      outstandingBalance: editing?.outstandingBalance || 0,
    };

    if (isClinic) {
      payload.patient = {
        bloodGroup: bloodGroup || null,
        allergies: allergies || null,
        conditions: conditions || null,
        nationalId: nationalId || null,
        insuranceProvider: insuranceProvider || null,
        insuranceMemberNumber: insuranceMemberNumber || null,
        emergencyContactName: emergencyContactName || null,
        emergencyContactPhone: emergencyContactPhone || null,
        emergencyContactRelationship:
          emergencyContactRelationship || null,
      };
    }

    try {
      if (editing) {
        await customers.update(editing.id, payload);
      } else {
        await customers.add(payload);
      }

      navigation.goBack();
    } catch (e: any) {
      setError(e?.message || 'Unable to save patient. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: t.bg }}
      edges={['top']}
    >
      <ScreenHeader
        title={editing ? 'Edit Patient' : 'Register Patient'}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={{
          padding: spacing.lg,
          paddingBottom: spacing.xxl,
        }}
      >
        <Input
          label="Full name"
          value={fullName}
          onChangeText={setFullName}
          placeholder="e.g. John Mwangi"
          icon="person-outline"
        />

        <Input
          label="Phone number"
          value={phone}
          onChangeText={setPhone}
          placeholder="+254 7XX XXX XXX"
          icon="call-outline"
          keyboardType="phone-pad"
        />

        <Input
          label="Email (optional)"
          value={email}
          onChangeText={setEmail}
          placeholder="email@example.com"
          icon="mail-outline"
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Select
          label="Gender"
          value={gender}
          options={[
            { label: 'Male', value: 'Male' },
            { label: 'Female', value: 'Female' },
            { label: 'Other', value: 'Other' },
          ]}
          onChange={(v) => setGender(v as any)}
        />

        <DateField
          label="Date of birth"
          value={dob}
          onChange={setDob}
        />

        <Input
          label="Address"
          value={address}
          onChangeText={setAddress}
          placeholder="e.g. Kisumu, Kenya"
          icon="location-outline"
        />

        <DateField
          label="Next follow-up date (optional)"
          value={followUpDate}
          onChange={setFollowUpDate}
        />

        {isClinic && (
          <>
            <Card
              style={{
                marginTop: spacing.sm,
                marginBottom: spacing.md,
              }}
            >
              <Text
                style={{
                  fontWeight: '700',
                  color: t.text,
                  fontSize: 16,
                  marginBottom: spacing.xs,
                }}
              >
                Patient Identification
              </Text>

              <Text
                style={{
                  color: t.textMuted,
                  fontSize: 13,
                  marginBottom: spacing.md,
                }}
              >
                Identification details used to find and verify the patient.
              </Text>

              <Input
                label="National ID / Passport"
                value={nationalId}
                onChangeText={setNationalId}
                placeholder="e.g. 12345678"
                icon="card-outline"
              />

              <Input
                label="Blood group"
                value={bloodGroup}
                onChangeText={setBloodGroup}
                placeholder="e.g. O+"
                icon="water-outline"
              />

              <Input
                label="Known allergies"
                value={allergies}
                onChangeText={setAllergies}
                placeholder="e.g. Penicillin, None known"
                icon="warning-outline"
              />

              <Input
                label="Chronic conditions"
                value={conditions}
                onChangeText={setConditions}
                placeholder="e.g. Hypertension, Diabetes"
                icon="medical-outline"
              />
            </Card>

            <Card
              style={{
                marginBottom: spacing.md,
              }}
            >
              <Text
                style={{
                  fontWeight: '700',
                  color: t.text,
                  fontSize: 16,
                  marginBottom: spacing.xs,
                }}
              >
                Insurance / SHA
              </Text>

              <Text
                style={{
                  color: t.textMuted,
                  fontSize: 13,
                  marginBottom: spacing.md,
                }}
              >
                Add insurance or SHA details when applicable.
              </Text>

              <Input
                label="Insurance provider"
                value={insuranceProvider}
                onChangeText={setInsuranceProvider}
                placeholder="e.g. SHA, Jubilee, AAR"
                icon="shield-checkmark-outline"
              />

              <Input
                label="Member number"
                value={insuranceMemberNumber}
                onChangeText={setInsuranceMemberNumber}
                placeholder="Insurance / SHA member number"
                icon="card-outline"
              />
            </Card>

            <Card
              style={{
                marginBottom: spacing.md,
              }}
            >
              <Text
                style={{
                  fontWeight: '700',
                  color: t.text,
                  fontSize: 16,
                  marginBottom: spacing.xs,
                }}
              >
                Emergency Contact
              </Text>

              <Text
                style={{
                  color: t.textMuted,
                  fontSize: 13,
                  marginBottom: spacing.md,
                }}
              >
                Someone the facility can contact in an emergency.
              </Text>

              <Input
                label="Contact name"
                value={emergencyContactName}
                onChangeText={setEmergencyContactName}
                placeholder="e.g. Jane Mwangi"
                icon="person-outline"
              />

              <Input
                label="Contact phone"
                value={emergencyContactPhone}
                onChangeText={setEmergencyContactPhone}
                placeholder="+254 7XX XXX XXX"
                icon="call-outline"
                keyboardType="phone-pad"
              />

              <Input
                label="Relationship"
                value={emergencyContactRelationship}
                onChangeText={setEmergencyContactRelationship}
                placeholder="e.g. Spouse, Parent, Brother"
                icon="people-outline"
              />
            </Card>
          </>
        )}

        <Input
          label="Notes"
          value={notes}
          onChangeText={setNotes}
          placeholder={
            isClinic
              ? 'Additional patient registration notes'
              : 'Any notes about this customer'
          }
          multiline
          icon="document-text-outline"
        />

        {!!error && (
          <Text
            style={{
              color: t.danger,
              fontSize: 13,
              marginBottom: 10,
            }}
          >
            {error}
          </Text>
        )}

        <Button
          title={editing ? 'Save Changes' : 'Register Patient'}
          onPress={save}
          loading={saving}
          icon="checkmark-circle-outline"
        />
      </ScrollView>
    </SafeAreaView>
  );
}

