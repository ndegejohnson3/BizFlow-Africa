import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../utils/supabase';
import { useAuth } from './AuthContext';
import { Role, User } from './types';

type StaffCreateData = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: Role;
};

type StaffPatch = Partial<
  Pick<User, 'fullName' | 'email' | 'phone' | 'role' | 'active'>
>;

function mapProfile(row: any): User {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone || '',
    passwordHash: '',
    role: row.role as Role,
    businessId: row.business_id,
    active: row.active,
    createdAt: row.created_at,
    permissions: row.permissions || undefined,
    avatarColor: row.avatar_color || undefined,
  };
}

export function useStaff() {
  const { business, user } = useAuth();
  const [items, setItems] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!business || !user) {
      setItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select(
          'id, full_name, email, phone, role, business_id, active, created_at, permissions, avatar_color',
        )
        .eq('business_id', business.id)
        .order('created_at', { ascending: true });

      if (error) throw error;

      setItems((data || []).map(mapProfile));
    } finally {
      setLoading(false);
    }
  }, [business?.id, user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const add = useCallback(
    async (data: StaffCreateData) => {
      if (!business || !user) {
        throw new Error('No business context');
      }

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        throw new Error('Your session has expired. Please sign in again.');
      }

      const response = await fetch(
        `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/create-staff`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            apikey: process.env.EXPO_PUBLIC_SUPABASE_KEY || '',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            fullName: data.fullName.trim(),
            email: data.email.trim().toLowerCase(),
            phone: data.phone.trim(),
            password: data.password,
            role: data.role,
          }),
        },
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.error || 'Could not create staff member.',
        );
      }

      if (!result?.staff) {
        throw new Error('Staff account was created without a profile.');
      }

      const newUser = mapProfile(result.staff);

      setItems((prev) => [...prev, newUser]);

      return newUser;
    },
    [business?.id, user?.id],
  );

  const update = useCallback(
    async (id: string, patch: StaffPatch) => {
      if (!business || !user) {
        throw new Error('No business context');
      }

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        throw new Error('Your session has expired. Please sign in again.');
      }

      const response = await fetch(
        `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/manage-staff`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            apikey: process.env.EXPO_PUBLIC_SUPABASE_KEY || '',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            action: 'update',
            staffId: id,
            ...(patch.fullName !== undefined
              ? { fullName: patch.fullName.trim() }
              : {}),
            ...(patch.email !== undefined
              ? { email: patch.email.trim().toLowerCase() }
              : {}),
            ...(patch.phone !== undefined
              ? { phone: patch.phone.trim() }
              : {}),
            ...(patch.role !== undefined
              ? { role: patch.role }
              : {}),
          }),
        },
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.error || 'Could not update staff member.',
        );
      }

      if (!result?.staff) {
        throw new Error('Staff was updated without a profile response.');
      }

      const updatedUser = mapProfile(result.staff);

      setItems((prev) =>
        prev.map((item) => (item.id === id ? updatedUser : item)),
      );

      return updatedUser;
    },
    [business?.id, user?.id],
  );

  const remove = useCallback(
    async (id: string) => {
      if (!business || !user) {
        throw new Error('No business context');
      }

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        throw new Error('Your session has expired. Please sign in again.');
      }

      const response = await fetch(
        `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/manage-staff`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            apikey: process.env.EXPO_PUBLIC_SUPABASE_KEY || '',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            action: 'deactivate',
            staffId: id,
          }),
        },
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.error || 'Could not deactivate staff member.',
        );
      }

      if (!result?.staff) {
        throw new Error(
          'Staff was deactivated without a profile response.',
        );
      }

      const updatedUser = mapProfile(result.staff);

      setItems((prev) =>
        prev.map((item) => (item.id === id ? updatedUser : item)),
      );

      return updatedUser;
    },
    [business?.id, user?.id],
  );

  const reactivate = useCallback(
    async (id: string) => {
      if (!business || !user) {
        throw new Error('No business context');
      }

      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();

      if (sessionError || !session?.access_token) {
        throw new Error('Your session has expired. Please sign in again.');
      }

      const response = await fetch(
        `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/manage-staff`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            apikey: process.env.EXPO_PUBLIC_SUPABASE_KEY || '',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            action: 'reactivate',
            staffId: id,
          }),
        },
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.error || 'Could not reactivate staff member.',
        );
      }

      if (!result?.staff) {
        throw new Error(
          'Staff was reactivated without a profile response.',
        );
      }

      const updatedUser = mapProfile(result.staff);

      setItems((prev) =>
        prev.map((item) => (item.id === id ? updatedUser : item)),
      );

      return updatedUser;
    },
    [business?.id, user?.id],
  );

  return {
    items,
    loading,
    add,
    update,
    remove,
    reactivate,
    reload: load,
  };
}