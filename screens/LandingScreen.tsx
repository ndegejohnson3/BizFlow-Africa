import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, radius, spacing } from '../lib/theme';
import { useAuth } from '../lib/AuthContext';
import Button from '../components/Button';
import Card from '../components/Card';
import { SUBSCRIPTION_PLANS } from '../lib/types';

const EXPIRY_FEATURES: { icon: keyof typeof Ionicons.glyphMap; title: string; desc: string }[] = [
  { icon: 'time-outline', title: 'Real-Time Expiry Tracking', desc: 'Every batch and expiry date is tracked automatically as soon as you add stock \u2014 no spreadsheets, no guesswork.' },
  { icon: 'warning-outline', title: 'Money At Risk, In Real Numbers', desc: 'See the exact cost value of stock expiring within 30, 60 and 90 days, calculated live from your own inventory records.' },
  { icon: 'layers-outline', title: 'Built for Batches, Ready for FEFO', desc: 'Add separate batches of the same product without merging stock, and let the system flag which batch to sell first.' },
  { icon: 'notifications-outline', title: 'Act Before It Becomes a Loss', desc: 'Alerts for expired, critical and soon-to-expire stock are sorted by urgency so the biggest risks surface first.' },
];

const WORKFLOW_STEPS: { icon: keyof typeof Ionicons.glyphMap; title: string; desc: string }[] = [
  { icon: 'add-circle-outline', title: '1. Stock Entry', desc: 'Add a product with cost price, selling price, quantity and (for pharmacies) a batch number and expiry date.' },
  { icon: 'shield-checkmark-outline', title: '2. ExpiryGuard Tracking', desc: 'The system continuously calculates stock value and expiry risk for every batch \u2014 no manual spreadsheets.' },
  { icon: 'notifications-outline', title: '3. Smart Alerts', desc: 'Low stock, expiring and expired batches are flagged automatically and sorted by urgency.' },
  { icon: 'bar-chart-outline', title: '4. Business Insight', desc: 'Your dashboard turns it all into clear numbers: sales, profit, inventory value and money at risk, today.' },
];

const FEATURES: { icon: keyof typeof Ionicons.glyphMap; title: string; desc: string }[] = [
  { icon: 'speedometer-outline', title: 'Today\u2019s Business Dashboard', desc: 'See sales, expenses, profit and stock at a glance, calculated from your own records in real time.' },
  { icon: 'people-outline', title: 'Customer & Patient Records', desc: 'Track every customer, their purchases, balances and follow-up dates.' },
  { icon: 'cube-outline', title: 'Products & Batch Inventory', desc: 'Batch & expiry tracking, reorder alerts, and automatic stock valuation \u2014 powered by ExpiryGuard.' },
  { icon: 'cart-outline', title: 'Fast Point of Sale', desc: 'Scan barcodes, record M-Pesa, cash, card or credit payments, and print receipts instantly.' },
  { icon: 'wallet-outline', title: 'Expenses & Profit', desc: 'Record spending and always know your true net profit.' },
  { icon: 'calendar-outline', title: 'Appointments & Follow-ups', desc: 'Never miss a booking or a customer who needs a reminder.' },
  { icon: 'people-circle-outline', title: 'Staff & Permissions', desc: 'Add your team with roles that control what they can see and do.' },
  { icon: 'bar-chart-outline', title: 'Reports You Can Trust', desc: 'Daily, weekly and monthly reports exportable to CSV, calculated from real transaction data.' },
];

const BUILT_FOR = [
  { icon: 'medkit-outline' as const, title: 'Pharmacy Owners', desc: 'Track batches and expiry dates so out-of-date stock never reaches a customer \u2014 and never quietly eats your margins.' },
  { icon: 'pulse-outline' as const, title: 'Clinic Directors', desc: 'Keep patient records, appointments and follow-ups organised so no one falls through the cracks.' },
  { icon: 'cut-outline' as const, title: 'Salon & Retail Owners', desc: 'See your best-selling products and slowest days at a glance instead of guessing from memory.' },
];

