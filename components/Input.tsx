import React, { useState } from 'react';
import { KeyboardTypeOptions, StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme, radius, spacing } from '../lib/theme';

interface Props {
  label?: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  multiline?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  error?: string;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  editable?: boolean;
  returnKeyType?: 'done' | 'next' | 'search' | 'go';
  onSubmitEditing?: () => void;
}

export default function Input({
  label, value, onChangeText, placeholder, secureTextEntry, keyboardType, multiline, icon, error, autoCapitalize = 'sentences', editable = true, returnKeyType, onSubmitEditing,
}: Props) {
  const t = useTheme();
  const [hide, setHide] = useState(!!secureTextEntry);
  const [focused, setFocused] = useState(false);

  return (
    <View style={{ marginBottom: spacing.md }}>
      {label ? <Text style={[styles.label, { color: t.textMuted }]}>{label}</Text> : null}
      <View
        style={[
          styles.wrap,
          {
            backgroundColor: t.bgAlt,
            borderColor: error ? t.danger : focused ? t.brand : t.border,
            minHeight: multiline ? 90 : 50,
          },
        ]}
      >
        {icon && <Ionicons name={icon} size={18} color={t.textFaint} style={{ marginRight: 8 }} />}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={t.textFaint}
          secureTextEntry={hide}
          keyboardType={keyboardType}
          multiline={multiline}
          autoCapitalize={autoCapitalize}
          editable={editable}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          style={[styles.input, { color: t.text, textAlignVertical: multiline ? 'top' : 'center', paddingTop: multiline ? 10 : 0 }]}
        />
        {secureTextEntry && (
          <Pressable onPress={() => setHide(!hide)} hitSlop={10}>
            <Ionicons name={hide ? 'eye-outline' : 'eye-off-outline'} size={19} color={t.textFaint} />
          </Pressable>
        )}
      </View>
      {error ? <Text style={[styles.error, { color: t.danger }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: 14,
  },
  input: { flex: 1, fontSize: 15.5, paddingVertical: 12 },
  error: { fontSize: 12, marginTop: 4 },
});
