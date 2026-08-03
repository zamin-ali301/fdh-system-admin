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
  GroupDirectories:    undefined;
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
  FdhWallet: { corporateId: number } | undefined;
  RolesAndRights: { roleId?: string; roleName?: string };

  // ── Corporate Admin ──────────────────────────────────────────────────────────
  Home:               undefined;
  CoverLetters:       undefined;
  SubAdminDashboard:  undefined;
  AddSubAdmin:        undefined;
  CorporateInsurance: undefined;
  CorporateReports:   undefined;
  CorporateProfile:   undefined;
  ApiSettings:        undefined;
  ReportsAnalytics:  undefined;

  // ── Hospital Admin ──────────────────────────────────────────────────────────
  HospitalAdminHome: undefined;
  // These three are hospital-scoped: they need the current hospital's org ID
  // to know which hospital's data to fetch. Optional because a screen can
  // still fall back to AsyncStorage's "fdh_hospital_id" if no param is passed.
  Departments:        { hospitalId?: string | number } | undefined;
  Doctors:            { hospitalId?: string | number } | undefined;
  HospitalProfile:    { hospitalId?: string | number } | undefined;
  CreateAdmin: undefined;
  PreIntimations:  undefined;
  Invoices:          undefined;
  FinancialDashboard: undefined;
  PreIntimationStatus: undefined;
  IssuedGOP: undefined;
  MyApprovals: undefined;
  ShareAccess: undefined;
  ServicesManagement: undefined;
  ServicesList: undefined;
  ServicesStatus: undefined;
  RequestWithdrawal: undefined;
  HospitalWallet: { hospitalId: number } | undefined;
  MyCases: undefined;
};