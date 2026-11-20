import React from 'react';
import { Text, View } from 'react-native';
import { initials, avatarColorFor } from '../lib/authUtils';

export default function Avatar({ name, size = 40, color }: { name: string; size?: number; color?: string }) {
  const bg = color || avatarColorFor(name || '?');
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.38 }}>{initials(name || '?')}</Text>
    </View>
  );
}
