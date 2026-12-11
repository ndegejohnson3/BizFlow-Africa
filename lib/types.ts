export type BusinessType =
  | 'pharmacy'
  | 'clinic'
  | 'retail'
  | 'salon'
  | 'restaurant'
  | 'other';

export type Role =
  | 'owner'
  | 'manager'
  | 'staff'
  | 'accountant'
  | 'clinician'
  | 'platform_admin';

export type SubscriptionTier = 'FREE' | 'STARTER' | 'BUSINESS' | 'PRO';

export type ProductPackage =
  | 'GENERAL_POS'
  | 'PHARMACY_POS'
  | 'CLINIC_HMS'
  | 'SALON'
  | 'RESTAURANT';

export type ProductFeature =
  | 'GENERAL_POS'
  | 'PHARMACY'
  | 'CLINIC_HMS'
  | 'SALON'
  | 'RESTAURANT';

export const PRODUCT_PACKAGE_FEATURES: Record<ProductPackage, ProductFeature[]> = {
  GENERAL_POS: [
    'GENERAL_POS',
  ],

  PHARMACY_POS: [
    'GENERAL_POS',
    'PHARMACY',
  ],

  CLINIC_HMS: [
    'GENERAL_POS',
    'PHARMACY',
    'CLINIC_HMS',
  ],

  SALON: [
    'GENERAL_POS',
    'SALON',
  ],

  RESTAURANT: [
    'GENERAL_POS',
    'RESTAURANT',
  ],
};
export interface SubscriptionLimits {
  maxUsers: number;
  maxCustomers: number;
  maxProducts: number;
  reports: boolean;
  pos: boolean;
  appointments: boolean;
  exportData: boolean;
}

export const SUBSCRIPTION_PLANS: Record<SubscriptionTier, { price: number; limits: SubscriptionLimits; name: string; blurb: string }> = {
  FREE: {
    name: 'Free',
    price: 0,
    blurb: 'Get started with the basics',
    limits: { maxUsers: 1, maxCustomers: 50, maxProducts: 30, reports: false, pos: true, appointments: true, exportData: false },
  },
  STARTER: {
    name: 'Starter',
    price: 999,
    blurb: 'For small growing shops',
    limits: { maxUsers: 3, maxCustomers: 500, maxProducts: 200, reports: true, pos: true, appointments: true, exportData: true },
  },
  BUSINESS: {
    name: 'Business',
    price: 2999,
    blurb: 'For busy pharmacies & clinics',
    limits: { maxUsers: 10, maxCustomers: 5000, maxProducts: 2000, reports: true, pos: true, appointments: true, exportData: true },
  },
  PRO: {
    name: 'Pro',
    price: 5999,
    blurb: 'Unlimited scale, all features',
    limits: { maxUsers: 999, maxCustomers: 999999, maxProducts: 999999, reports: true, pos: true, appointments: true, exportData: true },
  },
};

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: Role;
  businessId: string | null;
  active: boolean;
  createdAt: string;
  permissions?: string[];
  avatarColor?: string;
}

export interface Business {
  id: string;
  name: string;
  type: BusinessType;
  productPackage: ProductPackage;
  country: string;
  currency: string;
  location?: string;
  openingHours?: string;
  employeesCount?: string;
  inventorySize?: string;
  wantsReminders?: boolean;
  wantsExpenseTracking?: boolean;
  subscriptionTier: SubscriptionTier;
  onboardingComplete: boolean;
  isDemo?: boolean;
  createdAt: string;
  ownerId: string;
  notifyLowStock: boolean;
  notifyExpiry: boolean;
  notifyPayments: boolean;
  notifyAppointments: boolean;
  notifyFollowups: boolean;
  firstSaleDone?: boolean;
}

/** Business-facing operating timezone used for all financial period
 *  calculations (Today/Yesterday/This Week/This Month/etc). Currently fixed
 *  to Africa/Nairobi per product requirements; kept as a named constant so
 *  the financial engine has one place to reference it. */
