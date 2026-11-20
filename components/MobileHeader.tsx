import React from 'react';
import { Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme, spacing } from '../lib/theme';

interface Props {
  title: string;
}

/**
 * Clean, minimal mobile-only top header: the BizFlow Africa wordmark plus
 * the current page's title. This is NOT a navigation bar — it never
 * contains the app's primary navigation items (those live exclusively in
 * the fixed bottom bar on mobile / top bar on desktop, see AppTabBar).
 * Rendered only on the 5 primary tab-root screens, and only on mobile —
 * desktop already shows the brand in its own top navigation bar.
 */
export default function MobileHeader({ title }: Props) {
  const t = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.sm,
        paddingBottom: spacing.sm,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 24, height: 24, borderRadius: 7, backgroundColor: t.brand, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="pulse" size={13} color="#fff" />
        </View>
        <Text style={{ fontSize: 12.5, fontWeight: '700', color: t.textMuted }}>BizFlow Africa</Text>
      </View>
      <Text style={{ fontSize: 13, fontWeight: '800', color: t.text }}>{title}</Text>
    </View>
  );
}
