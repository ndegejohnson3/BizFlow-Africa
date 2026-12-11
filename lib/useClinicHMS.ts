import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';
import { useAuth } from './AuthContext';
import {
  PatientVisit,
  PatientVisitStatus,
  VitalSigns,
  ClinicalNote,
  Prescription,
  PrescriptionStatus,
  LabRequest,
  LabRequestStatus,
} from './types';
function mapPatientVisit(row: any): PatientVisit {
  return {
    id: row.id,
    businessId: row.business_id,
    createdAt: row.created_at,
    patientId: row.patient_id,
    clinicianId: row.clinician_id ?? undefined,
    appointmentId: row.appointment_id ?? undefined,
    visitDate: row.visit_date,
    visitType: row.visit_type ?? undefined,
    chiefComplaint: row.chief_complaint ?? undefined,
queueNumber: row.queue_number ?? undefined,
triagePriority: row.triage_priority ?? undefined,
triageNotes: row.triage_notes ?? undefined,
triagedBy: row.triaged_by ?? undefined,
triagedAt: row.triaged_at ?? undefined,
status: row.status as PatientVisitStatus,
  };
}

function mapVitalSigns(row: any): VitalSigns {
  return {
    id: row.id,
    businessId: row.business_id,
    createdAt: row.recorded_at,
    visitId: row.visit_id,
    bloodPressureSystolic: row.blood_pressure_systolic ?? undefined,
    bloodPressureDiastolic: row.blood_pressure_diastolic ?? undefined,
    pulseRate: row.pulse_rate ?? undefined,
    temperature: row.temperature ?? undefined,
    respiratoryRate: row.respiratory_rate ?? undefined,
    oxygenSaturation: row.oxygen_saturation ?? undefined,
    weight: row.weight ?? undefined,
    height: row.height ?? undefined,
    notes: row.notes ?? undefined,
    recordedBy: row.recorded_by ?? undefined,
    recordedAt: row.recorded_at,
  };
}

function mapClinicalNote(row: any): ClinicalNote {
  return {
    id: row.id,
    businessId: row.business_id,
    createdAt: row.created_at,
    visitId: row.visit_id,
    subjective: row.subjective ?? undefined,
    objective: row.objective ?? undefined,
    assessment: row.assessment ?? undefined,
    diagnosis: row.diagnosis ?? undefined,
    treatmentPlan: row.treatment_plan ?? undefined,
    clinicianNotes: row.clinician_notes ?? undefined,
    recordedBy: row.recorded_by ?? undefined,
  };
}

function mapPrescription(row: any): Prescription {
  return {
    id: row.id,
    businessId: row.business_id,
    createdAt: row.created_at,
    visitId: row.visit_id,
    patientId: row.patient_id,
    prescribedBy: row.prescribed_by ?? undefined,
    medicationName: row.medication_name,
    genericName: row.generic_name ?? undefined,
    strength: row.strength ?? undefined,
    dosageForm: row.dosage_form ?? undefined,
    dose: row.dose ?? undefined,
    frequency: row.frequency ?? undefined,
    duration: row.duration ?? undefined,
    quantity: row.quantity == null ? undefined : Number(row.quantity),
    instructions: row.instructions ?? undefined,
    status: row.status as PrescriptionStatus,
  };
}
function mapLabRequest(row: any): LabRequest {
  return {
    id: row.id,
    businessId: row.business_id,
    createdAt: row.created_at,
    visitId: row.visit_id,
    patientId: row.patient_id,
    requestedBy: row.requested_by ?? undefined,
    testName: row.test_name,
    clinicalNotes: row.clinical_notes ?? undefined,
    status: row.status as LabRequestStatus,
    result: row.result ?? undefined,
    resultNotes: row.result_notes ?? undefined,
    resultEnteredBy: row.result_entered_by ?? undefined,
    requestedAt: row.requested_at,
    completedAt: row.completed_at ?? undefined,
  };
}

type PatientVisitInput = Omit<
  PatientVisit,
  'id' | 'businessId' | 'createdAt'
>;

type VitalSignsInput = Omit<
  VitalSigns,
  'id' | 'businessId' | 'createdAt'
>;

