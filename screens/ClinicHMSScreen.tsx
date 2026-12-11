import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme, spacing } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { useClinicHMS } from '../lib/useClinicHMS';
import Card from '../components/Card';
import MobileHeader from '../components/MobileHeader';

export default function ClinicHMSScreen({ navigation }: any) {
  const t = useTheme();
  const { business } = useAuth();
  const { visits, prescriptions } = useClinicHMS();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <MobileHeader title="Clinic HMS" />

      <ScrollView
        contentContainerStyle={{
          padding: spacing.lg,
          gap: spacing.md,
        }}
      >
        <Text
          style={{
            fontSize: 24,
            fontWeight: '800',
            color: t.text,
          }}
        >
          Clinic Management
        </Text>

        <Text
          style={{
            fontSize: 14,
            color: t.textMuted,
            marginBottom: spacing.sm,
          }}
        >
          Manage patients, visits, clinical records and prescriptions.
        </Text>

        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <Pressable
            onPress={() => navigation.getParent()?.navigate('CustomersTab')}
            style={{ flex: 1 }}
          >
            <Card style={{ flex: 1, padding: spacing.lg }}>
              <Ionicons name="people-outline" size={28} color={t.brand} />
              <Text style={{ color: t.textMuted, marginTop: spacing.sm }}>
                Patients
              </Text>
              <Text
                style={{
                  fontSize: 24,
                  fontWeight: '800',
                  color: t.text,
                }}
              >
                {business ? 'Clinic' : ''}
              </Text>
            </Card>
          </Pressable>

          <Card style={{ flex: 1, padding: spacing.lg }}>
            <Ionicons name="medical-outline" size={28} color={t.purple} />
            <Text style={{ color: t.textMuted, marginTop: spacing.sm }}>
              Visits
            </Text>
            <Text
              style={{
                fontSize: 24,
                fontWeight: '800',
                color: t.text,
              }}
            >
              {visits.length}
            </Text>
          </Card>
        </View>

        <Pressable
          onPress={() => navigation.navigate('ReceptionTriage')}
          style={{ marginBottom: spacing.md }}
        >
          <Card style={{ padding: spacing.lg }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
              }}
            >
              <Ionicons
                name="medical-outline"
                size={28}
                color={t.brand}
              />

              <View style={{ marginLeft: spacing.md, flex: 1 }}>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: '800',
                    color: t.text,
                  }}
                >
                  Reception & Triage
                </Text>

                <Text
                  style={{
                    color: t.textMuted,
                    marginTop: spacing.xs,
                  }}
                >
                  Register visits, record vitals and send patients to the OPD queue.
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

        <Pressable
          onPress={() => navigation.navigate('OPDQueue')}
          style={{ marginBottom: spacing.md }}
        >
          <Card style={{ padding: spacing.lg }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
              }}
            >
              <Ionicons
                name="list-outline"
                size={28}
                color={t.purple}
              />

              <View style={{ marginLeft: spacing.md, flex: 1 }}>
                <Text
                  style={{
                    fontSize: 18,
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
                  }}
                >
                  View triaged patients waiting for clinician consultation.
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
                <Pressable
          onPress={() => navigation.navigate('Pharmacy')}
          style={{ marginBottom: spacing.md }}
        >
          <Card style={{ padding: spacing.lg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons
                name="medkit-outline"
                size={28}
                color={t.purple}
              />
              <View style={{ marginLeft: spacing.md, flex: 1 }}>
                <Text
                  style={{
                    fontSize: 18,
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
                  Manage prescriptions, dispensing and pharmacy workflow.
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
        <Pressable
          onPress={() => navigation.navigate('Laboratory')}
          style={{ marginBottom: spacing.md }}
        >
          <Card style={{ padding: spacing.lg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons
                name="flask-outline"
                size={28}
                color={t.purple}
              />

              <View style={{ marginLeft: spacing.md, flex: 1 }}>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: '800',
                    color: t.text,
                  }}
                >
                  Laboratory
                </Text>

                <Text
                  style={{
                    color: t.textMuted,
                    marginTop: spacing.xs,
                  }}
                >
                  Manage laboratory requests and enter patient results.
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

        <Pressable
          onPress={() => navigation.navigate('ClinicBilling')}
          style={{ marginBottom: spacing.md }}
        >
          <Card style={{ padding: spacing.lg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Ionicons
                name="card-outline"
                size={28}
                color={t.purple}
              />

              <View style={{ marginLeft: spacing.md, flex: 1 }}>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: '800',
                    color: t.text,
                  }}
                >
                  Billing & Payments
                </Text>

                <Text
                  style={{
                    color: t.textMuted,
                    marginTop: spacing.xs,
                  }}
                >
                  Prepare patient bills, collect payments and track balances.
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
        <Card style={{ padding: spacing.lg }}>
          <Ionicons
            name="document-text-outline"
            size={28}
            color={t.success}
          />

          <Text
            style={{
              fontSize: 18,
              fontWeight: '700',
              color: t.text,
              marginTop: spacing.sm,
            }}
          >
            Prescriptions
          </Text>

          <Text
            style={{
              color: t.textMuted,
              marginTop: spacing.xs,
            }}
          >
            {prescriptions.length} prescription
            {prescriptions.length === 1 ? '' : 's'} recorded
          </Text>
        </Card>

        <Card style={{ padding: spacing.lg }}>
          <Text
            style={{
              fontSize: 18,
              fontWeight: '700',
              color: t.text,
            }}
          >
            HMS modules
          </Text>

          <Text style={{ color: t.textMuted, marginTop: spacing.sm }}>
            � Patient visits{'\n'}
            � Vital signs{'\n'}
            � Clinical notes{'\n'}
            � Diagnoses and treatment plans{'\n'}
            � Prescriptions{'\n'}
            � Patient history
          </Text>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}






