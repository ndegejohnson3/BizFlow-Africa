# BizFlow Africa

Simple business management for African pharmacies, clinics, and small businesses — customers, products, inventory, POS, expenses, appointments, follow-ups, staff, reports and a live "Today's Business" dashboard, all from one app.

Built with **React Native + Expo (TypeScript)**, runs on **iOS, Android and Web** from a single codebase.

---

## 1. What's included (functional, not a mockup)

- **Authentication** — sign up, sign in, session persistence, demo account, platform admin account.
- **Onboarding wizard** — 3-step business setup (location/currency/hours, operations, preferences).
- **Today's Business Dashboard** — sales, expenses, gross profit, customers served, pending appointments, follow-ups due, low stock, expiring stock, outstanding credit, recent transactions, plus 5 charts (sales/week, sales/month, profit trend, top products, expenses by category).
- **Customers** — full CRUD, purchase history, appointment history, outstanding balance, notes, follow-up scheduling, optional clinic patient fields (blood group, allergies, conditions) hidden from retail users.
- **Products & Services** — CRUD with SKU, category, supplier, cost/selling price, quantity, reorder level, barcode, and pharmacy-only batch number / expiry date / prescription-required flag.
- **Inventory** — stock in/out, adjustment, transfer, damaged, expired transactions; low-stock & expiry alerts (30/90 days); automatic valuation (qty × cost price) and full movement log.
- **POS** — product search, barcode lookup, cart, discounts, 5 payment methods (Cash, M-Pesa, Card, Bank, Credit), receipt generation, automatic inventory deduction, customer balance updates, profit calculation.
- **Expenses** — category, amount, date, supplier, payment method, description, receipt reference; feeds net-profit calculation.
- **Appointments** — week/day calendar view, statuses (Scheduled/Confirmed/Completed/Cancelled/No-show).
- **Follow-ups** — due today / upcoming / history, mark Completed / Rescheduled / Cancelled.
- **Staff** — Owner/Manager/Staff/Accountant/Clinician roles with a visible permission matrix; enforced against subscription seat limits.
- **Reports** — 12 report types (Daily/Weekly/Monthly Sales, Profit, Expenses, Inventory, Low Stock, Expiring, Best-Sellers, Customer Purchases, Outstanding Credit, Staff Performance) with CSV export and Print.
- **Smart Alerts / Notifications** — live low-stock, expiry, outstanding-payment, appointment and follow-up alerts with per-category toggles.
- **Global Search** — customers, products, sales, appointments, staff in one place.
- **Subscriptions** — FREE / STARTER / BUSINESS / PRO tiers with real seat/customer/product limits, usage bars, and an upgrade flow ready to be wired to M-Pesa/card billing.
- **Admin Panel** — cross-tenant view of registered businesses, active/trial subscriptions, estimated revenue, growth chart, support tickets, and system activity log.
- **Demo Mode** — realistic pre-seeded pharmacy business (products, customers, 30 days of sales/expenses, appointments, follow-ups), clearly labeled "DEMO DATA".
- **Africa-first UX** — mobile-first layouts, large tap targets, KES-first currency with 6 more African/international currencies ready, M-Pesa as a first-class payment method, resilient offline-friendly local persistence.

---

## 2. Test accounts

| Purpose | Email | Password |
|---|---|---|
| Business owner (demo pharmacy, full sample data) | `demo@bizflowafrica.com` | `demo1234` |
| Staff (limited permissions) | `brian@jiwezee.co.ke` | `staff1234` |
| Clinician | `grace@jiwezee.co.ke` | `clinician123` |
| **Platform Admin** (cross-business dashboard) | `admin@bizflowafrica.com` | `admin1234` |

You can also tap **"Explore Demo Account"** on the Sign In screen, or register a brand-new free account from the landing page ("Start Free") to go through onboarding yourself.

---

## 3. Setup instructions

```bash
npm install
npx expo start          # local dev (press w for web, or scan QR in Expo Go)

# production build
npx expo export --platform all
```

No backend service, database server, or `.env` file is required to run the app — see the architecture note below.

---

## 4. Environment variables

None are required to run today. The codebase is structured so the following can be added when a real backend is introduced, without touching UI code (only `lib/AuthContext.tsx`, `lib/useCollection.ts` and `lib/useStaff.ts` would change their storage calls):

```
API_BASE_URL=
DATABASE_URL=
JWT_SECRET=
MPESA_CONSUMER_KEY=
MPESA_CONSUMER_SECRET=
MPESA_SHORTCODE=
MPESA_PASSKEY=
SENTRY_DSN=            # optional error monitoring
```

---

## 5. Database schema

The app currently persists data with a relational **shape** inside on-device storage (see architecture note). The tables below map 1:1 to what would become Postgres/MySQL tables in a hosted deployment:

