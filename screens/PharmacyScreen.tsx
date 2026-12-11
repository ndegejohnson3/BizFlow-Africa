import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme, spacing } from '../lib/theme';
import { supabase } from '../utils/supabase';
import { useClinicHMS } from '../lib/useClinicHMS';
import { useSupabaseProducts } from '../lib/useSupabaseProducts';
import { useSupabaseSales } from '../lib/useSupabaseSales';
import { useAuth } from '../lib/AuthContext';
import { PaymentMethod } from '../lib/types';
import Card from '../components/Card';
import MobileHeader from '../components/MobileHeader';

type PharmacySection =
  | 'dashboard'
  | 'dispensing'
  | 'stock'
  | 'patients'
  | 'reports';

const PAYMENT_METHODS: PaymentMethod[] = [
  'cash',
  'mpesa',
  'card',
  'bank',
  'credit',
];

export default function PharmacyScreen() {
  const t = useTheme();
  const { user } = useAuth();
  const { prescriptions, updatePrescription } = useClinicHMS();
  const { items: products } = useSupabaseProducts();
  const { items: sales, add: addSale } = useSupabaseSales();

  const [section, setSection] = useState<PharmacySection>('dashboard');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dispenseQty, setDispenseQty] = useState('');
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('cash');
  const [amountPaid, setAmountPaid] = useState('');
  const [processing, setProcessing] = useState(false);

  const activePrescriptions = useMemo(
    () => prescriptions.filter((item) => item.status === 'active'),
    [prescriptions]
  );

  const completedPrescriptions = useMemo(
    () => prescriptions.filter((item) => item.status === 'completed'),
    [prescriptions]
  );

  const selectedPrescription = activePrescriptions.find(
    (item) => item.id === selectedId
  );

  const matchingProducts = useMemo(() => {
    if (!selectedPrescription) return [];

    const medication = selectedPrescription.medicationName
      .trim()
      .toLowerCase();

    const generic = selectedPrescription.genericName
      ?.trim()
      .toLowerCase();

    return products
      .filter((product) => {
        if (!product.active || product.isService) return false;

        const name = product.name.toLowerCase();
        const productGeneric = product.genericName?.toLowerCase();

        return (
          name.includes(medication) ||
          medication.includes(name) ||
          (!!generic &&
            !!productGeneric &&
            (productGeneric.includes(generic) ||
              generic.includes(productGeneric)))
        );
      })
      .sort((a, b) => {
        const aExpiry = a.expiryDate
          ? new Date(a.expiryDate).getTime()
          : Number.MAX_SAFE_INTEGER;

        const bExpiry = b.expiryDate
          ? new Date(b.expiryDate).getTime()
          : Number.MAX_SAFE_INTEGER;

        return aExpiry - bExpiry;
      });
  }, [products, selectedPrescription]);

  const selectedProduct = matchingProducts[0];

  const today = new Date().toISOString().slice(0, 10);

  const todaysSales = useMemo(
    () =>
      sales.filter(
        (sale) => sale.createdAt.slice(0, 10) === today
      ),
    [sales, today]
  );

  const todaysSalesTotal = todaysSales.reduce(
    (sum, sale) => sum + sale.total,
    0
  );

  const lowStockCount = products.filter(
    (product) =>
      product.active &&
      !product.isService &&
      product.quantity <= product.reorderLevel
  ).length;

  const expiringSoonCount = products.filter((product) => {
    if (!product.active || product.isService || !product.expiryDate) {
      return false;
    }

    const expiry = new Date(product.expiryDate).getTime();
    const now = Date.now();
    const ninetyDays = 90 * 24 * 60 * 60 * 1000;

    return expiry >= now && expiry <= now + ninetyDays;
  }).length;

  const selectPrescription = (id: string) => {
    const prescription = activePrescriptions.find(
      (item) => item.id === id
    );

    setSelectedId(id);
    setDispenseQty(
      prescription?.quantity != null
        ? String(prescription.quantity)
        : ''
    );
    setAmountPaid('');
  };

  const handleDispense = async () => {
    if (!selectedPrescription) return;

    if (!selectedProduct) {
      Alert.alert(
        'No stock',
        'No matching active medicine stock was found.'
      );
      return;
    }

    const quantity = Number(dispenseQty);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      Alert.alert(
        'Quantity required',
        'Enter a valid quantity to dispense.'
      );
      return;
    }

    if (quantity > selectedProduct.quantity) {
      Alert.alert(
        'Insufficient stock',
        `Only ${selectedProduct.quantity} units are currently available.`
      );
      return;
    }

    if (
      selectedPrescription.quantity != null &&
      quantity > selectedPrescription.quantity
    ) {
      Alert.alert(
        'Quantity exceeds prescription',
        `The prescribed quantity is ${selectedPrescription.quantity}.`
      );
      return;
    }

    const price = Number(selectedProduct.sellingPrice || 0);
    const total = price * quantity;
    const paid =
      amountPaid.trim() === ''
        ? total
        : Number(amountPaid);

    if (!Number.isFinite(paid) || paid < 0) {
      Alert.alert(
        'Invalid payment',
        'Enter a valid amount paid.'
      );
      return;
    }

    if (paymentMethod !== 'credit' && paid < total) {
      Alert.alert(
        'Payment incomplete',
        'Amount paid must cover the sale unless Credit is selected.'
      );
      return;
    }

    setProcessing(true);

    try {
      const idempotencyKey = `pharmacy-${selectedPrescription.id}-${Date.now()}`;

      const sale = await addSale({
        customerId: selectedPrescription.patientId,
        customerName: undefined,
        staffId: user?.id,
        staffName: undefined,
        items: [
          {
            productId: selectedProduct.id,
            name: selectedProduct.name,
            batchNumber: selectedProduct.batchNumber,
            qty: quantity,
            price,
            cost: Number(selectedProduct.costPrice || 0),
            subtotal: total,
          },
        ],
        subtotal: total,
        discount: 0,
        taxAmount: 0,
        total,
        cost:
          Number(selectedProduct.costPrice || 0) *
          quantity,
        profit:
          (price - Number(selectedProduct.costPrice || 0)) *
          quantity,
        grossMarginPct:
          total > 0
            ? ((price - Number(selectedProduct.costPrice || 0)) /
                price) *
              100
            : 0,
        paymentMethod,
        paymentStatus:
          paid >= total
            ? 'paid'
            : paid > 0
              ? 'partial'
              : 'unpaid',
        amountPaid: paid,
        balance: Math.max(total - paid, 0),
        receiptNo: '',
        idempotencyKey,
        totalReturned: 0,
      });

      const { error: clinicBillingError } = await supabase.rpc(
        'add_clinic_pharmacy_charge',
        {
          p_visit_id: selectedPrescription.visitId,
          p_sale_id: sale.id,
          p_description: selectedPrescription.medicationName,
          p_quantity: quantity,
          p_unit_price: price,
        },
      );

      if (clinicBillingError) {
        throw clinicBillingError;
      }

      await updatePrescription(selectedPrescription.id, {
        status: 'completed',
      });

      Alert.alert(
        'Dispensing completed',
        `${quantity} × ${selectedProduct.name} has been dispensed.`
      );

      setSelectedId(null);
      setDispenseQty('');
      setAmountPaid('');
      setSection('dispensing');
    } catch (error: any) {
      Alert.alert(
        'Dispensing failed',
        error?.message || 'Unable to complete dispensing.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const SectionButton = ({
    value,
    label,
    icon,
  }: {
    value: PharmacySection;
    label: string;
    icon: React.ComponentProps<typeof Ionicons>['name'];
  }) => (
    <Pressable
      onPress={() => {
        
        setSection(value);
        if (value !== 'dispensing') {
          setSelectedId(null);
        }
      }}
      style={{
        width: '48%',
        marginBottom: spacing.sm,
        padding: spacing.md,
        borderRadius: 12,
        borderWidth: 1,
        borderColor:
          section === value ? t.purple : t.border,
        backgroundColor:
          section === value ? t.purple : t.card,
      }}
    >
      <Ionicons
        name={icon}
        size={24}
        color={section === value ? '#fff' : t.purple}
      />
      <Text
        style={{
          marginTop: spacing.sm,
          fontWeight: '800',
          color: section === value ? '#fff' : t.text,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );

  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: t.bg,
      }}
    >
      <MobileHeader title="Pharmacy" />

      <ScrollView
        contentContainerStyle={{
          padding: spacing.lg,
          paddingBottom: spacing.xxl,
        }}
      >
        <Card
          style={{
            padding: spacing.lg,
            marginBottom: spacing.md,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <Ionicons
              name="medkit-outline"
              size={34}
              color={t.purple}
            />
            <View
              style={{
                marginLeft: spacing.md,
                flex: 1,
              }}
            >
              <Text
                style={{
                  fontSize: 25,
                  fontWeight: '800',
                  color: t.text,
                }}
              >
                Pharmacy
              </Text>
              <Text
                style={{
                  color: t.textMuted,
                  marginTop: spacing.xs,
                }}
              >
                Dispensing, sales, stock and pharmacy operations.
              </Text>
            </View>
          </View>
        </Card>

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
          }}
        >
          <Card
            style={{
              width: '48%',
              padding: spacing.md,
              marginBottom: spacing.sm,
            }}
          >
            <Text
              style={{
                fontSize: 27,
                fontWeight: '800',
                color: t.text,
              }}
            >
              {activePrescriptions.length}
            </Text>
            <Text style={{ color: t.textMuted }}>
              Pending prescriptions
            </Text>
          </Card>

          <Card
            style={{
              width: '48%',
              padding: spacing.md,
              marginBottom: spacing.sm,
            }}
          >
            <Text
              style={{
                fontSize: 27,
                fontWeight: '800',
                color: t.text,
              }}
            >
              {todaysSales.length}
            </Text>
            <Text style={{ color: t.textMuted }}>
              Today's sales
            </Text>
          </Card>

          <Card
            style={{
              width: '48%',
              padding: spacing.md,
            }}
          >
            <Text
              style={{
                fontSize: 22,
                fontWeight: '800',
                color: t.text,
              }}
            >
              KSh {todaysSalesTotal.toLocaleString()}
            </Text>
            <Text style={{ color: t.textMuted }}>
              Today's pharmacy sales
            </Text>
          </Card>

          <Card
            style={{
              width: '48%',
              padding: spacing.md,
            }}
          >
            <Text
              style={{
                fontSize: 27,
                fontWeight: '800',
                color: t.text,
              }}
            >
              {lowStockCount}
            </Text>
            <Text style={{ color: t.textMuted }}>
              Low stock
            </Text>
          </Card>
        </View>

        <Card
          style={{
            padding: spacing.md,
            marginTop: spacing.md,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
            }}
          >
            <SectionButton
              value="dashboard"
              label="Dashboard"
              icon="grid-outline"
            />
            <SectionButton
              value="dispensing"
              label="Dispensing"
              icon="medkit-outline"
            />
            <SectionButton
              value="stock"
              label="Stock"
              icon="cube-outline"
            />
            <SectionButton
              value="patients"
              label="Patients"
              icon="people-outline"
            />
            <SectionButton
              value="reports"
              label="Reports"
              icon="bar-chart-outline"
            />
          </View>
        </Card>

        {section === 'dashboard' && (
          <>
            <Card
              style={{
                padding: spacing.lg,
                marginTop: spacing.md,
              }}
            >
              <Text
                style={{
                  fontSize: 20,
                  fontWeight: '800',
                  color: t.text,
                }}
              >
                Pharmacy alerts
              </Text>

              <View style={{ marginTop: spacing.md }}>
                <Text style={{ color: t.text }}>
                  • {activePrescriptions.length} prescription(s) awaiting dispensing
                </Text>
                <Text
                  style={{
                    color: t.text,
                    marginTop: spacing.sm,
                  }}
                >
                  • {lowStockCount} product(s) at or below reorder level
                </Text>
                <Text
                  style={{
                    color: t.text,
                    marginTop: spacing.sm,
                  }}
                >
                  • {expiringSoonCount} product(s) expiring within 90 days
                </Text>
              </View>
            </Card>

            <Pressable
              onPress={() => setSection('dispensing')}
              style={{
                marginTop: spacing.md,
                padding: spacing.lg,
                borderRadius: 12,
                backgroundColor: t.purple,
              }}
            >
              <Text
                style={{
                  color: '#fff',
                  textAlign: 'center',
                  fontSize: 17,
                  fontWeight: '800',
                }}
              >
                Open Dispensing Queue
              </Text>
            </Pressable>
          </>
        )}

        {section === 'dispensing' && !selectedPrescription && (
  <Card
    style={{
      padding: spacing.lg,
      marginTop: spacing.md,
    }}
  >
    <Text
      style={{
        fontSize: 20,
        fontWeight: '800',
        color: t.text,
      }}
    >
      Prescription Dispensing Queue
    </Text>

    <Text
      style={{
        color: t.textMuted,
        marginTop: spacing.xs,
        marginBottom: spacing.md,
      }}
    >
      Select a prescribed medicine to verify stock and dispense.
    </Text>

    {activePrescriptions.length === 0 ? (
      <Text style={{ color: t.textMuted }}>
        No prescriptions are currently waiting for dispensing.
      </Text>
    ) : (
      activePrescriptions.map((prescription, index) => (
        <Pressable
          key={prescription.id}
          onPress={() => selectPrescription(prescription.id)}
          style={{
            borderWidth: 1,
            borderColor: t.border,
            borderRadius: 12,
            padding: spacing.md,
            marginBottom: spacing.sm,
            backgroundColor: t.card,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: t.purple,
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: spacing.md,
              }}
            >
              <Text
                style={{
                  color: '#fff',
                  fontWeight: '800',
                }}
              >
                {index + 1}
              </Text>
            </View>

            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: t.text,
                  fontSize: 17,
                  fontWeight: '800',
                }}
              >
                {prescription.medicationName}
              </Text>

              <Text
                style={{
                  color: t.textMuted,
                  marginTop: spacing.xs,
                }}
              >
                Form: {prescription.dosageForm || '-'}
              </Text>

              <Text
                style={{
                  color: t.textMuted,
                  marginTop: spacing.xs,
                }}
              >
                Dose: {prescription.dose || '-'} •{' '}
                {prescription.frequency || '-'}
              </Text>

              <Text
                style={{
                  color: t.textMuted,
                  marginTop: spacing.xs,
                }}
              >
                Duration: {prescription.duration || '-'} •{' '}
                Quantity: {prescription.quantity ?? '-'}
              </Text>
            </View>

            <View
              style={{
                marginLeft: spacing.sm,
                alignItems: 'center',
              }}
            >
              <Ionicons
                name="chevron-forward"
                size={24}
                color={t.purple}
              />

              <Text
                style={{
                  color: t.purple,
                  fontWeight: '800',
                  fontSize: 12,
                  marginTop: spacing.xs,
                }}
              >
                DISPENSE
              </Text>
            </View>
          </View>
        </Pressable>
      ))
    )}
  </Card>
)}

        {section === 'dispensing' && selectedPrescription && (
          <>
            <Card
              style={{
                padding: spacing.lg,
                marginTop: spacing.md,
              }}
            >
              <Pressable
                onPress={() => setSelectedId(null)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  marginBottom: spacing.md,
                }}
              >
                <Ionicons
                  name="arrow-back"
                  size={23}
                  color={t.text}
                />
                <Text
                  style={{
                    marginLeft: spacing.sm,
                    color: t.text,
                    fontWeight: '700',
                  }}
                >
                  Back to queue
                </Text>
              </Pressable>

              <Text
                style={{
                  fontSize: 22,
                  fontWeight: '800',
                  color: t.text,
                }}
              >
                {selectedPrescription.medicationName}
              </Text>

              <Text
                style={{
                  color: t.textMuted,
                  marginTop: spacing.xs,
                }}
              >
                {selectedPrescription.genericName ||
                  'Generic name not specified'}
              </Text>

              <View style={{ marginTop: spacing.md }}>
                <Text style={{ color: t.text }}>
                  Dose: {selectedPrescription.dose || '-'}
                </Text>
                <Text
                  style={{
                    color: t.text,
                    marginTop: spacing.xs,
                  }}
                >
                  Frequency: {selectedPrescription.frequency || '-'}
                </Text>
                <Text
                  style={{
                    color: t.text,
                    marginTop: spacing.xs,
                  }}
                >
                  Duration: {selectedPrescription.duration || '-'}
                </Text>
                <Text
                  style={{
                    color: t.text,
                    marginTop: spacing.xs,
                  }}
                >
                  Prescribed quantity:{' '}
                  {selectedPrescription.quantity ?? '-'}
                </Text>
                <Text
                  style={{
                    color: t.text,
                    marginTop: spacing.xs,
                  }}
                >
                  Instructions:{' '}
                  {selectedPrescription.instructions || '-'}
                </Text>
              </View>
            </Card>

            <Card
              style={{
                padding: spacing.lg,
                marginTop: spacing.md,
              }}
            >
              <Text
                style={{
                  fontSize: 20,
                  fontWeight: '800',
                  color: t.text,
                }}
              >
                Stock & FEFO
              </Text>

              <Text
                style={{
                  color: t.textMuted,
                  marginTop: spacing.xs,
                  marginBottom: spacing.md,
                }}
              >
                Earlier-expiry stock is shown first.
              </Text>

              {matchingProducts.length === 0 ? (
                <Text style={{ color: t.textMuted }}>
                  No matching active stock was found.
                </Text>
              ) : (
                matchingProducts.map((product, index) => (
                  <View
                    key={product.id}
                    style={{
                      borderWidth: 1,
                      borderColor:
                        index === 0 ? t.purple : t.border,
                      borderRadius: 12,
                      padding: spacing.md,
                      marginBottom: spacing.sm,
                    }}
                  >
                    {index === 0 && (
                      <Text
                        style={{
                          color: t.purple,
                          fontWeight: '800',
                          marginBottom: spacing.xs,
                        }}
                      >
                        FEFO recommended
                      </Text>
                    )}

                    <Text
                      style={{
                        color: t.text,
                        fontSize: 17,
                        fontWeight: '800',
                      }}
                    >
                      {product.name}
                    </Text>

                    <Text
                      style={{
                        color: t.textMuted,
                        marginTop: spacing.xs,
                      }}
                    >
                      {product.genericName || '-'} •{' '}
                      {product.strength || '-'} •{' '}
                      {product.dosageForm || '-'}
                    </Text>

                    <Text
                      style={{
                        color: t.textMuted,
                        marginTop: spacing.xs,
                      }}
                    >
                      Stock: {product.quantity} • Batch:{' '}
                      {product.batchNumber || '-'}
                    </Text>

                    <Text
                      style={{
                        color: t.textMuted,
                        marginTop: spacing.xs,
                      }}
                    >
                      Expiry:{' '}
                      {product.expiryDate || 'Not specified'}
                    </Text>

                    <Text
                      style={{
                        color: t.textMuted,
                        marginTop: spacing.xs,
                      }}
                    >
                      Price: KSh{' '}
                      {Number(
                        product.sellingPrice || 0
                      ).toLocaleString()}
                    </Text>
                  </View>
                ))
              )}
            </Card>

            {selectedProduct && (
              <Card
                style={{
                  padding: spacing.lg,
                  marginTop: spacing.md,
                }}
              >
                <Text
                  style={{
                    fontSize: 20,
                    fontWeight: '800',
                    color: t.text,
                  }}
                >
                  Dispense
                </Text>

                <Text
                  style={{
                    color: t.textMuted,
                    marginTop: spacing.xs,
                  }}
                >
                  Selected batch: {selectedProduct.batchNumber || '-'}
                </Text>

                <Text
                  style={{
                    color: t.textMuted,
                    marginTop: spacing.xs,
                  }}
                >
                  Available: {selectedProduct.quantity}
                </Text>

                <Text
                  style={{
                    color: t.text,
                    fontWeight: '700',
                    marginTop: spacing.md,
                  }}
                >
                  Quantity to dispense
                </Text>

                <TextInput
                  value={dispenseQty}
                  onChangeText={setDispenseQty}
                  keyboardType="numeric"
                  placeholder="Enter quantity"
                  placeholderTextColor={t.textMuted}
                  style={{
                    marginTop: spacing.xs,
                    borderWidth: 1,
                    borderColor: t.border,
                    borderRadius: 10,
                    padding: spacing.md,
                    color: t.text,
                  }}
                />

                <Text
                  style={{
                    color: t.text,
                    fontWeight: '700',
                    marginTop: spacing.md,
                  }}
                >
                  Payment method
                </Text>

                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    marginTop: spacing.sm,
                  }}
                >
                  {PAYMENT_METHODS.map((method) => (
                    <Pressable
                      key={method}
                      onPress={() => setPaymentMethod(method)}
                      style={{
                        borderWidth: 1,
                        borderColor:
                          paymentMethod === method
                            ? t.purple
                            : t.border,
                        backgroundColor:
                          paymentMethod === method
                            ? t.purple
                            : t.card,
                        borderRadius: 10,
                        paddingHorizontal: spacing.md,
                        paddingVertical: spacing.sm,
                        marginRight: spacing.sm,
                        marginBottom: spacing.sm,
                      }}
                    >
                      <Text
                        style={{
                          color:
                            paymentMethod === method
                              ? '#fff'
                              : t.text,
                          fontWeight: '700',
                          textTransform: 'capitalize',
                        }}
                      >
                        {method}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <Text
                  style={{
                    color: t.text,
                    fontWeight: '700',
                    marginTop: spacing.sm,
                  }}
                >
                  Amount paid
                </Text>

                <TextInput
                  value={amountPaid}
                  onChangeText={setAmountPaid}
                  keyboardType="decimal-pad"
                  placeholder="Leave blank to pay in full"
                  placeholderTextColor={t.textMuted}
                  style={{
                    marginTop: spacing.xs,
                    borderWidth: 1,
                    borderColor: t.border,
                    borderRadius: 10,
                    padding: spacing.md,
                    color: t.text,
                  }}
                />

                <Pressable
                  disabled={processing}
                  onPress={handleDispense}
                  style={{
                    marginTop: spacing.lg,
                    padding: spacing.lg,
                    borderRadius: 12,
                    alignItems: 'center',
                    backgroundColor: processing
                      ? t.border
                      : t.purple,
                  }}
                >
                  <Text
                    style={{
                      color: processing
                        ? t.textMuted
                        : '#fff',
                      fontSize: 17,
                      fontWeight: '800',
                    }}
                  >
                    {processing
                      ? 'Processing...'
                      : 'Dispense & Complete Sale'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() =>
                    Alert.alert(
                      'Clarification required',
                      'This prescription should be returned to the clinician for clarification.'
                    )
                  }
                  style={{
                    marginTop: spacing.sm,
                    padding: spacing.md,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: t.border,
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={{
                      color: t.text,
                      fontWeight: '700',
                    }}
                  >
                    Request Clarification
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() =>
                    Alert.alert(
                      'Out of stock',
                      'This prescription has been identified as unavailable. Stock handling will be expanded in the next pharmacy workflow step.'
                    )
                  }
                  style={{
                    marginTop: spacing.sm,
                    padding: spacing.md,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: t.border,
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={{
                      color: t.text,
                      fontWeight: '700',
                    }}
                  >
                    Mark Out of Stock
                  </Text>
                </Pressable>
              </Card>
            )}
          </>
        )}

        {section === 'stock' && (
          <Card
            style={{
              padding: spacing.lg,
              marginTop: spacing.md,
            }}
          >
            <Text
              style={{
                fontSize: 20,
                fontWeight: '800',
                color: t.text,
              }}
            >
              Pharmacy Stock
            </Text>

            <Text
              style={{
                color: t.textMuted,
                marginTop: spacing.xs,
                marginBottom: spacing.md,
              }}
            >
              Existing BizFlow product stock, batches and expiry information.
            </Text>

            {products
              .filter(
                (product) =>
                  product.active && !product.isService
              )
              .slice(0, 50)
              .map((product) => (
                <View
                  key={product.id}
                  style={{
                    borderBottomWidth: 1,
                    borderBottomColor: t.border,
                    paddingVertical: spacing.md,
                  }}
                >
                  <Text
                    style={{
                      color: t.text,
                      fontWeight: '800',
                    }}
                  >
                    {product.name}
                  </Text>
                  <Text
                    style={{
                      color: t.textMuted,
                      marginTop: spacing.xs,
                    }}
                  >
                    Stock: {product.quantity} • Batch:{' '}
                    {product.batchNumber || '-'} • Expiry:{' '}
                    {product.expiryDate || '-'}
                  </Text>
                </View>
              ))}
          </Card>
        )}

        {section === 'patients' && (
          <Card
            style={{
              padding: spacing.lg,
              marginTop: spacing.md,
            }}
          >
            <Text
              style={{
                fontSize: 20,
                fontWeight: '800',
                color: t.text,
              }}
            >
              Patients
            </Text>

            <Text
              style={{
                color: t.textMuted,
                marginTop: spacing.sm,
              }}
            >
              Patient search and full medication-history workflow will connect to the existing Customers module in the next pharmacy step.
            </Text>
          </Card>
        )}

        {section === 'reports' && (
          <Card
            style={{
              padding: spacing.lg,
              marginTop: spacing.md,
            }}
          >
            <Text
              style={{
                fontSize: 20,
                fontWeight: '800',
                color: t.text,
              }}
            >
              Pharmacy Reports
            </Text>

            <Text
              style={{
                color: t.textMuted,
                marginTop: spacing.sm,
              }}
            >
              Today's sales: KSh{' '}
              {todaysSalesTotal.toLocaleString()}
            </Text>

            <Text
              style={{
                color: t.textMuted,
                marginTop: spacing.sm,
              }}
            >
              Completed prescriptions:{' '}
              {completedPrescriptions.length}
            </Text>

            <Text
              style={{
                color: t.textMuted,
                marginTop: spacing.sm,
              }}
            >
              Low-stock products: {lowStockCount}
            </Text>

            <Text
              style={{
                color: t.textMuted,
                marginTop: spacing.sm,
              }}
            >
              Expiring within 90 days:{' '}
              {expiringSoonCount}
            </Text>
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}








