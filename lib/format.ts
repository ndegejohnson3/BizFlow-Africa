import { parseCalendarDate } from './dateEngine';

export type CurrencyCode = 'KES' | 'NGN' | 'GHS' | 'UGX' | 'TZS' | 'ZAR' | 'USD';

export const CURRENCIES: { code: CurrencyCode; symbol: string; label: string }[] = [
  { code: 'KES', symbol: 'KSh', label: 'Kenyan Shilling (KES)' },
  { code: 'NGN', symbol: '₦', label: 'Nigerian Naira (NGN)' },
  { code: 'GHS', symbol: 'GH₵', label: 'Ghanaian Cedi (GHS)' },
  { code: 'UGX', symbol: 'USh', label: 'Ugandan Shilling (UGX)' },
  { code: 'TZS', symbol: 'TSh', label: 'Tanzanian Shilling (TZS)' },
  { code: 'ZAR', symbol: 'R', label: 'South African Rand (ZAR)' },
  { code: 'USD', symbol: '$', label: 'US Dollar (USD)' },
];

export function currencySymbol(code?: string): string {
  return CURRENCIES.find((c) => c.code === code)?.symbol || 'KSh';
}

export function formatMoney(amount: number, code?: string): string {
  const symbol = currencySymbol(code);
  const safe = isFinite(amount) ? amount : 0;
  const formatted = Math.abs(safe).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  return `${safe < 0 ? '-' : ''}${symbol} ${formatted}`;
}

// Matches a bare "YYYY-MM-DD" calendar-date string (no time component).
const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function formatDate(iso?: string): string {
  if (!iso) return '-';
  // Date-only strings (e.g. product expiry dates, customer DOB, appointment
  // dates) must NOT be parsed with `new Date(str)` — that treats them as
  // UTC midnight, which can silently display the wrong calendar day
  // depending on the device's timezone. Parse those via the timezone-safe
  // calendar-date parser instead. Full timestamps (with a time/zone
  // component, e.g. sale/audit createdAt) are unaffected and parse as before.
  if (DATE_ONLY_RE.test(iso)) {
    const d = parseCalendarDate(iso);
    if (!d) return '-';
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '-';
  return `${formatDate(iso)}, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function daysBetween(a: Date, b: Date): number {
  const ms = b.setHours(0, 0, 0, 0) - a.setHours(0, 0, 0, 0);
  return Math.round(ms / 86400000);
}

export function todayISO(): string {
  return new Date().toISOString();
}

export function startOfWeek(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  date.setDate(diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
