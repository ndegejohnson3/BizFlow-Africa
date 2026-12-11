import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { CURRENCIES } from '../lib/format';
import { ROLE_LABELS } from '../lib/types';
import ScreenHeader from '../components/ScreenHeader';
import Card from '../components/Card';
import Input from '../components/Input';
import Select from '../components/Select';
import Button from '../components/Button';
import Avatar from '../components/Avatar';
import Badge from '../components/Badge';
import ConfirmModal from '../components/ConfirmModal';

export default function SettingsScreen({ navigation }: any) {
  const t = useTheme();
  const { user, business, updateBusiness, updateUser, logout } = useAuth();
  const isOwner = user?.role === 'owner';
  const [name, setName] = useState(business?.name || '');
  const [location, setLocation] = useState(business?.location || '');
  const [openingHours, setOpeningHours] = useState(business?.openingHours || '');
  const [currency, setCurrency] = useState(business?.currency || 'KES');
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [saved, setSaved] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const save = async () => {
  if (isOwner) {
    await updateBusiness({ name, location, openingHours, currency });
  }

  await updateUser({ fullName, phone });

  setSaved(true);
  setTimeout(() => setSaved(false), 2000);
};

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScreenHeader title="Settings" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
        <Card style={{ marginBottom: spacing.lg, alignItems: 'center' }}>
          <Avatar name={user?.fullName || '?'} size={64} color={user?.avatarColor} />
          <Text style={{ fontWeight: '800', fontSize: 16, color: t.text, marginTop: 10 }}>{user?.fullName}</Text>
          <Text style={{ fontSize: 12.5, color: t.textMuted, marginTop: 2 }}>{user?.email}</Text>
          <View style={{ marginTop: 8 }}><Badge label={ROLE_LABELS[user?.role || 'owner']} tone="brand" /></View>
        </Card>

        <Text style={{ fontWeight: '800', color: t.text, marginBottom: spacing.md }}>Your Profile</Text>
        <Card style={{ marginBottom: spacing.lg }}>
          <Input label="Full name" value={fullName} onChangeText={setFullName} icon="person-outline" />
          <Input label="Phone number" value={phone} onChangeText={setPhone} icon="call-outline" keyboardType="phone-pad" />
        </Card>

        <Text style={{ fontWeight: '800', color: t.text, marginBottom: spacing.md }}>Business Profile</Text>
        <Card style={{ marginBottom: spacing.lg }}>
          <Input
  label="Business name"
  value={name}
  onChangeText={setName}
  icon="storefront-outline"
  editable={isOwner}
/>

<Input
  label="Location"
  value={location}
  onChangeText={setLocation}
  icon="location-outline"
  editable={isOwner}
/>

<Input
  label="Opening hours"
  value={openingHours}
  onChangeText={setOpeningHours}
  icon="time-outline"
  editable={isOwner}
/>

<Select
  label="Currency"
  value={currency}
  options={CURRENCIES.map((c) => ({ label: c.label, value: c.code }))}
  onChange={setCurrency}
  disabled={!isOwner}
/>
        </Card>

        {saved && (
          <Card style={{ marginBottom: spacing.lg, backgroundColor: t.success + '15', borderColor: t.success }}>
            <Text style={{ color: t.success, fontWeight: '700', textAlign: 'center' }}>Settings saved successfully!</Text>
          </Card>
        )}

        <Button title="Save Changes" onPress={save} icon="checkmark-circle-outline" />

        {business?.isDemo && (
          <Card style={{ marginTop: spacing.lg, backgroundColor: t.accent + '15', borderColor: t.accent }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="information-circle-outline" size={18} color={t.accent} />
              <Text style={{ fontWeight: '700', color: t.text, fontSize: 13 }}>You're exploring Demo Data</Text>
            </View>
            <Text style={{ fontSize: 12, color: t.textMuted, marginTop: 6, lineHeight: 17 }}>
              This account is pre-loaded with sample data so you can try every feature safely. Sign up for your own free account to start managing your real business.
            </Text>
          </Card>
        )}

        <View style={{ marginTop: spacing.xl }}>
          <Button title="Log Out" onPress={() => setConfirmLogout(true)} variant="danger" icon="log-out-outline" />
        </View>

        <Text style={{ textAlign: 'center', color: t.textFaint, fontSize: 11.5, marginTop: spacing.xl }}>BizFlow Africa v1.0.0</Text>
      </ScrollView>
      <ConfirmModal visible={confirmLogout} title="Log out?" message="You can sign back in anytime." confirmLabel="Log Out" danger onConfirm={logout} onCancel={() => setConfirmLogout(false)} />
    </SafeAreaView>
  );
}
