// Shared inventory intelligence utilities.
// All "Money At Risk" and expiry-alert calculations across the app must go
// through these functions so the numbers are always derived live from the
// actual product records in the database (AsyncStorage-backed tables) and
// never hardcoded.
//
// The actual date/expiry math now lives in ./dateEngine.ts (the single
// authoritative expiry engine used by every screen). This file re-exports
// and builds on top of it so existing imports (`daysRemainingFor`,
// `classifyExpiry`, `RISK_LABELS`, etc.) keep working unchanged everywhere
// they're already used, while guaranteeing there is only ONE place that
// actually computes "today" and "days remaining".
import { Product } from './types';
import {
  ExpiryBucket,
  getBusinessToday,
  getDaysRemaining,
  getExpiryInfo,
  formatDaysRemainingLabel,
  isBatchExpired,
  isBatchSellable,
} from './dateEngine';

export type RiskStatus = ExpiryBucket; // 'expired' | 'critical' | 'warning' | 'watch'

export interface RiskItem {
  product: Product;
  daysRemaining: number;
  costValue: number;
  status: RiskStatus;
}

export interface RiskBucket {
  count: number;
  value: number;
  items: RiskItem[];
}

export interface MoneyAtRisk {
  expired: RiskBucket;
  critical: RiskBucket;
  warning: RiskBucket;
  watch: RiskBucket;
  totalValue: number;
  totalCount: number;
}

export const RISK_LABELS: Record<RiskStatus, string> = {
  expired: 'Expired',
  critical: 'Critical (\u226430 days)',
  warning: 'Warning (31\u201360 days)',
  watch: 'Watch (61\u201390 days)',
};

export const RISK_SHORT_LABELS: Record<RiskStatus, string> = {
  expired: 'Expired',
  critical: 'Critical',
  warning: 'Warning',
  watch: 'Watch',
};

// Re-exported so any screen can import the richer, single-source-of-truth
// helpers directly from this module too (avoids having to remember which
// of two files to import from).
export { getBusinessToday, formatDaysRemainingLabel, isBatchExpired, isBatchSellable, getExpiryInfo };

/**
 * Days remaining until a product/batch's expiry date, using the central
 * date engine (business-date aware, timezone-safe). Positive = future,
 * 0 = expires today, negative = already expired. Null when there is no
 * expiry date set.
 */
export function daysRemainingFor(expiryDate?: string): number | null {
  return getDaysRemaining(expiryDate);
}

/**
 * Classifies a days-remaining value into a risk bucket. The "already
 * expired" / "expires today" case is always evaluated first (bucket
 * 'expired'), so an already-expired item can never fall through to
 * 'critical' ("Expiring Soon"). Returns null only for values that are
 * genuinely safe (more than 90 days away) since those aren't tracked as
 * "at risk".
 */
export function classifyExpiry(daysRemaining: number): RiskStatus | null {
  if (daysRemaining <= 0) return 'expired'; // covers both "already expired" AND "expires today"
  if (daysRemaining <= 30) return 'critical';
  if (daysRemaining <= 60) return 'warning';
  if (daysRemaining <= 90) return 'watch';
  return null; // > 90 days = safe, not "at risk"
}

function emptyBucket(): RiskBucket {
  return { count: 0, value: 0, items: [] };
}

/**
 * Computes the total cost value of inventory at risk of expiry, bucketed into
 * Expired / Critical (<=30d) / Warning (31-60d) / Watch (61-90d).
 * Value At Risk = Quantity x Cost Price, summed per bucket.
 * Only active, stock-tracked (non-service) products with remaining quantity
 * and a known expiry date are considered. Each batch (Product row) is
 * counted exactly once, so multi-batch products never get double-counted.
 */
export function computeMoneyAtRisk(products: Product[], referenceDate: Date = getBusinessToday()): MoneyAtRisk {
  const buckets: Record<RiskStatus, RiskBucket> = {
    expired: emptyBucket(),
    critical: emptyBucket(),
    warning: emptyBucket(),
    watch: emptyBucket(),
  };

  products
    .filter((p) => p.active && !p.isService && !!p.expiryDate && p.quantity > 0)
    .forEach((p) => {
      const daysRemaining = getDaysRemaining(p.expiryDate, referenceDate);
      if (daysRemaining === null) return;
      const status = classifyExpiry(daysRemaining);
      if (!status) return;
      const costValue = p.quantity * p.costPrice;
      const bucket = buckets[status];
      bucket.count += 1;
      bucket.value += costValue;
      bucket.items.push({ product: p, daysRemaining, costValue, status });
    });

  (Object.keys(buckets) as RiskStatus[]).forEach((key) => {
    // Most urgent first: soonest expiry first (most negative = longest
    // expired, shown first within the expired bucket), then (for ties) the
    // larger cost value at risk first so the biggest potential loss surfaces.
    buckets[key].items.sort((a, b) => a.daysRemaining - b.daysRemaining || b.costValue - a.costValue);
  });

  const totalValue = buckets.expired.value + buckets.critical.value + buckets.warning.value + buckets.watch.value;
  const totalCount = buckets.expired.count + buckets.critical.count + buckets.warning.count + buckets.watch.count;

  return { ...buckets, totalValue, totalCount };
}

/** Returns the most urgent at-risk items across all buckets, most urgent first (sorted by urgency, then value at risk). */
export function getAttentionItems(products: Product[], limit = 8, referenceDate: Date = getBusinessToday()): RiskItem[] {
  const risk = computeMoneyAtRisk(products, referenceDate);
  const all = [...risk.expired.items, ...risk.critical.items, ...risk.warning.items, ...risk.watch.items];
  all.sort((a, b) => a.daysRemaining - b.daysRemaining || b.costValue - a.costValue);
  return all.slice(0, limit);
}
