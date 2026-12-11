import React, { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme, spacing } from '../lib/theme';
import { useClinicHMS } from '../lib/useClinicHMS';
import { useSupabaseCustomers } from '../lib/useSupabaseCustomers';
import MobileHeader from '../components/MobileHeader';
import Card from '../components/Card';

export default function OPDQueueScreen({ navigation }: any) {
  const t = useTheme();
  const { visits } = useClinicHMS();
  const { items: customers } = useSupabaseCustomers();

  const queue = useMemo(() => {
    return visits
      .filter((visit) => visit.status === 'open')
      .sort((a, b) => {
        const priorityOrder: Record<string, number> = {
          emergency: 0,
          urgent: 1,
          routine: 2,
        };

        const priorityA = priorityOrder[a.triagePriority ?? 'routine'];
        const priorityB = priorityOrder[b.triagePriority ?? 'routine'];

        if (priorityA !== priorityB) {
          return priorityA - priorityB;
        }

        return (
          new Date(a.visitDate).getTime() -
          new Date(b.visitDate).getTime()
        );
      });
  }, [visits]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <MobileHeader title="OPD Queue" />

      <ScrollView
        contentContainerStyle={{
          padding: spacing.lg,
          paddingBottom: spacing.xxl,
        }}
      >
        <Text
          style={{
            fontSize: 24,
            fontWeight: '800',
            color: t.text,
          }}
        >
          OPD Queue
        </Text>

        <Text
          style={{
            color: t.textMuted,
            marginTop: spacing.xs,
            marginBottom: spacing.lg,
          }}
        >
          Patients waiting for clinician consultation.
        </Text>

        {queue.length === 0 ? (
          <Card style={{ padding: spacing.lg }}>
            <View
              style={{
                alignItems: 'center',
                paddingVertical: spacing.xl,
              }}
            >
              <Ionicons
                name="checkmark-circle-outline"
                size={48}
                color={t.success}
              />

              <Text
                style={{
                  color: t.text,
                  fontSize: 18,
                  fontWeight: '700',
                  marginTop: spacing.md,
                }}
              >
                Queue is clear
              </Text>

              <Text
                style={{
                  color: t.textMuted,
                  textAlign: 'center',
                  marginTop: spacing.xs,
                }}
              >
                No patients are currently waiting for consultation.
              </Text>
            </View>
          </Card>
        ) : (
          queue.map((visit) => {
            const patient = customers.find(
              (customer) => customer.id === visit.patientId
            );

            return (
              <Pressable
                key={visit.id}
                onPress={() =>
                  navigation.navigate('ClinicianConsultation', {
                    visitId: visit.id,
                  })
                }
                style={{ marginBottom: spacing.md }}
              >
                <Card style={{ padding: spacing.lg }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                    }}
                  >
                    <View
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: 26,
                        backgroundColor: t.brand + '18',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 20,
                          fontWeight: '800',
                          color: t.brand,
                        }}
                      >
                        {visit.queueNumber ?? '-'}
                      </Text>
                    </View>

                    <View
                      style={{
                        flex: 1,
                        marginLeft: spacing.md,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 17,
                          fontWeight: '800',
                          color: t.text,
                        }}
                      >
                        {patient?.fullName ?? 'Unknown patient'}
                      </Text>

                      <Text
                        style={{
                          color: t.textMuted,
                          marginTop: spacing.xs,
                        }}
                      >
                        {visit.chiefComplaint || 'No chief complaint'}
                      </Text>

                      <Text
                        style={{
                          color: t.textMuted,
                          marginTop: spacing.xs,
                        }}
                      >
                        Priority: {visit.triagePriority ?? 'routine'}
                      </Text>
                    </View>

                    <Ionicons
                      name="chevron-forward"
                      size={22}
                      color={t.textMuted}
                    />
                  </View>
                </Card>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}