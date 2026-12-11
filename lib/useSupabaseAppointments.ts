
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';
import { useAuth } from './AuthContext';
import { Appointment } from './types';

type AppointmentInput = Omit<
  Appointment,
  'id' | 'businessId' | 'createdAt'
>;

function mapAppointment(row: any): Appointment {
  return {
    id: row.id,
    businessId: row.business_id,
    createdAt: row.created_at,
    customerId: row.customer_id ?? undefined,
    customerName: row.customer_name,
    staffId: row.staff_id ?? undefined,
    staffName: row.staff_name ?? undefined,
    date: row.date,
    time: row.time,
    service: row.service,
    status: row.status,
    notes: row.notes ?? undefined,
  };
}

export function useSupabaseAppointments() {
  const { business } = useAuth();
  const [items, setItems] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!business) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('appointments')
        .select('*')
        .eq('business_id', business.id)
        .order('date', { ascending: true })
        .order('time', { ascending: true });

      if (error) {
        throw error;
      }

      setItems((data ?? []).map(mapAppointment));
    } catch (error) {
      console.error('Failed to load appointments:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, [business?.id]);

  useEffect(() => {
    load().catch((error) => console.error(error));
  }, [load]);

  const add = useCallback(
    async (data: AppointmentInput): Promise<Appointment> => {
      if (!business) {
        throw new Error('No business context');
      }

      const { data: row, error } = await supabase.rpc(
        'create_my_appointment',
        {
          p_customer_name: data.customerName,
          p_date: data.date,
          p_time: data.time,
          p_service: data.service,
          p_customer_id: data.customerId ?? null,
          p_staff_id: data.staffId ?? null,
          p_staff_name: data.staffName ?? null,
          p_status: data.status ?? 'scheduled',
          p_notes: data.notes ?? null,
        }
      );

      if (error) {
        console.error('Failed to create appointment:', error);
        throw new Error(error.message);
      }

      if (!row) {
        throw new Error('Appointment creation returned no data.');
      }

      const appointment = mapAppointment(row);
      setItems((prev) =>
        [...prev, appointment].sort((a, b) =>
          `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)
        )
      );

      return appointment;
    },
    [business?.id]
  );

  const update = useCallback(
    async (id: string, patch: Partial<Appointment>) => {
      if (!business) {
        throw new Error('No business context');
      }

      const { data: row, error } = await supabase.rpc(
        'update_my_appointment',
        {
          p_appointment_id: id,
          p_customer_id: patch.customerId ?? null,
          p_customer_name: patch.customerName ?? null,
          p_staff_id: patch.staffId ?? null,
          p_staff_name: patch.staffName ?? null,
          p_date: patch.date ?? null,
          p_time: patch.time ?? null,
          p_service: patch.service ?? null,
          p_status: patch.status ?? null,
          p_notes: patch.notes ?? null,
        }
      );

      if (error) {
        console.error('Failed to update appointment:', error);
        throw new Error(error.message);
      }

      if (!row) {
        throw new Error('Appointment update returned no data.');
      }

      const appointment = mapAppointment(row);

      setItems((prev) =>
        prev.map((item) => item.id === id ? appointment : item)
          .sort((a, b) =>
            `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)
          )
      );

      return appointment;
    },
    [business?.id]
  );

  const remove = useCallback(
    async (id: string) => {
      if (!business) {
        throw new Error('No business context');
      }

      const { error } = await supabase.rpc(
        'delete_my_appointment',
        { p_appointment_id: id }
      );

      if (error) {
        console.error('Failed to delete appointment:', error);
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
