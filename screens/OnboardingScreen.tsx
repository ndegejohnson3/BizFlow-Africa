import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, spacing, radius } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { CURRENCIES } from '../lib/format';
import Input from '../components/Input';
import Select from '../components/Select';
import Button from '../components/Button';
import Card from '../components/Card';

const STEPS = ['Business Basics', 'Operations', 'Preferences'];

const EMPLOYEE_OPTIONS = ['Just me', '2-5', '6-10', '11-25', '25+'].map((v) => ({ label: v, value: v }));
const INVENTORY_OPTIONS = ['Under 50 items', '50-100 items', '100-500 items', '500+ items'].map((v) => ({ label: v, value: v }));

export default function OnboardingScreen() {
  const t = useTheme();
  const { business, completeOnboarding, logout } = useAuth();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const [location, setLocation] = useState(business?.location || '');
  const [currency, setCurrency] = useState(business?.currency || 'KES');
  const [openingHours, setOpeningHours] = useState(business?.openingHours || '8:00 AM - 8:00 PM');
  const [employeesCount, setEmployeesCount] = useState('Just me');
  const [inventorySize, setInventorySize] = useState('50-100 items');
  const [wantsReminders, setWantsReminders] = useState(true);
  const [wantsExpenseTracking, setWantsExpenseTracking] = useState(true);

  const next = () => setStep((s) => Math.min(STEPS.length - 1, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  const finish = async () => {
    setSaving(true);
    await completeOnboarding({
      location,
      currency,
      openingHours,
      employeesCount,
      inventorySize,
      wantsReminders,
      wantsExpenseTracking,
    });
    setSaving(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.xxl }}>
        <View style={{ maxWidth: 480, width: '100%', alignSelf: 'center' }}>
          <Pressable onPress={logout} style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', marginBottom: spacing.sm }}>
            <Text style={{ color: t.textMuted, fontSize: 12.5, marginRight: 4 }}>Log out</Text>
            <Ionicons name="log-out-outline" size={16} color={t.textMuted} />
          </Pressable>
          <Text style={{ fontSize: 22, fontWeight: '800', color: t.text }}>Let's set up {business?.name || 'your business'}</Text>
          <Text style={{ fontSize: 13.5, color: t.textMuted, marginTop: 6, marginBottom: spacing.lg }}>Just a few quick questions — takes about a minute.</Text>

          <View style={styles.stepper}>
            {STEPS.map((s, i) => (
              <View key={s} style={{ flex: 1, alignItems: 'center' }}>
                <View style={[styles.stepDot, { backgroundColor: i <= step ? t.brand : t.border }]}>
                  {i < step ? <Ionicons name="checkmark" size={14} color="#fff" /> : <Text style={{ color: i <= step ? '#fff' : t.textFaint, fontSize: 12, fontWeight: '700' }}>{i + 1}</Text>}
                </View>
                <Text style={{ fontSize: 10.5, color: i <= step ? t.text : t.textFaint, marginTop: 4, textAlign: 'center' }}>{s}</Text>
              </View>
            ))}
          </View>

          <Card>
            {step === 0 && (
              <View>
                <Text style={[styles.stepTitle, { color: t.text }]}>Where is your business located?</Text>
                <Input label="Location / Area" value={location} onChangeText={setLocation} placeholder="e.g. Ngara, Nairobi" icon="location-outline" />
                <Select label="Preferred currency" value={currency} options={CURRENCIES.map((c) => ({ label: c.label, value: c.code }))} onChange={setCurrency} />
                <Input label="Opening hours" value={openingHours} onChangeText={setOpeningHours} placeholder="e.g. 8:00 AM - 8:00 PM" icon="time-outline" />
              </View>
            )}
            {step === 1 && (
              <View>
                <Text style={[styles.stepTitle, { color: t.text }]}>Tell us about your operations</Text>
                <Select label="Number of employees" value={employeesCount} options={EMPLOYEE_OPTIONS} onChange={setEmployeesCount} />
                <Select label="Current inventory size" value={inventorySize} options={INVENTORY_OPTIONS} onChange={setInventorySize} />
              </View>
            )}
            {step === 2 && (
              <View>
                <Text style={[styles.stepTitle, { color: t.text }]}>A couple of preferences</Text>
                <ToggleRow
                  title="Customer reminders"
                  subtitle="Get notified about follow-ups and appointments"
                  value={wantsReminders}
                  onChange={setWantsReminders}
                  theme={t}
                />
                <ToggleRow
                  title="Expense tracking"
                  subtitle="Track spending to calculate accurate net profit"
                  value={wantsExpenseTracking}
                  onChange={setWantsExpenseTracking}
                  theme={t}
                />
              </View>
            )}
          </Card>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: spacing.lg }}>
            {step > 0 && <Button title="Back" onPress={back} variant="outline" style={{ flex: 1 }} />}
            {step < STEPS.length - 1 ? (
              <Button title="Continue" onPress={next} icon="arrow-forward" style={{ flex: 1 }} />
            ) : (
              <Button title="Finish Setup" onPress={finish} loading={saving} icon="checkmark-done-outline" style={{ flex: 1 }} />
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function ToggleRow({ title, subtitle, value, onChange, theme }: { title: string; subtitle: string; value: boolean; onChange: (v: boolean) => void; theme: any }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: theme.border }}>
      <View style={{ flex: 1, marginRight: 10 }}>
        <Text style={{ fontSize: 14.5, fontWeight: '600', color: theme.text }}>{title}</Text>
        <Text style={{ fontSize: 12, color: theme.textMuted, marginTop: 2 }}>{subtitle}</Text>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: theme.brand, false: theme.border }} thumbColor="#fff" />
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', marginBottom: spacing.lg },
  stepDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  stepTitle: { fontSize: 16, fontWeight: '700', marginBottom: spacing.md },
});
