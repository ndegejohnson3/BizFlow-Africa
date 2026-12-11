import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';

import { useTheme, spacing } from '../lib/theme';
import { useClinicHMS } from '../lib/useClinicHMS';
import { useSupabaseCustomers } from '../lib/useSupabaseCustomers';
import MobileHeader from '../components/MobileHeader';
import Card from '../components/Card';

export default function LaboratoryScreen({ navigation }: any) {
  const t = useTheme();
  const { labRequests, loading, updateLabRequest } = useClinicHMS();
  const { items: customers } = useSupabaseCustomers();

  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [result, setResult] = useState('');
  const [resultNotes, setResultNotes] = useState('');

  const pendingRequests = useMemo(
    () =>
      labRequests.filter(
        (request) =>
          request.status !== 'completed' &&
          request.status !== 'cancelled',
      ),
    [labRequests],
  );

  const selectedRequest = labRequests.find(
    (request) => request.id === selectedRequestId,
  );

  const selectRequest = (request: typeof labRequests[number]) => {
    setSelectedRequestId(request.id);
    setResult(request.result ?? '');
    setResultNotes(request.resultNotes ?? '');
  };

  const getPatientName = (patientId: string) => {
    const patient = customers.find((item) => item.id === patientId);
    return patient?.fullName ?? 'Unknown patient';
  };

  if (selectedRequest) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: t.bg,
        }}
      >
        <MobileHeader
          title="Laboratory"
        />

        <ScrollView
          contentContainerStyle={{
            padding: spacing.lg,
            paddingBottom: spacing.xxl,
          }}
        >
          <Card style={{ padding: spacing.lg }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                marginBottom: spacing.md,
              }}
            >
              <Ionicons
                name="flask-outline"
                size={28}
                color={t.purple}
              />

              <Text
                style={{
                  marginLeft: spacing.md,
                  fontSize: 20,
                  fontWeight: '800',
                  color: t.text,
                }}
              >
                Laboratory Result
              </Text>
            </View>

            <Text
              style={{
                fontSize: 18,
                fontWeight: '800',
                color: t.text,
              }}
            >
              {selectedRequest.testName}
            </Text>

            <Text
              style={{
                marginTop: spacing.xs,
                color: t.textMuted,
              }}
            >
              Patient: {getPatientName(selectedRequest.patientId)}
            </Text>

            <Text
              style={{
                marginTop: spacing.xs,
                color: t.textMuted,
              }}
            >
              Status: {selectedRequest.status}
              </Text>

              {selectedRequest.status === 'requested' ? (
                <Pressable
                  onPress={async () => {
                    try {
                      await updateLabRequest(selectedRequest.id, { status: 'collected' });
                    } catch (error: any) {
                      Alert.alert('Error', error?.message ?? 'Failed to mark sample collected.');
                    }
                  }}
                  style={{ marginTop: spacing.lg, backgroundColor: t.purple, padding: spacing.md, borderRadius: 12, alignItems: 'center' }}
                >
                  <Text style={{ color: '#fff', fontWeight: '800' }}>
                    Mark Sample Collected
                  </Text>
                </Pressable>
              ) : null}

              {selectedRequest.status === 'collected' ? (
                <Pressable
                  onPress={async () => {
                    try {
                      await updateLabRequest(selectedRequest.id, { status: 'processing' });
                    } catch (error: any) {
                      Alert.alert('Error', error?.message ?? 'Failed to start processing.');
                    }
                  }}
                  style={{ marginTop: spacing.lg, backgroundColor: t.purple, padding: spacing.md, borderRadius: 12, alignItems: 'center' }}
                >
                  <Text style={{ color: '#fff', fontWeight: '800' }}>
                    Start Processing
                  </Text>
                </Pressable>
              ) : null}


            {selectedRequest.clinicalNotes ? (
              <View style={{ marginTop: spacing.lg }}>
                <Text
                  style={{
                    fontWeight: '800',
                    color: t.text,
                    marginBottom: spacing.xs,
                  }}
                >
                  Clinical Notes
                </Text>

                <Text style={{ color: t.textMuted }}>
                  {selectedRequest.clinicalNotes}
                </Text>
              </View>
            ) : null}

            <View style={{ marginTop: spacing.lg }}>
              <Text
                style={{
                  fontWeight: '800',
                  color: t.text,
                  marginBottom: spacing.xs,
                }}
              >
                Result
              </Text>

              <TextInput
                value={result}
                onChangeText={setResult}
                placeholder="Enter laboratory result"
                placeholderTextColor={t.textMuted}
                multiline
                style={{
                  minHeight: 120,
                  borderWidth: 1,
                  borderColor: t.border,
                  borderRadius: 12,
                  padding: spacing.md,
                  color: t.text,
                  textAlignVertical: 'top',
                }}
              />
            </View>

            <View style={{ marginTop: spacing.lg }}>
              <Text
                style={{
                  fontWeight: '800',
                  color: t.text,
                  marginBottom: spacing.xs,
                }}
              >
                Result notes
              </Text>

              <TextInput
                value={resultNotes}
                onChangeText={setResultNotes}
                placeholder="Optional interpretation or notes"
                placeholderTextColor={t.textMuted}
                multiline
                style={{
                  minHeight: 100,
                  borderWidth: 1,
                  borderColor: t.border,
                  borderRadius: 12,
                  padding: spacing.md,
                  color: t.text,
                  textAlignVertical: 'top',
                }}
              />
            </View>

            <Pressable
              onPress={async () => {
                console.log('LAB: SAVE RESULT PRESSED');
                console.log('LAB: RESULT VALUE:', result);

                if (!result.trim()) {
                  console.log('LAB: RESULT EMPTY');
                  Alert.alert(
                    'Result required',
                    'Please enter the laboratory result.',
                  );
                  return;
                }

                console.log('LAB: STARTING DATABASE UPDATE');
                console.log('LAB: REQUEST ID:', selectedRequest.id);

                try {
                  const updated = await updateLabRequest(
                    selectedRequest.id,
                    {
                      status: 'completed',
                      result: result.trim(),
                      resultNotes: resultNotes.trim() || undefined,
                      resultEnteredBy: undefined,
                      completedAt: new Date().toISOString(),
                    },
                  );

                  console.log(
                    'LAB: DATABASE UPDATE SUCCESS:',
                    updated,
                  );

                  setSelectedRequestId(null);
                  setResult('');
                  setResultNotes('');
                } catch (error: any) {
                  console.log(
                    'LAB: DATABASE UPDATE ERROR:',
                    error,
                  );

                  Alert.alert(
                    'Could not save result',
                    error?.message ||
                      'Something went wrong while saving the result.',
                  );
                }
              }}
              style={{
                marginTop: spacing.lg,
                backgroundColor: t.purple,
                borderRadius: 12,
                padding: spacing.md,
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  color: '#fff',
                  fontSize: 16,
                  fontWeight: '800',
                }}
              >
                Save Result
              </Text>
            </Pressable>
          </Card>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={{
        flex: 1,
        backgroundColor: t.bg,
      }}
    >
      <MobileHeader
        title="Laboratory"
      />

      <ScrollView
        contentContainerStyle={{
          padding: spacing.lg,
          paddingBottom: spacing.xxl,
        }}
      >
        <Text
          style={{
            fontSize: 14,
            color: t.textMuted,
            marginBottom: spacing.lg,
          }}
        >
          Manage laboratory requests and enter patient results.
        </Text>

        {loading ? (
          <Card style={{ padding: spacing.lg }}>
            <Text style={{ color: t.textMuted }}>
              Loading laboratory requests...
            </Text>
          </Card>
        ) : pendingRequests.length === 0 ? (
          <Card style={{ padding: spacing.lg }}>
            <Ionicons
              name="checkmark-circle-outline"
              size={40}
              color={t.purple}
            />

            <Text
              style={{
                marginTop: spacing.md,
                fontSize: 18,
                fontWeight: '800',
                color: t.text,
              }}
            >
              No pending laboratory requests
            </Text>

            <Text
              style={{
                marginTop: spacing.xs,
                color: t.textMuted,
              }}
            >
              New laboratory requests from consultations will appear here.
            </Text>
          </Card>
        ) : (
          pendingRequests.map((request) => (
            <Pressable
              key={request.id}
              onPress={() => selectRequest(request)}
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
                    name="flask-outline"
                    size={28}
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
                        fontSize: 17,
                        fontWeight: '800',
                        color: t.text,
                      }}
                    >
                      {request.testName}
                    </Text>

                    <Text
                      style={{
                        marginTop: spacing.xs,
                        color: t.textMuted,
                      }}
                    >
                      {getPatientName(request.patientId)}
                    </Text>

                    <Text
                      style={{
                        marginTop: spacing.xs,
                        color: t.textMuted,
                      }}
                    >
                      Status: {request.status}
                    </Text>

                    {request.clinicalNotes ? (
                      <Text
                        style={{
                          marginTop: spacing.sm,
                          color: t.textMuted,
                        }}
                      >
                        {request.clinicalNotes}
                      </Text>
                    ) : null}
                  </View>

                  <Ionicons
                    name="chevron-forward"
                    size={22}
                    color={t.textMuted}
                  />
                </View>
              </Card>
            </Pressable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}






