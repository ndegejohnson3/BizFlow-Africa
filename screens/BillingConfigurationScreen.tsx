import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme, spacing } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../utils/supabase';

type ClinicService = {
  id: string;
  name: string;
  category: string;
  price: number;
  active: boolean;
};

const CATEGORIES = [
  'consultation',
  'laboratory',
  'procedure',
  'pharmacy',
  'other',
];

export default function BillingConfigurationScreen() {
  const t = useTheme();
  const { business } = useAuth();

  const [services, setServices] = useState<ClinicService[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('consultation');
  const [price, setPrice] = useState('');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadServices = useCallback(async () => {
    if (!business?.id) return;

    setLoading(true);

    const { data, error } = await supabase
      .from('clinic_services')
      .select('id, name, category, price, active')
      .eq('business_id', business.id)
      .order('category', { ascending: true })
      .order('name', { ascending: true });

    if (!error) {
      setServices(
        (data ?? []).map((row) => ({
          id: row.id,
          name: row.name,
          category: row.category,
          price: Number(row.price ?? 0),
          active: Boolean(row.active),
        }))
      );
    }

    setLoading(false);
  }, [business?.id]);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const resetForm = () => {
    setName('');
    setCategory('consultation');
    setPrice('');
    setActive(true);
    setEditingId(null);
    setErrorMessage('');
  };

  const openAddForm = () => {
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (service: ClinicService) => {
    setEditingId(service.id);
    setName(service.name);
    setCategory(service.category);
    setPrice(String(service.price));
    setActive(service.active);
    setErrorMessage('');
    setShowForm(true);
  };

  const saveService = async () => {
    if (!business?.id) return;

    const trimmedName = name.trim();
    const numericPrice = Number(price);

    if (!trimmedName) {
      setErrorMessage('Enter a service name.');
      return;
    }

    if (!price.trim() || !Number.isFinite(numericPrice) || numericPrice < 0) {
      setErrorMessage('Enter a valid price.');
      return;
    }

    setSaving(true);
    setErrorMessage('');

    const payload = {
      name: trimmedName,
      category,
      price: numericPrice,
      active,
    };

    const result = editingId
      ? await supabase
          .from('clinic_services')
          .update(payload)
          .eq('id', editingId)
          .eq('business_id', business.id)
      : await supabase.from('clinic_services').insert({
          business_id: business.id,
          ...payload,
        });

    setSaving(false);

    if (result.error) {
      setErrorMessage(result.error.message);
      return;
    }

    resetForm();
    setShowForm(false);
    await loadServices();
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg }}>
        <View
          style={{
            marginBottom: spacing.lg,
            flexDirection: 'row',
            alignItems: 'center',
          }}
        >
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 26, fontWeight: '800', color: t.text }}>
              Billing Configuration
            </Text>
            <Text style={{ color: t.textMuted, marginTop: spacing.xs }}>
              Manage clinic services and prices.
            </Text>
          </View>

          <Pressable
            onPress={showForm ? () => {
              resetForm();
              setShowForm(false);
            } : openAddForm}
            style={{
              width: 46,
              height: 46,
              borderRadius: 23,
              backgroundColor: t.purple,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name={showForm ? 'close' : 'add'} size={26} color="#fff" />
          </Pressable>
        </View>

        {showForm && (
          <View
            style={{
              padding: spacing.lg,
              borderRadius: 16,
              backgroundColor: t.card,
              marginBottom: spacing.lg,
            }}
          >
            <Text
              style={{
                fontSize: 19,
                fontWeight: '800',
                color: t.text,
                marginBottom: spacing.md,
              }}
            >
              {editingId ? 'Edit Billing Service' : 'Add Billing Service'}
            </Text>

            <Text style={{ color: t.textMuted, marginBottom: spacing.xs }}>
              Service name
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Consultation"
              placeholderTextColor={t.textMuted}
              style={{
                borderWidth: 1,
                borderColor: t.border,
                borderRadius: 10,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.md,
                color: t.text,
                marginBottom: spacing.md,
              }}
            />

            <Text style={{ color: t.textMuted, marginBottom: spacing.xs }}>
              Category
            </Text>

            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                marginBottom: spacing.md,
              }}
            >
              {CATEGORIES.map((item) => {
                const selected = category === item;

                return (
                  <Pressable
                    key={item}
                    onPress={() => setCategory(item)}
                    style={{
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.sm,
                      borderRadius: 20,
                      backgroundColor: selected ? t.purple : t.bg,
                      marginRight: spacing.xs,
                      marginBottom: spacing.xs,
                    }}
                  >
                    <Text
                      style={{
                        color: selected ? '#fff' : t.text,
                        textTransform: 'capitalize',
                        fontWeight: '600',
                      }}
                    >
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={{ color: t.textMuted, marginBottom: spacing.xs }}>
              Price (KSh)
            </Text>
            <TextInput
              value={price}
              onChangeText={setPrice}
              placeholder="500"
              placeholderTextColor={t.textMuted}
              keyboardType="decimal-pad"
              style={{
                borderWidth: 1,
                borderColor: t.border,
                borderRadius: 10,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.md,
                color: t.text,
                marginBottom: spacing.md,
              }}
            />

            <Pressable
              onPress={() => setActive((value) => !value)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                marginBottom: spacing.lg,
              }}
            >
              <Ionicons
                name={active ? 'checkbox' : 'square-outline'}
                size={24}
                color={active ? t.purple : t.textMuted}
              />
              <Text
                style={{
                  marginLeft: spacing.sm,
                  color: t.text,
                  fontWeight: '600',
                }}
              >
                Active service
              </Text>
            </Pressable>

            {errorMessage ? (
              <Text
                style={{
                  color: t.danger,
                  marginBottom: spacing.md,
                }}
              >
                {errorMessage}
              </Text>
            ) : null}

            <Pressable
              onPress={saveService}
              disabled={saving}
              style={{
                backgroundColor: t.purple,
                borderRadius: 10,
                paddingVertical: spacing.md,
                alignItems: 'center',
              }}
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>
                  {editingId ? 'Update Service' : 'Save Service'}
                </Text>
              )}
            </Pressable>
          </View>
        )}

        {loading ? (
          <View style={{ padding: spacing.xl, alignItems: 'center' }}>
            <ActivityIndicator />
          </View>
        ) : services.length === 0 ? (
          <View
            style={{
              padding: spacing.xl,
              borderRadius: 16,
              backgroundColor: t.card,
              alignItems: 'center',
            }}
          >
            <Ionicons name="pricetags-outline" size={42} color={t.purple} />
            <Text
              style={{
                fontSize: 18,
                fontWeight: '700',
                color: t.text,
                marginTop: spacing.md,
              }}
            >
              No billing services yet
            </Text>
            <Text
              style={{
                color: t.textMuted,
                marginTop: spacing.sm,
                textAlign: 'center',
              }}
            >
              Add consultation, laboratory, procedure and pharmacy services.
            </Text>
          </View>
        ) : (
          services.map((service) => (
            <Pressable
              key={service.id}
              onPress={() => openEditForm(service)}
              style={{
                padding: spacing.lg,
                borderRadius: 16,
                backgroundColor: t.card,
                marginBottom: spacing.md,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 17,
                      fontWeight: '800',
                      color: t.text,
                    }}
                  >
                    {service.name}
                  </Text>

                  <Text
                    style={{
                      color: t.textMuted,
                      marginTop: spacing.xs,
                      textTransform: 'capitalize',
                    }}
                  >
                    {service.category}
                  </Text>
                </View>

                <View style={{ alignItems: 'flex-end' }}>
                  <Text
                    style={{
                      fontSize: 17,
                      fontWeight: '800',
                      color: t.text,
                    }}
                  >
                    KSh {service.price.toLocaleString()}
                  </Text>

                  <Ionicons
                    name="create-outline"
                    size={18}
                    color={t.textMuted}
                    style={{ marginTop: spacing.xs }}
                  />
                </View>
              </View>

              <View
                style={{
                  marginTop: spacing.md,
                  flexDirection: 'row',
                  alignItems: 'center',
                }}
              >
                <Ionicons
                  name={service.active ? 'checkmark-circle' : 'close-circle'}
                  size={18}
                  color={service.active ? t.success : t.textMuted}
                />
                <Text
                  style={{
                    marginLeft: spacing.xs,
                    color: service.active ? t.success : t.textMuted,
                    fontWeight: '600',
                  }}
                >
                  {service.active ? 'Active' : 'Inactive'}
                </Text>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
