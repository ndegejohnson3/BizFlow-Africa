import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';
import { useAuth } from './AuthContext';
import { Sale, SaleItem } from './types';

type SaleRow = {
  id: string;
  business_id: string;
  created_at: string;
  customer_id: string | null;
  customer_name: string | null;
  staff_id: string | null;
  staff_name: string | null;
  subtotal: number;
  discount: number;
  tax_amount: number;
  total: number;
  cost: number;
  profit: number;
  gross_margin_pct: number | null;
  payment_method: string;
  payment_status: string;
  amount_paid: number;
  balance: number;
  receipt_no: string;
  idempotency_key: string | null;
  total_returned: number;
};

type SaleItemRow = {
  id: string;
  sale_id: string;
  business_id: string;
  product_id: string;
  name: string;
  batch_number: string | null;
  qty: number;
  price: number;
  cost: number;
  subtotal: number;
};

const mapItem = (row: SaleItemRow): SaleItem => ({
  productId: row.product_id,
  name: row.name,
  batchNumber: row.batch_number || undefined,
  qty: Number(row.qty),
  price: Number(row.price),
  cost: Number(row.cost),
  subtotal: Number(row.subtotal),
});

const mapSale = (row: SaleRow, itemRows: SaleItemRow[]): Sale => ({
  id: row.id,
  businessId: row.business_id,
  createdAt: row.created_at,
  customerId: row.customer_id || undefined,
  customerName: row.customer_name || undefined,
  staffId: row.staff_id || undefined,
  staffName: row.staff_name || undefined,
  items: itemRows.filter((item) => item.sale_id === row.id).map(mapItem),
  subtotal: Number(row.subtotal),
  discount: Number(row.discount),
  taxAmount: Number(row.tax_amount),
  total: Number(row.total),
  cost: Number(row.cost),
  profit: Number(row.profit),
  grossMarginPct:
    row.gross_margin_pct === null ? undefined : Number(row.gross_margin_pct),
  paymentMethod: row.payment_method as Sale['paymentMethod'],
  paymentStatus: row.payment_status as Sale['paymentStatus'],
  amountPaid: Number(row.amount_paid),
  balance: Number(row.balance),
  receiptNo: row.receipt_no,
  idempotencyKey: row.idempotency_key || undefined,
  totalReturned: Number(row.total_returned || 0),
});

export function useSupabaseSales() {
  const { business } = useAuth();
  const [items, setItems] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!business) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const { data: salesData, error: salesError } = await supabase
      .from('sales')
      .select('*')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false });

    if (salesError) {
      setLoading(false);
      throw salesError;
    }

    const saleRows = (salesData || []) as SaleRow[];

    if (saleRows.length === 0) {
      setItems([]);
      setLoading(false);
      return;
    }

    const saleIds = saleRows.map((sale) => sale.id);

    const { data: itemData, error: itemError } = await supabase
      .from('sale_items')
      .select('*')
      .eq('business_id', business.id)
      .in('sale_id', saleIds);

    if (itemError) {
      setLoading(false);
      throw itemError;
    }

    const mapped = saleRows.map((sale) =>
      mapSale(sale, (itemData || []) as SaleItemRow[])
    );

    setItems(mapped);
    setLoading(false);
  }, [business?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const getAllRaw = useCallback(async (): Promise<Sale[]> => {
    if (!business) return [];

    const { data: salesData, error: salesError } = await supabase
      .from('sales')
      .select('*')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false });

    if (salesError) throw salesError;

    const saleRows = (salesData || []) as SaleRow[];

    if (saleRows.length === 0) return [];

    const saleIds = saleRows.map((sale) => sale.id);

    const { data: itemData, error: itemError } = await supabase
      .from('sale_items')
      .select('*')
      .eq('business_id', business.id)
      .in('sale_id', saleIds);

    if (itemError) throw itemError;

    return saleRows.map((sale) =>
      mapSale(sale, (itemData || []) as SaleItemRow[])
    );
  }, [business?.id]);

  const add = useCallback(
    async (
      data: Omit<Sale, 'id' | 'businessId' | 'createdAt'>
    ): Promise<Sale> => {
      if (!business) throw new Error('No business context');

      const { data: saleData, error } = await supabase.rpc('complete_my_sale', {
  p_customer_id: data.customerId ?? null,
  p_payment_method: data.paymentMethod,
  p_amount_paid: data.amountPaid,
  p_discount: data.discount,
  p_tax_amount: data.taxAmount ?? 0,
  p_idempotency_key: data.idempotencyKey ?? null,
  p_items: data.items.map((item) => ({
    productId: item.productId,
    batchNumber: item.batchNumber ?? null,
    qty: item.qty,
  })),
});

      if (error) throw error;

      const saleRow = saleData as SaleRow;

const { data: committedItemRows, error: committedItemsError } = await supabase
  .from('sale_items')
  .select('*')
  .eq('business_id', business.id)
  .eq('sale_id', saleRow.id);

if (committedItemsError) throw committedItemsError;

const committedItems = (committedItemRows || []) as SaleItemRow[];

const sale: Sale = {
  id: saleRow.id,
  businessId: saleRow.business_id,
  createdAt: saleRow.created_at,
  customerId: saleRow.customer_id || undefined,
  customerName: saleRow.customer_name || undefined,
  staffId: saleRow.staff_id || undefined,
  staffName: saleRow.staff_name || undefined,
  items: committedItems.map(mapItem),
  subtotal: Number(saleRow.subtotal),
  discount: Number(saleRow.discount),
  taxAmount: Number(saleRow.tax_amount),
  total: Number(saleRow.total),
  cost: Number(saleRow.cost),
  profit: Number(saleRow.profit),
  grossMarginPct:
    saleRow.gross_margin_pct === null
      ? undefined
      : Number(saleRow.gross_margin_pct),
  paymentMethod: saleRow.payment_method as Sale['paymentMethod'],
  paymentStatus: saleRow.payment_status as Sale['paymentStatus'],
  amountPaid: Number(saleRow.amount_paid),
  balance: Number(saleRow.balance),
  receiptNo: saleRow.receipt_no,
  idempotencyKey: saleRow.idempotency_key || undefined,
  totalReturned: Number(saleRow.total_returned || 0),
};
      setItems((prev) => [sale, ...prev]);
      return sale;
    },
    [business?.id]
  );

      return {
    items,
    loading,
    add,
    getAllRaw,
    reload: load,
  };
}