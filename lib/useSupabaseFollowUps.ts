
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';
import { useAuth } from './AuthContext';
import { FollowUp } from './types';

type FollowUpInput = Omit<
  FollowUp,
  'id' | 'businessId' | 'createdAt'
>;

function mapFollowUp(row: any): FollowUp {
  return {
    id: row.id,
    businessId: row.business_id,
    createdAt: row.created_at,
    customerId: row.customer_id ?? undefined,
    customerName: row.customer_name,
    reason: row.reason,
    dueDate: row.due_date,
    status: row.status,
    notes: row.notes ?? undefined,
  };
}

export function useSupabaseFollowUps() {
  const { business } = useAuth();
  const [items, setItems] = useState<FollowUp[]>([]);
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
        .from('follow_ups')
        .select('*')
        .eq('business_id', business.id)
        .order('due_date', { ascending: true });

      if (error) {
        throw error;
      }

      setItems((data ?? []).map(mapFollowUp));
    } catch (error) {
      console.error('Failed to load follow-ups:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, [business?.id]);

  useEffect(() => {
    load().catch((error) => console.error(error));
  }, [load]);

  const add = useCallback(
    async (data: FollowUpInput): Promise<FollowUp> => {
      if (!business) {
        throw new Error('No business context');
      }

      const { data: row, error } = await supabase.rpc(
        'create_my_follow_up',
        {
          p_customer_name: data.customerName,
          p_reason: data.reason,
          p_due_date: data.dueDate,
          p_customer_id: data.customerId ?? null,
          p_status: data.status ?? 'pending',
          p_notes: data.notes ?? null,
        }
      );

      if (error) {
        console.error('Failed to create follow-up:', error);
        throw new Error(error.message);
      }

      if (!row) {
        throw new Error('Follow-up creation returned no data.');
      }

      const followUp = mapFollowUp(row);

      setItems((prev) =>
        [...prev, followUp].sort((a, b) =>
          a.dueDate.localeCompare(b.dueDate)
        )
      );

      return followUp;
    },
    [business?.id]
  );

  const update = useCallback(
    async (id: string, patch: Partial<FollowUp>) => {
      if (!business) {
        throw new Error('No business context');
      }

      const { data: row, error } = await supabase.rpc(
        'update_my_follow_up',
        {
          p_follow_up_id: id,
          p_customer_id: patch.customerId ?? null,
          p_customer_name: patch.customerName ?? null,
          p_reason: patch.reason ?? null,
          p_due_date: patch.dueDate ?? null,
          p_status: patch.status ?? null,
          p_notes: patch.notes ?? null,
        }
      );

      if (error) {
        console.error('Failed to update follow-up:', error);
        throw new Error(error.message);
      }

      if (!row) {
        throw new Error('Follow-up update returned no data.');
      }

      const followUp = mapFollowUp(row);

      setItems((prev) =>
        prev
          .map((item) => item.id === id ? followUp : item)
          .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      );

      return followUp;
    },
    [business?.id]
  );

  const remove = useCallback(
    async (id: string) => {
      if (!business) {
        throw new Error('No business context');
      }

      const { error } = await supabase.rpc(
        'delete_my_follow_up',
        { p_follow_up_id: id }
      );

      if (error) {
        console.error('Failed to delete follow-up:', error);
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
