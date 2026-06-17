import AsyncStorage from "@react-native-async-storage/async-storage";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeLanguageProvider } from "./context/LangContext";

// ── Auth ──────────────────────────────────────────────────────────────────────
import SplashVideoScreen from "./app/SplashVideo";
import ForgotPasswordScreen from "./screens/ForgotPasswordScreen";
import LoginScreen from "./screens/LoginScreen";
import SignupScreen from "./screens/SignupScreen";

// ── Main (shared with Corporate Admin) ───────────────────────────────────────
import HomeScreen from "./screens/HomeScreen";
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
import SystemAdminHomeScreen from "./app/system-admin/home";
import HospitalGroupScreen from "./app/system-admin/hospital-group";
import ManageFPinScreen from "./app/system-admin/manage-fpin";
import MedicalCasesScreen from "./app/system-admin/medical-cases";
import OrganizationsScreen from "./app/system-admin/organizations";
import OtpBypassScreen from "./app/system-admin/otp-bypass";
import PermanentlyDeleteScreen from "./app/system-admin/permanently-delete";
import SystemAdminProfileScreen from "./app/system-admin/profile";
import FinancialReportsScreen from "./app/system-admin/reports/financial";
import SendCoinsScreen from "./app/system-admin/send-coins";
import SystemAdminSettingsScreen from "./app/system-admin/settings";
import WithdrawalsScreen from "./app/system-admin/withdrawals";

// ── Corporate Admin (unique screens only) ────────────────────────────────────
import AddSubAdminScreen from "./app/corporate-admin/add-sub-admin";
import ApiSettingsScreen from "./app/corporate-admin/api-settings";
import CoverletterScreen from "./app/corporate-admin/cover-letter";
import CorporateAdminHomeScreen from "./app/corporate-admin/home";
import SubAdminDashboardScreen from "./app/corporate-admin/sub-admin-dashboard";

// ── Navigator ─────────────────────────────────────────────────────────────────
export type RootStackParamList = {
  // Auth
  SplashVideo:    { nextRoute: keyof RootStackParamList };
  Login:          undefined;
  Signup:         undefined;
  ForgotPassword: undefined;

  // Main (shared with Corporate Admin)
  Home:      undefined;
  Panel:     undefined;
  Profile:   undefined;
  Insurance: undefined;
  Reports:   undefined;
  Settings:  undefined;

  // System Admin
  SystemAdminHome:     undefined;
  Organizations:       undefined;
  ActivityLog:         undefined;
  BlockUsers:          undefined;
  DeletePatient:       undefined;
  PermDelete:          undefined;
  HospitalGroup:       undefined;
  AccessRights:        undefined;
  ManageFPin:          undefined;
  SendCoins:           undefined;
  Withdrawals:         undefined;
  MedicalCases:        undefined;
  Approvals:           undefined;
  Discounts:           undefined;
  OtpBypass:           undefined;
  CreateAccount:       undefined;
  FinancialReports:    undefined;
  SystemAdminProfile:  undefined;
  SystemAdminSettings: undefined;

  // Corporate Admin (unique screens only)
  CorporateAdminHome: undefined;
  Coverletter:        undefined;
  SubAdminDashboard:  undefined;
  AddSubAdmin:        undefined;
  ApiSettings:        undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  const [ready, setReady] = useState(false);
  const [postSplashRoute, setPostSplashRoute] =
    useState<keyof RootStackParamList>("Login");

  useEffect(() => {
    (async () => {
      try {
        const token = await AsyncStorage.getItem("fdh_access_token");
        const role  = await AsyncStorage.getItem("fdh_role");
        if (token) {
          if (role === "System Admin") {
            setPostSplashRoute("SystemAdminHome");
          } else if (role === "Corporate Admin") {
            setPostSplashRoute("CorporateAdminHome");
          } else {
            setPostSplashRoute("Home");
          }
        } else {
          setPostSplashRoute("Login");
        }
      } catch (e) {
        console.warn("Boot error:", e);
        setPostSplashRoute("Login");
      } finally {
        setReady(true);
      }
    })();
  }, []);

  if (!ready) {
    return (
      <SafeAreaProvider>
        <ThemeLanguageProvider>
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
            <ActivityIndicator size="large" color="#2563eb" />
          </View>
        </ThemeLanguageProvider>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <ThemeLanguageProvider>
        <NavigationContainer>
          <Stack.Navigator
            initialRouteName="SplashVideo"
            screenOptions={{ headerShown: false, animation: "fade" }}
          >
            {/* ── Splash ── */}
            <Stack.Screen
              name="SplashVideo"
              component={SplashVideoScreen}
              initialParams={{ nextRoute: postSplashRoute }}
            />

            {/* ── Auth ── */}
            <Stack.Screen name="Login"          component={LoginScreen} />
            <Stack.Screen name="Signup"         component={SignupScreen} />
            <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />

            {/* ── Main (shared with Corporate Admin) ── */}
            <Stack.Screen name="Home"      component={HomeScreen} />
            <Stack.Screen name="Panel"     component={PanelScreen} />
            <Stack.Screen name="Profile"   component={ProfileScreen} />
            <Stack.Screen name="Insurance" component={InsuranceScreen} />
            <Stack.Screen name="Reports"   component={ReportsScreen} />
            <Stack.Screen name="Settings"  component={SettingsScreen} />

            {/* ── System Admin ── */}
            <Stack.Screen name="SystemAdminHome"     component={SystemAdminHomeScreen} />
            <Stack.Screen name="Organizations"       component={OrganizationsScreen} />
            <Stack.Screen name="ActivityLog"         component={ActivityLogScreen} />
            <Stack.Screen name="BlockUsers"          component={BlockUsersScreen} />
            <Stack.Screen name="DeletePatient"       component={DeletePatientScreen} />
            <Stack.Screen name="PermDelete"          component={PermanentlyDeleteScreen} />
            <Stack.Screen name="HospitalGroup"       component={HospitalGroupScreen} />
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

            {/* ── Corporate Admin (unique screens only) ── */}
            <Stack.Screen name="CorporateAdminHome" component={CorporateAdminHomeScreen} />
            <Stack.Screen name="Coverletter"        component={CoverletterScreen} />
            <Stack.Screen name="SubAdminDashboard"  component={SubAdminDashboardScreen} />
            <Stack.Screen name="AddSubAdmin"        component={AddSubAdminScreen} />
            <Stack.Screen name="ApiSettings"        component={ApiSettingsScreen} />

          </Stack.Navigator>
        </NavigationContainer>
      </ThemeLanguageProvider>
    </SafeAreaProvider>
  );
}