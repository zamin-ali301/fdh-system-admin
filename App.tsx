// App.tsx
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeLanguageProvider } from "./context/LangContext";

// ── Auth ──────────────────────────────────────────────────────────────────────
import SplashVideoScreen from "./app/SplashVideo";
import ForgotPasswordScreen from "./screens/ForgotPasswordScreen";
import LoginScreen from "./screens/LoginScreen";
import SignupScreen from "./screens/SignupScreen";

// ── Main (shared with Corporate Admin) ───────────────────────────────────────
import InsuranceScreen from "./screens/InsuranceScreen";
import PanelScreen from "./screens/PanelScreen";
import ProfileScreen from "./screens/ProfileScreen";
import ReportsScreen from "./screens/ReportsScreen";
import SettingsScreen from "./screens/SettingsScreen";

// ── System Admin ──────────────────────────────────────────────────────────────
import AccessRightsScreen from "./app/system-admin/access-rights";
import ActivityLogScreen from "./app/system-admin/activity-log";
import ApprovalsScreen from "./app/system-admin/approvals";
import BlockUsersScreen from "./app/system-admin/block-users";
import CreateAccountScreen from "./app/system-admin/create-account";
import DeletePatientScreen from "./app/system-admin/delete-patient";
import DiscountsScreen from "./app/system-admin/discounts";
import FdhWalletScreen from "./app/system-admin/fdh-wallet";
import GroupDirectoriesScreen from "./app/system-admin/group-directories";
import SystemAdminHomeScreen from "./app/system-admin/home";
import ManageFPinScreen from "./app/system-admin/manage-fpin";
import MedicalCasesScreen from "./app/system-admin/medical-cases";
import OrganizationsScreen from "./app/system-admin/organizations";
import OtpBypassScreen from "./app/system-admin/otp-bypass";
import PermanentlyDeleteScreen from "./app/system-admin/permanently-delete";
import SystemAdminProfileScreen from "./app/system-admin/profile";
import FinancialReportsScreen from "./app/system-admin/reports/financial";
import RolesAndRightsScreen from "./app/system-admin/roles-and-rights";
import SendCoinsScreen from "./app/system-admin/send-coins";
import SystemAdminSettingsScreen from "./app/system-admin/settings";
import WithdrawalsScreen from "./app/system-admin/withdrawals";

// ── Corporate Admin (unique screens only) ────────────────────────────────────
import AddSubAdminScreen from "./app/corporate-admin/add-sub-admin";
import ApiSettingsScreen from "./app/corporate-admin/api-settings";
import CoverlettersScreen from "./app/corporate-admin/cover-letters";
import CorporateAdminHomeScreen from "./app/corporate-admin/home";
import SubAdminDashboardScreen from "./app/corporate-admin/sub-admin-dashboard";

// ── Types ─────────────────────────────────────────────────────────────────────
import type { RootStackParamList } from "./navigation/types";
export type { RootStackParamList };

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeLanguageProvider>
        <NavigationContainer>
          <Stack.Navigator
            initialRouteName="SplashVideo"
            screenOptions={{ headerShown: false, animation: "slide_from_right" }}
          >
            {/* ── Splash ── */}
            <Stack.Screen name="SplashVideo" component={SplashVideoScreen} />

            {/* ── Auth ── */}
            <Stack.Screen name="Login"          component={LoginScreen} />
            <Stack.Screen name="Signup"         component={SignupScreen} />
            <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />

            {/* ── Shared (used by both System Admin & Corporate Admin) ── */}
            <Stack.Screen name="Panel"     component={PanelScreen} />
            <Stack.Screen name="Profile"   component={ProfileScreen} />
            <Stack.Screen name="Reports"   component={ReportsScreen} />
            <Stack.Screen name="Settings"  component={SettingsScreen} />
            <Stack.Screen name="Insurance" component={InsuranceScreen} />

            {/* ── System Admin ── */}
            <Stack.Screen name="SystemAdminHome"     component={SystemAdminHomeScreen} />
            <Stack.Screen name="Organizations"       component={OrganizationsScreen} />
            <Stack.Screen name="ActivityLog"         component={ActivityLogScreen} />
            <Stack.Screen name="BlockUsers"          component={BlockUsersScreen} />
            <Stack.Screen name="DeletePatient"       component={DeletePatientScreen} />
            <Stack.Screen name="PermDelete"          component={PermanentlyDeleteScreen} />
            <Stack.Screen name="GroupDirectories"    component={GroupDirectoriesScreen} />
            <Stack.Screen name="AccessRights"        component={AccessRightsScreen} />
            <Stack.Screen name="ManageFPin"          component={ManageFPinScreen} />
            <Stack.Screen name="SendCoins"           component={SendCoinsScreen} />
            <Stack.Screen name="Withdrawals"         component={WithdrawalsScreen} />
            <Stack.Screen name="MedicalCases"        component={MedicalCasesScreen} />
            <Stack.Screen name="Approvals"           component={ApprovalsScreen} />
            <Stack.Screen name="Discounts"           component={DiscountsScreen} />
            <Stack.Screen name="OtpBypass"           component={OtpBypassScreen} />
            <Stack.Screen name="CreateAccount"       component={CreateAccountScreen} />
            <Stack.Screen name="FinancialReports"    component={FinancialReportsScreen} />
            <Stack.Screen name="SystemAdminProfile"  component={SystemAdminProfileScreen} />
            <Stack.Screen name="SystemAdminSettings" component={SystemAdminSettingsScreen} />
            <Stack.Screen name="RolesAndRights"      component={RolesAndRightsScreen} />
            <Stack.Screen name="FdhWallet"           component={FdhWalletScreen} />

            {/* ── Corporate Admin (unique screens only) ── */}
            <Stack.Screen name="Home"                component={CorporateAdminHomeScreen} />
            <Stack.Screen name="CoverLetters"       component={CoverlettersScreen} />
            <Stack.Screen name="SubAdminDashboard"  component={SubAdminDashboardScreen} />
            <Stack.Screen name="AddSubAdmin"        component={AddSubAdminScreen} />
            <Stack.Screen name="ApiSettings"        component={ApiSettingsScreen} />
          </Stack.Navigator>
        </NavigationContainer>
      </ThemeLanguageProvider>
    </SafeAreaProvider>
  );
}