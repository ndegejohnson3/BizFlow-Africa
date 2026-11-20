import React from 'react';
import { Text, View } from 'react-native';
import { useTheme, radius } from '../lib/theme';

interface Bar { label: string; value: number; }

export default function BarChart({ data, color, height = 140, formatValue }: { data: Bar[]; color?: string; height?: number; formatValue?: (v: number) => string }) {
  const t = useTheme();
  const tint = color || t.brand;
  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 6 }}>
      {data.map((d, i) => {
        const h = Math.max(3, (d.value / max) * (height - 28));
        return (
          <View key={i} style={{ flex: 1, alignItems: 'center' }}>
            {d.value > 0 && (
              <Text style={{ fontSize: 9, color: t.textFaint, marginBottom: 3 }} numberOfLines={1}>
                {formatValue ? formatValue(d.value) : d.value}
              </Text>
            )}
            <View style={{ width: '100%', height: h, backgroundColor: tint, borderRadius: radius.sm, opacity: 0.85 }} />
            <Text style={{ fontSize: 10, color: t.textMuted, marginTop: 4 }} numberOfLines={1}>{d.label}</Text>
          </View>
        );
      })}
    </View>
  );
}
