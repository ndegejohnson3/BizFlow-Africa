import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme, spacing } from '../lib/theme';

interface Props {
  title: string;
  subtitle?: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
  onPress?: () => void;
  showChevron?: boolean;
}

export default function ListRow({ title, subtitle, left, right, onPress, showChevron }: Props) {
  const t = useTheme();
  const Wrapper: any = onPress ? Pressable : View;
  return (
    <Wrapper onPress={onPress} style={({ pressed }: any) => [styles.row, { borderBottomColor: t.border, opacity: pressed ? 0.7 : 1 }]}>
      {left && <View style={{ marginRight: 12 }}>{left}</View>}
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: '600', color: t.text }} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={{ fontSize: 12.5, color: t.textMuted, marginTop: 2 }} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right}
      {showChevron && <Ionicons name='chevron-forward' size={18} color={t.textFaint} style={{ marginLeft: 6 }} />}
    </Wrapper>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1 },
});