export const BUSINESS_TIMEZONE = 'Africa/Nairobi';

export interface BaseEntity {
  id: string;
  businessId: string;
  createdAt: string;
}

export interface Customer extends BaseEntity {
  fullName: string;
  phone: string;
  email?: string;
  gender?: 'Male' | 'Female' | 'Other';
  dob?: string;
  address?: string;
  notes?: string;
  outstandingBalance: number;
  followUpDate?: string;
  patient?: {
    bloodGroup?: string;
    allergies?: string;
    conditions?: string;
    nationalId?: string;
    insuranceProvider?: string;
    insuranceMemberNumber?: string;
    emergencyContactName?: string;
    emergencyContactPhone?: string;
    emergencyContactRelationship?: string;
  };
}


export interface Category extends BaseEntity {
  name: string;
}

export interface Supplier extends BaseEntity {
  name: string;
  phone?: string;
  email?: string;
}

export interface Product extends BaseEntity {
  name: string;
  sku: string;
  category?: string;
  supplier?: string;
  costPrice: number;
  sellingPrice: number;
  quantity: number;
  reorderLevel: number;
  expiryDate?: string;
  batchNumber?: string;
  barcode?: string;
  active: boolean;
  prescriptionRequired?: boolean;
  isService?: boolean;
  brand?: string;
  description?: string;
  tags?: string;
  unitType?: string;
  packSize?: number;
  wholesalePrice?: number;
  genericName?: string;
  strength?: string;
  dosageForm?: string;
}

export type InventoryTxType = 'stock_in' | 'stock_out' | 'adjustment' | 'transfer' | 'damaged' | 'expired' | 'sale' | 'return';

export interface InventoryTransaction extends BaseEntity {
  productId: string;
  productName: string;
  type: InventoryTxType;
  quantity: number;
  reason?: string;
  staffName?: string;
}

export type PaymentMethod = 'cash' | 'mpesa' | 'card' | 'bank' | 'credit';

/** Whether the customer has fully settled the invoice, partially paid it
 *  (a deposit against a credit sale), or not paid anything yet. Always
 *  derived from `amountPaid` vs `total` at the moment of sale — see
 *  lib/financeEngine.ts `derivePaymentStatus`. */
export type PaymentStatus = 'paid' | 'partial' | 'unpaid';

export interface SaleItem {
  productId: string;
  name: string;
  /** The specific batch (Product row) this line was actually fulfilled
   *  from. Each Product row IS a single batch in this system, so this is
   *  the authoritative record of which physical batch was sold — required
   *  for FEFO auditing and for reversing the correct batch's cost on a
   *  return. May be absent for legacy records created before batch
   *  tracking existed on sale lines. */
  batchNumber?: string;
  qty: number;
  price: number;
  /** ACTUAL cost price of the specific batch sold, captured at the moment
   *  of sale — never the product's current/list cost price. This is what
   *  makes COGS accurate when a product has multiple batches at different
   *  costs (see lib/financeEngine.ts). */
  cost: number;
  subtotal: number;
}

