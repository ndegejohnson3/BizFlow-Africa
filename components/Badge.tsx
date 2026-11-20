import React from 'react';
import { Text, View } from 'react-native';
import { useTheme, radius } from '../lib/theme';

type Tone = 'brand' | 'success' | 'danger' | 'warning' | 'info' | 'neutral';

export default function Badge({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const t = useTheme();
  const map: Record<Tone, { bg: string; fg: string }> = {
    brand: { bg: t.brandLight, fg: t.brandDark },
    success: { bg: t.dark ? '#064E3B' : '#D1FAE5', fg: t.dark ? '#6EE7B7' : '#047857' },
    danger: { bg: t.dark ? '#450A0A' : '#FEE2E2', fg: t.dark ? '#FCA5A5' : '#B91C1C' },
    warning: { bg: t.dark ? '#451A03' : '#FEF3C7', fg: t.dark ? '#FCD34D' : '#B45309' },
    info: { bg: t.dark ? '#1E3A8A' : '#DBEAFE', fg: t.dark ? '#93C5FD' : '#1D4ED8' },
    neutral: { bg: t.dark ? '#1F2937' : '#F1F5F9', fg: t.textMuted },
  };
  const c = map[tone];
  return (
    <View style={{ backgroundColor: c.bg, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.full, alignSelf: 'flex-start' }}>
      <Text style={{ color: c.fg, fontSize: 11.5, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}
