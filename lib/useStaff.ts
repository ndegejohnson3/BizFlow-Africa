import { useState, useEffect, useCallback } from 'react';
import { getTable, setTable } from './storage';
import { useAuth } from './AuthContext';
import { genId } from './id';
import { hashPassword, avatarColorFor } from './authUtils';
import { User, Role } from './types';

export function useStaff() {
  const { business } = useAuth();
  const [items, setItems] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const all = await getTable<User>('users');
    setItems(business ? all.filter((u) => u.businessId === business.id) : []);
    setLoading(false);
  }, [business?.id]);

  useEffect(() => { load(); }, [load]);

  const add = useCallback(async (data: { fullName: string; email: string; phone: string; password: string; role: Role }) => {
    if (!business) throw new Error('No business context');
    const all = await getTable<User>('users');
    if (all.some((u) => u.email.toLowerCase() === data.email.toLowerCase())) {
      throw new Error('A staff member with this email already exists.');
    }
    const newUser: User = {
      id: genId('usr_'),
      fullName: data.fullName,
      email: data.email,
      phone: data.phone,
      passwordHash: hashPassword(data.password),
      role: data.role,
      businessId: business.id,
      active: true,
      createdAt: new Date().toISOString(),
      avatarColor: avatarColorFor(data.fullName),
    };
    const updated = [...all, newUser];
    await setTable('users', updated);
    setItems((prev) => [...prev, newUser]);
    return newUser;
  }, [business?.id]);

  const update = useCallback(async (id: string, patch: Partial<User>) => {
    if (!business) return;
    // Tenant isolation: never allow moving a staff account to another business,
    // and never touch a user that doesn't belong to the current business.
    const { businessId: _ignored, ...safePatch } = patch as Partial<User> & { businessId?: string | null };
    const all = await getTable<User>('users');
    const updated = all.map((u) => (u.id === id && u.businessId === business.id ? { ...u, ...safePatch } : u));
    await setTable('users', updated);
    setItems((prev) => prev.map((u) => (u.id === id && u.businessId === business.id ? { ...u, ...safePatch } : u)));
  }, [business?.id]);

  const remove = useCallback(async (id: string) => {
    if (!business) return;
    // Tenant isolation: only ever remove a staff account belonging to the current business.
    const all = await getTable<User>('users');
    const updated = all.filter((u) => !(u.id === id && u.businessId === business.id));
    await setTable('users', updated);
    setItems((prev) => prev.filter((u) => u.id !== id));
  }, [business?.id]);

  return { items, loading, add, update, remove, reload: load };
}
