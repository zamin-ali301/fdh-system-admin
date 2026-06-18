// navigation/types.ts
// Single source of truth for the navigation type.
// App.tsx re-exports this so both files stay in sync.

export type RootStackParamList = {
  // ── Auth ────────────────────────────────────────────────────────────────────
  SplashVideo:    { nextRoute: keyof RootStackParamList };
  Login:          undefined;
  Signup:         undefined;
  ForgotPassword: undefined;

  // ── Shared ──────────────────────────────────────────────────────────────────
  Panel:     undefined;
  Profile:   undefined;
  Insurance: undefined;
  Reports:   undefined;
  Settings:  undefined;

  // ── System Admin ─────────────────────────────────────────────────────────────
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

  // ── Corporate Admin ──────────────────────────────────────────────────────────
  Home:               undefined;
  CoverLetters:       undefined;
  SubAdminDashboard:  undefined;
  AddSubAdmin:        undefined;
  CorporateInsurance: undefined;
  CorporateReports:   undefined;
  CorporateProfile:   undefined;
  ApiSettings:        undefined;
};