import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, FlatList } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme, radius, spacing } from '../lib/theme';

interface Option { label: string; value: string; }

interface Props {
  label?: string;
  value: string;
  options: Option[];
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
}

export default function Select({ label, value, options, onChange, placeholder = 'Select...', disabled = false }: Props) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <View style={{ marginBottom: spacing.md }}>
      {label ? <Text style={[styles.label, { color: t.textMuted }]}>{label}</Text> : null}
      <Pressable
  onPress={() => {
    if (!disabled) setOpen(true);
  }}
  style={[
    styles.wrap,
    {
      backgroundColor: t.bgAlt,
      borderColor: t.border,
      opacity: disabled ? 0.6 : 1,
    },
  ]}
>
        <Text style={{ color: selected ? t.text : t.textFaint, fontSize: 15.5 }}>{selected ? selected.label : placeholder}</Text>
        <Ionicons name='chevron-down' size={18} color={t.textFaint} />
      </Pressable>
      <Modal visible={open} transparent animationType='fade' onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setOpen(false)}>
          <View style={[styles.sheet, { backgroundColor: t.card }]}>
            <Text style={[styles.sheetTitle, { color: t.text }]}>{label || 'Choose an option'}</Text>
            <FlatList
              data={options}
              keyExtractor={(i) => i.value}
              style={{ maxHeight: 360 }}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => { onChange(item.value); setOpen(false); }}
                  style={[styles.option, { borderBottomColor: t.border }]}
                >
                  <Text style={{ color: t.text, fontSize: 15.5, fontWeight: item.value === value ? '700' : '400' }}>{item.label}</Text>
                  {item.value === value && <Ionicons name='checkmark' size={18} color={t.brand} />}
                </Pressable>
              )}
            />
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  wrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: 14, minHeight: 50 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.lg, maxWidth: 640, width: '100%', alignSelf: 'center' },
  sheetTitle: { fontSize: 16, fontWeight: '700', marginBottom: 10 },
  option: { paddingVertical: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1 },
});
