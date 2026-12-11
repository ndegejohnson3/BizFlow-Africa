import { ActivityIndicator, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AuthProvider, useAuth } from './lib/AuthContext';
import { useTheme } from './lib/theme';
import { useIsWideScreen } from './lib/responsive';
import AppTabBar from './components/AppTabBar';

import LandingScreen from './screens/LandingScreen';
import LoginScreen from './screens/LoginScreen';
import SignupScreen from './screens/SignupScreen';
import OnboardingScreen from './screens/OnboardingScreen';

import DashboardScreen from './screens/DashboardScreen';
import POSScreen from './screens/POSScreen';
import ReceiptScreen from './screens/ReceiptScreen';
import SalesHistoryScreen from './screens/SalesHistoryScreen';
import SaleDetailScreen from './screens/SaleDetailScreen';
import CustomersListScreen from './screens/CustomersListScreen';
import CustomerDetailScreen from './screens/CustomerDetailScreen';
import CustomerFormScreen from './screens/CustomerFormScreen';
import ProductsListScreen from './screens/ProductsListScreen';
import ProductFormScreen from './screens/ProductFormScreen';
import InventoryScreen from './screens/InventoryScreen';
import MoreMenuScreen from './screens/MoreMenuScreen';
import ExpensesScreen from './screens/ExpensesScreen';
import ExpenseFormScreen from './screens/ExpenseFormScreen';
import AppointmentsScreen from './screens/AppointmentsScreen';
import AppointmentFormScreen from './screens/AppointmentFormScreen';
import FollowUpsScreen from './screens/FollowUpsScreen';
import StaffScreen from './screens/StaffScreen';
import StaffFormScreen from './screens/StaffFormScreen';
import ReportsScreen from './screens/ReportsScreen';
import NotificationsScreen from './screens/NotificationsScreen';
import SearchScreen from './screens/SearchScreen';
import SubscriptionScreen from './screens/SubscriptionScreen';
import SettingsScreen from './screens/SettingsScreen';
import AdminScreen from './screens/AdminScreen';
import ClinicHMSScreen from './screens/ClinicHMSScreen';
import ReceptionTriageScreen from './screens/ReceptionTriageScreen';
import OPDQueueScreen from './screens/OPDQueueScreen';
import ClinicianConsultationScreen from './screens/ClinicianConsultationScreen';
import LaboratoryScreen from './screens/LaboratoryScreen';
import PharmacyScreen from './screens/PharmacyScreen';
import BillingConfigurationScreen from './screens/BillingConfigurationScreen';
import ClinicBillingScreen from './screens/ClinicBillingScreen';

const AuthStackNav = createNativeStackNavigator();
const HomeStackNav = createNativeStackNavigator();
const SalesStackNav = createNativeStackNavigator();
const CustomersStackNav = createNativeStackNavigator();
const InventoryStackNav = createNativeStackNavigator();
const MoreStackNav = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

function AuthNavigator() {
  return (
    <AuthStackNav.Navigator screenOptions={{ headerShown: false }}>
      <AuthStackNav.Screen name="Landing" component={LandingScreen} />
      <AuthStackNav.Screen name="Login" component={LoginScreen} />
      <AuthStackNav.Screen name="Signup" component={SignupScreen} />
    </AuthStackNav.Navigator>
  );
}

function HomeStack() {
  return (
    <HomeStackNav.Navigator screenOptions={{ headerShown: false }}>
      <HomeStackNav.Screen name="DashboardHome" component={DashboardScreen} />
    </HomeStackNav.Navigator>
  );
}

function SalesStack() {
  return (
    <SalesStackNav.Navigator screenOptions={{ headerShown: false }}>
      <SalesStackNav.Screen name="POSHome" component={POSScreen} />
      <SalesStackNav.Screen name="Receipt" component={ReceiptScreen} />
      <SalesStackNav.Screen name="SalesHistory" component={SalesHistoryScreen} />
      <SalesStackNav.Screen name="SaleDetail" component={SaleDetailScreen} />
    </SalesStackNav.Navigator>
  );
}

function CustomersStack() {
  return (
    <CustomersStackNav.Navigator screenOptions={{ headerShown: false }}>
      <CustomersStackNav.Screen name="CustomersList" component={CustomersListScreen} />
      <CustomersStackNav.Screen name="CustomerDetail" component={CustomerDetailScreen} />
      <CustomersStackNav.Screen name="CustomerForm" component={CustomerFormScreen} />
    </CustomersStackNav.Navigator>
  );
}

function InventoryStack() {
  return (
    <InventoryStackNav.Navigator screenOptions={{ headerShown: false }}>
      <InventoryStackNav.Screen name="ProductsList" component={ProductsListScreen} />
      <InventoryStackNav.Screen name="ProductForm" component={ProductFormScreen} />
      <InventoryStackNav.Screen name="InventoryLog" component={InventoryScreen} />
    </InventoryStackNav.Navigator>
  );
}

