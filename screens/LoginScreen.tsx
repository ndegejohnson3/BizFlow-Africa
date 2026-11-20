import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View, Pressable } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import Input from '../components/Input';
import Button from '../components/Button';
import Card from '../components/Card';

export default function LoginScreen({ navigation }: any) {
  const t = useTheme();
  const { login, loginDemo } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    setError('');
    if (!email || !password) { setError('Please enter your email and password.'); return; }
    setLoading(true);
    const res = await login(email, password);
    setLoading(false);
    if (!res.ok) setError(res.error || 'Could not sign in.');
  };

  const tryDemo = async () => {
    setLoading(true);
    await loginDemo();
    setLoading(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: spacing.xl }}>
          <View style={{ maxWidth: 420, width: '100%', alignSelf: 'center' }}>
            <Pressable onPress={() => navigation.navigate('Landing')} style={{ marginBottom: spacing.lg, flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons name="chevron-back" size={20} color={t.textMuted} />
              <Text style={{ color: t.textMuted, marginLeft: 4 }}>Back to home</Text>
            </Pressable>
            <View style={{ width: 52, height: 52, borderRadius: radius.lg, backgroundColor: t.brand, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg }}>
              <Ionicons name="pulse" size={26} color="#fff" />
            </View>
            <Text style={{ fontSize: 26, fontWeight: '800', color: t.text }}>Welcome back</Text>
            <Text style={{ fontSize: 14, color: t.textMuted, marginTop: 6, marginBottom: spacing.xl }}>Sign in to manage your business today.</Text>

            <Input label="Email address" value={email} onChangeText={setEmail} placeholder="you@business.com" icon="mail-outline" keyboardType="email-address" autoCapitalize="none" returnKeyType="next" />
            <Input label="Password" value={password} onChangeText={setPassword} placeholder="Your password" icon="lock-closed-outline" secureTextEntry returnKeyType="go" onSubmitEditing={submit} />
            {!!error && <Text style={{ color: t.danger, fontSize: 13, marginBottom: 10 }}>{error}</Text>}

            <Button title="Sign In" onPress={submit} loading={loading} icon="log-in-outline" />

            <View style={{ marginTop: spacing.md }}>
              <Button title="Explore Demo Account" onPress={tryDemo} variant="secondary" icon="eye-outline" />
            </View>

            <Card style={{ marginTop: spacing.lg, backgroundColor: t.bgAlt }}>
              <Text style={{ fontSize: 12, color: t.textMuted, lineHeight: 18 }}>
                Demo login: demo@bizflowafrica.com / demo1234{'\n'}Admin login: admin@bizflowafrica.com / admin1234
              </Text>
            </Card>

            <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xl }}>
              <Text style={{ color: t.textMuted, fontSize: 14 }}>Don't have an account? </Text>
              <Pressable onPress={() => navigation.navigate('Signup')}>
                <Text style={{ color: t.brand, fontWeight: '700', fontSize: 14 }}>Create one free</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
