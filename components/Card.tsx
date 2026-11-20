import React from 'react';
import { View, ViewStyle } from 'react-native';
import { useTheme, radius, spacing } from '../lib/theme';

export default function Card({ children, style, noPad }: { children: React.ReactNode; style?: ViewStyle; noPad?: boolean }) {
  const t = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: t.card,
          borderRadius: radius.lg,
          padding: noPad ? 0 : spacing.lg,
          borderWidth: 1,
          borderColor: t.border,
          shadowColor: t.shadow,
          shadowOpacity: t.dark ? 0.3 : 0.06,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 3 },
          elevation: 2,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
