import React, { useMemo, useState } from 'react';
import { Modal, Alert, Pressable, ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useSupabaseAppointments } from '../lib/useSupabaseAppointments';
import { formatDate } from '../lib/format';
import { Appointment, AppointmentStatus } from '../lib/types';
import ScreenHeader from '../components/ScreenHeader';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';

const STATUS_TONE: Record<AppointmentStatus, any> = {
  scheduled: 'info', confirmed: 'brand', completed: 'success', cancelled: 'danger', no_show: 'warning',
};

function weekDays(anchor: Date) {
  const start = new Date(anchor);
  start.setDate(start.getDate() - start.getDay() + 1);
  return Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
}

export default function AppointmentsScreen({ navigation }: any) {
  const t = useTheme();
  const appointments = useSupabaseAppointments();
  const [anchor, setAnchor] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [actionAppt, setActionAppt] = useState<Appointment | null>(null);

  const days = useMemo(() => weekDays(anchor), [anchor]);

  const dayAppointments = useMemo(() =>
    appointments.items.filter((a) => a.date === selectedDate).sort((a, b) => a.time.localeCompare(b.time)),
    [appointments.items, selectedDate]
  );

  const countForDay = (iso: string) => appointments.items.filter((a) => a.date === iso).length;

  const setStatus = async (status: AppointmentStatus) => {
  if (!actionAppt) return;

  try {
    await appointments.update(actionAppt.id, { status });
    setActionAppt(null);
  } catch (error) {
    console.error('Failed to update appointment:', error);

    Alert.alert(
      'Unable to update appointment',
      error instanceof Error
        ? error.message
        : 'You do not have permission to update appointments.'
    );
  }
};
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScreenHeader
        title="Appointments"
        onBack={() => navigation.goBack()}
        right={<Pressable onPress={() => navigation.navigate('AppointmentForm')}><Ionicons name="add-circle" size={28} color={t.brand} /></Pressable>}
      />
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm }}>
          <Pressable onPress={() => { const a = new Date(anchor); a.setDate(a.getDate() - 7); setAnchor(a); }}><Ionicons name="chevron-back" size={20} color={t.text} /></Pressable>
          <Text style={{ fontWeight: '700', color: t.text }}>{days[0].toLocaleDateString('en-GB', { month: 'short', day: 'numeric' })} – {days[6].toLocaleDateString('en-GB', { month: 'short', day: 'numeric' })}</Text>
          <Pressable onPress={() => { const a = new Date(anchor); a.setDate(a.getDate() + 7); setAnchor(a); }}><Ionicons name="chevron-forward" size={20} color={t.text} /></Pressable>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.md }}>
          {days.map((d) => {
            const iso = d.toISOString().slice(0, 10);
            const isSelected = iso === selectedDate;
            const count = countForDay(iso);
            return (
              <Pressable key={iso} onPress={() => setSelectedDate(iso)} style={{ alignItems: 'center', width: 42 }}>
                <Text style={{ fontSize: 10, color: t.textFaint, marginBottom: 4 }}>{d.toLocaleDateString('en-GB', { weekday: 'short' })[0]}</Text>
                <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: isSelected ? t.brand : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: isSelected ? '#fff' : t.text, fontWeight: '700', fontSize: 13 }}>{d.getDate()}</Text>
                </View>
                {count > 0 && <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: isSelected ? t.brand : t.accent, marginTop: 3 }} />}
              </Pressable>
            );
          })}
        </View>
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingTop: 0, paddingBottom: spacing.xxl }}>
        <Text style={{ fontWeight: '800', color: t.text, marginBottom: spacing.md }}>{formatDate(selectedDate)} · {dayAppointments.length} appointment(s)</Text>
        {dayAppointments.length === 0 ? (
          <EmptyState icon="calendar-outline" title="No appointments this day" actionLabel="Schedule Appointment" onAction={() => navigation.navigate('AppointmentForm')} />
        ) : (
          dayAppointments.map((a) => (
            <Pressable key={a.id} onPress={() => setActionAppt(a)}>
              <Card style={{ marginBottom: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '700', color: t.text }}>{a.time} · {a.service}</Text>
                    <Text style={{ fontSize: 12.5, color: t.textMuted, marginTop: 3 }}>{a.customerName}{a.staffName ? ` with ${a.staffName}` : ''}</Text>
                  </View>
                  <Badge label={a.status.replace('_', ' ').toUpperCase()} tone={STATUS_TONE[a.status]} />
                </View>
              </Card>
            </Pressable>
          ))
        )}
      </ScrollView>

      <Modal visible={!!actionAppt} transparent animationType="fade" onRequestClose={() => setActionAppt(null)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }} onPress={() => setActionAppt(null)}>
          <View style={{ backgroundColor: t.card, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.xl }}>
            <Text style={{ fontWeight: '800', fontSize: 16, color: t.text, marginBottom: 4 }}>{actionAppt?.service}</Text>
            <Text style={{ fontSize: 12.5, color: t.textMuted, marginBottom: spacing.lg }}>{actionAppt?.customerName} · {actionAppt && formatDate(actionAppt.date)} at {actionAppt?.time}</Text>
            <View style={{ gap: 8 }}>
              <Button title="Mark Confirmed" onPress={() => setStatus('confirmed')} variant="secondary" small icon="checkmark-circle-outline" />
              <Button title="Mark Completed" onPress={() => setStatus('completed')} small icon="checkmark-done-outline" />
              <Button title="Mark No-show" onPress={() => setStatus('no_show')} variant="outline" small icon="alert-circle-outline" />
              <Button title="Cancel Appointment" onPress={() => setStatus('cancelled')} variant="danger" small icon="close-circle-outline" />
            </View>
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
