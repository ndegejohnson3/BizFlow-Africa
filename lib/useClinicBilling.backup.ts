import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';
import { useAuth } from './AuthContext';

export type ClinicBillStatus =
  | 'open'
  | 'partially_paid'
  | 'paid'
  | 'cancelled';

export type ClinicBillItemCategory =
  | 'consultation'
  | 'laboratory'
  | 'procedure'
  | 'pharmacy'
  | 'other';

export type ClinicPaymentMethod =
  | 'cash'
  | 'mpesa'
  | 'card'
  | 'bank'
  | 'credit';

export interface ClinicService {
  id: string;
  name: string;
  category: ClinicBillItemCategory;
  price: number;
  active: boolean;
}

export interface ClinicBill {
  id: string;
  businessId: string;
  patientId: string;
  visitId?: string;
  billNumber: string;
  status: ClinicBillStatus;
  subtotal: number;
  discount: number;
  total: number;
  amountPaid: number;
  balance: number;
  createdAt: string;
  updatedAt: string;
}

export interface ClinicBillItem {
  id: string;
  businessId: string;
  billId: string;
  serviceId?: string;
  description: string;
  category: ClinicBillItemCategory;
  quantity: number;
  unitPrice: number;
  amount: number;
  createdAt: string;
}

export interface ClinicPayment {
  id: string;
  businessId: string;
  billId: string;
  amount: number;
  paymentMethod: ClinicPaymentMethod;
  reference?: string;
  notes?: string;
  receivedBy?: string;
  createdAt: string;
}

