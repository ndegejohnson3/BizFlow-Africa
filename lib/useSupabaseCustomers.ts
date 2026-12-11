import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';
import { useAuth } from './AuthContext';
import { Customer } from './types';

type CustomerInput = Omit<Customer, 'id' | 'businessId' | 'createdAt'>;

function mapCustomer(row: any): Customer {
  return {
    id: row.id,
    businessId: row.business_id,
    createdAt: row.created_at,
    fullName: row.full_name,
    phone: row.phone,
    email: row.email ?? undefined,
    gender: row.gender ?? undefined,
    dob: row.dob ?? undefined,
    address: row.address ?? undefined,
    notes: row.notes ?? undefined,
    outstandingBalance: Number(row.outstanding_balance ?? 0),
    followUpDate: row.follow_up_date ?? undefined,
    patient: {
      bloodGroup: row.blood_group ?? undefined,
      allergies: row.allergies ?? undefined,
      conditions: row.conditions ?? undefined,
      nationalId: row.national_id ?? undefined,
      insuranceProvider: row.insurance_provider ?? undefined,
      insuranceMemberNumber: row.insurance_member_number ?? undefined,
      emergencyContactName: row.emergency_contact_name ?? undefined,
      emergencyContactPhone: row.emergency_contact_phone ?? undefined,
      emergencyContactRelationship:
        row.emergency_contact_relationship ?? undefined,
    },
  };
}

export function useSupabaseCustomers() {
  const { business } = useAuth();
  const [items, setItems] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!business) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const { data, error } = await supabase
      .from('customers')
      .select('*')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Failed to load customers:', error);
      setItems([]);
      setLoading(false);
      throw new Error(error.message);
    }

    setItems((data ?? []).map(mapCustomer));
    setLoading(false);
  }, [business?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const add = useCallback(
    async (data: CustomerInput): Promise<Customer> => {
      if (!business) {
        throw new Error('No business context');
      }

      const { data: row, error } = await supabase.rpc('create_my_customer', {
        p_full_name: data.fullName,
        p_phone: data.phone,
        p_email: data.email ?? null,
        p_gender: data.gender ?? null,
        p_dob: data.dob ?? null,
        p_address: data.address ?? null,
        p_notes: data.notes ?? null,
        p_follow_up_date: data.followUpDate ?? null,
        p_blood_group: data.patient?.bloodGroup ?? null,
        p_allergies: data.patient?.allergies ?? null,
        p_conditions: data.patient?.conditions ?? null,
        p_national_id: data.patient?.nationalId ?? null,
        p_insurance_provider: data.patient?.insuranceProvider ?? null,
        p_insurance_member_number: data.patient?.insuranceMemberNumber ?? null,
        p_emergency_contact_name: data.patient?.emergencyContactName ?? null,
        p_emergency_contact_phone: data.patient?.emergencyContactPhone ?? null,
        p_emergency_contact_relationship:
          data.patient?.emergencyContactRelationship ?? null,
      });

      if (error) {
        console.error('Failed to create customer:', error);
        throw new Error(error.message);
      }

      if (!row) {
        throw new Error('Customer creation returned no data.');
      }

      const customer = mapCustomer(row);
      setItems((prev) => [customer, ...prev]);
      return customer;
    },
    [business?.id]
  );

  const update = useCallback(
    async (id: string, patch: Partial<Customer>) => {
      if (!business) {
        throw new Error('No business context');
      }

      const { data: row, error } = await supabase.rpc('update_my_customer', {
        p_customer_id: id,
        p_full_name: patch.fullName ?? null,
        p_phone: patch.phone ?? null,
        p_email: patch.email ?? null,
        p_gender: patch.gender ?? null,
        p_dob: patch.dob ?? null,
        p_address: patch.address ?? null,
        p_notes: patch.notes ?? null,
        p_follow_up_date: patch.followUpDate ?? null,
        p_blood_group: patch.patient?.bloodGroup ?? null,
        p_allergies: patch.patient?.allergies ?? null,
        p_conditions: patch.patient?.conditions ?? null,
        p_national_id: patch.patient?.nationalId ?? null,
        p_insurance_provider: patch.patient?.insuranceProvider ?? null,
        p_insurance_member_number:
          patch.patient?.insuranceMemberNumber ?? null,
        p_emergency_contact_name:
          patch.patient?.emergencyContactName ?? null,
        p_emergency_contact_phone:
          patch.patient?.emergencyContactPhone ?? null,
        p_emergency_contact_relationship:
          patch.patient?.emergencyContactRelationship ?? null,
      });

      if (error) {
        console.error('Failed to update customer:', error);
        throw new Error(error.message);
      }

      if (!row) {
        throw new Error('Customer update returned no data.');
      }

      const customer = mapCustomer(row);

      setItems((prev) =>
        prev.map((item) => (item.id === id ? customer : item))
      );
    },
    [business?.id]
  );

  const remove = useCallback(
    async (id: string) => {
      if (!business) {
        throw new Error('No business context');
      }

      const { error } = await supabase.rpc('delete_my_customer', {
        p_customer_id: id,
      });

      if (error) {
        console.error('Failed to delete customer:', error);
        throw new Error(error.message);
      }

      setItems((prev) => prev.filter((item) => item.id !== id));
    },
    [business?.id]
  );

  return {
    items,
    loading,
    add,
    update,
    remove,
    reload: load,
  };
}