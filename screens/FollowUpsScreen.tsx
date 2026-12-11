import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useSupabaseFollowUps } from '../lib/useSupabaseFollowUps';
import { useSupabaseCustomers } from '../lib/useSupabaseCustomers';
import { formatDate } from '../lib/format';
import { FollowUp } from '../lib/types';
import ScreenHeader from '../components/ScreenHeader';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Button from '../components/Button';
import Input from '../components/Input';
import Select from '../components/Select';
import DateField from '../components/DateField';
import EmptyState from '../components/EmptyState';

export default function FollowUpsScreen({ navigation }: any) {
  const t = useTheme();
  const followUps = useSupabaseFollowUps();
const customers = useSupabaseCustomers();
  const [addOpen, setAddOpen] = useState(false);
  const [actionItem, setActionItem] = useState<FollowUp | null>(null);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [newDate, setNewDate] = useState(new Date().toISOString().slice(0, 10));

  const [customerId, setCustomerId] = useState('');
  const [reason, setReason] = useState('');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));

  const today = new Date();
  const dueToday = useMemo(() => followUps.items.filter((f) => f.status === 'pending' && new Date(f.dueDate) <= today).sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()), [followUps.items]);
  const upcoming = useMemo(() => followUps.items.filter((f) => f.status === 'pending' && new Date(f.dueDate) > today).sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()), [followUps.items]);
  const history = useMemo(() => followUps.items.filter((f) => f.status !== 'pending').sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 15), [followUps.items]);

  const complete = async () => { if (actionItem) await followUps.update(actionItem.id, { status: 'completed' }); setActionItem(null); };
  const cancel = async () => { if (actionItem) await followUps.update(actionItem.id, { status: 'cancelled' }); setActionItem(null); };
  const reschedule = async () => { if (actionItem) await followUps.update(actionItem.id, { dueDate: new Date(newDate).toISOString(), status: 'rescheduled' }); setRescheduleOpen(false); setActionItem(null); };

  const addFollowUp = async () => {
    const customer = customers.items.find((c) => c.id === customerId);
    if (!reason.trim()) return;
    await followUps.add({ customerId: customer?.id, customerName: customer?.fullName || 'General', reason, dueDate: new Date(dueDate).toISOString(), status: 'pending' });
    setAddOpen(false); setReason(''); setCustomerId('');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScreenHeader
        title="Follow-ups"
        onBack={() => navigation.goBack()}
        right={<Pressable onPress={() => setAddOpen(true)}><Ionicons name="add-circle" size={28} color={t.brand} /></Pressable>}
      />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl }}>
        <Text style={{ fontWeight: '800', color: t.text, marginBottom: spacing.md }}>Due Today ({dueToday.length})</Text>
        {dueToday.length === 0 ? <Text style={{ color: t.textMuted, fontSize: 13, marginBottom: spacing.lg }}>Nothing due today. Great job staying on top of things!</Text> :
          dueToday.map((f) => <FollowUpCard key={f.id} f={f} theme={t} onPress={() => setActionItem(f)} urgent />)}

        <Text style={{ fontWeight: '800', color: t.text, marginVertical: spacing.md }}>Upcoming ({upcoming.length})</Text>
        {upcoming.length === 0 ? <Text style={{ color: t.textMuted, fontSize: 13, marginBottom: spacing.lg }}>No upcoming follow-ups scheduled.</Text> :
          upcoming.map((f) => <FollowUpCard key={f.id} f={f} theme={t} onPress={() => setActionItem(f)} />)}

        <Text style={{ fontWeight: '800', color: t.text, marginVertical: spacing.md }}>History</Text>
        {history.length === 0 ? <EmptyState icon="time-outline" title="No completed follow-ups yet" /> :
          history.map((f) => (
            <Card key={f.id} style={{ marginBottom: 8, opacity: 0.75 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontWeight: '700', color: t.text }}>{f.customerName}</Text>
                <Badge label={f.status.toUpperCase()} tone={f.status === 'completed' ? 'success' : 'neutral'} />
              </View>
              <Text style={{ fontSize: 12, color: t.textMuted, marginTop: 3 }}>{f.reason}</Text>
            </Card>
          ))}
      </ScrollView>

      <Modal visible={!!actionItem && !rescheduleOpen} transparent animationType="fade" onRequestClose={() => setActionItem(null)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }} onPress={() => setActionItem(null)}>
          <View style={{ backgroundColor: t.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.xl }}>
            <Text style={{ fontWeight: '800', fontSize: 16, color: t.text, marginBottom: 4 }}>{actionItem?.customerName}</Text>
            <Text style={{ fontSize: 12.5, color: t.textMuted, marginBottom: spacing.lg }}>{actionItem?.reason}</Text>
            <View style={{ gap: 8 }}>
              <Button title="Mark Completed" onPress={complete} icon="checkmark-done-outline" small />
              <Button title="Reschedule" onPress={() => setRescheduleOpen(true)} variant="secondary" icon="calendar-outline" small />
              <Button title="Cancel Follow-up" onPress={cancel} variant="danger" icon="close-circle-outline" small />
            </View>
          </View>
        </Pressable>
      </Modal>

      <Modal visible={rescheduleOpen} transparent animationType="fade" onRequestClose={() => setRescheduleOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl }}>
          <View style={{ backgroundColor: t.card, borderRadius: radius.lg, padding: spacing.xl, width: '100%', maxWidth: 380 }}>
            <Text style={{ fontWeight: '800', fontSize: 16, color: t.text, marginBottom: spacing.md }}>Reschedule Follow-up</Text>
            <DateField label="New due date" value={newDate} onChange={(v) => setNewDate(v || newDate)} />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: spacing.sm }}>
              <Button title="Cancel" onPress={() => setRescheduleOpen(false)} variant="outline" small style={{ flex: 1 }} />
              <Button title="Save" onPress={reschedule} small style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={addOpen} transparent animationType="fade" onRequestClose={() => setAddOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl }}>
          <View style={{ backgroundColor: t.card, borderRadius: radius.lg, padding: spacing.xl, width: '100%', maxWidth: 420 }}>
            <Text style={{ fontWeight: '800', fontSize: 16, color: t.text, marginBottom: spacing.md }}>New Follow-up Reminder</Text>
            <Select label="Customer (optional)" value={customerId} options={[{ label: 'General reminder', value: '' }, ...customers.items.map((c) => ({ label: c.fullName, value: c.id }))]} onChange={setCustomerId} />
            <Input label="Reason" value={reason} onChangeText={setReason} placeholder="e.g. Payment reminder, Medication refill" />
            <DateField label="Due date" value={dueDate} onChange={(v) => setDueDate(v || dueDate)} />
            <View style={{ flexDirection: 'row', gap: 10, marginTop: spacing.sm }}>
              <Button title="Cancel" onPress={() => setAddOpen(false)} variant="outline" small style={{ flex: 1 }} />
              <Button title="Save" onPress={addFollowUp} small style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function FollowUpCard({ f, theme, onPress, urgent }: { f: FollowUp; theme: any; onPress: () => void; urgent?: boolean }) {
  return (
    <Pressable onPress={onPress}>
      <Card style={{ marginBottom: 8, borderColor: urgent ? theme.danger : theme.border }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '700', color: theme.text }}>{f.customerName}</Text>
            <Text style={{ fontSize: 12.5, color: theme.textMuted, marginTop: 3 }}>{f.reason}</Text>
          </View>
          <Badge label={formatDate(f.dueDate)} tone={urgent ? 'danger' : 'info'} />
        </View>
      </Card>
    </Pressable>
  );
}
