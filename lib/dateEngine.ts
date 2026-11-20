// =============================================================================
// CENTRAL DATE & EXPIRY ENGINE — single source of truth for the whole app.
// =============================================================================
//
// Every screen that needs "today", "days remaining", or an expiry status
// (Dashboard, Inventory, Products, Product Details, POS, Reports,
// Notifications, Alerts, Money At Risk) MUST call into this module. Do not
// re-implement date/expiry comparisons anywhere else.
//
// ----------------------------------------------------------------------------
// ROOT CAUSE OF THE PREVIOUS BUGS (found by auditing the codebase):
// ----------------------------------------------------------------------------
// 1. Date-only strings ("YYYY-MM-DD") were parsed with `new Date(str)`.
//    Per the JS spec this is interpreted as UTC MIDNIGHT, not local
//    midnight. Any later local-time operation on that Date object
//    (`setHours`, `getDate`, `toLocaleDateString`, `<=` comparisons mixed
//    with local `Date` objects) re-interprets that UTC instant in the
//    RUNTIME's local timezone, silently shifting the calendar day forward
//    or backward by one (or more, near DST edges) depending on whether the
//    local timezone is ahead of or behind UTC. This made "today" and
//    "days remaining" inconsistent depending on which device/browser
//    timezone the app happened to run in.
// 2. The date picker (components/DateField.tsx) saved the day the user
//    tapped using `new Date(y, m, d).toISOString().slice(0, 10)`. That
//    conversion goes LOCAL midnight -> UTC, which rolls the stored date
//    BACK one day in any timezone ahead of UTC (including Africa/Nairobi,
//    UTC+3) — so a user picking "22 Aug" could have "21 Aug" saved.
// 3. Several screens (Dashboard, Products list, Reports) each had their
//    OWN ad-hoc "is this expiring soon" check that only tested
//    `expiryDate <= today + 30 days` WITHOUT first excluding items that
//    were already expired. An expired date is trivially also
//    `<= today + 30 days`, so already-expired stock was mislabelled
//    "Expiring Soon" instead of "Expired" — exactly the reported bug.
// 4. FEFO batch ordering sorted purely by ascending "days remaining"
//    without excluding negative (already expired) values, so an expired
//    batch — having the most negative number — sorted FIRST and was
//    recommended/auto-selected as "sell this first".
// 5. The POS "add to cart" / "complete sale" logic never checked expiry
//    at all, only remaining quantity, so expired batches could be sold.
//
// ----------------------------------------------------------------------------
// THE FIX
// ----------------------------------------------------------------------------
// Expiry dates are treated as plain CALENDAR dates (business dates), never
// as timestamps, and never round-tripped through `toISOString()`/UTC for
// calendar-date arithmetic. We read/write local year-month-day components
// directly. "Today" is always computed live from the device's actual
// current date (`new Date()`) — never hardcoded, cached, or stored.

export type ExpiryBucket = 'expired' | 'critical' | 'warning' | 'watch';
export type ExpiryStatus = 'expired' | 'today' | 'critical' | 'warning' | 'watch' | 'safe';

export interface ExpiryInfo {
  /** Integer number of calendar days between "today" and the expiry date.
   *  Negative = already expired. 0 = expires today. Positive = days left. */
  daysRemaining: number;
  /** Fine-grained status used for on-screen labels/badges. */
  status: ExpiryStatus;
  /** Coarser bucket used for Money-At-Risk aggregation. "today" folds into
   *  'expired' because stock expiring today is already at risk of loss
   *  right now — it must never be counted as merely "critical". */
  bucket: ExpiryBucket;
  /** Human readable line, e.g. "Expired 12 days ago" / "Expires today" / "18 days left". */
  label: string;
  /** Short badge text, e.g. "EXPIRED" / "EXPIRES TODAY" / "CRITICAL" / "WARNING" / "WATCH" / "SAFE". */
  badge: string;
  /** True only when the expiry date is strictly before today. */
  isExpired: boolean;
  /** True when this batch may still be sold (i.e. NOT strictly in the past). */
  isSellable: boolean;
}

/**
 * Parses a stored date value ("YYYY-MM-DD", or a full ISO timestamp that
 * starts with "YYYY-MM-DD") into a Date fixed at LOCAL midnight for that
 * calendar day. Never relies on `new Date(dateOnlyString)` directly, which
 * the JS spec parses as UTC and is unsafe to combine with local-time
 * comparisons. Returns null for empty/invalid input.
 */
export function parseCalendarDate(value?: string | null): Date | null {
  if (!value) return null;
  const datePart = value.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const d = new Date(year, month, day); // constructed directly in local time — no UTC round-trip
    if (isNaN(d.getTime())) return null;
    return d;
  }
  // Defensive fallback for any unexpected format: still normalize to local
  // calendar fields rather than trusting a UTC-parsed time-of-day.
  const fallback = new Date(value);
  if (isNaN(fallback.getTime())) return null;
  return new Date(fallback.getFullYear(), fallback.getMonth(), fallback.getDate());
}

