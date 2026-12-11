
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';
import { useAuth } from './AuthContext';
import { SaleReturn, ReturnItem } from './types';

type SaleReturnInput = Omit<
  SaleReturn,
  'id' | 'businessId' | 'createdAt'
>;

function mapReturnItem(row: any): ReturnItem {
  return {
    productId: row.product_id,
    name: row.name,
    batchNumber: row.batch_number ?? undefined,
    qty: Number(row.qty ?? 0),
    price: Number(row.price ?? 0),
    cost: Number(row.cost ?? 0),
    subtotal: Number(row.subtotal ?? 0),
  };
}

function mapReturn(
  row: any,
  fallbackItems: ReturnItem[] = []
): SaleReturn {
  const items = Array.isArray(row.return_items)
    ? row.return_items.map(mapReturnItem)
    : fallbackItems;

  return {
    id: row.id,
    businessId: row.business_id,
    createdAt: row.created_at,
    saleId: row.sale_id,
    saleReceiptNo: row.sale_receipt_no,
    items,
    totalRefunded: Number(row.total_refunded ?? 0),
    costReversed: Number(row.cost_reversed ?? 0),
    reason: row.reason,
    staffId: row.staff_id ?? undefined,
    staffName: row.staff_name ?? undefined,
    refundMethod: row.refund_method,
    restocked: Boolean(row.restocked),
  };
}

export function useSupabaseReturns() {
  const { business } = useAuth();
  const [items, setItems] = useState<SaleReturn[]>([]);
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
        .from('sale_returns')
        .select('*, return_items(*)')
        .eq('business_id', business.id)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      setItems((data ?? []).map((row: any) => mapReturn(row)));
    } catch (error) {
      console.error('Failed to load returns:', error);
      setItems([]);
      throw error;
    } finally {
      setLoading(false);
    }
  }, [business?.id]);

  useEffect(() => {
    load().catch((error) => console.error(error));
  }, [load]);

  const add = useCallback(
    async (data: SaleReturnInput): Promise<SaleReturn> => {
      if (!business) {
        throw new Error('No business context');
      }

      // The current refund screen processes one sale line per return.
      if (!data.items || data.items.length !== 1) {
        throw new Error('Each return must contain exactly one sale item.');
      }

      const item = data.items[0];

      const { data: row, error } = await supabase.rpc(
        'process_my_sale_return',
        {
          p_sale_id: data.saleId,
          p_product_id: item.productId,
          p_batch_number: item.batchNumber ?? null,
          p_qty: item.qty,
          p_price: item.price,
          p_cost: item.cost,
          p_reason: data.reason,
          p_refund_method: data.refundMethod,
          p_staff_name: data.staffName ?? null,
        }
      );

      if (error) {
        console.error('Failed to process return:', error);
        throw new Error(error.message);
      }

      if (!row) {
        throw new Error('Return processing returned no data.');
      }

      const resultRow = Array.isArray(row) ? row[0] : row;

      const newReturn = mapReturn(resultRow, data.items);

      setItems((prev) => [newReturn, ...prev]);

      return newReturn;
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
