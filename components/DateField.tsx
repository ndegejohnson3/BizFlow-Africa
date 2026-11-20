import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme, radius, spacing } from '../lib/theme';
import { parseCalendarDate, toCalendarDateString, getBusinessToday } from '../lib/dateEngine';

interface Props {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

export default function DateField({ label, value, onChange, placeholder = 'Select date' }: Props) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  // Parsed using the local-safe calendar-date parser (never toISOString/UTC)
  // so the month/year shown here always matches what was actually stored,
  // regardless of the device's timezone offset.
  const initialDate = (value ? parseCalendarDate(value) : null) || getBusinessToday();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const leading = (firstDay + 6) % 7;
  const cells: (number | null)[] = [...Array(leading).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];

  const selectDay = (day: number) => {
    const d = new Date(viewYear, viewMonth, day);
    // Use the local-calendar-safe string builder, NOT toISOString(): that
    // converts local midnight to UTC and can silently save the wrong day
    // (e.g. one day earlier in any timezone ahead of UTC, including
    // Africa/Nairobi) — this was the root cause of stored expiry dates not
    // matching what the user actually picked.
    const iso = toCalendarDateString(d);
    onChange(iso);
    setOpen(false);
  };

  const shiftMonth = (delta: number) => {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 0) { m = 11; y -= 1; }
    if (m > 11) { m = 0; y += 1; }
    setViewMonth(m);
    setViewYear(y);
  };

  const parsedValue = value ? parseCalendarDate(value) : null;
  const display = parsedValue ? parsedValue.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '';

  return (
    <View style={{ marginBottom: spacing.md }}>
      {label ? <Text style={{ fontSize: 13, fontWeight: '600', marginBottom: 6, color: t.textMuted }}>{label}</Text> : null}
      <Pressable onPress={() => setOpen(true)} style={[styles.wrap, { backgroundColor: t.bgAlt, borderColor: t.border }]}>
        <Ionicons name='calendar-outline' size={18} color={t.textFaint} style={{ marginRight: 8 }} />
        <Text style={{ color: display ? t.text : t.textFaint, fontSize: 15.5 }}>{display || placeholder}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType='fade' onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setOpen(false)}>
          <Pressable style={[styles.sheet, { backgroundColor: t.card }]} onPress={(e) => e.stopPropagation()}>
            <View style={styles.calHeader}>
              <Pressable onPress={() => shiftMonth(-1)} hitSlop={10}><Ionicons name='chevron-back' size={20} color={t.text} /></Pressable>
              <Text style={{ fontWeight: '700', color: t.text, fontSize: 15 }}>{MONTHS[viewMonth]} {viewYear}</Text>
              <Pressable onPress={() => shiftMonth(1)} hitSlop={10}><Ionicons name='chevron-forward' size={20} color={t.text} /></Pressable>
            </View>
            <View style={styles.weekRow}>
              {['M','T','W','T','F','S','S'].map((d, i) => (
                <Text key={i} style={{ width: `${100/7}%`, textAlign: 'center', color: t.textFaint, fontSize: 11, fontWeight: '700' }}>{d}</Text>
              ))}
            </View>
            <View style={styles.grid}>
              {cells.map((day, i) => {
                const iso = day ? toCalendarDateString(new Date(viewYear, viewMonth, day)) : null;
                const isSelected = iso && value === iso;
                return (
                  <Pressable key={i} disabled={!day} onPress={() => day && selectDay(day)} style={{ width: `${100/7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' }}>
                    {day ? (
                      <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: isSelected ? t.brand : 'transparent' }}>
                        <Text style={{ color: isSelected ? '#fff' : t.text, fontSize: 13.5 }}>{day}</Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
            <Pressable onPress={() => { onChange(''); setOpen(false); }} style={{ marginTop: 10, alignSelf: 'center' }}>
              <Text style={{ color: t.textMuted, fontSize: 13 }}>Clear date</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: 14, minHeight: 50 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  sheet: { borderRadius: radius.xl, padding: spacing.lg, width: '100%', maxWidth: 360 },
  calHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  weekRow: { flexDirection: 'row', marginBottom: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
});