export interface Sale extends BaseEntity {
  customerId?: string;
  customerName?: string;
  staffId?: string;
  staffName?: string;
  items: SaleItem[];
  /** Gross Sales for this transaction: sum of all line subtotals, before
   *  discount and before tax. */
  subtotal: number;
  discount: number;
  /** Tax collected on this sale (e.g. VAT), if applicable. Defaults to 0
   *  for businesses that don't charge tax. Older records may not have
   *  this field — always read via `sale.taxAmount ?? 0`. */
  taxAmount?: number;
  /** Net Sales / amount the customer owes for this transaction:
   *  subtotal - discount + taxAmount. This is what customers actually pay. */
  total: number;
  /** Cost of Goods Sold (COGS) for this transaction: sum of
   *  (qty * actual batch cost price) across every line. */
  cost: number;
  /** Gross Profit for this transaction: (subtotal - discount) - cost.
   *  Tax is a pass-through liability and is intentionally excluded from
   *  profit. Historically named `profit`; kept for backward compatibility
   *  with every screen that already reads `sale.profit`. */
  profit: number;
  /** Gross Margin % = grossProfit / (subtotal - discount) * 100, stored at
   *  the time of sale so historical margin reporting never changes even if
   *  prices/costs change later. Older records may not have this — always
   *  read via `sale.grossMarginPct ?? 0`. */
  grossMarginPct?: number;
  paymentMethod: PaymentMethod;
  /** Derived from amountPaid vs total at the moment of sale. Older records
   *  may not have this — always read via a fallback derivation. */
  paymentStatus?: PaymentStatus;
  amountPaid: number;
  balance: number;
  /** Unique transaction/invoice number, e.g. "INV-20260826-0007". Also
   *  used as the human-facing receipt number throughout the app. */
  receiptNo: string;
  /** Client-generated key used to guarantee a single checkout attempt can
   *  never create two Sale records, even if the user double-taps
   *  "Complete Sale" or a page refresh re-triggers the same submission
   *  before the first write settles. See lib/financeEngine.ts and
   *  POSScreen's completeSale(). Older records may not have this. */
  idempotencyKey?: string;
  /** Cumulative amount refunded against this sale via the returns
   *  workflow (see SaleReturn). The original line items/values above are
   *  NEVER mutated when a return happens — this field is the only thing
   *  that changes, preserving full historical integrity while still
   *  allowing accurate "net of returns" reporting. Defaults to 0. */
  totalReturned?: number;
}

export interface Expense extends BaseEntity {
  category: string;
  amount: number;
  date: string;
  supplier?: string;
  paymentMethod: PaymentMethod;
  description?: string;
  receiptUri?: string;
  /** Staff member who recorded/incurred this expense — captured
   *  automatically from the logged-in user at creation time. */
  staffId?: string;
  staffName?: string;
  /** Free-text reference such as a receipt/invoice number filed elsewhere. */
  reference?: string;
  /** Additional notes, separate from the required "what was this for"
   *  description. */
  notes?: string;
}

/** A single line within a return/refund, mirroring the shape of the
 *  original SaleItem it reverses so cost/price are preserved exactly as
 *  they were on the original sale. */
export interface ReturnItem {
  productId: string;
  name: string;
  batchNumber?: string;
  qty: number;
  price: number;
  cost: number;
  subtotal: number;
}

/** A controlled return/refund against a specific, existing Sale. Returns
 *  are always linked to their original transaction (`saleId`), never
 *  free-standing, and never delete or rewrite the original Sale's line
 *  items — see Sale.totalReturned. */
export interface SaleReturn extends BaseEntity {
  saleId: string;
  saleReceiptNo: string;
  items: ReturnItem[];
  /** Total amount refunded to the customer for this return. */
  totalRefunded: number;
  /** COGS reversed by this return: sum of (qty * original batch cost)
   *  across the returned lines. Used to keep Gross Profit reporting
   *  accurate net of returns. */
  costReversed: number;
  reason: string;
  staffId?: string;
  staffName?: string;
  refundMethod: PaymentMethod;
  /** Whether the returned quantity was added back onto its original batch
   *  (Product row). False when the original batch/product had since been
   *  deleted, in which case only the financial reversal is recorded. */
  restocked: boolean;
}

export type AppointmentStatus =
  | 'scheduled'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export interface Appointment extends BaseEntity {
  customerId?: string;
  customerName: string;
  staffId?: string;
  staffName?: string;
  date: string;
  time: string;
  service: string;
  status: AppointmentStatus;
  notes?: string;
}

export type FollowUpStatus = 'pending' | 'completed' | 'rescheduled' | 'cancelled';

