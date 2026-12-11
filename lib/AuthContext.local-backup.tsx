import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { getTable, setTable, getItem, setItem, removeItem } from './storage';
import { genId } from './id';
import { hashPassword, avatarColorFor } from './authUtils';
import { ensureSeedData, DEMO_OWNER_EMAIL, DEMO_OWNER_PASSWORD } from './seed';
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

const SESSION_KEY = 'session_user_id';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);

  useEffect(() => {
    (async () => {
      await ensureSeedData();
      const sessionUserId = await getItem<string>(SESSION_KEY);
      if (sessionUserId) {
        const users = await getTable<User>('users');
        const found = users.find((u) => u.id === sessionUserId);
        if (found) {
          setUser(found);
          if (found.businessId) {
            const bizList = await getTable<Business>('businesses');
            setBusiness(bizList.find((b) => b.id === found.businessId) || null);
          }
        }
      }
      setReady(true);
    })();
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
    const users = await getTable<User>('users');
    const found = users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!found) return { ok: false, error: 'No account found with that email.' };
    if (found.passwordHash !== hashPassword(password)) return { ok: false, error: 'Incorrect password.' };
    if (!found.active) return { ok: false, error: 'This account has been deactivated.' };
    setUser(found);
    await setItem(SESSION_KEY, found.id);
    if (found.businessId) {
      const bizList = await getTable<Business>('businesses');
      setBusiness(bizList.find((b) => b.id === found.businessId) || null);
    } else {
      setBusiness(null);
    }
    return { ok: true };
  }, []);

  const loginDemo = useCallback(async () => {
    await login(DEMO_OWNER_EMAIL, DEMO_OWNER_PASSWORD);
  }, [login]);

  const signup = useCallback(async (input: SignupInput) => {
    const users = await getTable<User>('users');
    if (users.some((u) => u.email.toLowerCase() === input.email.trim().toLowerCase())) {
      return { ok: false, error: 'An account with this email already exists.' };
    }
    const businesses = await getTable<Business>('businesses');
    const bizId = genId('biz_');
    const userId = genId('usr_');

    const newBusiness: Business = {
      id: bizId,
      name: input.businessName,
      type: input.businessType,
      productPackage: 'GENERAL_POS',
      country: input.country,
      currency: input.country === 'Kenya' ? 'KES' : 'KES',
      subscriptionTier: 'FREE',
      onboardingComplete: false,
      createdAt: new Date().toISOString(),
      ownerId: userId,
      notifyLowStock: true,
      notifyExpiry: true,
      notifyPayments: true,
      notifyAppointments: true,
      notifyFollowups: true,
      firstSaleDone: false,
    };

    const newUser: User = {
      id: userId,
      fullName: input.fullName,
      email: input.email.trim(),
      phone: input.phone,
      passwordHash: hashPassword(input.password),
      role: 'owner',
      businessId: bizId,
      active: true,
      createdAt: new Date().toISOString(),
      avatarColor: avatarColorFor(input.fullName),
    };

    await setTable('businesses', [...businesses, newBusiness]);
    await setTable('users', [...users, newUser]);

    const subs = await getTable('subscriptions');
    await setTable('subscriptions', [...subs, {
      id: genId('sub_'), businessId: bizId, tier: 'FREE', status: 'trial', startedAt: new Date().toISOString(), createdAt: new Date().toISOString(),
    }]);

    setUser(newUser);
    setBusiness(newBusiness);
    await setItem(SESSION_KEY, newUser.id);
    return { ok: true };
  }, []);

  const logout = useCallback(async () => {
    setUser(null);
    setBusiness(null);
    await removeItem(SESSION_KEY);
  }, []);

  const completeOnboarding = useCallback(async (patch: Partial<Business>) => {
    if (!business) return;
    const businesses = await getTable<Business>('businesses');
    const updated = businesses.map((b) => (b.id === business.id ? { ...b, ...patch, onboardingComplete: true } : b));
    await setTable('businesses', updated);
    setBusiness((prev) => (prev ? { ...prev, ...patch, onboardingComplete: true } : prev));
  }, [business]);

  const updateBusiness = useCallback(async (patch: Partial<Business>) => {
    if (!business) return;
    const businesses = await getTable<Business>('businesses');
    const updated = businesses.map((b) => (b.id === business.id ? { ...b, ...patch } : b));
    await setTable('businesses', updated);
    setBusiness((prev) => (prev ? { ...prev, ...patch } : prev));
  }, [business]);

  const updateUser = useCallback(async (patch: Partial<User>) => {
    if (!user) return;
    const users = await getTable<User>('users');
    const updated = users.map((u) => (u.id === user.id ? { ...u, ...patch } : u));
    await setTable('users', updated);
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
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