/**
 * Converts a Date to a canonical "YYYY-MM-DD" string using its LOCAL
 * calendar fields. Never use `toISOString()` for this — that serializes in
 * UTC and can shift the calendar day in any non-zero-offset timezone.
 */
export function toCalendarDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * The single definition of "today" (business date) used everywhere in the
 * app. Always derived live from the device's actual current date — never
 * hardcoded, cached, or read from stored/demo data.
 */
export function getBusinessToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * Integer number of calendar days between two local-midnight dates
 * (to - from). Anchors both sides to UTC-at-midnight millisecond values so
 * local daylight-saving transitions can never distort the day count.
 */
export function daysBetweenCalendarDates(from: Date, to: Date): number {
  const fromUtc = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const toUtc = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((toUtc - fromUtc) / 86400000);
}

/**
 * Days remaining until expiry, computed from the actual current business
 * date. Positive = future, 0 = expires today, negative = already expired.
 * Returns null when there is no expiry date to evaluate.
 */
export function getDaysRemaining(expiryDate?: string | null, referenceDate: Date = getBusinessToday()): number | null {
  const target = parseCalendarDate(expiryDate);
  if (!target) return null;
  return daysBetweenCalendarDates(referenceDate, target);
}

/** Formats a days-remaining integer into the exact required label text. */
export function formatDaysRemainingLabel(daysRemaining: number): string {
  if (daysRemaining < 0) {
    const n = Math.abs(daysRemaining);
    return `Expired ${n} day${n === 1 ? '' : 's'} ago`;
  }
  if (daysRemaining === 0) return 'Expires today';
  return `${daysRemaining} day${daysRemaining === 1 ? '' : 's'} left`;
}

/**
 * THE authoritative expiry rule table. The "already expired" / "expires
 * today" conditions are always evaluated BEFORE any "expiring soon" window,
 * so an already-expired item can never be classified as merely critical /
 * warning / watch / expiring soon.
 *
 *   expiry_date <  today               -> EXPIRED      "Expired X days ago"
 *   expiry_date == today               -> EXPIRES TODAY "Expires today"
 *   0  <  days_remaining <= 30         -> CRITICAL      "X days left"
 *   31 <= days_remaining <= 60         -> WARNING
 *   61 <= days_remaining <= 90         -> WATCH
 *   days_remaining > 90                -> SAFE
 */
export function getExpiryInfo(expiryDate?: string | null, referenceDate: Date = getBusinessToday()): ExpiryInfo | null {
  const daysRemaining = getDaysRemaining(expiryDate, referenceDate);
  if (daysRemaining === null) return null;

  let status: ExpiryStatus;
  let bucket: ExpiryBucket;
  let badge: string;

  if (daysRemaining < 0) {
    status = 'expired';
    bucket = 'expired';
    badge = 'EXPIRED';
  } else if (daysRemaining === 0) {
    status = 'today';
    bucket = 'expired'; // already at risk today — grouped with expired for Money-At-Risk purposes
    badge = 'EXPIRES TODAY';
  } else if (daysRemaining <= 30) {
    status = 'critical';
    bucket = 'critical';
    badge = 'CRITICAL';
  } else if (daysRemaining <= 60) {
    status = 'warning';
    bucket = 'warning';
    badge = 'WARNING';
  } else if (daysRemaining <= 90) {
    status = 'watch';
    bucket = 'watch';
    badge = 'WATCH';
  } else {
    status = 'safe';
    bucket = 'watch'; // safe items are excluded from Money-At-Risk by callers checking status/daysRemaining>90
    badge = 'SAFE';
  }

  return {
    daysRemaining,
    status,
    bucket,
    label: formatDaysRemainingLabel(daysRemaining),
    badge,
    isExpired: daysRemaining < 0,
    isSellable: daysRemaining >= 0,
  };
}

/** True only when the batch's expiry date is strictly before today. A
 * batch with no expiry date is never considered expired. */
export function isBatchExpired(expiryDate?: string | null, referenceDate: Date = getBusinessToday()): boolean {
  const info = getExpiryInfo(expiryDate, referenceDate);
  return info ? info.isExpired : false;
}

/** True when a batch may still be legally sold today. A batch with no
 * expiry date (e.g. a non-perishable) is always sellable. */
export function isBatchSellable(expiryDate?: string | null, referenceDate: Date = getBusinessToday()): boolean {
  const info = getExpiryInfo(expiryDate, referenceDate);
  return info ? info.isSellable : true;
}
