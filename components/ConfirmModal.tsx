import React from 'react';
import { Modal, Text, View } from 'react-native';
import { useTheme, radius, spacing } from '../lib/theme';
import Button from './Button';

interface Props {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmModal({ visible, title, message, confirmLabel = 'Confirm', danger, onConfirm, onCancel }: Props) {
  const t = useTheme();
  return (
    <Modal visible={visible} transparent animationType='fade' onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl }}>
        <View style={{ backgroundColor: t.card, borderRadius: radius.lg, padding: spacing.xl, width: '100%', maxWidth: 380 }}>
          <Text style={{ fontSize: 17, fontWeight: '800', color: t.text, marginBottom: 8 }}>{title}</Text>
          {message ? <Text style={{ fontSize: 14, color: t.textMuted, marginBottom: 20, lineHeight: 20 }}>{message}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title='Cancel' onPress={onCancel} variant='outline' style={{ flex: 1 }} small />
            <Button title={confirmLabel} onPress={onConfirm} variant={danger ? 'danger' : 'primary'} style={{ flex: 1 }} small />
          </View>
        </View>
      </View>
    </Modal>
  );
}