type ClinicalNoteInput = Omit<
  ClinicalNote,
  'id' | 'businessId' | 'createdAt'
>;

type PrescriptionInput = Omit<
  Prescription,
  'id' | 'businessId' | 'createdAt'
>;
type LabRequestInput = Omit<
  LabRequest,
  'id' | 'businessId' | 'createdAt'
>;

export function useClinicHMS() {
  const { business, user, hasProductFeature } = useAuth();

  const [visits, setVisits] = useState<PatientVisit[]>([]);
  const [vitals, setVitals] = useState<VitalSigns[]>([]);
  const [clinicalNotes, setClinicalNotes] = useState<ClinicalNote[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [labRequests, setLabRequests] = useState<LabRequest[]>([]);
  const [loading, setLoading] = useState(true);

  const enabled = hasProductFeature('CLINIC_HMS');

  const loadVisits = useCallback(async () => {
    if (!business || !enabled) {
      setVisits([]);
      return;
    }

    const { data, error } = await supabase
      .from('patient_visits')
      .select('*')
      .eq('business_id', business.id)
      .order('visit_date', { ascending: false });

    if (error) {
      console.error('Failed to load clinic visits:', error);
      throw new Error(error.message);
    }

    setVisits((data ?? []).map(mapPatientVisit));
  }, [business?.id, enabled]);

  const loadVitals = useCallback(async () => {
    if (!business || !enabled) {
      setVitals([]);
      return;
    }

    const { data, error } = await supabase
      .from('vital_signs')
      .select('*')
      .eq('business_id', business.id)
      .order('recorded_at', { ascending: false });

    if (error) {
      console.error('Failed to load vital signs:', error);
      throw new Error(error.message);
    }

    setVitals((data ?? []).map(mapVitalSigns));
  }, [business?.id, enabled]);

  const loadClinicalNotes = useCallback(async () => {
    if (!business || !enabled) {
      setClinicalNotes([]);
      return;
    }

    const { data, error } = await supabase
      .from('clinical_notes')
      .select('*')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Failed to load clinical notes:', error);
      throw new Error(error.message);
    }

    setClinicalNotes((data ?? []).map(mapClinicalNote));
  }, [business?.id, enabled]);

  const loadPrescriptions = useCallback(async () => {
    if (!business || !enabled) {
      setPrescriptions([]);
      return;
    }

    const { data, error } = await supabase
      .from('prescriptions')
      .select('*')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Failed to load prescriptions:', error);
      throw new Error(error.message);
    }

    setPrescriptions((data ?? []).map(mapPrescription));
  }, [business?.id, enabled]);
  const loadLabRequests = useCallback(async () => {
  if (!business) return;

  const { data, error } = await supabase
    .from('lab_requests')
    .select('*')
    .eq('business_id', business.id)
    .order('requested_at', { ascending: false });

  if (error) throw new Error(error.message);

  setLabRequests((data ?? []).map(mapLabRequest));
}, [business?.id]);

  const reload = useCallback(async () => {
    if (!business || !enabled) {
      setVisits([]);
      setVitals([]);
      setClinicalNotes([]);
      setPrescriptions([]);
      setLabRequests([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      await Promise.all([
        loadVisits(),
        loadVitals(),
        loadClinicalNotes(),
        loadPrescriptions(),
        loadLabRequests()
      ]);
    } finally {
      setLoading(false);
    }
  }, [
    business?.id,
    enabled,
    loadVisits,
    loadVitals,
    loadClinicalNotes,
    loadPrescriptions,
    loadLabRequests
  ]);

  useEffect(() => {
    reload();
  }, [reload]);

  const createVisit = useCallback(
  async (input: PatientVisitInput): Promise<PatientVisit> => {
    if (!business) throw new Error('No business context');
    if (!enabled) {
      throw new Error('Clinic HMS is not enabled for this business.');
    }

    console.log('CREATE VISIT: BEFORE INSERT');

    const { data: row, error } = await supabase
      .from('patient_visits')
      .insert({
        business_id: business.id,
        patient_id: input.patientId,
        clinician_id: input.clinicianId ?? user?.id ?? null,
        appointment_id: input.appointmentId ?? null,
        visit_date: input.visitDate,
        visit_type: input.visitType ?? null,
        chief_complaint: input.chiefComplaint ?? null,
        queue_number: input.queueNumber ?? null,
        triage_priority: input.triagePriority ?? null,
        triage_notes: input.triageNotes ?? null,
        triaged_by: input.triagedBy ?? user?.id ?? null,
        triaged_at: input.triagedAt ?? null,
        status: input.status,
      })
      .select()
      .single();

    console.log('CREATE VISIT: AFTER INSERT', row, error);

    if (error) throw error;
    if (!row) throw new Error('Visit was not created.');

    const visit = mapPatientVisit(row);

    await supabase.rpc('create_clinic_visit_bill', {
      p_visit_id: visit.id,
    });
return visit;
  },
  [business, enabled, supabase, user?.id],
);

  const updateVisit = useCallback(
    async (
      id: string,
      updates: Partial<Pick<PatientVisit, 'status' | 'clinicianId'>>,
    ): Promise<PatientVisit> => {
      if (!business) throw new Error('No business context');
      if (!enabled) {
        throw new Error('Clinic HMS is not enabled for this business.');
      }

      const { data: row, error } = await supabase
        .from('patient_visits')
        .update({
          ...(updates.status !== undefined ? { status: updates.status } : {}),
          ...(updates.clinicianId !== undefined
            ? { clinician_id: updates.clinicianId }
            : {}),
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('business_id', business.id)
        .select('*')
        .single();

      if (error) throw new Error(error.message);

      const visit = mapPatientVisit(row);

      setVisits((prev) =>
        prev.map((item) => (item.id === visit.id ? visit : item)),
      );

      return visit;
    },
    [business, enabled, supabase],
  );
  const addVitals = useCallback(
    async (input: VitalSignsInput): Promise<VitalSigns> => {
      console.log('ADD VITALS: BEFORE INSERT');
      if (!business) throw new Error('No business context');
      if (!enabled) throw new Error('Clinic HMS is not enabled for this business.');

      const { data: row, error } = await supabase
        .from('vital_signs')
        .insert({
          business_id: business.id,
          visit_id: input.visitId,
          blood_pressure_systolic: input.bloodPressureSystolic ?? null,
          blood_pressure_diastolic: input.bloodPressureDiastolic ?? null,
          pulse_rate: input.pulseRate ?? null,
          temperature: input.temperature ?? null,
          respiratory_rate: input.respiratoryRate ?? null,
          oxygen_saturation: input.oxygenSaturation ?? null,
          weight: input.weight ?? null,
          height: input.height ?? null,
          notes: input.notes ?? null,
          recorded_by: input.recordedBy ?? user?.id ?? null,
          recorded_at: input.recordedAt,
        })
        .select('*')
        .single();

        console.log('ADD VITALS: AFTER INSERT', row, error);

      if (error) throw new Error(error.message);

      const vital = mapVitalSigns(row);
      setVitals((prev) => [vital, ...prev]);
      return vital;
    },
    [business?.id, enabled, user?.id]
  );

  const addClinicalNote = useCallback(
    async (input: ClinicalNoteInput): Promise<ClinicalNote> => {
      if (!business) throw new Error('No business context');
      if (!enabled) throw new Error('Clinic HMS is not enabled for this business.');

      const { data: row, error } = await supabase
        .from('clinical_notes')
        .insert({
          business_id: business.id,
          visit_id: input.visitId,
          subjective: input.subjective ?? null,
          objective: input.objective ?? null,
          assessment: input.assessment ?? null,
          diagnosis: input.diagnosis ?? null,
          treatment_plan: input.treatmentPlan ?? null,
          clinician_notes: input.clinicianNotes ?? null,
          recorded_by: input.recordedBy ?? user?.id ?? null,
        })
        .select('*')
        .single();

      if (error) throw new Error(error.message);

      const note = mapClinicalNote(row);
      setClinicalNotes((prev) => [note, ...prev]);
      return note;
    },
    [business?.id, enabled, user?.id]
  );
    const createLabRequest = useCallback(
    async (input: LabRequestInput): Promise<LabRequest> => {
      if (!business) throw new Error('No business context');
      if (!enabled) {
        throw new Error('Clinic HMS is not enabled for this business.');
      }

      const { data: row, error } = await supabase
        .from('lab_requests')
        .insert({
          business_id: business.id,
          visit_id: input.visitId,
          patient_id: input.patientId,
          requested_by: input.requestedBy ?? user?.id ?? null,
          test_name: input.testName,
          clinical_notes: input.clinicalNotes ?? null,
          status: input.status ?? 'requested',
          result: input.result ?? null,
          result_notes: input.resultNotes ?? null,
          result_entered_by: input.resultEnteredBy ?? null,
          requested_at: input.requestedAt ?? new Date().toISOString(),
          completed_at: input.completedAt ?? null,
        })
        .select('*')
        .single();

      if (error) throw new Error(error.message);

      const request = mapLabRequest(row);
      setLabRequests((prev) => [request, ...prev]);
      return request;
    },
    [business?.id, enabled, user?.id]
  );
    const updateLabRequest = useCallback(
    async (
      id: string,
      updates: Partial<LabRequestInput>,
    ): Promise<LabRequest> => {
      if (!business) throw new Error('No business context');
      if (!enabled) {
        throw new Error('Clinic HMS is not enabled for this business.');
      }

      const { data: row, error } = await supabase
        .from('lab_requests')
        .update({
          status: updates.status,
          result: updates.result ?? null,
          result_notes: updates.resultNotes ?? null,
          result_entered_by: updates.resultEnteredBy ?? user?.id ?? null,
          completed_at: updates.completedAt ?? null,
        })
        .eq('id', id)
        .select('*')
        .single();

      if (error) throw new Error(error.message);

      const request = mapLabRequest(row);


      if (request.status === 'completed') {
        const { error: billingError } = await supabase.rpc(
          'add_clinic_lab_charge',
          {
            p_lab_request_id: request.id,
          },
        );

        if (billingError) {
          throw new Error(billingError.message);
        }
      }
      setLabRequests((prev) =>
        prev.map((item) => (item.id === request.id ? request : item)),
      );

      return request;
    },
    [business?.id, enabled, user?.id],
  );

  const createPrescription = useCallback(
    async (input: PrescriptionInput): Promise<Prescription> => {
      if (!business) throw new Error('No business context');
      if (!enabled) throw new Error('Clinic HMS is not enabled for this business.');

      const { data: row, error } = await supabase
        .from('prescriptions')
        .insert({
          business_id: business.id,
          visit_id: input.visitId,
          patient_id: input.patientId,
          prescribed_by: input.prescribedBy ?? user?.id ?? null,
          medication_name: input.medicationName,
          generic_name: input.genericName ?? null,
          strength: input.strength ?? null,
          dosage_form: input.dosageForm ?? null,
          dose: input.dose ?? null,
          frequency: input.frequency ?? null,
          duration: input.duration ?? null,
          quantity: input.quantity ?? null,
          instructions: input.instructions ?? null,
          status: input.status,
        })
        .select('*')
        .single();

      if (error) throw new Error(error.message);

      const prescription = mapPrescription(row);
      setPrescriptions((prev) => [prescription, ...prev]);
      return prescription;
    },
    [business?.id, enabled, user?.id]
  );

  const updatePrescription = useCallback(
    async (
      id: string,
      updates: Partial<PrescriptionInput>,
    ): Promise<Prescription> => {
      if (!business) throw new Error('No business context');
      if (!enabled) {
        throw new Error('Clinic HMS is not enabled for this business.');
      }

      const { data: row, error } = await supabase
        .from('prescriptions')
        .update({
          status: updates.status,
        })
        .eq('id', id)
        .select('*')
        .single();

      if (error) throw new Error(error.message);

      const prescription = mapPrescription(row);

      setPrescriptions((prev) =>
        prev.map((item) =>
          item.id === prescription.id ? prescription : item,
        ),
      );

      return prescription;
    },
    [business?.id, enabled],
  );

  return {
    enabled,
    loading,
    visits,
    vitals,
    clinicalNotes,
    prescriptions,
    labRequests,
    createVisit,
    updateVisit,
    addVitals,
    addClinicalNote,
    createPrescription,
    updatePrescription,
    createLabRequest,
    updateLabRequest,
    reload,
  };
}






