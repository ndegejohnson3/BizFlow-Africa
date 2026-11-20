import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme, radius } from '../lib/theme';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';

interface Props {
  title: string;
  onPress: () => void;
  variant?: Variant;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  small?: boolean;
  fullWidth?: boolean;
}

export default function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style, small, fullWidth = true }: Props) {
  const t = useTheme();
  const bg = {
    primary: t.brand,
    secondary: t.brandLight,
    outline: 'transparent',
    ghost: 'transparent',
    danger: t.danger,
  }[variant];
  const textColor = {
    primary: '#fff',
    secondary: t.brandDark,
    outline: t.brand,
    ghost: t.text,
    danger: '#fff',
  }[variant];
  const borderColor = variant === 'outline' ? t.brand : 'transparent';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === 'outline' ? 1.5 : 0,
          paddingVertical: small ? 9 : 14,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={small ? 16 : 19} color={textColor} style={{ marginRight: 8 }} />}
          <Text style={[styles.text, { color: textColor, fontSize: small ? 14 : 16 }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  text: { fontWeight: '700' },
});
