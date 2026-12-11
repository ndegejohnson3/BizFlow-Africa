import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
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

const sections = [
  'Complaint',
  'History',
  'ROS',
  'PMH/PSH',
  'Obs/Gyn',
  'Diagnosis',
  'Treatment',
  'Laboratory',
  'Disposition',
] as const;

type Section = (typeof sections)[number];

const complaintSuggestions = [
  'Headache',
  'Fever',
  'Cough',
  'Abdominal pain',
  'Chest pain',
  'Back pain',
  'Vomiting',
  'Diarrhoea',
  'Dizziness',
  'Shortness of breath',
  'Sore throat',
  'Body weakness',
];

const diagnosisSuggestions = [
  'Malaria',
  'Upper respiratory tract infection',
  'Hypertension',
  'Type 2 diabetes mellitus',
  'Gastroenteritis',
  'Headache',
  'Acute respiratory infection',
  'Urinary tract infection',
  'Anaemia',
  'Other / Unspecified diagnosis',
];

export default function ClinicianConsultationScreen({
  route,
  navigation,
}: any) {
  const t = useTheme();
  const { visitId } = route.params ?? {};

  const {
    visits,
    vitals,
    labRequests,
    addClinicalNote,
    createLabRequest,
    createPrescription,
      updateVisit,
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

  useEffect(() => {
    if (!visit || visit.status !== 'open') return;

    updateVisit(visit.id, { status: 'in_consultation' }).catch((error) => {
      console.error('CLINICIAN: FAILED TO START CONSULTATION', error);
    });
  }, [visit, updateVisit]);

  const visitVitals = useMemo(
    () => vitals.find((item) => item.visitId === visitId),
    [vitals, visitId],
  );

  const [section, setSection] = useState<Section>('Complaint');

  const [chiefComplaint, setChiefComplaint] = useState(
    visit?.chiefComplaint ?? '',
  );
  const [history, setHistory] = useState('');
  const [reviewOfSystems, setReviewOfSystems] = useState('');
  const [pastHistory, setPastHistory] = useState('');
  const [obgynHistory, setObgynHistory] = useState('');
  const [examination, setExamination] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [treatmentPlan, setTreatmentPlan] = useState('');
  const [clinicianNotes, setClinicianNotes] = useState('');

  const [medicationName, setMedicationName] = useState('');
  const [genericName, setGenericName] = useState('');
  const [strength, setStrength] = useState('');
  const [dosageForm, setDosageForm] = useState('');
  const [dose, setDose] = useState('');
  const [frequency, setFrequency] = useState('');
  const [duration, setDuration] = useState('');
  const [quantity, setQuantity] = useState('');
  const [prescriptionInstructions, setPrescriptionInstructions] = useState('');

  const [procedureName, setProcedureName] = useState('');
  const [procedureNotes, setProcedureNotes] = useState('');

  const [labTestName, setLabTestName] = useState('');
  const [labClinicalNotes, setLabClinicalNotes] = useState('');

  const [saving, setSaving] = useState(false);

  const filteredComplaints = useMemo(() => {
    const search = chiefComplaint.trim().toLowerCase();

    if (!search) {
      return complaintSuggestions.slice(0, 6);
    }

    return complaintSuggestions
      .filter((item) => item.toLowerCase().includes(search))
      .slice(0, 6);
  }, [chiefComplaint]);

  const filteredDiagnoses = useMemo(() => {
    const search = diagnosis.trim().toLowerCase();

    if (!search) {
      return diagnosisSuggestions.slice(0, 6);
    }

    return diagnosisSuggestions
      .filter((item) => item.toLowerCase().includes(search))
      .slice(0, 6);
  }, [diagnosis]);

  if (!visit) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
        <MobileHeader title="Clinician Consultation" />

        <View style={{ padding: spacing.lg }}>
          <Card style={{ padding: spacing.lg }}>
            <Text
              style={{
                color: t.text,
                fontSize: 18,
                fontWeight: '700',
              }}
            >
              Visit not found
            </Text>

            <Text
              style={{
                color: t.textMuted,
                marginTop: spacing.sm,
              }}
            >
              This visit may have been completed or is no longer available.
            </Text>
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  const saveConsultation = async () => {
    console.log('CLINICIAN: SAVE CONSULTATION PRESSED');
    console.log('CLINICIAN: DIAGNOSIS VALUE:', JSON.stringify(diagnosis));
    if (!diagnosis.trim()) {
      Alert.alert(
        'Diagnosis required',
        'Please enter a diagnosis before saving the consultation.',
      );
      setSection('Diagnosis');
      return;
    }

    try {
      setSaving(true);

      console.log('CLINICIAN: BEFORE ADD CLINICAL NOTE');
      await addClinicalNote({
        visitId: visit.id,
        subjective: history.trim() || undefined,
        objective: examination.trim() || undefined,
        assessment: diagnosis.trim() || undefined,
        diagnosis: diagnosis.trim(),
        treatmentPlan: treatmentPlan.trim() || undefined,
        clinicianNotes: [
          chiefComplaint.trim()
            ? `Chief complaint: ${chiefComplaint.trim()}`
            : '',
          reviewOfSystems.trim()
            ? `Review of systems: ${reviewOfSystems.trim()}`
            : '',
          pastHistory.trim()
            ? `Past medical/surgical history: ${pastHistory.trim()}`
            : '',
          obgynHistory.trim()
            ? `Obstetric/gynaecological history: ${obgynHistory.trim()}`
            : '',
          clinicianNotes.trim()
            ? `Clinician notes: ${clinicianNotes.trim()}`
            : '',
        ]
          .filter(Boolean)
          .join('\n\n') || undefined,
        recordedBy: visit.clinicianId,
      });

      console.log('CLINICIAN: CLINICAL NOTE SAVED');

      if (medicationName.trim()) {
        await createPrescription({
          visitId: visit.id,
          patientId: visit.patientId,
          prescribedBy: visit.clinicianId,
          medicationName: medicationName.trim(),
          genericName: genericName.trim() || undefined,
          strength: strength.trim() || undefined,
          dosageForm: dosageForm.trim() || undefined,
          dose: dose.trim() || undefined,
          frequency: frequency.trim() || undefined,
          duration: duration.trim() || undefined,
          quantity: quantity.trim()
            ? Number(quantity.trim())
            : undefined,
          instructions:
            prescriptionInstructions.trim() || undefined,
          status: 'active',
        });
      }

      console.log('CLINICIAN: BEFORE LAB REQUEST');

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
      }

      await updateVisit(visit.id, { status: 'completed' });

      setSaving(false);

      Alert.alert(
        'Consultation saved',
        'The clinical consultation has been saved successfully.',
        [
          {
            text: 'OK',
            onPress: () => navigation.goBack(),
          },
        ],
      );
    } catch (error: any) {
      setSaving(false);

      Alert.alert(
        'Could not save consultation',
        error?.message ||
          'Something went wrong while saving the consultation.',
      );
    }
  };

  const renderSectionContent = () => {
    switch (section) {
      case 'Complaint':
        return (
          <Card style={{ padding: spacing.lg }}>
            <Text
              style={{
                fontSize: 20,
                fontWeight: '800',
                color: t.text,
                marginBottom: spacing.md,
              }}
            >
              Chief Complaint
            </Text>

            <Input
              label="What brings the patient to the clinic?"
              value={chiefComplaint}
              onChangeText={setChiefComplaint}
              placeholder="Start typing a complaint..."
            />

            <Text
              style={{
                color: t.textMuted,
                marginBottom: spacing.sm,
              }}
            >
              Suggested complaints
            </Text>

            {filteredComplaints.map((item) => (
              <Pressable
                key={item}
                onPress={() => setChiefComplaint(item)}
                style={{
                  paddingVertical: spacing.sm,
                  paddingHorizontal: spacing.md,
                  borderWidth: 1,
                  borderColor: t.border,
                  borderRadius: 10,
                  marginBottom: spacing.xs,
                }}
              >
                <Text style={{ color: t.text }}>{item}</Text>
              </Pressable>
            ))}
          </Card>
        );

      case 'History':
        return (
          <Card style={{ padding: spacing.lg }}>
            <Text
              style={{
                fontSize: 20,
                fontWeight: '800',
                color: t.text,
                marginBottom: spacing.md,
              }}
            >
              History of Presenting Illness
            </Text>

            <Input
              label="Clinical history"
              value={history}
              onChangeText={setHistory}
              placeholder="Enter the history of the current illness..."
              multiline
            />

            <Input
              label="Examination"
              value={examination}
              onChangeText={setExamination}
              placeholder="Physical examination findings..."
              multiline
            />
          </Card>
        );

      case 'ROS':
        return (
          <Card style={{ padding: spacing.lg }}>
            <Text
              style={{
                fontSize: 20,
                fontWeight: '800',
                color: t.text,
                marginBottom: spacing.md,
              }}
            >
              Review of Systems
            </Text>

            <Input
              label="Review of Systems"
              value={reviewOfSystems}
              onChangeText={setReviewOfSystems}
              placeholder="Record relevant positive and negative findings..."
              multiline
            />
          </Card>
        );

      case 'PMH/PSH':
        return (
          <Card style={{ padding: spacing.lg }}>
            <Text
              style={{
                fontSize: 20,
                fontWeight: '800',
                color: t.text,
                marginBottom: spacing.md,
              }}
            >
              Past Medical / Surgical History
            </Text>

            <Input
              label="Past history"
              value={pastHistory}
              onChangeText={setPastHistory}
              placeholder="Previous illnesses, surgeries, medications, allergies and other relevant history..."
              multiline
            />
          </Card>
        );

      case 'Obs/Gyn':
        return (
          <Card style={{ padding: spacing.lg }}>
            <Text
              style={{
                fontSize: 20,
                fontWeight: '800',
                color: t.text,
                marginBottom: spacing.md,
              }}
            >
              Obstetric / Gynaecological History
            </Text>

            <Input
              label="Obs / Gyn notes"
              value={obgynHistory}
              onChangeText={setObgynHistory}
              placeholder="LMP, gravida, para, abortions, living children, menstrual history, contraception, pregnancy-related notes..."
              multiline
            />
          </Card>
        );

      case 'Diagnosis':
        return (
          <Card style={{ padding: spacing.lg }}>
            <Text
              style={{
                fontSize: 20,
                fontWeight: '800',
                color: t.text,
                marginBottom: spacing.md,
              }}
            >
              Diagnosis
            </Text>

            <Input
              label="Diagnosis"
              value={diagnosis}
              onChangeText={setDiagnosis}
              placeholder="Start typing a diagnosis..."
            />

            <Text
              style={{
                color: t.textMuted,
                marginBottom: spacing.sm,
              }}
            >
              Diagnosis suggestions
            </Text>

            {filteredDiagnoses.map((item) => (
              <Pressable
                key={item}
                onPress={() => setDiagnosis(item)}
                style={{
                  paddingVertical: spacing.sm,
                  paddingHorizontal: spacing.md,
                  borderWidth: 1,
                  borderColor: t.border,
                  borderRadius: 10,
                  marginBottom: spacing.xs,
                }}
              >
                <Text style={{ color: t.text }}>{item}</Text>
              </Pressable>
            ))}
          </Card>
        );

      case 'Treatment':
        return (
          <View>
            <Card style={{ padding: spacing.lg, marginBottom: spacing.md }}>
              <Text
                style={{
                  fontSize: 20,
                  fontWeight: '800',
                  color: t.text,
                  marginBottom: spacing.md,
                }}
              >
                Prescription
              </Text>

              <Input
                label="Medication"
                value={medicationName}
                onChangeText={setMedicationName}
                placeholder="e.g. Artemether Lumefantrine"
              />

              <Input
                label="Generic Name"
                value={genericName}
                onChangeText={setGenericName}
                placeholder="e.g. Artemether + Lumefantrine"
              />

              <Input
                label="Strength"
                value={strength}
                onChangeText={setStrength}
                placeholder="e.g. 20/120 mg"
              />

              <Input
                label="Dosage Form"
                value={dosageForm}
                onChangeText={setDosageForm}
                placeholder="e.g. Tablet"
              />

              <Input
                label="Dose"
                value={dose}
                onChangeText={setDose}
                placeholder="e.g. 4 tablets"
              />

              <Input
                label="Frequency"
                value={frequency}
                onChangeText={setFrequency}
                placeholder="e.g. Twice daily"
              />

              <Input
                label="Duration"
                value={duration}
                onChangeText={setDuration}
                placeholder="e.g. 3 days"
              />

              <Input
                label="Quantity"
                value={quantity}
                onChangeText={setQuantity}
                placeholder="e.g. 24"
                keyboardType="numeric"
              />

              <Input
                label="Prescription Instructions"
                value={prescriptionInstructions}
                onChangeText={setPrescriptionInstructions}
                placeholder="e.g. Take after meals"
                multiline
              />
            </Card>

            <Card style={{ padding: spacing.lg }}>
              <Text
                style={{
                  fontSize: 20,
                  fontWeight: '800',
                  color: t.text,
                  marginBottom: spacing.md,
                }}
              >
                Procedures
              </Text>

              <Input
                label="Procedure"
                value={procedureName}
                onChangeText={setProcedureName}
                placeholder="Enter intended procedure..."
              />

              <Input
                label="Procedure Notes"
                value={procedureNotes}
                onChangeText={setProcedureNotes}
                placeholder="Indication, instructions or notes..."
                multiline
              />

              <Text
                style={{
                  color: t.textMuted,
                  marginTop: spacing.sm,
                }}
              >
                Procedure recording will be connected to the clinical
                encounter database in the next HMS build step.
              </Text>
            </Card>

            <Card style={{ padding: spacing.lg, marginTop: spacing.md }}>
              <Input
                label="Overall Treatment Plan"
                value={treatmentPlan}
                onChangeText={setTreatmentPlan}
                placeholder="Treatment plan, follow-up and other clinical instructions..."
                multiline
              />

              <Input
                label="Additional Clinician Notes"
                value={clinicianNotes}
                onChangeText={setClinicianNotes}
                placeholder="Additional clinical notes..."
                multiline
              />
            </Card>
          </View>
        );

      case 'Laboratory':
        return (
          <View>
            <Card style={{ padding: spacing.lg, marginBottom: spacing.md }}>
              <Text
                style={{
                  fontSize: 20,
                  fontWeight: '800',
                  color: t.text,
                  marginBottom: spacing.md,
                }}
              >
                Laboratory Request
              </Text>

              <Input
                label="Laboratory Service"
                value={labTestName}
                onChangeText={setLabTestName}
                placeholder="Start typing a laboratory test..."
              />

              <Text
                style={{
                  color: t.textMuted,
                  marginTop: spacing.sm,
                  marginBottom: spacing.sm,
                }}
              >
                Available laboratory services will be searchable here.
              </Text>

              <Input
                label="Clinical Notes"
                value={labClinicalNotes}
                onChangeText={setLabClinicalNotes}
                placeholder="Reason for requesting the test..."
                multiline
              />
            </Card>

            <Card style={{ padding: spacing.lg }}>
              <Text
                style={{
                  fontSize: 20,
                  fontWeight: '800',
                  color: t.text,
                  marginBottom: spacing.md,
                }}
              >
                Laboratory Results
              </Text>

              {labRequests.filter(
                (request) =>
                  request.visitId === visit.id &&
                  request.status === 'completed',
              ).length === 0 ? (
                <Text style={{ color: t.textMuted }}>
                  No completed laboratory results for this visit yet.
                </Text>
              ) : (
                labRequests
                  .filter(
                    (request) =>
                      request.visitId === visit.id &&
                      request.status === 'completed',
                  )
                  .map((request) => (
                    <Card
                      key={request.id}
                      style={{
                        padding: spacing.md,
                        marginBottom: spacing.md,
                      }}
                    >
                      <Text
                        style={{
                          color: t.text,
                          fontSize: 16,
                          fontWeight: '800',
                        }}
                      >
                        {request.testName}
                      </Text>

                      <Text
                        style={{
                          color: t.text,
                          marginTop: spacing.sm,
                          fontSize: 15,
                        }}
                      >
                        Result: {request.result || 'No result entered'}
                      </Text>

                      {request.resultNotes ? (
                        <Text
                          style={{
                            color: t.textMuted,
                            marginTop: spacing.sm,
                          }}
                        >
                          Notes: {request.resultNotes}
                        </Text>
                      ) : null}

                      {request.completedAt ? (
                        <Text
                          style={{
                            color: t.textMuted,
                            marginTop: spacing.sm,
                            fontSize: 12,
                          }}
                        >
                          Completed: {new Date(
                            request.completedAt,
                          ).toLocaleString()}
                        </Text>
                      ) : null}
                    </Card>
                  ))
              )}
            </Card>
          </View>
        );

      case 'Disposition':
        return (
          <Card style={{ padding: spacing.lg }}>
            <Text
              style={{
                fontSize: 20,
                fontWeight: '800',
                color: t.text,
                marginBottom: spacing.md,
              }}
            >
              Patient Disposition
            </Text>

            <Text
              style={{
                color: t.textMuted,
                marginBottom: spacing.md,
              }}
            >
              Choose what should happen after the consultation.
            </Text>

            <Button
              title="Outpatient"
              onPress={() =>
                Alert.alert(
                  'Outpatient',
                  'Outpatient disposition will be connected to encounter completion.',
                )
              }
            />

            <View style={{ height: spacing.sm }} />

            <Button
              title="Send to Pharmacy"
              onPress={() =>
                setSection('Treatment')
              }
            />

            <View style={{ height: spacing.sm }} />

            <Button
              title="Admit Patient"
              onPress={() =>
                Alert.alert(
                  'Admission',
                  'Inpatient admission workflow will be connected here.',
                )
              }
            />

            <View style={{ height: spacing.sm }} />

            <Button
              title="Discharge"
              onPress={() =>
                Alert.alert(
                  'Discharge',
                  'Discharge workflow will be connected here.',
                )
              }
            />
          </Card>
        );

      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <MobileHeader title="Clinician Consultation" />

      <ScrollView
        horizontal={false}
        contentContainerStyle={{
          padding: spacing.md,
          paddingBottom: spacing.xxl,
        }}
      >
        <Card style={{ padding: spacing.lg, marginBottom: spacing.md }}>
          <Text
            style={{
              fontSize: 24,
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
            Queue #{visit.queueNumber ?? '-'} •{' '}
            {visit.visitType ?? 'OPD'} •{' '}
            {visit.triagePriority ?? 'routine'}
          </Text>

          {visitVitals && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginTop: spacing.md }}
            >
              {[
                `BP ${visitVitals.bloodPressureSystolic ?? '-'} / ${visitVitals.bloodPressureDiastolic ?? '-'}`,
                `Pulse ${visitVitals.pulseRate ?? '-'}`,
                `Temp ${visitVitals.temperature ?? '-'}°C`,
                `SpO2 ${visitVitals.oxygenSaturation ?? '-'}%`,
                `RR ${visitVitals.respiratoryRate ?? '-'}`,
                `Wt ${visitVitals.weight ?? '-'} kg`,
                `Ht ${visitVitals.height ?? '-'} cm`,
              ].map((item) => (
                <View
                  key={item}
                  style={{
                    borderWidth: 1,
                    borderColor: t.border,
                    borderRadius: 10,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.sm,
                    marginRight: spacing.sm,
                  }}
                >
                  <Text style={{ color: t.text }}>{item}</Text>
                </View>
              ))}
            </ScrollView>
          )}
        </Card>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginBottom: spacing.md }}
        >
          {sections.map((item) => {
            const active = section === item;

            return (
              <Pressable
                key={item}
                onPress={() => setSection(item)}
                style={{
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.sm,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: active ? t.purple : t.border,
                  backgroundColor: active ? t.purple : t.card,
                  marginRight: spacing.sm,
                }}
              >
                <Text
                  style={{
                    color: active ? '#FFFFFF' : t.text,
                    fontWeight: '700',
                  }}
                >
                  {item}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {renderSectionContent()}

        <View style={{ marginTop: spacing.lg }}>
          <Button
            title={saving ? 'Saving...' : 'Save Consultation'}
            onPress={saveConsultation}
            disabled={saving}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}