const FAQS = [
  { q: 'Do I need internet all the time?', a: 'BizFlow Africa is built for African connectivity. The app keeps working with your latest data and syncs safely when you\u2019re back online.' },
  { q: 'Can I use it on my phone only?', a: 'Yes. BizFlow Africa is mobile-first and works great on any Android, iPhone or low-cost smartphone, as well as on the web.' },
  { q: 'Is M-Pesa supported?', a: 'BizFlow Africa is M-Pesa friendly: you can record M-Pesa as a payment method for every sale and see it in your reports. There is no live M-Pesa STK Push or automatic reconciliation yet \u2014 that is on our roadmap.' },
  { q: 'What is ExpiryGuard?', a: 'ExpiryGuard is the inventory intelligence built into every account. It tracks batches and expiry dates as you add stock, calculates the real cost value of stock at risk of expiring, and sorts alerts by urgency so you can act before stock becomes a loss.' },
  { q: 'Can I add a new delivery of a product I already sell?', a: 'Yes. Open the existing product and tap "Add Another Batch" \u2014 it keeps the new quantity and expiry date as a separate batch instead of merging it with what you already have in stock.' },
  { q: 'What if I run a clinic, not a pharmacy?', a: 'BizFlow Africa supports Pharmacies, Clinics, Retail shops, Salons, Restaurants and other small businesses out of the box.' },
  { q: 'Can I try before creating an account?', a: 'Yes \u2014 tap "Explore Demo" to open a fully interactive sandbox pre-loaded with sample data. It is clearly labelled as demo data and is completely separate from real accounts.' },
];

