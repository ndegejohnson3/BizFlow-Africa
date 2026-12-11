import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme, spacing } from '../lib/theme';
import { useSupabaseCustomers } from '../lib/useSupabaseCustomers';
import { useClinicHMS } from '../lib/useClinicHMS';
import Input from '../components/Input';
import Button from '../components/Button';
import Card from '../components/Card';
import MobileHeader from '../components/MobileHeader';

type Priority = 'routine' | 'urgent' | 'emergency';

export default function ReceptionTriageScreen({ navigation }: any) {
  const t = useTheme();
  const customers = useSupabaseCustomers();
  const { createVisit, addVitals, visits } = useClinicHMS();

  const [search, setSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<any>(null);

  const [chiefComplaint, setChiefComplaint] = useState('');
  const [triageNotes, setTriageNotes] = useState('');
  const [priority, setPriority] = useState<Priority>('routine');

  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [pulse, setPulse] = useState('');
  const [temperature, setTemperature] = useState('');
  const [respiratoryRate, setRespiratoryRate] = useState('');
  const [oxygenSaturation, setOxygenSaturation] = useState('');
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');

  const [saving, setSaving] = useState(false);

  const filteredPatients = useMemo(() => {
    const q = search.trim().toLowerCase();

    return customers.items
      .filter(
        (patient) =>
          !q ||
          patient.fullName.toLowerCase().includes(q) ||
          patient.phone.includes(q),
      )
      .sort((a, b) => a.fullName.localeCompare(b.fullName))
      .slice(0, 20);
  }, [customers.items, search]);

  const nextQueueNumber = useMemo(() => {
    const today = new Date().toDateString();

    const todayVisits = visits.filter(
      (visit) =>
        new Date(visit.visitDate).toDateString() === today &&
        visit.status === 'open',
    );

    const numbers = todayVisits
      .map((visit) => visit.queueNumber)
      .filter((n): n is number => typeof n === 'number');

    return numbers.length ? Math.max(...numbers) + 1 : 1;
  }, [visits]);

  const opdQueue = useMemo(() => {
    return visits
      .filter((visit) => visit.status === 'open')
      .sort((a, b) => {
        const priorityOrder: Record<string, number> = {
          emergency: 0,
          urgent: 1,
          routine: 2,
        };
        const priorityDiff =
          (priorityOrder[a.triagePriority ?? 'routine'] ?? 2) -
          (priorityOrder[b.triagePriority ?? 'routine'] ?? 2);
        if (priorityDiff !== 0) return priorityDiff;
        return (a.queueNumber ?? 0) - (b.queueNumber ?? 0);
      });
  }, [visits]);

  const resetForm = () => {
    setSelectedPatient(null);
    setSearch('');
    setChiefComplaint('');
    setTriageNotes('');
    setPriority('routine');
    setSystolic('');
    setDiastolic('');
    setPulse('');
    setTemperature('');
    setRespiratoryRate('');
    setOxygenSaturation('');
    setWeight('');
    setHeight('');
  };

  const saveTriage = async () => {
   console.log('=== TRIAGE TEST 123 ===', {
  patient: selectedPatient?.fullName,
  patientId: selectedPatient?.id,
  complaint: chiefComplaint,
});
    if (!selectedPatient) {
      Alert.alert('Select patient', 'Please select a patient before starting the visit.');
      return;
    }

    if (!chiefComplaint.trim()) {
      Alert.alert('Chief complaint required', 'Please enter the patientâ€™s chief complaint.');
      return;
    }

    try {
      setSaving(true);

      const visit = await createVisit({
        patientId: selectedPatient.id,
        visitDate: new Date().toISOString(),
        visitType: 'OPD',
        chiefComplaint: chiefComplaint.trim(),
        queueNumber: nextQueueNumber,
        triagePriority: priority,
        triageNotes: triageNotes.trim() || undefined,
        status: 'open',
      });

      const hasVitals =
        systolic ||
        diastolic ||
        pulse ||
        temperature ||
        respiratoryRate ||
        oxygenSaturation ||
        weight ||
        height;

      if (hasVitals) {
        await addVitals({
          visitId: visit.id,
          bloodPressureSystolic: systolic ? Number(systolic) : undefined,
          bloodPressureDiastolic: diastolic ? Number(diastolic) : undefined,
          pulseRate: pulse ? Number(pulse) : undefined,
          temperature: temperature ? Number(temperature) : undefined,
          respiratoryRate: respiratoryRate ? Number(respiratoryRate) : undefined,
          oxygenSaturation: oxygenSaturation
            ? Number(oxygenSaturation)
            : undefined,
          weight: weight ? Number(weight) : undefined,
          height: height ? Number(height) : undefined,
          recordedAt: new Date().toISOString(),
        });
        console.log('TRIAGE: VITALS SAVED, ABOUT TO SHOW SUCCESS');
      }

      resetForm();
setSaving(false);

Alert.alert(
  'Patient added to OPD queue',
  `Queue number ${nextQueueNumber} assigned successfully.`,
);
        } catch (error: any) {
      console.error('RECEPTION TRIAGE SAVE ERROR:', error);

      setSaving(false);

      Alert.alert(
        'Could not save triage',
        error?.message || 'Something went wrong while saving the visit.',
      );
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <MobileHeader title="Reception & Triage" />

      <ScrollView
        contentContainerStyle={{
          padding: spacing.lg,
          paddingBottom: spacing.xxl,
        }}
      >
        <View
          style={{
            backgroundColor: t.card,
            borderRadius: 16,
            padding: spacing.lg,
            borderWidth: 1,
            borderColor: t.border,
            marginBottom: spacing.lg,
          }}
        >
          <Text
            style={{
              fontSize: 20,
              fontWeight: '800',
              color: t.text,
            }}
          >
            Select Patient
          </Text>

          <Text
            style={{
              marginTop: spacing.xs,
              marginBottom: spacing.md,
              color: t.textMuted,
            }}
          >
            Search for an existing registered patient.
          </Text>

          <Input
            value={search}
            onChangeText={setSearch}
            placeholder="Search by name or phone"
            icon="search-outline"
          />

          {search.trim().length > 0 && !selectedPatient && (
            <View style={{ marginTop: spacing.sm }}>
              {filteredPatients.map((patient) => (
                <Pressable
                  key={patient.id}
                  onPress={() => {
                    setSelectedPatient(patient);
                    setSearch('');
                  }}
                  style={{
                    paddingVertical: spacing.md,
                    borderBottomWidth: 1,
                    borderBottomColor: t.border,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: '700',
                      color: t.text,
                    }}
                  >
                    {patient.fullName}
                  </Text>

                  <Text
                    style={{
                      marginTop: 3,
                      color: t.textMuted,
                    }}
                  >
                    {patient.phone}
                  </Text>
                </Pressable>
              ))}

              {filteredPatients.length === 0 && (
                <Text
                  style={{
                    color: t.textMuted,
                    paddingVertical: spacing.md,
                  }}
                >
                  No matching patient found.
                </Text>
              )}
            </View>
          )}

          {selectedPatient && (
            <View
              style={{
                marginTop: spacing.md,
                padding: spacing.md,
                borderRadius: 12,
                backgroundColor: t.bg,
                borderWidth: 1,
                borderColor: t.border,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 17,
                      fontWeight: '800',
                      color: t.text,
                    }}
                  >
                    {selectedPatient.fullName}
                  </Text>

                  <Text
                    style={{
                      marginTop: 3,
                      color: t.textMuted,
                    }}
                  >
                    {selectedPatient.phone}
                  </Text>

                  {selectedPatient.patient?.nationalId && (
                    <Text
                      style={{
                        marginTop: 3,
                        color: t.textMuted,
                      }}
                    >
                      ID: {selectedPatient.patient.nationalId}
                    </Text>
                  )}
                </View>

                <Pressable
                  onPress={() => setSelectedPatient(null)}
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name="close-circle" size={25} color={t.textMuted} />
                </Pressable>
              </View>
            </View>
          )}
        </View>

        {selectedPatient && (
          <>
            <View
              style={{
                backgroundColor: t.card,
                borderRadius: 16,
                padding: spacing.lg,
                borderWidth: 1,
                borderColor: t.border,
                marginBottom: spacing.lg,
              }}
            >
              <Text
                style={{
                  fontSize: 20,
                  fontWeight: '800',
                  color: t.text,
                  marginBottom: spacing.md,
                }}
              >
                Visit & Triage
              </Text>

              <Input
                value={chiefComplaint}
                onChangeText={setChiefComplaint}
                placeholder="Chief complaint"
                icon="chatbox-ellipses-outline"
              />

              <Text
                style={{
                  marginTop: spacing.md,
                  marginBottom: spacing.sm,
                  fontWeight: '700',
                  color: t.text,
                }}
              >
                Triage priority
              </Text>

              <View
                style={{
                  flexDirection: 'row',
                  gap: spacing.sm,
                }}
              >
                {(['routine', 'urgent', 'emergency'] as Priority[]).map(
                  (value) => {
                    const active = priority === value;

                    return (
                      <Pressable
                        key={value}
                        onPress={() => setPriority(value)}
                        style={{
                          flex: 1,
                          paddingVertical: spacing.md,
                          borderRadius: 10,
                          borderWidth: 1,
                          borderColor: active ? t.brand : t.border,
                          backgroundColor: active ? t.brand : t.bg,
                          alignItems: 'center',
                        }}
                      >
                        <Text
                          style={{
                            fontWeight: '700',
                            color: active ? '#fff' : t.text,
                            textTransform: 'capitalize',
                          }}
                        >
                          {value}
                        </Text>
                      </Pressable>
                    );
                  },
                )}
              </View>

              <View style={{ marginTop: spacing.md }}>
                <Input
                  value={triageNotes}
                  onChangeText={setTriageNotes}
                  placeholder="Triage notes (optional)"
                  icon="document-text-outline"
                />
              </View>
            </View>

            <View
              style={{
                backgroundColor: t.card,
                borderRadius: 16,
                padding: spacing.lg,
                borderWidth: 1,
                borderColor: t.border,
                marginBottom: spacing.lg,
              }}
            >
              <Text
                style={{
                  fontSize: 20,
                  fontWeight: '800',
                  color: t.text,
                  marginBottom: spacing.md,
                }}
              >
                Vital Signs
              </Text>

              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <Input
                    value={systolic}
                    onChangeText={setSystolic}
                    placeholder="BP systolic"
                    keyboardType="numeric"
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Input
                    value={diastolic}
                    onChangeText={setDiastolic}
                    placeholder="BP diastolic"
                    keyboardType="numeric"
                  />
                </View>
              </View>

              <View style={{ marginTop: spacing.sm }}>
                <Input
                  value={pulse}
                  onChangeText={setPulse}
                  placeholder="Pulse rate"
                  keyboardType="numeric"
                />
              </View>

              <View style={{ marginTop: spacing.sm }}>
                <Input
                  value={temperature}
                  onChangeText={setTemperature}
                  placeholder="Temperature Â°C"
                  keyboardType="numeric"
                />
              </View>

              <View style={{ marginTop: spacing.sm }}>
                <Input
                  value={respiratoryRate}
                  onChangeText={setRespiratoryRate}
                  placeholder="Respiratory rate"
                  keyboardType="numeric"
                />
              </View>

              <View style={{ marginTop: spacing.sm }}>
                <Input
                  value={oxygenSaturation}
                  onChangeText={setOxygenSaturation}
                  placeholder="Oxygen saturation %"
                  keyboardType="numeric"
                />
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  gap: spacing.sm,
                  marginTop: spacing.sm,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Input
                    value={weight}
                    onChangeText={setWeight}
                    placeholder="Weight kg"
                    keyboardType="numeric"
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Input
                    value={height}
                    onChangeText={setHeight}
                    placeholder="Height cm"
                    keyboardType="numeric"
                  />
                </View>
              </View>
            </View>

            <View
              style={{
                backgroundColor: t.card,
                borderRadius: 16,
                padding: spacing.lg,
                borderWidth: 1,
                borderColor: t.border,
                marginBottom: spacing.lg,
              }}
            >
              <Text
                style={{
                  color: t.textMuted,
                  marginBottom: spacing.md,
                }}
              >
                Next OPD queue number
              </Text>

              <Text
                style={{
                  fontSize: 36,
                  fontWeight: '900',
                  color: t.brand,
                  marginBottom: spacing.lg,
                }}
              >
                #{nextQueueNumber}
              </Text>

              <Button
                title={saving ? 'Saving...' : 'Send to OPD Queue'}
                onPress={saveTriage}
                disabled={saving}
              />
            </View>
          </>
        )}
        <Card>
          <Text style={{ fontSize: 18, fontWeight: '800', color: t.text, marginBottom: spacing.md }}>
            OPD Waiting Queue
          </Text>
          {opdQueue.length === 0 ? (
            <Text style={{ color: t.textMuted }}>No patients waiting.</Text>
          ) : (
            opdQueue.map((queueVisit) => {
              const patient = customers.items.find((item) => item.id === queueVisit.patientId);
              return (
                <View key={queueVisit.id} style={{ paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: t.border }}>
                  <Text style={{ color: t.text, fontWeight: '800' }}>
                    #{queueVisit.queueNumber ?? '-'} · {patient?.fullName ?? 'Patient'}
                  </Text>
                  <Text style={{ color: t.textMuted }}>
                    {queueVisit.chiefComplaint || 'No chief complaint'} · {(queueVisit.triagePriority ?? 'routine').toUpperCase()}
                  </Text>
                </View>
              );
            })
          )}
        </Card>

      </ScrollView>
    </SafeAreaView>
  );
}