export interface FollowUp extends BaseEntity {
  customerId?: string;
  customerName: string;
  reason: string;
  dueDate: string;
  status: FollowUpStatus;
  notes?: string;
}

export interface AuditLog extends BaseEntity {
  userId: string;
  userName: string;
  action: string;
  entity: string;
  details?: string;
}

export interface SubscriptionRecord extends BaseEntity {
  tier: SubscriptionTier;
  status: 'active' | 'trial' | 'cancelled';
  startedAt: string;
}

export interface SupportRequest extends BaseEntity {
  subject: string;
  message: string;
  status: 'open' | 'resolved';
  businessName: string;
}


export type PatientVisitStatus = 'open' | 'in_consultation' | 'completed' | 'cancelled';

export interface PatientVisit extends BaseEntity {
  patientId: string;
  clinicianId?: string;
  appointmentId?: string;
  visitDate: string;
  visitType?: string;
  chiefComplaint?: string;
  queueNumber?: number;
  triagePriority?: 'routine' | 'urgent' | 'emergency';
  triageNotes?: string;
  triagedBy?: string;
  triagedAt?: string;
  status: PatientVisitStatus;
}

export interface VitalSigns extends BaseEntity {
  visitId: string;
  bloodPressureSystolic?: number;
  bloodPressureDiastolic?: number;
  pulseRate?: number;
  temperature?: number;
  respiratoryRate?: number;
  oxygenSaturation?: number;
  weight?: number;
  height?: number;
  notes?: string;
  recordedBy?: string;
  recordedAt: string;
}

export interface ClinicalNote extends BaseEntity {
  visitId: string;
  subjective?: string;
  objective?: string;
  assessment?: string;
  diagnosis?: string;
  treatmentPlan?: string;
  clinicianNotes?: string;
  recordedBy?: string;
}

export type PrescriptionStatus = 'active' | 'completed' | 'cancelled';

export interface Prescription extends BaseEntity {
  visitId: string;
  patientId: string;
  prescribedBy?: string;
  medicationName: string;
  genericName?: string;
  strength?: string;
  dosageForm?: string;
  dose?: string;
  frequency?: string;
  duration?: string;
  quantity?: number;
  instructions?: string;
  status: PrescriptionStatus;
}

export type LabRequestStatus =
  | 'requested'
  | 'collected'
  | 'processing'
  | 'completed'
  | 'cancelled';

export interface LabRequest extends BaseEntity {
  visitId: string;
  patientId: string;
  requestedBy?: string;
  testName: string;
  clinicalNotes?: string;
  status: LabRequestStatus;
  result?: string;
  resultNotes?: string;
  resultEnteredBy?: string;
  requestedAt: string;
  completedAt?: string;
}


export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner',
  manager: 'Manager',
  staff: 'Staff',
  accountant: 'Accountant',
  clinician: 'Clinician',
  platform_admin: 'Platform Admin',
};

export const ROLE_PERMISSIONS: Record<Role, string[]> = {
  owner: ['all', 'billing_config'],
  manager: ['pos', 'customers', 'products', 'inventory', 'expenses', 'appointments', 'followups', 'reports', 'staff_view', 'returns', 'billing_config'],
  staff: ['pos', 'customers', 'products_view', 'appointments', 'followups'],
  accountant: ['expenses', 'reports', 'customers_view', 'products_view', 'returns'],
  clinician: ['customers', 'appointments', 'followups', 'products_view'],
  platform_admin: ['admin'],
};

export function hasPermission(role: Role, perm: string): boolean {
  const perms = ROLE_PERMISSIONS[role] || [];
  return perms.includes('all') || perms.includes(perm);
}
export function hasProductFeature(
  productPackage: ProductPackage,
  feature: ProductFeature,
): boolean {
  return PRODUCT_PACKAGE_FEATURES[productPackage]?.includes(feature) ?? false;
}









