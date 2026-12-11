import React, { useEffect, useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing } from '../lib/theme';
import { useStaff } from '../lib/useStaff';
import { useAuth } from '../lib/AuthContext';
import { isValidEmail, isValidPhone } from '../lib/authUtils';
import { Role, ROLE_LABELS, ROLE_PERMISSIONS } from '../lib/types';
import ScreenHeader from '../components/ScreenHeader';
import Input from '../components/Input';
import Select from '../components/Select';
import Button from '../components/Button';
import Card from '../components/Card';
import ConfirmModal from '../components/ConfirmModal';

const ROLE_OPTIONS: { label: string; value: Role }[] = [
  { label: 'Manager', value: 'manager' },
  { label: 'Staff', value: 'staff' },
  { label: 'Accountant', value: 'accountant' },
  { label: 'Clinician', value: 'clinician' },
];

export default function StaffFormScreen({ navigation, route }: any) {
  const t = useTheme();
  const { user: currentUser } = useAuth();
  const staff = useStaff();
  const editing = route.params?.staffId ? staff.items.find((s) => s.id === route.params.staffId) : undefined;

  const [fullName, setFullName] = useState(editing?.fullName || '');
  const [email, setEmail] = useState(editing?.email || '');
  const [phone, setPhone] = useState(editing?.phone || '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>(editing?.role && editing.role !== 'owner' ? editing.role : 'staff');
  const [active, setActive] = useState(editing?.active ?? true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
    useEffect(() => {
    if (!editing) return;

    setFullName(editing.fullName || '');
    setEmail(editing.email || '');
    setPhone(editing.phone || '');
    setRole(
      editing.role && editing.role !== 'owner'
        ? editing.role
        : 'staff',
    );
    setActive(editing.active);
  }, [editing]);

    const save = async () => {
    setError('');

    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }

    if (!isValidEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }

    if (!isValidPhone(phone)) {
      setError('Enter a valid phone number.');
      return;
    }

    if (!editing && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSaving(true);

    try {
      if (editing) {
        await staff.update(editing.id, {
          fullName,
          email,
          phone,
          role,
        });

        if (!editing.active && active) {
          await staff.reactivate(editing.id);
        } else if (editing.active && !active) {
          await staff.remove(editing.id);
        }
      } else {
        await staff.add({
          fullName,
          email,
          phone,
          password,
          role,
        });
      }

      await staff.reload();
      navigation.goBack();
    } catch (e: any) {
      setError(e.message || 'Could not save staff member.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (editing) await staff.remove(editing.id);
    setConfirmDelete(false);
    navigation.goBack();
  };

  const isOwner = editing?.role === 'owner';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScreenHeader title={editing ? 'Edit Staff Member' : 'Add Staff Member'} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
        <Input label="Full name" value={fullName} onChangeText={setFullName} icon="person-outline" editable={!isOwner} />
        <Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" icon="mail-outline" editable={!isOwner} />
        <Input label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" icon="call-outline" editable={!isOwner} />
        {!editing && <Input label="Temporary password" value={password} onChangeText={setPassword} secureTextEntry icon="lock-closed-outline" placeholder="At least 6 characters" />}
        {isOwner ? (
          <Card style={{ marginBottom: spacing.md }}>
            <Text style={{ fontSize: 13, color: t.textMuted }}>This is the business owner account and has full access to everything. Owner role cannot be changed.</Text>
          </Card>
        ) : (
          <Select label="Role" value={role} options={ROLE_OPTIONS} onChange={(v) => setRole(v as Role)} />
        )}

        {!isOwner && (
          <Card style={{ marginBottom: spacing.md }}>
            <Text style={{ fontWeight: '700', color: t.text, marginBottom: 8 }}>{ROLE_LABELS[role]} can access:</Text>
            {ROLE_PERMISSIONS[role].map((p) => (
              <Text key={p} style={{ fontSize: 12.5, color: t.textMuted, marginBottom: 3 }}>• {p.replace(/_/g, ' ')}</Text>
            ))}
          </Card>
        )}

        {editing && !isOwner && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, marginBottom: spacing.md }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: t.text }}>Account active</Text>
            <Switch value={active} onValueChange={setActive} trackColor={{ true: t.brand, false: t.border }} thumbColor="#fff" />
          </View>
        )}

        {!!error && <Text style={{ color: t.danger, fontSize: 13, marginBottom: 10 }}>{error}</Text>}
        {!isOwner && <Button title={editing ? 'Save Changes' : 'Add Staff Member'} onPress={save} loading={saving} icon="checkmark-circle-outline" />}
        {editing && !isOwner && (
          <View style={{ marginTop: spacing.md }}>
            <Button title="Remove Staff Member" onPress={() => setConfirmDelete(true)} variant="danger" icon="trash-outline" />
          </View>
        )}
      </ScrollView>
      <ConfirmModal visible={confirmDelete} title="Remove staff member?" message="They will immediately lose access to this business." confirmLabel="Remove" danger onConfirm={remove} onCancel={() => setConfirmDelete(false)} />
    </SafeAreaView>
  );
}