export default function LandingScreen({ navigation }: any) {
  const t = useTheme();
  const { loginDemo } = useAuth();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [demoLoading, setDemoLoading] = useState(false);

  const exploreDemo = async () => {
    setDemoLoading(true);
    try {
      await loginDemo();
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.bg }} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* NAV */}
        <View style={[styles.nav, { borderBottomColor: t.border }]}>
          <View style={styles.navBrand}>
            <View style={[styles.logoDot, { backgroundColor: t.brand }]}>
              <Ionicons name="pulse" size={18} color="#fff" />
            </View>
            <Text style={[styles.navTitle, { color: t.text }]}>BizFlow Africa</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <Button title="Sign In" onPress={() => navigation.navigate('Login')} variant="ghost" small fullWidth={false} />
            <Button title="Explore Demo" onPress={exploreDemo} loading={demoLoading} variant="secondary" small fullWidth={false} icon="eye-outline" />
            <Button title="Start Free" onPress={() => navigation.navigate('Signup')} small fullWidth={false} icon="arrow-forward" />
          </View>
        </View>

        {/* HERO */}
        <View style={[styles.hero, { flexDirection: wide ? 'row' : 'column' }]}>
          <View style={{ flex: 1, maxWidth: wide ? 560 : undefined }}>
            <View style={[styles.pill, { backgroundColor: t.brandLight }]}>
              <Text style={{ color: t.brandDark, fontSize: 12.5, fontWeight: '700' }}>🇰🇪 Built for Kenya — expanding across Africa</Text>
            </View>
            <Text style={[styles.h1, { color: t.text }]}>Run Your Business. Know Your Numbers. Never Miss a Customer.</Text>
            <Text style={[styles.sub, { color: t.textMuted }]}>
              One simple app for sales, stock, expenses, customers and staff — built so a busy pharmacy, clinic, salon or shop owner in Kenya can see exactly where their money and their stock stand, every single day.
            </Text>
            <View style={{ flexDirection: wide ? 'row' : 'column', gap: 12, marginTop: spacing.xl }}>
              <Button title="Start Free — Create Your Account" onPress={() => navigation.navigate('Signup')} icon="rocket-outline" fullWidth={!wide} />
              <Button title="Explore Demo (No Sign-up)" onPress={exploreDemo} loading={demoLoading} variant="secondary" icon="eye-outline" fullWidth={!wide} />
            </View>
            <Pressable onPress={() => navigation.navigate('Login')} style={{ marginTop: spacing.md, alignSelf: wide ? 'flex-start' : 'center' }}>
              <Text style={{ color: t.textMuted, fontSize: 13 }}>Already have an account? <Text style={{ color: t.brand, fontWeight: '700' }}>Sign in</Text></Text>
            </Pressable>
            <Text style={{ color: t.textFaint, fontSize: 12, marginTop: spacing.md, lineHeight: 17 }}>
              "Start Free" creates your own real business account in under 2 minutes. "Explore Demo" opens a separate, clearly-labelled sample account with realistic data — no sign-up, and nothing you do there touches a real business.
            </Text>
            <View style={{ flexDirection: 'row', gap: 20, marginTop: spacing.xl, flexWrap: 'wrap' }}>
              {['No card required', 'Works on any phone', 'M-Pesa friendly'].map((f) => (
                <View key={f} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="checkmark-circle" size={16} color={t.success} />
                  <Text style={{ color: t.textMuted, fontSize: 13 }}>{f}</Text>
                </View>
              ))}
            </View>
          </View>
          <View style={{ flex: 1, marginTop: wide ? 0 : spacing.xxl, marginLeft: wide ? spacing.xxl : 0 }}>
            <Card style={{ backgroundColor: t.brandDark, borderColor: t.brandDark }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>Today's Business · Sample Preview</Text>
                <View style={{ backgroundColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.full }}>
                  <Text style={{ color: '#fff', fontSize: 9.5, fontWeight: '800' }}>SAMPLE DATA</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
                <HeroStat label="Today's Sales" value="KSh 24,500" />
                <HeroStat label="Today's Profit" value="KSh 9,120" />
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <HeroStat label="Money At Risk" value="KSh 6,300" warn />
                <HeroStat label="Low Stock" value="4 items" warn />
              </View>
              <View style={{ marginTop: 14, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: radius.md, padding: 12 }}>
                <Text style={{ color: '#CFFAFE', fontSize: 12 }}>Illustrative preview of what your dashboard will show once you start recording sales and stock.</Text>
              </View>
            </Card>
          </View>
        </View>

        {/* WHY */}
        <Section title="Why BizFlow Africa" theme={t}>
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.lg }}>
            {[
              { icon: 'phone-portrait-outline' as const, title: 'Mobile-first', desc: 'Designed for the phone in your pocket \u2014 fast, light, and simple even on entry-level Android devices.' },
              { icon: 'cloud-offline-outline' as const, title: 'Built for Real Connectivity', desc: 'Handles patchy internet gracefully so you never lose a sale record.' },
              { icon: 'shield-checkmark-outline' as const, title: 'Your Data, Protected', desc: 'Role-based access keeps each business\u2019s data separate and organised.' },
            ].map((w) => (
              <Card key={w.title} style={{ flex: 1 }}>
                <Ionicons name={w.icon} size={26} color={t.brand} />
                <Text style={{ fontSize: 16, fontWeight: '700', color: t.text, marginTop: 12 }}>{w.title}</Text>
                <Text style={{ fontSize: 13.5, color: t.textMuted, marginTop: 6, lineHeight: 19 }}>{w.desc}</Text>
              </Card>
            ))}
          </View>
        </Section>

        {/* EXPIRYGUARD DIFFERENTIATOR */}
        <View style={{ backgroundColor: t.dark ? '#1F1408' : '#FFF7ED', paddingVertical: spacing.xxl }}>
          <View style={{ paddingHorizontal: spacing.xl }}>
            <View style={{ maxWidth: 1100, width: '100%', alignSelf: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: wide ? 'flex-start' : 'center', marginBottom: spacing.md, flexWrap: 'wrap', justifyContent: 'center' }}>
                <View style={[styles.pill, { backgroundColor: t.dark ? '#451A03' : '#FFEDD5' }]}>
                  <Text style={{ color: t.accent, fontSize: 12, fontWeight: '800' }}>INTRODUCING EXPIRYGUARD</Text>
                </View>
              </View>
              <Text style={{ fontSize: 26, fontWeight: '800', color: t.text, textAlign: wide ? 'left' : 'center' }}>Stop Losing Money to Expired Stock</Text>
              <Text style={{ fontSize: 14.5, color: t.textMuted, marginTop: 10, lineHeight: 21, maxWidth: 640, textAlign: wide ? 'left' : 'center', alignSelf: wide ? 'flex-start' : 'center' }}>
                Every month, pharmacies and retailers quietly lose money to products expiring on the shelf. ExpiryGuard, built into every BizFlow Africa account, turns that blind spot into a live, actionable number — a real-time "Money At Risk" view calculated straight from your own inventory, so you can act before stock becomes a loss.
              </Text>
              <View style={{ flexDirection: wide ? 'row' : 'column', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.xl }}>
                {EXPIRY_FEATURES.map((f) => (
                  <Card key={f.title} style={{ flex: 1, minWidth: wide ? 240 : undefined }}>
                    <View style={{ width: 42, height: 42, borderRadius: radius.md, backgroundColor: t.accent + '20', alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name={f.icon} size={21} color={t.accent} />
                    </View>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: t.text, marginTop: 12 }}>{f.title}</Text>
                    <Text style={{ fontSize: 13, color: t.textMuted, marginTop: 6, lineHeight: 18 }}>{f.desc}</Text>
                  </Card>
                ))}
              </View>
              <View style={{ flexDirection: wide ? 'row' : 'column', gap: 12, marginTop: spacing.xl, alignItems: wide ? 'center' : 'stretch', justifyContent: wide ? 'flex-start' : undefined }}>
                <Button title="Explore Demo Dashboard" onPress={exploreDemo} loading={demoLoading} icon="eye-outline" fullWidth={!wide} />
                <Button title="Start Free" onPress={() => navigation.navigate('Signup')} variant="outline" icon="rocket-outline" fullWidth={!wide} />
              </View>
            </View>
          </View>
        </View>

        {/* PRODUCT WORKFLOW */}
        <Section title="From Stock Entry to Business Insight" subtitle="One simple flow, running quietly in the background of every account." theme={t}>
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.md }}>
            {WORKFLOW_STEPS.map((step, idx) => (
              <React.Fragment key={step.title}>
                <Card style={{ flex: 1 }}>
                  <View style={{ width: 42, height: 42, borderRadius: radius.md, backgroundColor: t.brandLight, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={step.icon} size={21} color={t.brandDark} />
                  </View>
                  <Text style={{ fontSize: 14.5, fontWeight: '700', color: t.text, marginTop: 12 }}>{step.title}</Text>
                  <Text style={{ fontSize: 12.5, color: t.textMuted, marginTop: 6, lineHeight: 17 }}>{step.desc}</Text>
                </Card>
                {wide && idx < WORKFLOW_STEPS.length - 1 && (
                  <View style={{ justifyContent: 'center' }}>
                    <Ionicons name="arrow-forward" size={18} color={t.textFaint} />
                  </View>
                )}
              </React.Fragment>
            ))}
          </View>
        </Section>

        {/* FEATURES */}
        <Section title="Everything your business needs" subtitle="One simple dashboard for customers, stock, sales, money, and your team." theme={t}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
            {FEATURES.map((f) => (
              <Card key={f.title} style={{ width: wide ? '48%' : '100%' }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                  <View style={{ width: 42, height: 42, borderRadius: radius.md, backgroundColor: t.brandLight, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={f.icon} size={21} color={t.brandDark} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: t.text }}>{f.title}</Text>
                    <Text style={{ fontSize: 13, color: t.textMuted, marginTop: 4, lineHeight: 18 }}>{f.desc}</Text>
                  </View>
                </View>
              </Card>
            ))}
          </View>
        </Section>

        {/* PRICING */}
        <Section title="Simple, honest pricing" subtitle="Start free. Upgrade only when you grow." theme={t}>
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.md }}>
            {(Object.keys(SUBSCRIPTION_PLANS) as (keyof typeof SUBSCRIPTION_PLANS)[]).map((key) => {
              const plan = SUBSCRIPTION_PLANS[key];
              const popular = key === 'STARTER';
              return (
                <Card key={key} style={{ flex: 1, borderColor: popular ? t.brand : t.border, borderWidth: popular ? 2 : 1 }}>
                  {popular && (
                    <View style={{ backgroundColor: t.brand, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: radius.full, marginBottom: 10 }}>
                      <Text style={{ color: '#fff', fontSize: 10.5, fontWeight: '800' }}>MOST POPULAR</Text>
                    </View>
                  )}
                  <Text style={{ fontSize: 17, fontWeight: '800', color: t.text }}>{plan.name}</Text>
                  <Text style={{ fontSize: 12.5, color: t.textMuted, marginTop: 2, marginBottom: 12 }}>{plan.blurb}</Text>
                  <Text style={{ fontSize: 26, fontWeight: '800', color: t.text }}>
                    {plan.price === 0 ? 'Free' : `KSh ${plan.price.toLocaleString()}`}
                    {plan.price > 0 && <Text style={{ fontSize: 13, color: t.textMuted, fontWeight: '400' }}> /month</Text>}
                  </Text>
                  <View style={{ marginTop: 16, gap: 8 }}>
                    <PlanLine text={`Up to ${plan.limits.maxUsers >= 999 ? 'unlimited' : plan.limits.maxUsers} staff users`} theme={t} />
                    <PlanLine text={`Up to ${plan.limits.maxCustomers >= 999999 ? 'unlimited' : plan.limits.maxCustomers.toLocaleString()} customers`} theme={t} />
                    <PlanLine text={`Up to ${plan.limits.maxProducts >= 999999 ? 'unlimited' : plan.limits.maxProducts.toLocaleString()} products`} theme={t} />
                    <PlanLine text="Point of Sale, Batches & ExpiryGuard" theme={t} />
                    <PlanLine text="Appointments & Follow-ups" theme={t} />
                    {plan.limits.reports && <PlanLine text="Advanced Reports & Export" theme={t} />}
                  </View>
                  <View style={{ marginTop: 18 }}>
                    <Button title={key === 'FREE' ? 'Start Free' : 'Choose Plan'} onPress={() => navigation.navigate('Signup')} variant={popular ? 'primary' : 'outline'} small />
                  </View>
                </Card>
              );
            })}
          </View>
          <Text style={{ fontSize: 11.5, color: t.textFaint, textAlign: 'center', marginTop: spacing.lg }}>
            Prices shown in Kenyan Shillings (KES). Subscription billing is being finalised; no card is required to start on the Free plan today.
          </Text>
        </Section>

        {/* WHO IT'S BUILT FOR */}
        <Section title="Who BizFlow Africa Is Built For" subtitle="We designed the workflow around real day-to-day problems in these businesses." theme={t}>
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.md }}>
            {BUILT_FOR.map((b) => (
              <Card key={b.title} style={{ flex: 1 }}>
                <View style={{ width: 44, height: 44, borderRadius: radius.md, backgroundColor: t.brandLight, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name={b.icon} size={22} color={t.brandDark} />
                </View>
                <Text style={{ fontSize: 15, fontWeight: '700', color: t.text, marginTop: 12 }}>{b.title}</Text>
                <Text style={{ fontSize: 13, color: t.textMuted, marginTop: 6, lineHeight: 19 }}>{b.desc}</Text>
              </Card>
            ))}
          </View>
        </Section>

        {/* FAQ */}
        <Section title="Frequently Asked Questions" theme={t}>
          <View style={{ gap: 10 }}>
            {FAQS.map((f, i) => (
              <Card key={i} noPad style={{ overflow: 'hidden' }}>
                <Pressable onPress={() => setOpenFaq(openFaq === i ? null : i)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.lg }}>
                  <Text style={{ fontSize: 14.5, fontWeight: '700', color: t.text, flex: 1, marginRight: 10 }}>{f.q}</Text>
                  <Ionicons name={openFaq === i ? 'remove-circle-outline' : 'add-circle-outline'} size={22} color={t.brand} />
                </Pressable>
                {openFaq === i && (
                  <Text style={{ fontSize: 13.5, color: t.textMuted, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, lineHeight: 19 }}>{f.a}</Text>
                )}
              </Card>
            ))}
          </View>
        </Section>

        {/* CONTACT */}
        <Section title="We're here to help" subtitle="Reach our Kenya-based support team any time." theme={t}>
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: spacing.md }}>
            <Card style={{ flex: 1, alignItems: 'center' }}>
              <Ionicons name="call-outline" size={22} color={t.brand} />
              <Text style={{ marginTop: 8, fontWeight: '700', color: t.text }}>0751631672</Text>
              <Text style={{ fontSize: 12, color: t.textMuted }}>Mon – Sat, 8am – 8pm</Text>
            </Card>
            <Card style={{ flex: 1, alignItems: 'center' }}>
              <Ionicons name="mail-outline" size={22} color={t.brand} />
              <Text style={{ marginTop: 8, fontWeight: '700', color: t.text }}>hello@bizflowafrica.com</Text>
              <Text style={{ fontSize: 12, color: t.textMuted }}>We reply within a day</Text>
            </Card>
            <Card style={{ flex: 1, alignItems: 'center' }}>
              <Ionicons name="logo-whatsapp" size={22} color={t.brand} />
              <Text style={{ marginTop: 8, fontWeight: '700', color: t.text }}>0751631672</Text>
              <Text style={{ fontSize: 12, color: t.textMuted }}>Chat on WhatsApp</Text>
            </Card>
          </View>
        </Section>

        {/* FOOTER */}
        <View style={[styles.footer, { borderTopColor: t.border }]}>
          <View style={styles.navBrand}>
            <View style={[styles.logoDot, { backgroundColor: t.brand }]}>
              <Ionicons name="pulse" size={16} color="#fff" />
            </View>
            <Text style={[styles.navTitle, { color: t.text, fontSize: 15 }]}>BizFlow Africa</Text>
          </View>
          <Text style={{ color: t.textMuted, fontSize: 12.5, marginTop: 10, maxWidth: 420 }}>
            Simple business management for African pharmacies, clinics, and small businesses. Made in Nairobi, Kenya.
          </Text>
          <Text style={{ color: t.textFaint, fontSize: 11.5, marginTop: 18 }}>© {new Date().getFullYear()} BizFlow Africa. All rights reserved.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function HeroStat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: radius.md, padding: 12 }}>
      <Text style={{ color: warn ? '#FCD34D' : '#fff', fontWeight: '800', fontSize: 16 }}>{value}</Text>
      <Text style={{ color: '#A7F3D0', fontSize: 11, marginTop: 2 }}>{label}</Text>
    </View>
  );
}

