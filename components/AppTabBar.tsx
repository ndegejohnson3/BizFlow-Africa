import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useTheme, radius, spacing, Theme } from '../lib/theme';

// ---------------------------------------------------------------------------
// PRIMARY NAVIGATION — the 5 fixed destinations. On mobile these render as a
// FIXED BOTTOM navigation bar; on desktop/tablet they render as a horizontal
// TOP navigation bar. POS is always its own primary destination (never
// nested inside "More") and is always clearly labelled "POS".
//
// IMPORTANT LAYOUT NOTE: both variants intentionally use the exact same
// "column" tab-bar arrangement that React Navigation's bottom-tabs already
// supports natively (tabBarPosition 'bottom' or 'top'). We deliberately do
// NOT use a 'left'/'right' (row) sidebar layout here: that mode requires the
// tab bar to stretch to the FULL height of the screen next to the content,
// which previously caused a serious regression on mobile (a `useWindowDimensions`
// mismatch or web/percentage-height edge in the row layout could make the
// screens' navigation render as a squeezed, malformed strip and clip the
// dashboard content, breaking mobile entirely). Reusing the well-tested
// column layout for both mobile and desktop removes that entire class of
// bug while still fully satisfying "no mobile bar on desktop, no desktop
// layout on mobile".
// ---------------------------------------------------------------------------
const PRIMARY_ITEMS: Record<string, { label: string; icon: keyof typeof Ionicons.glyphMap; activeIcon: keyof typeof Ionicons.glyphMap }> = {
  HomeTab: { label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  SalesTab: { label: 'POS', icon: 'cart-outline', activeIcon: 'cart' },
  CustomersTab: { label: 'Customers', icon: 'people-outline', activeIcon: 'people' },
  InventoryTab: { label: 'Inventory', icon: 'cube-outline', activeIcon: 'cube' },
  MoreTab: { label: 'More', icon: 'menu-outline', activeIcon: 'menu' },
};

// Order shown in the bars — Home, POS, Customers, Inventory, More.
const PRIMARY_ORDER = ['HomeTab', 'SalesTab', 'CustomersTab', 'InventoryTab', 'MoreTab'];

interface Props extends BottomTabBarProps {
  // Single source of truth, computed once in App.tsx and passed down —
  // never re-measured independently here, so the tab bar rendered can never
  // disagree with the layout the navigator itself was configured for.
  isWide: boolean;
}

export default function AppTabBar({ isWide, ...props }: Props) {
  const t = useTheme();
  return isWide ? <DesktopTopBar {...props} theme={t} /> : <MobileBottomBar {...props} theme={t} />;
}

function useTabPress(props: BottomTabBarProps) {
  const { state, navigation } = props;
  const nav = navigation as any;
  return (routeName: string) => {
    const index = state.routes.findIndex((r) => r.name === routeName);
    if (index === -1) return;
    const route = state.routes[index];
    const isFocused = state.index === index;
    const event = nav.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!isFocused && !event.defaultPrevented) {
      nav.navigate(route.name, route.params);
    }
  };
}

/** Orders the navigator's actual routes to match PRIMARY_ORDER, so the
 * visual order (Home, POS, Customers, Inventory, More) is guaranteed
 * regardless of the order screens were registered in App.tsx. */
function useOrderedRoutes(state: BottomTabBarProps['state']) {
  return state.routes
    .map((route, index) => ({ route, index }))
    .filter((r) => !!PRIMARY_ITEMS[r.route.name])
    .sort((a, b) => PRIMARY_ORDER.indexOf(a.route.name) - PRIMARY_ORDER.indexOf(b.route.name));
}

