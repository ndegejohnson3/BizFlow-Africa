import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from '../utils/supabase';
import { genId } from './id';
import { getTable, setTable, getItem, setItem, removeItem } from './storage';
import { User, Business, BusinessType, AuditLog } from './types';

interface SignupInput {
  fullName: string;
  businessName: string;
  phone: string;
  email: string;
  password: string;
  country: string;
  businessType: BusinessType;
}

interface AuthContextValue {
  ready: boolean;
  user: User | null;
  business: Business | null;
  isAdmin: boolean;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginDemo: () => Promise<void>;
  signup: (input: SignupInput) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  completeOnboarding: (patch: Partial<Business>) => Promise<void>;
  updateBusiness: (patch: Partial<Business>) => Promise<void>;
  updateUser: (patch: Partial<User>) => Promise<void>;
  addAuditLog: (action: string, entity: string, details?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);


export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);

  useEffect(() => {
  let mounted = true;

  (async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!mounted) return;

    if (session?.user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();

      if (profile) {
        setUser({
          id: profile.id,
          fullName: profile.full_name,
          email: profile.email,
          phone: profile.phone || '',
          passwordHash: '',
          role: profile.role,
          businessId: profile.business_id,
          active: profile.active,
          createdAt: profile.created_at,
          permissions: profile.permissions || undefined,
          avatarColor: profile.avatar_color || undefined,
        });

        if (profile.business_id) {
          const { data: biz } = await supabase
            .from('businesses')
            .select('*')
            .eq('id', profile.business_id)
            .single();

          if (biz) {
            setBusiness({
              id: biz.id,
              name: biz.name,
              type: biz.type,
              country: biz.country,
              currency: biz.currency,
              location: biz.location || undefined,
              openingHours: biz.opening_hours || undefined,
              employeesCount: biz.employees_count || undefined,
              inventorySize: biz.inventory_size || undefined,
              wantsReminders: biz.wants_reminders ?? undefined,
              wantsExpenseTracking: biz.wants_expense_tracking ?? undefined,
              subscriptionTier: biz.subscription_tier,
              onboardingComplete: biz.onboarding_complete,
              isDemo: biz.is_demo ?? undefined,
              createdAt: biz.created_at,
              ownerId: biz.owner_id,
              notifyLowStock: biz.notify_low_stock,
              notifyExpiry: biz.notify_expiry,
              notifyPayments: biz.notify_payments,
              notifyAppointments: biz.notify_appointments,
              notifyFollowups: biz.notify_followups,
              firstSaleDone: biz.first_sale_done ?? undefined,
            });
          }
        }
      }
    }

    if (mounted) setReady(true);
  })();

  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange(async (_event, session) => {
    if (!mounted) return;

    if (!session?.user) {
      setUser(null);
      setBusiness(null);
      return;
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single();

    if (!mounted || !profile) return;

    setUser({
      id: profile.id,
      fullName: profile.full_name,
      email: profile.email,
      phone: profile.phone || '',
      passwordHash: '',
      role: profile.role,
      businessId: profile.business_id,
      active: profile.active,
      createdAt: profile.created_at,
      permissions: profile.permissions || undefined,
      avatarColor: profile.avatar_color || undefined,
    });

    if (profile.business_id) {
      const { data: biz } = await supabase
        .from('businesses')
        .select('*')
        .eq('id', profile.business_id)
        .single();

      if (biz && mounted) {
        setBusiness({
          id: biz.id,
          name: biz.name,
          type: biz.type,
          country: biz.country,
          currency: biz.currency,
          location: biz.location || undefined,
          openingHours: biz.opening_hours || undefined,
          employeesCount: biz.employees_count || undefined,
          inventorySize: biz.inventory_size || undefined,
          wantsReminders: biz.wants_reminders ?? undefined,
          wantsExpenseTracking: biz.wants_expense_tracking ?? undefined,
          subscriptionTier: biz.subscription_tier,
          onboardingComplete: biz.onboarding_complete,
          isDemo: biz.is_demo ?? undefined,
          createdAt: biz.created_at,
          ownerId: biz.owner_id,
          notifyLowStock: biz.notify_low_stock,
          notifyExpiry: biz.notify_expiry,
          notifyPayments: biz.notify_payments,
          notifyAppointments: biz.notify_appointments,
          notifyFollowups: biz.notify_followups,
          firstSaleDone: biz.first_sale_done ?? undefined,
        });
      }
    }
  });

  return () => {
    mounted = false;
    subscription.unsubscribe();
  };
}, []);

  const addAuditLog = useCallback(async (action: string, entity: string, details?: string) => {
    const logs = await getTable<AuditLog>('auditLogs');
    const entry: AuditLog = {
      id: genId('log_'),
      businessId: business?.id || 'platform',
      userId: user?.id || 'unknown',
      userName: user?.fullName || 'Unknown',
      action,
      entity,
      details,
      createdAt: new Date().toISOString(),
    };
    await setTable('auditLogs', [...logs, entry]);
  }, [business?.id, user?.id, user?.fullName]);

  const login = useCallback(async (email: string, password: string) => {
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    if (error.message.toLowerCase().includes('email not confirmed')) {
      return {
        ok: false,
        error: 'Please confirm your email address before signing in.',
      };
    }

    return {
      ok: false,
      error: error.message,
    };
  }

  return { ok: true };
}, []);
  const loginDemo = useCallback(async () => {
  return;
}, []);

  const signup = useCallback(async (input: SignupInput) => {
  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      data: {
        full_name: input.fullName,
        phone: input.phone,
        business_name: input.businessName,
        business_type: input.businessType,
        country: input.country,
      },
    },
  });

  if (error) {
    return {
      ok: false,
      error: error.message,
    };
  }

  if (!data.user) {
    return {
      ok: false,
      error: 'Account could not be created.',
    };
  }

  return { ok: true };
}, []);

  const logout = useCallback(async () => {
  await supabase.auth.signOut();
  setUser(null);
  setBusiness(null);
}, []);
  const completeOnboarding = useCallback(async (patch: Partial<Business>) => {
  if (!business) return;

  const { data, error } = await supabase.rpc('update_my_business', {
    p_name: patch.name ?? null,
    p_type: patch.type ?? null,
    p_country: patch.country ?? null,
    p_currency: patch.currency ?? null,
    p_location: patch.location ?? null,
    p_opening_hours: patch.openingHours ?? null,
    p_employees_count: patch.employeesCount ?? null,
    p_inventory_size: patch.inventorySize ?? null,
    p_wants_reminders: patch.wantsReminders ?? null,
    p_wants_expense_tracking: patch.wantsExpenseTracking ?? null,
    p_onboarding_complete: true,
    p_is_demo: patch.isDemo ?? null,
    p_notify_low_stock: patch.notifyLowStock ?? null,
    p_notify_expiry: patch.notifyExpiry ?? null,
    p_notify_payments: patch.notifyPayments ?? null,
    p_notify_appointments: patch.notifyAppointments ?? null,
    p_notify_followups: patch.notifyFollowups ?? null,
    p_first_sale_done: patch.firstSaleDone ?? null,
  });

  if (error) {
    console.error('Failed to complete onboarding:', error);
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error('Onboarding update returned no data.');
  }

  const updatedBusiness: Business = {
    ...business,
    ...patch,
    onboardingComplete: true,
  };

  setBusiness(updatedBusiness);
}, [business]);

  const updateBusiness = useCallback(async (patch: Partial<Business>) => {
  if (!business) return;

  const { data, error } = await supabase.rpc('update_my_business', {
    p_name: patch.name ?? null,
    p_type: patch.type ?? null,
    p_country: patch.country ?? null,
    p_currency: patch.currency ?? null,
    p_location: patch.location ?? null,
    p_opening_hours: patch.openingHours ?? null,
    p_employees_count: patch.employeesCount ?? null,
    p_inventory_size: patch.inventorySize ?? null,
    p_wants_reminders: patch.wantsReminders ?? null,
    p_wants_expense_tracking: patch.wantsExpenseTracking ?? null,
    p_onboarding_complete: patch.onboardingComplete ?? null,
    p_is_demo: patch.isDemo ?? null,
    p_notify_low_stock: patch.notifyLowStock ?? null,
    p_notify_expiry: patch.notifyExpiry ?? null,
    p_notify_payments: patch.notifyPayments ?? null,
    p_notify_appointments: patch.notifyAppointments ?? null,
    p_notify_followups: patch.notifyFollowups ?? null,
    p_first_sale_done: patch.firstSaleDone ?? null,
  });

  if (error) {
    console.error('Failed to update business:', error);
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error('Business update returned no data.');
  }

  const updatedBusiness: Business = {
    ...business,
    ...patch,
  };

  setBusiness(updatedBusiness);
}, [business]);

  const updateUser = useCallback(async (patch: Partial<User>) => {
  if (!user) return;

  const { data, error } = await supabase.rpc('update_my_profile', {
    p_full_name: patch.fullName ?? null,
    p_phone: patch.phone ?? null,
    p_avatar_color: patch.avatarColor ?? null,
    p_permissions: patch.permissions ?? null,
  });

  if (error) {
    console.error('Failed to update profile:', error);
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error('Profile update returned no data.');
  }

  const updatedUser: User = {
    ...user,
    ...patch,
  };

  setUser(updatedUser);
}, [user]);
  const value: AuthContextValue = {
    ready,
    user,
    business,
    isAdmin: user?.role === 'platform_admin',
    login,
    loginDemo,
    signup,
    logout,
    completeOnboarding,
    updateBusiness,
    updateUser,
    addAuditLog,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
