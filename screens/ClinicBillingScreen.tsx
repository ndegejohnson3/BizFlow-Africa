import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme, spacing } from '../lib/theme';
import Card from '../components/Card';
import Button from '../components/Button';
import MobileHeader from '../components/MobileHeader';
import { useClinicBilling } from '../lib/useClinicBilling';
import { useClinicHMS } from '../lib/useClinicHMS';
import { useSupabaseCustomers } from '../lib/useSupabaseCustomers';

type BillingSection = 'queue' | 'bill';

const PAYMENT_METHODS = [
  'cash',
  'mpesa',
  'card',
  'bank',
  'credit',
] as const;

export default function ClinicBillingScreen({ navigation }: any) {
  const t = useTheme();

  const {
    bills,
    services,
    createBill,
    addBillItem,
    getBillItems,
    getBillPayments,
    loading,
    recordPayment,
  } = useClinicBilling();

  const customers = useSupabaseCustomers();
  const clinicHMS = useClinicHMS();

  const [section, setSection] = useState<BillingSection>('queue');
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentMethod, setPaymentMethod] =
    useState<(typeof PAYMENT_METHODS)[number]>('cash');
  const [savingPayment, setSavingPayment] = useState(false);

  const selectedBill = useMemo(
    () => bills.find((bill) => bill.id === selectedBillId) ?? null,
    [bills, selectedBillId],
  );

  const selectedItems = selectedBill
    ? getBillItems(selectedBill.id)
    : [];

  const selectedPayments = selectedBill
    ? getBillPayments(selectedBill.id)
    : [];

  const calculatedTotal = selectedItems.reduce(
    (sum, item) => sum + item.amount,
    0,
  );

  const calculatedPaid = selectedPayments.reduce(
    (sum, payment) => sum + payment.amount,
    0,
  );

  const total =
    selectedBill?.total || calculatedTotal;

  const paid =
    selectedBill?.amountPaid || calculatedPaid;

  const enteredPayment = Number(amountPaid) || 0;

  const balance = Math.max(total - paid, 0);

  const createVisitBill = async (visit: (typeof clinicHMS.visits)[number]) => {
    try {
      const existingBill = bills.find(
        (bill) => bill.visitId === visit.id,
      );

      if (existingBill) {
        openBill(existingBill.id);
        return;
      }

      const consultationService = services.find(
        (service) =>
          service.category === 'consultation' &&
          service.active,
      );

      if (!consultationService) {
        alert(
          'No active Consultation service is configured. Please add one in Billing Configuration.',
        );
        return;
      }

      const bill = await createBill({
        patientId: visit.patientId,
        visitId: visit.id,
      });

      await addBillItem({
        billId: bill.id,
        serviceId: consultationService.id,
        description: consultationService.name,
        category: consultationService.category,
        quantity: 1,
        unitPrice: consultationService.price,
      });

      alert(
        `Bill ${bill.billNumber} created successfully.`,
      );

      openBill(bill.id);
    } catch (error: any) {
      alert(error?.message ?? 'Unable to create bill.');
    }
  };
  const openBill = (billId: string) => {
    setSelectedBillId(billId);
    setAmountPaid('');
    setPaymentMethod('cash');
    setSection('bill');
  };

  const completePayment = async () => {
    if (!selectedBill) return;

    if (enteredPayment <= 0) {
      alert('Enter an amount paid before completing payment.');
      return;
    }

    if (enteredPayment > balance) {
      alert('Amount paid cannot exceed the outstanding balance.');
      return;
    }

    try {
      setSavingPayment(true);

      await recordPayment({
        billId: selectedBill.id,
        amount: enteredPayment,
        paymentMethod,
      });

      setAmountPaid('');

      alert(
        enteredPayment === balance
          ? 'Payment recorded successfully.'
          : `Partial payment recorded. Remaining balance: KSh ${(
              balance - enteredPayment
            ).toLocaleString()}.`,
      );
    } catch (error: any) {
      alert(error?.message ?? 'Unable to record payment.');
    } finally {
      setSavingPayment(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <MobileHeader title="Clinic Billing" />

      <ScrollView
        contentContainerStyle={{
          padding: spacing.lg,
          paddingBottom: spacing.xxl,
        }}
      >
        {section === 'queue' && (
          <>
            <View style={{ marginBottom: spacing.lg }}>
              <Text
                style={{
                  fontSize: 22,
                  fontWeight: '800',
                  color: t.text,
                }}
              >
                Billing Queue
              </Text>

              <Text style={{ color: t.textMuted, marginTop: 4 }}>
                Review patient charges and collect payment.
              </Text>
            </View>

            {loading && (
              <Card>
                <Text style={{ color: t.textMuted }}>
                  Loading billing records...
                </Text>
              </Card>
            )}

            {!loading &&
              clinicHMS.visits.filter(
                (visit) =>
                  visit.status === 'open' &&
                  !bills.some((bill) => bill.visitId === visit.id),
              ).length > 0 && (
                <View style={{ marginBottom: spacing.lg }}>
                  <Text
                    style={{
                      color: t.text,
                      fontSize: 18,
                      fontWeight: '800',
                      marginBottom: spacing.sm,
                    }}
                  >
                    Unbilled Visits
                  </Text>

                  {clinicHMS.visits
                    .filter(
                      (visit) =>
                        visit.status === 'open' &&
                        !bills.some(
                          (bill) => bill.visitId === visit.id,
                        ),
                    )
                    .map((visit) => {
                      const patient = customers.items.find(
                        (customer) => customer.id === visit.patientId,
                      );

                      return (
                        <Card key={visit.id}>
                          <View
                            style={{
                              flexDirection: 'row',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                            }}
                          >
                            <View style={{ flex: 1 }}>
                              <Text
                                style={{
                                  color: t.text,
                                  fontWeight: '800',
                                }}
                              >
                                {patient?.fullName ?? 'Unknown patient'}
                              </Text>

                              <Text
                                style={{
                                  color: t.textMuted,
                                  marginTop: 4,
                                }}
                              >
                                Visit #{visit.queueNumber ?? '—'}
                                {visit.chiefComplaint
                                  ? ` • ${visit.chiefComplaint}`
                                  : ''}
                              </Text>
                            </View>

                            <Button
                              title="Create Bill"
                              onPress={() => createVisitBill(visit)}
                            />
                          </View>
                        </Card>
                      );
                    })}
                </View>
              )}
            {!loading && bills.length === 0 && (
              <Card>
                <View
                  style={{
                    alignItems: 'center',
                    paddingVertical: spacing.lg,
                  }}
                >
                  <Ionicons
                    name="receipt-outline"
                    size={38}
                    color={t.textMuted}
                  />

                  <Text
                    style={{
                      color: t.text,
                      fontWeight: '800',
                      fontSize: 16,
                      marginTop: spacing.md,
                    }}
                  >
                    No bills yet
                  </Text>

                  <Text
                    style={{
                      color: t.textMuted,
                      textAlign: 'center',
                      marginTop: 5,
                    }}
                  >
                    Bills created for clinic visits will appear here.
                  </Text>
                </View>
              </Card>
            )}

            {bills.map((bill) => {
              const patient = customers.items.find(
                (customer) => customer.id === bill.patientId,
              );

              const items = getBillItems(bill.id);

              const billTotal =
                bill.total ||
                items.reduce(
                  (sum, item) => sum + item.amount,
                  0,
                );

              return (
                <Card
                  key={bill.id}
                  style={{ marginBottom: spacing.md }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                    }}
                  >
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 22,
                        backgroundColor: t.purple + '18',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: spacing.md,
                      }}
                    >
                      <Ionicons
                        name="person-outline"
                        size={22}
                        color={t.purple}
                      />
                    </View>

                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          color: t.text,
                          fontWeight: '800',
                          fontSize: 15,
                        }}
                      >
                        {patient?.fullName ?? 'Unknown Patient'}
                      </Text>

                      <Text
                        style={{
                          color: t.textMuted,
                          fontSize: 12,
                          marginTop: 3,
                        }}
                      >
                        {bill.billNumber}
                      </Text>
                    </View>

                    <Text
                      style={{
                        color: t.text,
                        fontWeight: '800',
                      }}
                    >
                      KSh {billTotal.toLocaleString()}
                    </Text>
                  </View>

                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: spacing.md,
                    }}
                  >
                    <Text
                      style={{
                        color:
                          bill.status === 'paid'
                            ? t.success
                            : t.accent,
                        fontWeight: '700',
                        fontSize: 12,
                      }}
                    >
                      {bill.status.replace('_', ' ').toUpperCase()}
                    </Text>

                    <Pressable
                      onPress={() => openBill(bill.id)}
                      style={{
                        paddingHorizontal: spacing.md,
                        paddingVertical: 9,
                        borderRadius: 8,
                        backgroundColor: t.info,
                      }}
                    >
                      <Text
                        style={{
                          color: '#fff',
                          fontWeight: '800',
                          fontSize: 12,
                        }}
                      >
                        OPEN BILL
                      </Text>
                    </Pressable>
                  </View>
                </Card>
              );
            })}
          </>
        )}

        {section === 'bill' && selectedBill && (
          <>
            <Pressable
              onPress={() => setSection('queue')}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                marginBottom: spacing.md,
              }}
            >
              <Ionicons
                name="arrow-back"
                size={20}
                color={t.info}
              />

              <Text
                style={{
                  color: t.info,
                  fontWeight: '700',
                  marginLeft: 6,
                }}
              >
                Billing Queue
              </Text>
            </Pressable>

            <Text
              style={{
                fontSize: 22,
                fontWeight: '800',
                color: t.text,
              }}
            >
              Patient Bill
            </Text>

            <Text
              style={{
                color: t.textMuted,
                marginTop: 4,
                marginBottom: spacing.lg,
              }}
            >
              {customers.items.find(
                (customer) =>
                  customer.id === selectedBill.patientId,
              )?.fullName ?? 'Unknown Patient'}{' '}
              • {selectedBill.billNumber}
            </Text>

            <Card>
              {selectedItems.map((item) => (
                <View
                  key={item.id}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    paddingVertical: 10,
                    borderBottomWidth: 1,
                    borderBottomColor: t.border,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        color: t.text,
                        fontWeight: '700',
                      }}
                    >
                      {item.description}
                    </Text>

                    <Text
                      style={{
                        color: t.textMuted,
                        fontSize: 11,
                        marginTop: 2,
                      }}
                    >
                      {item.category} • Qty {item.quantity}
                    </Text>
                  </View>

                  <Text
                    style={{
                      color: t.text,
                      fontWeight: '700',
                    }}
                  >
                    KSh {item.amount.toLocaleString()}
                  </Text>
                </View>
              ))}

              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  marginTop: spacing.md,
                }}
              >
                <Text
                  style={{
                    color: t.text,
                    fontWeight: '800',
                    fontSize: 16,
                  }}
                >
                  Total
                </Text>

                <Text
                  style={{
                    color: t.text,
                    fontWeight: '800',
                    fontSize: 16,
                  }}
                >
                  KSh {total.toLocaleString()}
                </Text>
              </View>

              <View style={{ marginTop: spacing.lg }}>
                <Text
                  style={{
                    color: t.text,
                    fontWeight: '700',
                    marginBottom: 7,
                  }}
                >
                  Amount Paid
                </Text>

                <TextInput
                  value={amountPaid}
                  onChangeText={setAmountPaid}
                  keyboardType="numeric"
                  placeholder="Enter amount"
                  placeholderTextColor={t.textFaint}
                  style={{
                    borderWidth: 1,
                    borderColor: t.border,
                    borderRadius: 8,
                    paddingHorizontal: 12,
                    paddingVertical: 11,
                    color: t.text,
                    backgroundColor: t.card,
                  }}
                />
              </View>

              <View style={{ marginTop: spacing.md }}>
                <Text
                  style={{
                    color: t.text,
                    fontWeight: '700',
                    marginBottom: 8,
                  }}
                >
                  Payment Method
                </Text>

                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  {PAYMENT_METHODS.map((method) => (
                    <Pressable
                      key={method}
                      onPress={() => setPaymentMethod(method)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        borderRadius: 8,
                        borderWidth: 1,
                        borderColor:
                          paymentMethod === method
                            ? t.info
                            : t.border,
                        backgroundColor:
                          paymentMethod === method
                            ? t.info + '15'
                            : t.card,
                      }}
                    >
                      <Text
                        style={{
                          color:
                            paymentMethod === method
                              ? t.info
                              : t.textMuted,
                          fontWeight: '700',
                          fontSize: 12,
                        }}
                      >
                        {method.toUpperCase()}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View
                style={{
                  marginTop: spacing.lg,
                  paddingTop: spacing.md,
                  borderTopWidth: 1,
                  borderTopColor: t.border,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                  }}
                >
                  <Text style={{ color: t.textMuted }}>
                    Paid
                  </Text>

                  <Text
                    style={{
                      color: t.text,
                      fontWeight: '700',
                    }}
                  >
                    KSh {paid.toLocaleString()}
                  </Text>
                </View>

                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    marginTop: 7,
                  }}
                >
                  <Text style={{ color: t.textMuted }}>
                    Balance
                  </Text>

                  <Text
                    style={{
                      color:
                        balance > 0 ? t.accent : t.success,
                      fontWeight: '800',
                    }}
                  >
                    KSh {balance.toLocaleString()}
                  </Text>
                </View>
              </View>

              <View style={{ marginTop: spacing.lg }}>
                <Button
                  title={
                    savingPayment
                      ? 'Recording Payment...'
                      : 'Complete Payment'
                  }
                  onPress={() => {
                    void completePayment();
                  }}
                  icon="checkmark-circle-outline"
                />
              </View>
            </Card>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}