// ---------------------------------------------------------------------------
// MOBILE: fixed bottom navigation bar.
// ---------------------------------------------------------------------------
function MobileBottomBar(props: BottomTabBarProps & { theme: Theme }) {
  const { state, insets, theme } = props;
  const onPress = useTabPress(props);
  const ordered = useOrderedRoutes(state);

  return (
    <View
      style={{
        flexDirection: 'row',
        width: '100%',
        backgroundColor: theme.bgAlt,
        borderTopWidth: 1,
        borderTopColor: theme.border,
        paddingTop: 8,
        // Safe spacing so the bar never sits flush against a device's home
        // indicator/gesture area, and never overlaps page content.
        paddingBottom: Math.max(insets.bottom, 8),
      }}
    >
      {ordered.map(({ route, index }) => {
        const meta = PRIMARY_ITEMS[route.name];
        const isFocused = state.index === index;
        const isPOS = route.name === 'SalesTab';
        return (
          <Pressable
            key={route.key}
            onPress={() => onPress(route.name)}
            accessibilityRole="tab"
            accessibilityState={isFocused ? { selected: true } : {}}
            accessibilityLabel={meta.label}
            hitSlop={4}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 52, paddingVertical: 4 }}
          >
            <View
              style={{
                width: isPOS ? 42 : 34,
                height: isPOS ? 42 : 34,
                borderRadius: isPOS ? 21 : 12,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: isPOS ? theme.brand : isFocused ? theme.brandLight : 'transparent',
                marginBottom: 3,
                shadowColor: isPOS ? theme.brand : 'transparent',
                shadowOpacity: isPOS ? 0.35 : 0,
                shadowRadius: 6,
                shadowOffset: { width: 0, height: 3 },
                elevation: isPOS ? 3 : 0,
              }}
            >
              <Ionicons
                name={isFocused ? meta.activeIcon : meta.icon}
                size={isPOS ? 23 : 20}
                color={isPOS ? '#fff' : isFocused ? theme.brandDark : theme.textFaint}
              />
            </View>
            <Text
              numberOfLines={1}
              style={{
                fontSize: 11,
                fontWeight: isFocused || isPOS ? '800' : '600',
                color: isPOS ? theme.brand : isFocused ? theme.brand : theme.textFaint,
              }}
            >
              {meta.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------------------
// DESKTOP / TABLET: horizontal top navigation bar (never a full-height
// sidebar — see the layout note above for why).
// ---------------------------------------------------------------------------
function DesktopTopBar(props: BottomTabBarProps & { theme: Theme }) {
  const { state, theme } = props;
  const onPress = useTabPress(props);
  const ordered = useOrderedRoutes(state);
  const nav = props.navigation as any;

  const goToPOS = () => nav.navigate('SalesTab', { screen: 'POSHome' });

  return (
    <View
      style={{
        flexDirection: 'row',
        width: '100%',
        alignItems: 'center',
        backgroundColor: theme.bgAlt,
        borderBottomWidth: 1,
        borderBottomColor: theme.border,
        paddingHorizontal: spacing.xl,
        paddingVertical: 10,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginRight: spacing.xl }}>
        <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: theme.brand, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="pulse" size={16} color="#fff" />
        </View>
        <Text style={{ fontSize: 14.5, fontWeight: '800', color: theme.text }}>BizFlow Africa</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ alignItems: 'center', gap: 4 }}>
        {ordered.map(({ route, index }) => {
          const meta = PRIMARY_ITEMS[route.name];
          const isFocused = state.index === index;
          return (
            <Pressable
              key={route.key}
              onPress={() => onPress(route.name)}
              accessibilityRole="tab"
              accessibilityState={isFocused ? { selected: true } : {}}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingVertical: 8,
                paddingHorizontal: 14,
                borderRadius: radius.md,
                backgroundColor: isFocused ? theme.brandLight : 'transparent',
              }}
            >
              <Ionicons name={isFocused ? meta.activeIcon : meta.icon} size={17} color={isFocused ? theme.brandDark : theme.textMuted} />
              <Text style={{ fontSize: 13, fontWeight: isFocused ? '800' : '600', color: isFocused ? theme.brandDark : theme.text }}>{meta.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Pressable
        onPress={goToPOS}
        style={{
          backgroundColor: theme.brand,
          borderRadius: radius.md,
          paddingVertical: 9,
          paddingHorizontal: 14,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          marginLeft: spacing.md,
        }}
      >
        <Ionicons name="cart" size={15} color="#fff" />
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12.5 }}>New Sale</Text>
      </Pressable>
    </View>
  );
}