```
Business
 ├─ id (PK), name, type[pharmacy|clinic|retail|salon|restaurant|other], country, currency,
 │  location, openingHours, employeesCount, inventorySize, wantsReminders, wantsExpenseTracking,
 │  subscriptionTier[FREE|STARTER|BUSINESS|PRO], onboardingComplete, isDemo, ownerId (FK->User),
 │  notifyLowStock, notifyExpiry, notifyPayments, notifyAppointments, notifyFollowups, createdAt

User
 ├─ id (PK), fullName, email (unique), phone, passwordHash, role[owner|manager|staff|accountant|
 │  clinician|platform_admin], businessId (FK->Business, nullable for platform_admin), active, createdAt

Customer                          Product                          Category / Supplier
 ├─ id (PK), businessId (FK)       ├─ id (PK), businessId (FK)       ├─ id (PK), businessId (FK), name
 ├─ fullName, phone, email         ├─ name, sku, category, supplier  (+ phone/email on Supplier)
 ├─ gender, dob, address, notes    ├─ costPrice, sellingPrice
 ├─ outstandingBalance             ├─ quantity, reorderLevel
 ├─ followUpDate                   ├─ expiryDate, batchNumber, barcode
 ├─ patient{bloodGroup,allergies,  ├─ prescriptionRequired, isService, active
 │  conditions} (clinic only)      └─ createdAt
 └─ createdAt

InventoryTransaction              Sale                              SaleItem (embedded in Sale.items[])
 ├─ id (PK), businessId (FK)       ├─ id (PK), businessId (FK)       ├─ productId (FK->Product)
 ├─ productId (FK->Product)        ├─ customerId (FK->Customer)      ├─ name, qty, price, cost, subtotal
 ├─ type[stock_in|stock_out|       ├─ staffId (FK->User)
 │  adjustment|transfer|damaged|   ├─ items[SaleItem], subtotal, discount, total, cost, profit
 │  expired|sale]                  ├─ paymentMethod[cash|mpesa|card|bank|credit]
 ├─ quantity (signed delta)        ├─ amountPaid, balance, receiptNo
 ├─ reason, staffName, createdAt   └─ createdAt

Expense                           Appointment                       FollowUp
 ├─ id (PK), businessId (FK)       ├─ id (PK), businessId (FK)       ├─ id (PK), businessId (FK)
 ├─ category, amount, date         ├─ customerId, customerName       ├─ customerId, customerName
 ├─ supplier, paymentMethod        ├─ staffId, staffName             ├─ reason, dueDate
 ├─ description, receiptUri        ├─ date, time, service            ├─ status[pending|completed|
 └─ createdAt                      ├─ status[scheduled|confirmed|    │  rescheduled|cancelled]
                                    │  completed|cancelled|no_show]   └─ createdAt
                                    ├─ notes, createdAt

SubscriptionRecord                 SupportRequest                    AuditLog
 ├─ id (PK), businessId (FK)        ├─ id (PK), businessId (FK)        ├─ id (PK), businessId (FK)
 ├─ tier, status[active|trial|      ├─ subject, message, status,       ├─ userId, userName, action,
 │  cancelled], startedAt           │  businessName, createdAt         │  entity, details, createdAt
 └─ createdAt
```

**Indexes/relationships that matter for scale (documented for the future SQL migration):**
`User.businessId`, `Customer.businessId`, `Product.businessId`, `Sale.businessId + createdAt`, `Expense.businessId + date`, `Appointment.businessId + date`, `FollowUp.businessId + dueDate + status`, `Product.expiryDate`, `Product.quantity + reorderLevel` (low-stock scans), and a unique index on `User.email`.

---

## 6. Architecture note (important)

This environment provides a **mobile/web client only** — there is no backend server or hosted SQL database available to provision here. To deliver a fully working, persistent, testable product within that constraint, BizFlow Africa uses:

- `lib/storage.ts` — a small AsyncStorage-backed key-value layer that stores each entity as a JSON "table" (works on iOS/Android/Web, including offline).
- `lib/useCollection.ts` / `lib/useStaff.ts` — generic CRUD hooks that scope every read/write to the signed-in `business.id`, which is what gives tenant isolation today.
- `lib/AuthContext.tsx` — session, signup/login, role, and business state, persisted locally.

This means: **all CRUD operations are real, all calculations (inventory deduction on sale, profit, valuation, credit balances) are real and persist across app restarts on the same device/browser** — it is not a static mockup. The one thing this architecture cannot do is sync data **between different devices/browsers**, since there is no shared server. Migrating `storage.ts`'s functions to call a real API (e.g. Postgres + a small Node/Express or Supabase backend using the schema above) is the single change needed to make this multi-device, and no screen code would need to change because all screens only talk to the hooks, never to storage directly.

---

## 7. Security implementation & limitations

Implemented:
- Role-based access control (Owner/Manager/Staff/Accountant/Clinician/Platform Admin) with a visible permission matrix.
- Tenant isolation — every query is filtered by `businessId`; users can only ever see their own business's data (or, for the Admin, aggregate non-sensitive statistics).
- Input validation on all forms (email/phone/required fields/numeric amounts).
- Audit log entries recorded for key actions.
- Session persistence with explicit logout.

Known limitation: password hashing (`lib/authUtils.ts`) uses a lightweight client-side hash for this on-device demo — **not** bcrypt/argon2. This is clearly commented in code. In production this logic must move to a server that hashes with bcrypt/argon2 over HTTPS and issues signed sessions/JWTs.

## 8. Other known limitations

- Barcode "scanning" is implemented as a text field matched against each product's barcode (no camera scanner wired in this build).
- Receipt attachments on expenses are a text reference field rather than an actual photo upload (no camera/gallery library included).
- CSV export downloads directly in the browser on Web; on native it opens the OS share sheet with the CSV content (no on-device PDF renderer included).
- Subscription upgrades are simulated (no live M-Pesa/card charge) — the data model and UI flow are ready for that integration.
- Data does not sync across devices/browsers (see Architecture note above).

## 9. Recommended next steps

1. Stand up a backend (Node/Express, or Supabase/Postgres) using the schema in section 5, and swap the internals of `useCollection`/`useStaff`/`AuthContext` to call it — screens don't change.
2. Real password hashing (bcrypt/argon2) + JWT/session cookies server-side.
3. M-Pesa Daraja STK Push integration for both POS payments and subscription billing.
4. Camera-based barcode scanning (`expo-camera` / `expo-barcode-scanner`) and receipt photo capture (`expo-image-picker`).
5. Push notifications (`expo-notifications`) for low stock, follow-ups and appointment reminders.
6. Server-side PDF generation for polished printable reports/receipts.
7. Multi-currency live exchange rates and multi-branch/location support per business.
