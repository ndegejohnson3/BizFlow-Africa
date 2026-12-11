import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';
import { useAuth } from './AuthContext';
import { InventoryTransaction } from './types';

type InventoryTransactionRow = {
  id: string;
  business_id: string;
  created_at: string;
  product_id: string;
  product_name: string;
  type: string;
  quantity: number;
  reason: string | null;
  staff_name: string | null;
};

const mapTransaction = (
  row: InventoryTransactionRow
): InventoryTransaction => ({
  id: row.id,
  businessId: row.business_id,
  createdAt: row.created_at,
  productId: row.product_id,
  productName: row.product_name,
  type: row.type as InventoryTransaction['type'],
  quantity: Number(row.quantity),
  reason: row.reason || undefined,
  staffName: row.staff_name || undefined,
});

export function useSupabaseInventoryTransactions() {
  const { business } = useAuth();
  const [items, setItems] = useState<InventoryTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!business) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const { data, error } = await supabase
      .from('inventory_transactions')
      .select('*')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false });

    if (error) {
      setLoading(false);
      throw error;
    }

    setItems(
      ((data || []) as InventoryTransactionRow[]).map(mapTransaction)
    );
    setLoading(false);
  }, [business?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const getAllRaw = useCallback(async (): Promise<InventoryTransaction[]> => {
    if (!business) return [];

    const { data, error } = await supabase
      .from('inventory_transactions')
      .select('*')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return ((data || []) as InventoryTransactionRow[]).map(mapTransaction);
  }, [business?.id]);

  const add = useCallback(
    async (
      data: Omit<InventoryTransaction, 'id' | 'businessId' | 'createdAt'>
    ): Promise<InventoryTransaction> => {
      if (!business) throw new Error('No business context');

      const { data: transactionData, error } = await supabase.rpc(
        'create_my_inventory_transaction',
        {
          p_product_id: data.productId,
          p_product_name: data.productName,
          p_type: data.type,
          p_quantity: data.quantity,
          p_reason: data.reason ?? null,
          p_staff_name: data.staffName ?? null,
        }
      );

      if (error) throw error;

      const transaction = mapTransaction(
        transactionData as InventoryTransactionRow
      );

      setItems((prev) => [transaction, ...prev]);

      return transaction;
    },
    [business?.id]
  );

  return {
    items,
    loading,
    add,
    reload: load,
    getAllRaw,
  };
}