const mapBill = (row: any): ClinicBill => ({
  id: row.id,
  businessId: row.business_id,
  patientId: row.patient_id,
  visitId: row.visit_id ?? undefined,
  billNumber: row.bill_number,
  status: row.status,
  subtotal: Number(row.subtotal ?? 0),
  discount: Number(row.discount ?? 0),
  total: Number(row.total ?? 0),
  amountPaid: Number(row.amount_paid ?? 0),
  balance: Number(row.balance ?? 0),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

const mapBillItem = (row: any): ClinicBillItem => ({
  id: row.id,
  businessId: row.business_id,
  billId: row.bill_id,
  serviceId: row.service_id ?? undefined,
  description: row.description,
  category: row.category,
  quantity: Number(row.quantity ?? 0),
  unitPrice: Number(row.unit_price ?? 0),
  amount: Number(row.amount ?? 0),
  createdAt: row.created_at,
});

const mapPayment = (row: any): ClinicPayment => ({
  id: row.id,
  businessId: row.business_id,
  billId: row.bill_id,
  amount: Number(row.amount ?? 0),
  paymentMethod: row.payment_method,
  reference: row.reference ?? undefined,
  notes: row.notes ?? undefined,
  receivedBy: row.received_by ?? undefined,
  createdAt: row.created_at,
});

const mapService = (row: any): ClinicService => ({
  id: row.id,
  name: row.name,
  category: row.category,
  price: Number(row.price ?? 0),
  active: Boolean(row.active),
});

export function useClinicBilling() {
  const { user } = useAuth();
  const businessId = user?.businessId ?? null;

  const [services, setServices] = useState<ClinicService[]>([]);
  const [bills, setBills] = useState<ClinicBill[]>([]);
  const [items, setItems] = useState<ClinicBillItem[]>([]);
  const [payments, setPayments] = useState<ClinicPayment[]>([]);
  const [loading, setLoading] = useState(true);

  const loadBilling = useCallback(async () => {
    if (!businessId) {
      setServices([]);
      setBills([]);
      setItems([]);
      setPayments([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const [
      servicesResult,
      billsResult,
      itemsResult,
      paymentsResult,
    ] = await Promise.all([
      supabase
        .from('clinic_services')
        .select('id, name, category, price, active')
        .eq('business_id', businessId)
        .order('category', { ascending: true })
        .order('name', { ascending: true }),

      supabase
        .from('clinic_bills')
        .select('*')
        .eq('business_id', businessId)
        .order('created_at', { ascending: false }),

      supabase
        .from('clinic_bill_items')
        .select('*')
        .eq('business_id', businessId)
        .order('created_at', { ascending: true }),

      supabase
        .from('clinic_payments')
        .select('*')
        .eq('business_id', businessId)
        .order('created_at', { ascending: true }),
    ]);

    const firstError =
      servicesResult.error ||
      billsResult.error ||
      itemsResult.error ||
      paymentsResult.error;

    if (firstError) {
      setLoading(false);
      throw firstError;
    }

    setServices((servicesResult.data ?? []).map(mapService));
    setBills((billsResult.data ?? []).map(mapBill));
    setItems((itemsResult.data ?? []).map(mapBillItem));
    setPayments((paymentsResult.data ?? []).map(mapPayment));
    setLoading(false);
  }, [businessId]);

  useEffect(() => {
    void loadBilling();
  }, [loadBilling]);

  const createBill = useCallback(
    async (input: {
      patientId: string;
      visitId?: string;
    }) => {
      if (!businessId) {
        throw new Error('No business is available.');
      }

      const { data: billNumber, error: numberError } =
        await supabase.rpc('generate_clinic_bill_number', {
          p_business_id: businessId,
        });

      if (numberError) throw numberError;

      const { data, error } = await supabase
        .from('clinic_bills')
        .insert({
          business_id: businessId,
          patient_id: input.patientId,
          visit_id: input.visitId ?? null,
          bill_number: billNumber,
          status: 'open',
          subtotal: 0,
          discount: 0,
          total: 0,
          amount_paid: 0,
          balance: 0,
        })
        .select()
        .single();

      if (error) throw error;

      const bill = mapBill(data);
      setBills((current) => [bill, ...current]);

      return bill;
    },
    [businessId],
  );

  const addBillItem = useCallback(
    async (input: {
      billId: string;
      serviceId?: string;
      description: string;
      category: ClinicBillItemCategory;
      quantity?: number;
      unitPrice: number;
    }) => {
      if (!businessId) {
        throw new Error('No business is available.');
      }

      const quantity = input.quantity ?? 1;
      const amount = quantity * input.unitPrice;

      const { data, error } = await supabase
        .from('clinic_bill_items')
        .insert({
          business_id: businessId,
          bill_id: input.billId,
          service_id: input.serviceId ?? null,
          description: input.description,
          category: input.category,
          quantity,
          unit_price: input.unitPrice,
          amount,
        })
        .select()
        .single();

      if (error) throw error;

      const item = mapBillItem(data);
      setItems((current) => [...current, item]);

      return item;
    },
    [businessId],
  );

  const recordPayment = useCallback(
    async (input: {
      billId: string;
      amount: number;
      paymentMethod: ClinicPaymentMethod;
      reference?: string;
      notes?: string;
    }) => {
      if (!businessId) {
        throw new Error('No business is available.');
      }

      if (input.amount <= 0) {
        throw new Error('Payment amount must be greater than zero.');
      }

      const { data, error } = await supabase
        .from('clinic_payments')
        .insert({
          business_id: businessId,
          bill_id: input.billId,
          amount: input.amount,
          payment_method: input.paymentMethod,
          reference: input.reference ?? null,
          notes: input.notes ?? null,
          received_by: user?.id ?? null,
        })
        .select()
        .single();

      if (error) throw error;

      const payment = mapPayment(data);
      setPayments((current) => [...current, payment]);

      return payment;
    },
    [businessId, user?.id],
  );

  const getBillItems = useCallback(
    (billId: string) => items.filter((item) => item.billId === billId),
    [items],
  );

  const getBillPayments = useCallback(
    (billId: string) =>
      payments.filter((payment) => payment.billId === billId),
    [payments],
  );

  return {
    services,
    bills,
    items,
    payments,
    loading,
    createBill,
    addBillItem,
    recordPayment,
    getBillItems,
    getBillPayments,
    reload: loadBilling,
  };
}
