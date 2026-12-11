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
import { useClinicHMS } from '../lib/useClinicHMS';
import { useSupabaseCustomers } from '../lib/useSupabaseCustomers';

type BillingSection = 'queue' | 'bill';

type BillItem = {
  id: string;
  description: string;
  category: 'Consultation' | 'Laboratory' | 'Pharmacy' | 'Other';
  amount: number;
};

type ClinicBill = {
  id: string;
  patientId: string;
  patientName: string;
  visitId: string;
  status: 'Unpaid' | 'Partial' | 'Paid';
  items: BillItem[];
};

const PAYMENT_METHODS = ['cash', 'mpesa', 'card', 'bank', 'credit'];

const CONSULTATION_FEE = 500;

export default function ClinicBillingScreen({ navigation }: any) {
  const t = useTheme();
  const { visits, labRequests, prescriptions, loading } = useClinicHMS();
  const customers = useSupabaseCustomers();

  const [section, setSection] = useState<BillingSection>('queue');
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');

  const bills = useMemo<ClinicBill[]>(() => {
    return visits
      .filter((visit) => visit.status !== 'cancelled')
      .map((visit) => {
        const patient = customers.items.find(
          (customer) => customer.id === visit.patientId,
        );

        const items: BillItem[] = [
          {
            id: `consultation-${visit.id}`,
            description: 'Consultation',
            category: 'Consultation',
            amount: CONSULTATION_FEE,
          },
        ];

        labRequests
          .filter((request) => request.visitId === visit.id)
          .forEach((request) => {
            items.push({
              id: request.id,
              description: request.testName,
              category: 'Laboratory',
              amount: 0,
            });
          });

        return {
          id: visit.id,
          patientId: visit.patientId,
          patientName: patient?.fullName ?? 'Unknown Patient',
          visitId: `Visit #${visit.queueNumber ?? visit.id.slice(0, 6)}`,
          status: 'Unpaid',
          items,
        };
      });
  }, [visits, customers.items, labRequests]);

  const selectedBill = useMemo(
    () => bills.find((bill) => bill.id === selectedBillId) ?? null,
    [bills, selectedBillId],
  );

  const total =
    selectedBill?.items.reduce((sum, item) => sum + item.amount, 0) ?? 0;

  const paid = Number(amountPaid) || 0;
  const balance = Math.max(total - paid, 0);

  const openBill = (billId: string) => {
    setSelectedBillId(billId);
    setAmountPaid('');
    setPaymentMethod('cash');
    setSection('bill');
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
                  Loading clinic visits...
                </Text>
              </Card>
            )}

            {!loading && bills.length === 0 && (
              <Card>
                <View style={{ alignItems: 'center', paddingVertical: spacing.lg }}>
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
                    No bills ready
                  </Text>
                  <Text
                    style={{
                      color: t.textMuted,
                      textAlign: 'center',
                      marginTop: 5,
                    }}
                  >
                    Patient visits will appear here when they enter the clinic workflow.
                  </Text>
                </View>
              </Card>
            )}

            {bills.map((bill) => {
              const billTotal = bill.items.reduce(
                (sum, item) => sum + item.amount,
                0,
              );

              return (
                <Card key={bill.id} style={{ marginBottom: spacing.md }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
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
                        {bill.patientName}
                      </Text>

                      <Text
                        style={{
                          color: t.textMuted,
                          fontSize: 12,
                          marginTop: 3,
                        }}
                      >
                        {bill.visitId} • {bill.items.length} charge
                        {bill.items.length === 1 ? '' : 's'}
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
                          bill.status === 'Paid' ? t.success : t.accent,
                        fontWeight: '700',
                        fontSize: 12,
                      }}
                    >
                      {bill.status}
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
              <Ionicons name="arrow-back" size={20} color={t.info} />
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
              {selectedBill.patientName} • {selectedBill.visitId}
            </Text>

            <Card>
              {selectedBill.items.map((item) => (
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
                      {item.category}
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
                          paymentMethod === method ? t.info : t.border,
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
                  <Text style={{ color: t.textMuted }}>Paid</Text>
                  <Text style={{ color: t.text, fontWeight: '700' }}>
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
                  <Text style={{ color: t.textMuted }}>Balance</Text>
                  <Text
                    style={{
                      color: balance > 0 ? t.accent : t.success,
                      fontWeight: '800',
                    }}
                  >
                    KSh {balance.toLocaleString()}
                  </Text>
                </View>
              </View>

              <View style={{ marginTop: spacing.lg }}>
                <Button
                  title="Complete Payment"
                  onPress={() => {
                    if (paid <= 0) {
                      alert('Enter an amount paid before completing payment.');
                      return;
                    }

                    if (paid > total) {
                      alert('Amount paid cannot exceed the bill total.');
                      return;
                    }

                    alert(
                      paid === total
                        ? 'Payment completed. Receipt will be generated when billing is connected to the database.'
                        : `Partial payment recorded. Balance: KSh ${balance.toLocaleString()}.`,
                    );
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
