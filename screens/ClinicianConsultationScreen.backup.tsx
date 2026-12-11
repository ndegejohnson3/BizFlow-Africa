import React, { useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme, spacing } from '../lib/theme';
import { useClinicHMS } from '../lib/useClinicHMS';
import { useSupabaseCustomers } from '../lib/useSupabaseCustomers';
import Input from '../components/Input';
import Button from '../components/Button';
import Card from '../components/Card';
import MobileHeader from '../components/MobileHeader';

export default function ClinicianConsultationScreen({ route, navigation }: any) {
  const t = useTheme();
  const { visitId } = route.params ?? {};

    const {
    visits,
    vitals,
    addClinicalNote,
    createLabRequest,
    createPrescription,
  } = useClinicHMS();

const customers = useSupabaseCustomers();
  const visit = useMemo(
    () => visits.find((item) => item.id === visitId),
    [visits, visitId],
  );

  const patient = useMemo(
    () =>
      visit
        ? customers.items.find((item) => item.id === visit.patientId)
        : undefined,
    [customers.items, visit],
  );

  const visitVitals = useMemo(
    () => vitals.find((item) => item.visitId === visitId),
    [vitals, visitId],
  );

  const [history, setHistory] = useState('');
  const [reviewOfSystems, setReviewOfSystems] = useState('');
  const [pastHistory, setPastHistory] = useState('');
  const [examination, setExamination] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [treatmentPlan, setTreatmentPlan] = useState('');
  const [clinicianNotes, setClinicianNotes] = useState('');
  const [labTestName, setLabTestName] = useState('');
const [labClinicalNotes, setLabClinicalNotes] = useState('');
  const [medicationName, setMedicationName] = useState('');
  const [genericName, setGenericName] = useState('');
  const [strength, setStrength] = useState('');
  const [dosageForm, setDosageForm] = useState('');
  const [dose, setDose] = useState('');
  const [frequency, setFrequency] = useState('');
  const [duration, setDuration] = useState('');
  const [quantity, setQuantity] = useState('');
  const [prescriptionInstructions, setPrescriptionInstructions] = useState('');
  const [saving, setSaving] = useState(false);

  if (!visit) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
        <MobileHeader title="Consultation" />

        <View style={{ padding: spacing.lg }}>
          <Card style={{ padding: spacing.lg }}>
            <Text style={{ color: t.text, fontSize: 18, fontWeight: '700' }}>
              Visit not found
            </Text>

            <Text style={{ color: t.textMuted, marginTop: spacing.sm }}>
              This visit may have been completed or is no longer available.
            </Text>
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  const saveConsultation = async () => {
  if (!diagnosis.trim()) {
    Alert.alert(
      'Diagnosis required',
      'Please enter a diagnosis before saving the consultation.',
    );
    return;
  }

  try {
    setSaving(true);
    console.log('CONSULTATION: SAVE START');

    await addClinicalNote({
      visitId: visit.id,
      subjective: history.trim() || undefined,
      objective: examination.trim() || undefined,
      assessment: diagnosis.trim() || undefined,
      diagnosis: diagnosis.trim(),
      treatmentPlan: treatmentPlan.trim() || undefined,
      clinicianNotes: [
        reviewOfSystems.trim()
          ? `Review of systems: ${reviewOfSystems.trim()}`
          : '',
        pastHistory.trim()
          ? `Past medical/surgical history: ${pastHistory.trim()}`
          : '',
        clinicianNotes.trim()
          ? `Clinician notes: ${clinicianNotes.trim()}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n') || undefined,
      recordedBy: visit.clinicianId,
    });

    if (labTestName.trim()) {
      await createLabRequest({
        visitId: visit.id,
        patientId: visit.patientId,
        requestedBy: visit.clinicianId,
        testName: labTestName.trim(),
        clinicalNotes: labClinicalNotes.trim() || undefined,
        status: 'requested',
        requestedAt: new Date().toISOString(),
      });

      console.log('CONSULTATION: LAB REQUEST CREATED');
    }

    console.log('CONSULTATION: SAVE SUCCESS');
    setSaving(false);

    Alert.alert(
      'Consultation saved',
      labTestName.trim()
        ? 'Consultation and laboratory request have been saved.'
        : `${patient?.fullName ?? 'Patient'}'s clinical consultation has been saved.`,
      [
        {
          text: 'OK',
          onPress: () => navigation.goBack(),
        },
      ],
    );
  } catch (error: any) {
    console.log('CONSULTATION: SAVE ERROR', error);
    setSaving(false);

    Alert.alert(
      'Could not save consultation',
      error?.message || 'Something went wrong while saving the consultation.',
    );
  }
};

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <MobileHeader title="Clinician Consultation" />

      <ScrollView
        contentContainerStyle={{
          padding: spacing.lg,
          paddingBottom: spacing.xxl,
        }}
      >
        <Card style={{ padding: spacing.lg, marginBottom: spacing.md }}>
          <Text
            style={{
              fontSize: 22,
              fontWeight: '800',
              color: t.text,
            }}
          >
            {patient?.fullName ?? `Patient #${visit.patientId.slice(0, 8)}`}
          </Text>

          <Text
            style={{
              color: t.textMuted,
              marginTop: spacing.xs,
            }}
          >
            Queue #{visit.queueNumber ?? '-'} � {visit.visitType ?? 'OPD'}
          </Text>

          <Text
            style={{
              color: t.textMuted,
              marginTop: spacing.xs,
            }}
          >
            Priority: {visit.triagePriority ?? 'routine'}
          </Text>

          <Text
            style={{
              color: t.text,
              fontWeight: '700',
              marginTop: spacing.md,
            }}
          >
            Chief complaint
          </Text>

          <Text
            style={{
              color: t.textMuted,
              marginTop: spacing.xs,
            }}
          >
            {visit.chiefComplaint || 'Not recorded'}
          </Text>

          {visitVitals && (
            <View style={{ marginTop: spacing.lg }}>
              <Text
                style={{
                  color: t.text,
                  fontWeight: '700',
                  marginBottom: spacing.sm,
                }}
              >
                Triage vitals
              </Text>

              <Text style={{ color: t.textMuted }}>
                BP:{' '}
                {visitVitals.bloodPressureSystolic ?? '-'} /{' '}
                {visitVitals.bloodPressureDiastolic ?? '-'} mmHg
              </Text>

              <Text style={{ color: t.textMuted, marginTop: spacing.xs }}>
                Pulse: {visitVitals.pulseRate ?? '-'} bpm
              </Text>

              <Text style={{ color: t.textMuted, marginTop: spacing.xs }}>
                Temperature: {visitVitals.temperature ?? '-'} �C
              </Text>

              <Text style={{ color: t.textMuted, marginTop: spacing.xs }}>
                SpO2: {visitVitals.oxygenSaturation ?? '-'}%
              </Text>

              <Text style={{ color: t.textMuted, marginTop: spacing.xs }}>
                Respiratory rate: {visitVitals.respiratoryRate ?? '-'} /min
              </Text>

              <Text style={{ color: t.textMuted, marginTop: spacing.xs }}>
                Weight: {visitVitals.weight ?? '-'} kg � Height:{' '}
                {visitVitals.height ?? '-'} cm
              </Text>
            </View>
          )}
        </Card>

        <Text
          style={{
            fontSize: 20,
            fontWeight: '800',
            color: t.text,
            marginBottom: spacing.md,
          }}
        >
          Clinical Assessment
        </Text>

        <Input
          label="History of Presenting Illness"
          value={history}
          onChangeText={setHistory}
          placeholder="Describe the history of the current illness..."
          multiline
        />

        <Input
          label="Review of Systems"
          value={reviewOfSystems}
          onChangeText={setReviewOfSystems}
          placeholder="Relevant positive and negative findings..."
          multiline
        />

        <Input
          label="Past Medical / Surgical History"
          value={pastHistory}
          onChangeText={setPastHistory}
          placeholder="Previous illnesses, surgeries, medications, allergies..."
          multiline
        />

        <Input
          label="Examination"
          value={examination}
          onChangeText={setExamination}
          placeholder="Physical examination findings..."
          multiline
        />

        <Input
          label="Diagnosis"
          value={diagnosis}
          onChangeText={setDiagnosis}
          placeholder="Enter the working or confirmed diagnosis..."
          multiline
        />

        <Input
          label="Treatment Plan"
          value={treatmentPlan}
          onChangeText={setTreatmentPlan}
          placeholder="Treatment, investigations, follow-up..."
          multiline
        />

        <Input
          label="Clinician Notes"
          value={clinicianNotes}
          onChangeText={setClinicianNotes}
          placeholder="Additional clinical notes..."
          multiline
        />
        <Card style={{ padding: spacing.lg, marginTop: spacing.lg }}>
          <Text
            style={{
              fontSize: 18,
              fontWeight: '800',
              color: t.text,
              marginBottom: spacing.md,
            }}
          >
            Laboratory Request
          </Text>

          <Input
            label="Test Name"
            value={labTestName}
            onChangeText={setLabTestName}
            placeholder="e.g. Full Blood Count"
          />

          <Input
            label="Clinical Notes"
            value={labClinicalNotes}
            onChangeText={setLabClinicalNotes}
            placeholder="Reason for requesting the test..."
            multiline
          />
        </Card>
        <Button
          title={saving ? 'Saving...' : 'Save Consultation'}
          onPress={saveConsultation}
          disabled={saving}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
