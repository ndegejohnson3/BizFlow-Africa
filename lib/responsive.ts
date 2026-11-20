import { useWindowDimensions } from 'react-native';

// Below this width we use the mobile fixed bottom navigation bar.
// At or above it we switch to a desktop/tablet top navigation bar so the
// app never forces the mobile layout onto larger screens, and never
// forces a desktop layout onto a real phone-sized viewport.
export const DESKTOP_BREAKPOINT = 900;

// Single source of truth for the mobile/desktop layout decision. Every
// place in the app that needs to know "are we on a phone-sized screen or
// a desktop/tablet-sized one" MUST call this same hook (or receive the
// result as a prop from a component that already did) rather than
// re-measuring independently — this guarantees the navigation chrome and
// the screens it wraps can never disagree about which layout is active,
// which was the root cause of the previous mobile layout regression.
export function useIsWideScreen(): boolean {
  const { width } = useWindowDimensions();
  // Defensive: treat an unmeasured/zero width (can briefly happen on the
  // very first render on some platforms) as "not wide" so we always fall
  // back to the safe, simple mobile layout rather than ever guessing wide.
  if (!width || width <= 0) return false;
  return width >= DESKTOP_BREAKPOINT;
}
