import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../utils/supabase';
import { useAuth } from './AuthContext';
import { Product } from './types';

type ProductInput = Omit<Product, 'id' | 'businessId' | 'createdAt'>;

function mapProduct(row: any): Product {
  return {
    id: row.id,
    businessId: row.business_id,
    createdAt: row.created_at,
    name: row.name,
    sku: row.sku,
    category: row.category ?? undefined,
    supplier: row.supplier ?? undefined,
    costPrice: Number(row.cost_price ?? 0),
    sellingPrice: Number(row.selling_price ?? 0),
    quantity: Number(row.quantity ?? 0),
    reorderLevel: Number(row.reorder_level ?? 0),
    expiryDate: row.expiry_date ?? undefined,
    batchNumber: row.batch_number ?? undefined,
    barcode: row.barcode ?? undefined,
    active: row.active ?? true,
    prescriptionRequired: row.prescription_required ?? false,
    isService: row.is_service ?? false,
  };
}

export function useSupabaseProducts() {
  const { business } = useAuth();
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!business) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('business_id', business.id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Failed to load products:', error);
      setItems([]);
      setLoading(false);
      throw new Error(error.message);
    }

    setItems((data ?? []).map(mapProduct));
    setLoading(false);
  }, [business?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const add = useCallback(
    async (data: ProductInput): Promise<Product> => {
      if (!business) {
        throw new Error('No business context');
      }

      const { data: row, error } = await supabase.rpc('create_my_product', {
        p_name: data.name,
        p_sku: data.sku,
        p_category: data.category ?? null,
        p_supplier: data.supplier ?? null,
        p_cost_price: data.costPrice ?? 0,
        p_selling_price: data.sellingPrice ?? 0,
        p_quantity: data.quantity ?? 0,
        p_reorder_level: data.reorderLevel ?? 0,
        p_expiry_date: data.expiryDate || null,
        p_batch_number: data.batchNumber ?? null,
        p_barcode: data.barcode ?? null,
        p_active: data.active ?? true,
        p_prescription_required: data.prescriptionRequired ?? false,
        p_is_service: data.isService ?? false,
        p_brand: data.brand ?? null,
        p_description: data.description ?? null,
        p_tags: data.tags ?? null,
        p_unit_type: data.unitType ?? null,
        p_pack_size: data.packSize ?? null,
        p_wholesale_price: data.wholesalePrice ?? null,
        p_generic_name: data.genericName ?? null,
        p_strength: data.strength ?? null,
        p_dosage_form: data.dosageForm ?? null,
      });

      if (error) {
        console.error('Failed to create product:', error);
        throw new Error(error.message);
      }

      if (!row) {
        throw new Error('Product creation returned no data.');
      }

      const product = mapProduct(row);
      setItems((prev) => [product, ...prev]);
      return product;
    },
    [business?.id]
  );

  const update = useCallback(
    async (id: string, patch: Partial<Product>) => {
      if (!business) {
        throw new Error('No business context');
      }

      const { data: row, error } = await supabase.rpc('update_my_product', {
        p_product_id: id,
        p_name: patch.name ?? null,
        p_sku: patch.sku ?? null,
        p_category: patch.category ?? null,
        p_supplier: patch.supplier ?? null,
        p_cost_price: patch.costPrice ?? null,
        p_selling_price: patch.sellingPrice ?? null,
        p_quantity: patch.quantity ?? null,
        p_reorder_level: patch.reorderLevel ?? null,
        p_expiry_date: patch.expiryDate || null,
        p_batch_number: patch.batchNumber ?? null,
        p_barcode: patch.barcode ?? null,
        p_active: patch.active ?? null,
        p_prescription_required: patch.prescriptionRequired ?? null,
        p_is_service: patch.isService ?? null,
        p_brand: patch.brand ?? null,
        p_description: patch.description ?? null,
        p_tags: patch.tags ?? null,
        p_unit_type: patch.unitType ?? null,
        p_pack_size: patch.packSize ?? null,
        p_wholesale_price: patch.wholesalePrice ?? null,
        p_generic_name: patch.genericName ?? null,
        p_strength: patch.strength ?? null,
        p_dosage_form: patch.dosageForm ?? null,
      });

      if (error) {
        console.error('Failed to update product:', error);
        throw new Error(error.message);
      }

      if (!row) {
        throw new Error('Product update returned no data.');
      }

      const product = mapProduct(row);

      setItems((prev) =>
        prev.map((item) => (item.id === id ? product : item))
      );
    },
    [business?.id]
  );

  const remove = useCallback(
    async (id: string) => {
      if (!business) {
        throw new Error('No business context');
      }

      const { error } = await supabase.rpc('delete_my_product', {
        p_product_id: id,
      });

      if (error) {
        console.error('Failed to delete product:', error);
        throw new Error(error.message);
      }

      setItems((prev) => prev.filter((item) => item.id !== id));
    },
    [business?.id]
  );
  const getAllRaw = useCallback(async (): Promise<Product[]> => {
  if (!business) return [];

  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('business_id', business.id);

  if (error) throw error;

  return (data || []).map(mapProduct);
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

