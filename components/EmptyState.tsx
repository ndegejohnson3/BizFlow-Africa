import React from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme, spacing } from '../lib/theme';
import Button from './Button';

interface Props {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export default function EmptyState({ icon = 'file-tray-outline', title, subtitle, actionLabel, onAction }: Props) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xxl * 1.5, paddingHorizontal: spacing.xl }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: t.brandLight, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg }}>
        <Ionicons name={icon} size={32} color={t.brandDark} />
      </View>
      <Text style={{ fontSize: 17, fontWeight: '700', color: t.text, textAlign: 'center' }}>{title}</Text>
      {subtitle ? <Text style={{ fontSize: 14, color: t.textMuted, textAlign: 'center', marginTop: 6, maxWidth: 320 }}>{subtitle}</Text> : null}
      {actionLabel && onAction ? (
        <View style={{ marginTop: spacing.lg, minWidth: 180 }}>
          <Button title={actionLabel} onPress={onAction} icon='add' small />
        </View>
      ) : null}
    </View>
  );
}
