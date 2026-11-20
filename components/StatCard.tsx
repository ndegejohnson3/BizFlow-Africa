import React from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme, radius } from '../lib/theme';
import Card from './Card';

interface Props {
  label: string;
  value: string;
  icon: keyof typeof Ionicons.glyphMap;
  color?: string;
  hint?: string;
  onPress?: () => void;
}

export default function StatCard({ label, value, icon, color, hint }: Props) {
  const t = useTheme();
  const tint = color || t.brand;
  return (
    <Card style={{ flex: 1, minWidth: 150 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <View style={{ width: 38, height: 38, borderRadius: radius.md, backgroundColor: tint + '20', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={icon} size={19} color={tint} />
        </View>
      </View>
      <Text style={{ fontSize: 20, fontWeight: '800', color: t.text }} numberOfLines={1}>{value}</Text>
      <Text style={{ fontSize: 12.5, color: t.textMuted, marginTop: 2 }} numberOfLines={1}>{label}</Text>
      {hint ? <Text style={{ fontSize: 11, color: t.textFaint, marginTop: 4 }}>{hint}</Text> : null}
    </Card>
  );
}