function PlanLine({ text, theme }: { text: string; theme: any }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Ionicons name="checkmark" size={15} color={theme.success} />
      <Text style={{ fontSize: 13, color: theme.textMuted }}>{text}</Text>
    </View>
  );
}

function Section({ title, subtitle, children, theme }: { title: string; subtitle?: string; children: React.ReactNode; theme: any }) {
  return (
    <View style={{ paddingHorizontal: spacing.xl, paddingVertical: spacing.xxl }}>
      <Text style={{ fontSize: 24, fontWeight: '800', color: theme.text, marginBottom: subtitle ? 6 : spacing.lg, textAlign: 'center' }}>{title}</Text>
      {subtitle && <Text style={{ fontSize: 14, color: theme.textMuted, marginBottom: spacing.lg, textAlign: 'center' }}>{subtitle}</Text>}
      <View style={{ maxWidth: 1100, width: '100%', alignSelf: 'center' }}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl, paddingVertical: spacing.md, borderBottomWidth: 1, flexWrap: 'wrap', rowGap: 10 },
  navBrand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoDot: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  navTitle: { fontSize: 17, fontWeight: '800' },
  hero: { paddingHorizontal: spacing.xl, paddingVertical: spacing.xxl * 1.4, alignItems: 'center', maxWidth: 1200, width: '100%', alignSelf: 'center' },
  h1: { fontSize: 36, fontWeight: '800', marginTop: spacing.lg, lineHeight: 42 },
  sub: { fontSize: 16, marginTop: spacing.md, lineHeight: 23 },
  pill: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.full },
  footer: { padding: spacing.xl, borderTopWidth: 1, alignItems: 'flex-start' },
});
