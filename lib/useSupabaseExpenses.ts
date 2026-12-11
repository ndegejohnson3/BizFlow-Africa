
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';
import { useAuth } from './AuthContext';
import { Expense } from './types';

type ExpenseInput = Omit<Expense, 'id' | 'businessId' | 'createdAt'>;

function mapExpense(row: any): Expense {
  return {
    id: row.id,
    businessId: row.business_id,
    createdAt: row.created_at,
    category: row.category,
    amount: Number(row.amount ?? 0),
    date: row.date,
    supplier: row.supplier ?? undefined,
    paymentMethod: row.payment_method,
    description: row.description ?? undefined,
    receiptUri: row.receipt_uri ?? undefined,
    staffId: row.staff_id ?? undefined,
    staffName: row.staff_name ?? undefined,
    reference: row.reference ?? undefined,
    notes: row.notes ?? undefined,
  };
}

function safeUuid(value?: string): string | null {
  if (!value) return null;

  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
    ? value
    : null;
}

export function useSupabaseExpenses() {
  const { business } = useAuth();
  const [items, setItems] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!business) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const { data, error } = await supabase
      .from('expenses')
      .select('*')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Failed to load expenses:', error);
      setItems([]);
      setLoading(false);
      throw new Error(error.message);
    }

    setItems((data ?? []).map(mapExpense));
    setLoading(false);
  }, [business?.id]);

  useEffect(() => {
    load().catch((error) => console.error(error));
  }, [load]);

  const add = useCallback(
    async (data: ExpenseInput): Promise<Expense> => {
      if (!business) {
        throw new Error('No business context');
      }

      const { data: row, error } = await supabase.rpc('create_my_expense', {
        p_category: data.category,
        p_amount: data.amount,
        p_date: data.date,
        p_supplier: data.supplier ?? null,
        p_payment_method: data.paymentMethod,
        p_description: data.description ?? null,
        p_receipt_uri: data.receiptUri ?? null,
        p_staff_id: safeUuid(data.staffId),
        p_staff_name: data.staffName ?? null,
        p_reference: data.reference ?? null,
        p_notes: data.notes ?? null,
      });

      if (error) {
        console.error('Failed to create expense:', error);
        throw new Error(error.message);
      }

      if (!row) {
        throw new Error('Expense creation returned no data.');
      }

      const expense = mapExpense(row);
      setItems((prev) => [expense, ...prev]);

      return expense;
    },
    [business?.id]
  );

  const update = useCallback(
    async (id: string, patch: Partial<Expense>): Promise<Expense> => {
      if (!business) {
        throw new Error('No business context');
      }

      const { data: existingRow, error: fetchError } = await supabase
        .from('expenses')
        .select('*')
        .eq('id', id)
        .eq('business_id', business.id)
        .maybeSingle();

      if (fetchError) {
        throw new Error(fetchError.message);
      }

      if (!existingRow) {
        throw new Error('Expense not found');
      }

      const existing = mapExpense(existingRow);
      const merged = { ...existing, ...patch };

      const { data: row, error } = await supabase.rpc('update_my_expense', {
        p_expense_id: id,
        p_category: merged.category,
        p_amount: merged.amount,
        p_date: merged.date,
        p_supplier: merged.supplier ?? null,
        p_payment_method: merged.paymentMethod,
        p_description: merged.description ?? null,
        p_receipt_uri: merged.receiptUri ?? null,
        p_staff_id: safeUuid(merged.staffId),
        p_staff_name: merged.staffName ?? null,
        p_reference: merged.reference ?? null,
        p_notes: merged.notes ?? null,
      });

      if (error) {
        console.error('Failed to update expense:', error);
        throw new Error(error.message);
      }

      if (!row) {
        throw new Error('Expense update returned no data.');
      }

      const expense = mapExpense(row);

      setItems((prev) =>
        prev.map((item) => (item.id === id ? expense : item))
      );

      return expense;
    },
    [business?.id]
  );

  const remove = useCallback(
    async (id: string) => {
      if (!business) {
        throw new Error('No business context');
      }

      const { data, error } = await supabase.rpc('delete_my_expense', {
        p_expense_id: id,
      });

      if (error) {
        console.error('Failed to delete expense:', error);
        throw new Error(error.message);
      }

      if (!data) {
        throw new Error('Expense not found or already deleted.');
      }

      setItems((prev) => prev.filter((item) => item.id !== id));
    },
    [business?.id]
  );

  const getAllRaw = useCallback(async (): Promise<Expense[]> => {
    if (!business) return [];

    const { data, error } = await supabase
      .from('expenses')
      .select('*')
      .eq('business_id', business.id);

    if (error) throw error;

    return (data ?? []).map(mapExpense);
  }, [business?.id]);

  return {
    items,
    loading,
    add,
    update,
    remove,
    reload: load,
    getAllRaw,
  };
}
