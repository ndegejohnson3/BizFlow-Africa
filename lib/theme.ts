import { useColorScheme } from 'react-native';

export const palette = {
  brand: '#0F766E',
  brandDark: '#0B5A54',
  brandLight: '#CCFBF1',
  accent: '#F59E0B',
  danger: '#DC2626',
  success: '#059669',
  info: '#2563EB',
  purple: '#7C3AED',
};

export type Theme = {
  dark: boolean;
  bg: string;
  bgAlt: string;
  card: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  brand: string;
  brandDark: string;
  brandLight: string;
  accent: string;
  danger: string;
  success: string;
  info: string;
  purple: string;
  shadow: string;
};

const light: Theme = {
  dark: false,
  bg: '#F5F7FA',
  bgAlt: '#FFFFFF',
  card: '#FFFFFF',
  border: '#E5E9EF',
  text: '#0F172A',
  textMuted: '#5B6472',
  textFaint: '#94A3B8',
  ...palette,
  shadow: '#0F172A',
};

const dark: Theme = {
  dark: true,
  bg: '#0B1220',
  bgAlt: '#121C2C',
  card: '#141F31',
  border: '#243149',
  text: '#F1F5F9',
  textMuted: '#94A3B8',
  textFaint: '#64748B',
  ...palette,
  shadow: '#000000',
};

export function useTheme(): Theme {
  const scheme = useColorScheme();
  return scheme === 'dark' ? dark : light;
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 8, md: 12, lg: 16, xl: 24, full: 999 };
