import { useState, useEffect, useCallback } from 'react';
import { getTable, setTable } from './storage';
import { useAuth } from './AuthContext';
import { genId } from './id';

export function useCollection<T extends { id: string; businessId: string; createdAt: string }>(tableName: string) {
  const { business } = useAuth();
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const all = await getTable<T>(tableName);
    setItems(business ? all.filter((i) => i.businessId === business.id) : []);
    setLoading(false);
  }, [tableName, business?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const add = useCallback(
    async (data: Omit<T, 'id' | 'businessId' | 'createdAt'>): Promise<T> => {
      if (!business) throw new Error('No business context');
      const all = await getTable<T>(tableName);
      const newItem = { ...data, id: genId(tableName.slice(0, 3) + '_'), businessId: business.id, createdAt: new Date().toISOString() } as unknown as T;
      const updated = [...all, newItem];
      await setTable(tableName, updated);
      setItems((prev) => [...prev, newItem]);
      return newItem;
    },
    [tableName, business?.id]
  );

  const update = useCallback(
    async (id: string, patch: Partial<T>) => {
      if (!business) return;
      // Tenant isolation: never allow a caller to move a record to another
      // business, and never touch a row that doesn't belong to the current
      // business, even if an id happens to match.
      const { businessId: _ignored, ...safePatch } = patch as Partial<T> & { businessId?: string };
      const all = await getTable<T>(tableName);
      const updated = all.map((i) => (i.id === id && i.businessId === business.id ? { ...i, ...safePatch } : i));
      await setTable(tableName, updated);
      setItems((prev) => prev.map((i) => (i.id === id && i.businessId === business.id ? { ...i, ...safePatch } : i)));
    },
    [tableName, business?.id]
  );

  const remove = useCallback(
    async (id: string) => {
      if (!business) return;
      // Tenant isolation: only ever remove a row that belongs to the current business.
      const all = await getTable<T>(tableName);
      const updated = all.filter((i) => !(i.id === id && i.businessId === business.id));
      await setTable(tableName, updated);
      setItems((prev) => prev.filter((i) => i.id !== id));
    },
    [tableName, business?.id]
  );

  const getAllRaw = useCallback(async () => getTable<T>(tableName), [tableName]);

  return { items, loading, add, update, remove, reload: load, getAllRaw };
}