function MoreStack() {
  return (
    <MoreStackNav.Navigator screenOptions={{ headerShown: false }}>
      <MoreStackNav.Screen name="MoreMenu" component={MoreMenuScreen} />
      <MoreStackNav.Screen name="Expenses" component={ExpensesScreen} />
      <MoreStackNav.Screen name="ExpenseForm" component={ExpenseFormScreen} />
      <MoreStackNav.Screen name="Appointments" component={AppointmentsScreen} />
      <MoreStackNav.Screen name="AppointmentForm" component={AppointmentFormScreen} />
      <MoreStackNav.Screen name="FollowUps" component={FollowUpsScreen} />
      <MoreStackNav.Screen name="Staff" component={StaffScreen} />
      <MoreStackNav.Screen name="StaffForm" component={StaffFormScreen} />
      <MoreStackNav.Screen name="Reports" component={ReportsScreen} />
      <MoreStackNav.Screen name="Notifications" component={NotificationsScreen} />
      <MoreStackNav.Screen name="Search" component={SearchScreen} />
      <MoreStackNav.Screen name="Subscription" component={SubscriptionScreen} />
      <MoreStackNav.Screen name="Settings" component={SettingsScreen} />
      <MoreStackNav.Screen name="ClinicHMS" component={ClinicHMSScreen} />
      <MoreStackNav.Screen name="ReceptionTriage" component={ReceptionTriageScreen} />
      <MoreStackNav.Screen
        name="OPDQueue"
        component={OPDQueueScreen}
      />
      <MoreStackNav.Screen
        name="ClinicianConsultation"
        component={ClinicianConsultationScreen}
      />
      <MoreStackNav.Screen
        name="Laboratory"
        component={LaboratoryScreen}
      />
      <MoreStackNav.Screen
        name="Pharmacy"
        component={PharmacyScreen}
      />
      <MoreStackNav.Screen
        name="ClinicBilling"
        component={ClinicBillingScreen}
      />
      <MoreStackNav.Screen
        name="BillingConfiguration"
        component={BillingConfigurationScreen}
      />
    </MoreStackNav.Navigator>
  );
}

function MainTabs() {
  const t = useTheme();
  // SINGLE SOURCE OF TRUTH: computed exactly once per render here, then
  // passed as an explicit prop into AppTabBar (which never re-measures
  // independently). This guarantees the `tabBarPosition` the navigator is
  // configured with can never disagree with which bar variant actually
  // renders — that mismatch was the root cause of the previous mobile
  // layout regression (a desktop-style layout rendering inside the mobile
  // viewport, squeezed navigation, clipped/blank content).
  const isWide = useIsWideScreen();
  return (
    <Tabs.Navigator
      // Mobile: fixed BOTTOM navigation bar (5 primary destinations, POS
      // clearly labelled and always one tap away).
      // Desktop/tablet: a horizontal TOP navigation bar instead — the
      // mobile bottom bar is never forced onto larger screens, and no
      // desktop-only layout is ever forced onto a phone-sized viewport.
      // Both variants use React Navigation's native 'bottom'/'top'
      // positions (both simple "column" layouts) — never the 'left'/'right'
      // full-height "row" sidebar mode, which is what caused the earlier
      // regression. See components/AppTabBar.tsx for details.
      tabBar={(props) => <AppTabBar {...props} isWide={isWide} />}
      screenOptions={{
        headerShown: false,
        tabBarPosition: isWide ? 'top' : 'bottom',
      }}
    >
      <Tabs.Screen name="HomeTab" component={HomeStack} options={{ title: 'Home' }} />
      <Tabs.Screen name="SalesTab" component={SalesStack} options={{ title: 'POS' }} />
      <Tabs.Screen name="CustomersTab" component={CustomersStack} options={{ title: 'Customers' }} />
      <Tabs.Screen name="InventoryTab" component={InventoryStack} options={{ title: 'Inventory' }} />
      <Tabs.Screen name="MoreTab" component={MoreStack} options={{ title: 'More' }} />
    </Tabs.Navigator>
  );
}

function RootNavigator() {
  const t = useTheme();
  const { ready, user, business, isAdmin } = useAuth();

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}>
        <ActivityIndicator size="large" color={t.brand} />
      </View>
    );
  }

  if (!user) return <AuthNavigator />;
  if (isAdmin) return <AdminScreen />;
  if (business && !business.onboardingComplete) return <OnboardingScreen />;
  return <MainTabs />;
}

function AppShell() {
  const t = useTheme();
  return (
    <NavigationContainer>
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <RootNavigator />
      </View>
      <StatusBar style={t.dark ? 'light' : 'dark'} />
    </NavigationContainer>
  );
}

export default function App() {

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </SafeAreaProvider>
  );
}









