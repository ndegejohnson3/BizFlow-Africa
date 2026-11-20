import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View, Pressable } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { isValidEmail, isValidPhone } from '../lib/authUtils';
import { BusinessType } from '../lib/types';
import Input from '../components/Input';
import Button from '../components/Button';
import Select from '../components/Select';

const BUSINESS_TYPES: { label: string; value: BusinessType }[] = [
  { label: 'Pharmacy', value: 'pharmacy' },
  { label: 'Clinic', value: 'clinic' },
  { label: 'Retail Shop', value: 'retail' },
  { label: 'Salon', value: 'salon' },
  { label: 'Restaurant', value: 'restaurant' },
  { label: 'Other', value: 'other' },
];

const COUNTRIES = ['Kenya', 'Uganda', 'Tanzania', 'Nigeria', 'Ghana', 'South Africa', 'Rwanda'].map((c) => ({ label: c, value: c }));

export default function SignupScreen({ navigation }: any) {
  const t = useTheme();
  const { signup } = useAuth();
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [country, setCountry] = useState('Kenya');
  const [businessType, setBusinessType] = useState<BusinessType>('pharmacy');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const validate = () => {
    const e: Record<string, string> = {};
    if (!fullName.trim()) e.fullName = 'Full name is required';
    if (!businessName.trim()) e.businessName = 'Business name is required';
    if (!isValidPhone(phone)) e.phone = 'Enter a valid phone number';
    if (!isValidEmail(email)) e.email = 'Enter a valid email address';
    if (password.length < 6) e.password = 'Password must be at least 6 characters';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async () => {
    setFormError('');
    if (!validate()) return;
    setLoading(true);
    const res = await signup({ fullName, businessName, phone, email, password, country, businessType });
    setLoading(false);
    if (!res.ok) setFormError(res.error || 'Something went wrong.');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.xxl }}>
          <View style={{ maxWidth: 460, width: '100%', alignSelf: 'center' }}>
            <Pressable onPress={() => navigation.navigate('Landing')} style={{ marginBottom: spacing.lg, flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="chevron-back" size={20} color={t.textMuted} />
              <Text style={{ color: t.textMuted, marginLeft: 4 }}>Back to home</Text>
            </Pressable>
            <View style={{ width: 52, height: 52, borderRadius: radius.lg, backgroundColor: t.brand, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg }}>
              <Ionicons name="rocket-outline" size={26} color="#fff" />
            </View>
            <Text style={{ fontSize: 26, fontWeight: '800', color: t.text }}>Create your free account</Text>
            <Text style={{ fontSize: 14, color: t.textMuted, marginTop: 6, marginBottom: spacing.xl }}>Takes less than 2 minutes. No credit card needed.</Text>

            <Input label="Full name" value={fullName} onChangeText={setFullName} placeholder="e.g. Amina Njoroge" icon="person-outline" error={errors.fullName} />
            <Input label="Business name" value={businessName} onChangeText={setBusinessName} placeholder="e.g. Jiwezee Pharmacy" icon="storefront-outline" error={errors.businessName} />
            <Input label="Phone number" value={phone} onChangeText={setPhone} placeholder="+254 7XX XXX XXX" icon="call-outline" keyboardType="phone-pad" error={errors.phone} />
            <Input label="Email address" value={email} onChangeText={setEmail} placeholder="you@business.com" icon="mail-outline" keyboardType="email-address" autoCapitalize="none" error={errors.email} />
            <Input label="Password" value={password} onChangeText={setPassword} placeholder="At least 6 characters" icon="lock-closed-outline" secureTextEntry error={errors.password} />
            <Select label="Country" value={country} options={COUNTRIES} onChange={setCountry} />
            <Select label="Business type" value={businessType} options={BUSINESS_TYPES} onChange={(v) => setBusinessType(v as BusinessType)} />

            {!!formError && <Text style={{ color: t.danger, fontSize: 13, marginBottom: 10 }}>{formError}</Text>}

            <Button title="Create Account" onPress={submit} loading={loading} icon="checkmark-circle-outline" />

            <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xl }}>
              <Text style={{ color: t.textMuted, fontSize: 14 }}>Already have an account? </Text>
              <Pressable onPress={() => navigation.navigate('Login')}>
                <Text style={{ color: t.brand, fontWeight: '700', fontSize: 14 }}>Sign in</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
