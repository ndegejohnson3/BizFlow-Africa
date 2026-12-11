import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';
import { useAuth } from './AuthContext';
import { SubscriptionRecord } from './types';

type SubscriptionInput = Omit<SubscriptionRecord, 'id' | 'businessId' | 'createdAt'>;

function mapSubscription(row: any): SubscriptionRecord {
  return {
    id: row.id,
    businessId: row.business_id,
    createdAt: row.created_at,
    tier: row.tier,
    status: row.status,
    startedAt: row.started_at,
  };
}

export function useSupabaseSubscriptions() {
  const { business } = useAuth();
  const [items, setItems] = useState<SubscriptionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!business) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const { data, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Failed to load subscriptions:', error);
      setItems([]);
      setLoading(false);
      throw new Error(error.message);
    }

    setItems((data ?? []).map(mapSubscription));
    setLoading(false);
  }, [business?.id]);

  useEffect(() => {
    load().catch((error) => console.error(error));
  }, [load]);

  const add = useCallback(
    async (data: SubscriptionInput): Promise<SubscriptionRecord> => {
      if (!business) {
        throw new Error('No business context');
      }

      const { data: row, error } = await supabase.rpc('create_my_subscription', {
  p_tier: data.tier,
  p_status: data.status,
  p_started_at: data.startedAt,
});

      if (error) {
        console.error('Failed to create subscription:', error);
        throw new Error(error.message);
      }

      if (!row) {
        throw new Error('Subscription creation returned no data.');
      }

      const subscription = mapSubscription(row);
      setItems((prev) => [subscription, ...prev]);

      return subscription;
    },
    [business?.id]
  );

  return {
    items,
    loading,
    add,
    reload: load,
  };
}
