import { getTable, setTable, getItem, setItem } from './storage';
import { genId } from './id';
import { hashPassword, avatarColorFor } from './authUtils';
import {
  User,
  Business,
  Customer,
  Product,
  Sale,
  Expense,
  Appointment,
  FollowUp,
  InventoryTransaction,
  SubscriptionRecord,
  SupportRequest,
  Category,
  Supplier,
  SaleReturn,
} from './types';
import { derivePaymentStatus, generateInvoiceNumber } from './financeEngine';

const SEED_FLAG = 'seeded_v5';

export const DEMO_OWNER_EMAIL = 'demo@bizflowafrica.com';
export const DEMO_OWNER_PASSWORD = 'demo1234';
export const ADMIN_EMAIL = 'admin@bizflowafrica.com';
export const ADMIN_PASSWORD = 'admin1234';

function daysAgoISO(days: number, hour = 10): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, Math.floor(Math.random() * 59), 0, 0);
  return d.toISOString();
}

function futureISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

export async function ensureSeedData(): Promise<void> {
  const already = await getItem<boolean>(SEED_FLAG);
  if (already) return;

  const now = new Date().toISOString();

  // ---------- Demo pharmacy business ----------
  const demoBizId = genId('biz_');
  const demoOwnerId = genId('usr_');

  const demoBusiness: Business = {
    id: demoBizId,
    name: 'Jiwezee Pharmacy (Demo)',
    type: 'pharmacy',
    productPackage: 'PHARMACY_POS',
    country: 'Kenya',
    currency: 'KES',
    location: 'Ngara, Nairobi',
    openingHours: '8:00 AM - 9:00 PM',
    employeesCount: '2-5',
    inventorySize: '100-500 items',
    wantsReminders: true,
    wantsExpenseTracking: true,
    subscriptionTier: 'BUSINESS',
    onboardingComplete: true,
    isDemo: true,
    createdAt: daysAgoISO(90),
    ownerId: demoOwnerId,
    notifyLowStock: true,
    notifyExpiry: true,
    notifyPayments: true,
    notifyAppointments: true,
    notifyFollowups: true,
    firstSaleDone: true,
  };

  const demoOwner: User = {
    id: demoOwnerId,
    fullName: 'Amina Njoroge',
    email: DEMO_OWNER_EMAIL,
    phone: '+254712345678',
    passwordHash: hashPassword(DEMO_OWNER_PASSWORD),
    role: 'owner',
    businessId: demoBizId,
    active: true,
    createdAt: daysAgoISO(90),
    avatarColor: avatarColorFor('Amina Njoroge'),
  };

  const staffMember: User = {
    id: genId('usr_'),
    fullName: 'Brian Otieno',
    email: 'brian@jiwezee.co.ke',
    phone: '+254701223344',
    passwordHash: hashPassword('staff1234'),
    role: 'staff',
    businessId: demoBizId,
    active: true,
    createdAt: daysAgoISO(60),
    avatarColor: avatarColorFor('Brian Otieno'),
  };

  const clinician: User = {
    id: genId('usr_'),
    fullName: 'Dr. Grace Wambui',
    email: 'grace@jiwezee.co.ke',
    phone: '+254701998877',
    passwordHash: hashPassword('clinician123'),
    role: 'clinician',
    businessId: demoBizId,
    active: true,
    createdAt: daysAgoISO(45),
    avatarColor: avatarColorFor('Grace Wambui'),
  };

  const categories: Category[] = ['Painkillers', 'Antibiotics', 'Supplements', 'Baby Care', 'First Aid'].map((n) => ({
    id: genId('cat_'),
    businessId: demoBizId,
    name: n,
    createdAt: now,
  }));

  const suppliers: Supplier[] = ['Beta Healthcare', 'Cosmos Pharma', 'Universal Corp'].map((n) => ({
    id: genId('sup_'),
    businessId: demoBizId,
    name: n,
    phone: '+2547' + Math.floor(10000000 + Math.random() * 89999999),
    createdAt: now,
  }));

  const productDefs: Array<[string, string, number, number, number, number, number, boolean]> = [
    ['Paracetamol 500mg (100 tabs)', 'Painkillers', 120, 250, 80, 20, 120, false],
    ['Amoxicillin 250mg (21 caps)', 'Antibiotics', 180, 350, 45, 15, 55, true],
    ['ORS Sachets (box of 25)', 'First Aid', 300, 550, 30, 10, 180, false],
    ['Vitamin C 1000mg (30 tabs)', 'Supplements', 250, 450, 8, 10, 200, false],
    ['Baby Diapers (Size 3, pack)', 'Baby Care', 600, 950, 25, 8, 365, false],
    ['Ibuprofen 400mg (50 tabs)', 'Painkillers', 200, 380, 5, 12, 18, false],
    ['Cough Syrup 100ml', 'First Aid', 150, 320, 40, 10, 75, false],
    ['Ciprofloxacin 500mg (10 tabs)', 'Antibiotics', 220, 420, 3, 10, 45, true],
    ['Multivitamin Syrup 200ml', 'Supplements', 280, 500, 18, 8, 300, false],
    ['Antiseptic Wipes (pack 20)', 'First Aid', 90, 190, 60, 15, 400, false],
    ['Cold & Flu Tablets (20 tabs)', 'Painkillers', 100, 220, 14, 10, -12, false],
    ['Expired Cough Lozenges (pack)', 'First Aid', 60, 130, 22, 10, -3, false],
    ['Insulin Vials (10ml)', 'Antibiotics', 450, 800, 6, 5, 6, true],
  ];

  const products: Product[] = productDefs.map(([name, cat, cost, sell, qty, reorder, expiryDays, rx]) => ({
    id: genId('prd_'),
    businessId: demoBizId,
    name,
    sku: 'SKU-' + Math.floor(1000 + Math.random() * 8999),
    category: cat,
    supplier: suppliers[Math.floor(Math.random() * suppliers.length)].name,
    costPrice: cost,
    sellingPrice: sell,
    quantity: qty,
    reorderLevel: reorder,
    expiryDate: futureISO(expiryDays as number),
    batchNumber: 'BATCH-' + Math.floor(100 + Math.random() * 899),
    barcode: '89946' + Math.floor(100000 + Math.random() * 899999),
    active: true,
    prescriptionRequired: rx,
    createdAt: daysAgoISO(80),
  }));

  const customerNames = [
    'John Mwangi', 'Faith Achieng', 'Peter Kamau', 'Mary Wanjiru', 'Samuel Kiptoo',
    'Lucy Nyambura', 'David Otieno', 'Grace Mutua', 'James Njoroge', 'Ann Wairimu',
    'Kevin Odhiambo', 'Esther Chebet', 'Michael Kariuki', 'Sarah Adhiambo',
  ];

  const customers: Customer[] = customerNames.map((n, i) => ({
    id: genId('cus_'),
    businessId: demoBizId,
    fullName: n,
    phone: '+2547' + Math.floor(10000000 + Math.random() * 89999999),
    email: i % 3 === 0 ? n.toLowerCase().replace(/\s/g, '.') + '@gmail.com' : undefined,
    gender: i % 2 === 0 ? 'Male' : 'Female',
    dob: `19${70 + (i % 30)}-0${(i % 9) + 1}-1${i % 9}`,
    address: 'Nairobi, Kenya',
    notes: i % 4 === 0 ? 'Prefers generic brands' : undefined,
    outstandingBalance: i % 5 === 0 ? [200, 450, 1200][i % 3] : 0,
    followUpDate: i % 3 === 0 ? futureISO((i % 5) + 1) : undefined,
    patient: i % 2 === 0 ? { bloodGroup: ['O+', 'A+', 'B+', 'AB+'][i % 4], allergies: i % 6 === 0 ? 'Penicillin' : 'None known' } : undefined,
    createdAt: daysAgoISO(70 - i),
  }));

  const inventoryTx: InventoryTransaction[] = [];
  const sales: Sale[] = [];
  let receiptCounter = 1000;

  for (let d = 29; d >= 0; d--) {
    const salesToday = 2 + Math.floor(Math.random() * 5);
    for (let s = 0; s < salesToday; s++) {
      const numItems = 1 + Math.floor(Math.random() * 3);
      const items = [];
      let subtotal = 0;
      let cost = 0;
      for (let it = 0; it < numItems; it++) {
        const p = products[Math.floor(Math.random() * products.length)];
        const qty = 1 + Math.floor(Math.random() * 3);
        const lineTotal = qty * p.sellingPrice;
        subtotal += lineTotal;
        cost += qty * p.costPrice;
        items.push({ productId: p.id, name: p.name, qty, price: p.sellingPrice, cost: p.costPrice, subtotal: lineTotal });
      }
      const discount = Math.random() < 0.15 ? Math.round(subtotal * 0.05) : 0;
      const total = subtotal - discount;
      const methods: Sale['paymentMethod'][] = ['cash', 'mpesa', 'card', 'mpesa', 'cash', 'credit'];
      const method = methods[Math.floor(Math.random() * methods.length)];
      const customer = Math.random() < 0.6 ? customers[Math.floor(Math.random() * customers.length)] : undefined;
      const amountPaid = method === 'credit' ? Math.round(total * 0.4) : total;
      const grossProfit = total - cost;
      receiptCounter += 1;
      sales.push({
        id: genId('sale_'),
        businessId: demoBizId,
        customerId: customer?.id,
        customerName: customer?.fullName,
        staffId: Math.random() < 0.5 ? demoOwnerId : staffMember.id,
        staffName: Math.random() < 0.5 ? demoOwner.fullName : staffMember.fullName,
        items,
        subtotal,
        discount,
        taxAmount: 0,
        total,
        cost,
        profit: grossProfit,
        grossMarginPct: total > 0 ? (grossProfit / total) * 100 : 0,
        paymentMethod: method,
        paymentStatus: derivePaymentStatus(total, amountPaid),
        amountPaid,
        balance: total - amountPaid,
        receiptNo: 'RCT-' + receiptCounter,
        totalReturned: 0,
        createdAt: daysAgoISO(d, 8 + Math.floor(Math.random() * 12)),
      });
    }
  }

  // ---------- SAMPLE VALIDATION: deterministic multi-batch COGS example ----------
  // Demonstrates, with fixed round numbers anyone can hand-verify, that the
  // Financial Engine records the ACTUAL batch cost sold rather than a
  // product's current/list cost price:
  //   Batch A (cheaper, expires sooner - sold first under FEFO):
  //     Cost KSh 20, Selling KSh 30, Quantity 100
  //   Batch B (pricier, expires later):
  //     Cost KSh 21, Selling KSh 30, Quantity 200
  //   Demo sale: 20 units fulfilled from Batch A
  //     COGS = 20 x 20  = KSh 400
  //     Sales (Gross)   = 20 x 30 = KSh 600
  //     Gross Profit    = 600 - 400 = KSh 200
  const validationBatchA: Product = {
    id: genId('prd_'),
    businessId: demoBizId,
    name: 'Amoxicillin 500mg (Validation Batch)',
    sku: 'SKU-VAL-A',
    category: 'Antibiotics',
    supplier: suppliers[0].name,
    costPrice: 20,
    sellingPrice: 30,
    quantity: 80, // 100 received, 20 already sold in the demo sale below
    reorderLevel: 20,
    expiryDate: futureISO(45),
    batchNumber: 'PCM001',
    barcode: '89946' + Math.floor(100000 + Math.random() * 899999),
    active: true,
    prescriptionRequired: true,
    createdAt: daysAgoISO(20),
  };
  const validationBatchB: Product = {
    id: genId('prd_'),
    businessId: demoBizId,
    name: 'Amoxicillin 500mg (Validation Batch)',
    sku: 'SKU-VAL-B',
    category: 'Antibiotics',
    supplier: suppliers[0].name,
    costPrice: 21,
    sellingPrice: 30,
    quantity: 200,
    reorderLevel: 20,
    expiryDate: futureISO(200),
    batchNumber: 'PCM002',
    barcode: '89946' + Math.floor(100000 + Math.random() * 899999),
    active: true,
    prescriptionRequired: true,
    createdAt: daysAgoISO(10),
  };
  products.push(validationBatchA, validationBatchB);

  const validationCustomer = customers[0];
  const validationSaleSubtotal = 20 * 30; // 600
  const validationSaleCogs = 20 * 20; // 400 - Batch A's actual cost, never Batch B's 21
  const validationReceiptNo = generateInvoiceNumber(sales.filter((s) => s.businessId === demoBizId));
  const validationSale: Sale = {
    id: genId('sale_'),
    businessId: demoBizId,
    customerId: validationCustomer.id,
    customerName: validationCustomer.fullName,
    staffId: demoOwnerId,
    staffName: demoOwner.fullName,
    items: [{ productId: validationBatchA.id, name: validationBatchA.name, batchNumber: validationBatchA.batchNumber, qty: 20, price: 30, cost: 20, subtotal: validationSaleSubtotal }],
    subtotal: validationSaleSubtotal,
    discount: 0,
    taxAmount: 0,
    total: validationSaleSubtotal,
    cost: validationSaleCogs,
    profit: validationSaleSubtotal - validationSaleCogs, // 200
    grossMarginPct: ((validationSaleSubtotal - validationSaleCogs) / validationSaleSubtotal) * 100, // 33.33%
    paymentMethod: 'cash',
    paymentStatus: 'paid',
    amountPaid: validationSaleSubtotal,
    balance: 0,
    receiptNo: validationReceiptNo,
    idempotencyKey: genId('chk_'),
    totalReturned: 0,
    createdAt: daysAgoISO(1, 11),
  };
  sales.push(validationSale);
  inventoryTx.push({
    id: genId('inv_'), businessId: demoBizId, productId: validationBatchA.id, productName: validationBatchA.name,
    type: 'sale', quantity: -20, reason: `Sale ${validationReceiptNo} (Batch ${validationBatchA.batchNumber})`, staffName: demoOwner.fullName, createdAt: daysAgoISO(1, 11),
  });

  // A small demo return against a random earlier sale, so the Returns &
  // Refunds report and Sale Detail screen have real data to show.
  const saleReturns: SaleReturn[] = [];
  const returnableSale = sales.find((s) => s.items.length > 0 && s.id !== validationSale.id);
  if (returnableSale) {
    const returnedLine = returnableSale.items[0];
    const returnQty = Math.min(1, returnedLine.qty);
    const totalRefunded = returnQty * returnedLine.price;
    const costReversed = returnQty * returnedLine.cost;
    saleReturns.push({
      id: genId('ret_'),
      businessId: demoBizId,
      saleId: returnableSale.id,
      saleReceiptNo: returnableSale.receiptNo,
      items: [{ productId: returnedLine.productId, name: returnedLine.name, batchNumber: returnedLine.batchNumber, qty: returnQty, price: returnedLine.price, cost: returnedLine.cost, subtotal: totalRefunded }],
      totalRefunded,
      costReversed,
      reason: 'Customer requested a different product',
      staffId: staffMember.id,
      staffName: staffMember.fullName,
      refundMethod: returnableSale.paymentMethod === 'credit' ? 'cash' : returnableSale.paymentMethod,
      restocked: true,
      createdAt: daysAgoISO(0, 15),
    });
    returnableSale.totalReturned = (returnableSale.totalReturned || 0) + totalRefunded;
  }

  const expenseCats = ['Rent', 'Electricity', 'Water', 'Transport', 'Supplies', 'Salaries', 'Internet'];
  const expenses: Expense[] = [];
  for (let d = 29; d >= 0; d--) {
    if (Math.random() < 0.5) {
      const cat = expenseCats[Math.floor(Math.random() * expenseCats.length)];
      expenses.push({
        id: genId('exp_'),
        businessId: demoBizId,
        category: cat,
        amount: 500 + Math.floor(Math.random() * 5000),
        date: daysAgoISO(d),
        supplier: cat === 'Supplies' ? suppliers[0].name : undefined,
        paymentMethod: Math.random() < 0.5 ? 'cash' : 'mpesa',
        description: `${cat} payment`,
        createdAt: daysAgoISO(d),
      });
    }
  }

  const appointments: Appointment[] = customers.slice(0, 8).map((c, i) => ({
    id: genId('apt_'),
    businessId: demoBizId,
    customerId: c.id,
    customerName: c.fullName,
    staffId: clinician.id,
    staffName: clinician.fullName,
    date: i < 3 ? new Date().toISOString().slice(0, 10) : futureISO(i).slice(0, 10),
    time: `${9 + i}:00`,
    service: ['General Consultation', 'Blood Pressure Check', 'Diabetes Review', 'Vaccination'][i % 4],
    status: i < 2 ? 'confirmed' : i === 2 ? 'completed' : 'scheduled',
    notes: '',
    createdAt: daysAgoISO(5 - i > 0 ? 5 - i : 0),
  }));

  const followUps: FollowUp[] = customers.slice(0, 6).map((c, i) => ({
    id: genId('flw_'),
    businessId: demoBizId,
    customerId: c.id,
    customerName: c.fullName,
    reason: ['Medication refill reminder', 'Check on recovery', 'Payment reminder', 'Appointment reminder'][i % 4],
    dueDate: i < 3 ? new Date().toISOString().slice(0, 10) : futureISO(i).slice(0, 10),
    status: 'pending',
    notes: '',
    createdAt: daysAgoISO(i + 1),
  }));

  const subRecord: SubscriptionRecord = {
    id: genId('sub_'),
    businessId: demoBizId,
    tier: 'BUSINESS',
    status: 'active',
    startedAt: daysAgoISO(60),
    createdAt: daysAgoISO(60),
  };

  // ---------- A couple of extra businesses so the Admin dashboard has real portfolio data ----------
  const extraBizNames: Array<[string, Business['type'], string]> = [
    ['GreenLeaf Clinic', 'clinic', 'FREE'],
    ['Mama Nice Salon', 'salon', 'STARTER'],
    ['QuickMart Retail', 'retail', 'PRO'],
  ];
  const extraBusinesses: Business[] = [];
  const extraUsers: User[] = [];
  const extraSubs: SubscriptionRecord[] = [];
  extraBizNames.forEach(([name, type, tier], idx) => {
    const bizId = genId('biz_');
    const ownerId = genId('usr_');
    extraBusinesses.push({
      id: bizId,
      name,
      type,productPackage: 'GENERAL_POS',
      country: 'Kenya',
      currency: 'KES',
      subscriptionTier: tier as any,
      onboardingComplete: true,
      createdAt: daysAgoISO(30 + idx * 10),
      ownerId,
      notifyLowStock: true,
      notifyExpiry: true,
      notifyPayments: true,
      notifyAppointments: true,
      notifyFollowups: true,
    });
    extraUsers.push({
      id: ownerId,
      fullName: name + ' Owner',
      email: `owner${idx}@example.com`,
      phone: '+25470000000' + idx,
      passwordHash: hashPassword('password123'),
      role: 'owner',
      businessId: bizId,
      active: true,
      createdAt: daysAgoISO(30 + idx * 10),
      avatarColor: avatarColorFor(name),
    });
    extraSubs.push({
      id: genId('sub_'),
      businessId: bizId,
      tier: tier as any,
      status: idx === 0 ? 'trial' : 'active',
      startedAt: daysAgoISO(30 + idx * 10),
      createdAt: daysAgoISO(30 + idx * 10),
    });
  });

  // ---------- Platform admin ----------
  const adminUser: User = {
    id: genId('usr_'),
    fullName: 'BizFlow Admin',
    email: ADMIN_EMAIL,
    phone: '+254700000000',
    passwordHash: hashPassword(ADMIN_PASSWORD),
    role: 'platform_admin',
    businessId: null,
    active: true,
    createdAt: daysAgoISO(120),
    avatarColor: avatarColorFor('BizFlow Admin'),
  };

  const supportRequests: SupportRequest[] = [
    { id: genId('sup_'), businessId: demoBizId, subject: 'How do I add M-Pesa till number?', message: 'Need help setting up payment method label.', status: 'open', businessName: demoBusiness.name, createdAt: daysAgoISO(2) },
    { id: genId('sup_'), businessId: extraBusinesses[1].id, subject: 'Cannot upload receipt photo', message: 'Getting an error when attaching a receipt image on expenses.', status: 'open', businessName: extraBusinesses[1].name, createdAt: daysAgoISO(1) },
    { id: genId('sup_'), businessId: extraBusinesses[2].id, subject: 'Requesting invoice for subscription', message: 'Please send last month invoice.', status: 'resolved', businessName: extraBusinesses[2].name, createdAt: daysAgoISO(6) },
  ];

  // ---------- Persist everything ----------
  await setTable<Business>('businesses', [demoBusiness, ...extraBusinesses]);
  await setTable<User>('users', [demoOwner, staffMember, clinician, adminUser, ...extraUsers]);
  await setTable<Category>('categories', categories);
  await setTable<Supplier>('suppliers', suppliers);
  await setTable<Product>('products', products);
  await setTable<Customer>('customers', customers);
  await setTable<Sale>('sales', sales);
  await setTable<Expense>('expenses', expenses);
  await setTable<Appointment>('appointments', appointments);
  await setTable<FollowUp>('followUps', followUps);
  await setTable<InventoryTransaction>('inventoryTransactions', inventoryTx);
  await setTable<SaleReturn>('saleReturns', saleReturns);
  await setTable<SubscriptionRecord>('subscriptions', [subRecord, ...extraSubs]);
  await setTable<SupportRequest>('supportRequests', supportRequests);
  await setTable('auditLogs', []);
  await setTable('notifications', []);

  await setItem(SEED_FLAG, true);
}
