// navigation/navItems.ts
// Single source of truth for ALL nav items (System Admin + Corporate Admin).
// Import this in every screen instead of maintaining local NAV_ITEMS arrays.

import type { RootStackParamList } from "./types";

export type NavItem = {
  label: string;
  icon: string;
  route: keyof RootStackParamList;
  hasChildren?: boolean;
  danger?: boolean;
};

// ── System Admin ──────────────────────────────────────────────────────────────

export const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: "Home",                icon: "home-outline",             route: "SystemAdminHome" },
  { label: "Create Account",      icon: "person-add-outline",       route: "CreateAccount" },
  { label: "Discounts",           icon: "pricetag-outline",         route: "Discounts" },
  { label: "Block Users",         icon: "ban-outline",              route: "BlockUsers" },
  { label: "Delete Patient",      icon: "person-remove-outline",    route: "DeletePatient" },
  { label: "Permanently Delete",  icon: "trash-outline",            route: "PermDelete" },
  { label: "Activity Log",        icon: "list-outline",             route: "ActivityLog" },
  { label: "OTP Bypass",          icon: "shield-half-outline",      route: "OtpBypass" },
  { label: "Withdrawal Requests", icon: "cash-outline",             route: "Withdrawals" },
  { label: "Medical Cases",       icon: "medkit-outline",           route: "MedicalCases" },
  { label: "Reports",             icon: "bar-chart-outline",        route: "FinancialReports", hasChildren: true },
  { label: "My Approvals",        icon: "checkmark-circle-outline", route: "Approvals" },
  { label: "Organizations",       icon: "business-outline",         route: "Organizations" },
  { label: "Group Directories",   icon: "medical-outline",          route: "GroupDirectories" },
  { label: "Access Rights",       icon: "key-outline",              route: "AccessRights" },
  { label: "Manage F-Pin",        icon: "lock-closed-outline",      route: "ManageFPin" },
  { label: "Send FDH-Coins",      icon: "wallet-outline",           route: "SendCoins" },
  {label:"Roles & Rights",        icon:"shield-checkmark-outline",  route:"RolesAndRights" },
  {label:"FDH Wallet",             icon:"wallet-outline",           route:"FdhWallet" },
];

export const ADMIN_NAV_BOTTOM: NavItem[] = [
  { label: "Settings", icon: "settings-outline", route: "SystemAdminSettings" },
  { label: "Profile",  icon: "person-outline",   route: "SystemAdminProfile" },
  { label: "Logout",   icon: "log-out-outline",  route: "Login", danger: true },
];

// ── Corporate Admin ───────────────────────────────────────────────────────────
// Reports / Profile / Insurance are the SAME shared screens System Admin uses
// (registered once in App.tsx) — no separate "Corporate..." screens exist.

export const CORPORATE_NAV_ITEMS: NavItem[] = [
  { label: "Home",              icon: "home-outline",             route: "Home" },
  { label: "Panel",             icon: "grid-outline",             route: "Panel" },
  { label: "Sub-Admin",         icon: "people-outline",           route: "SubAdminDashboard" },
  { label: "Add Sub-Admin",     icon: "person-add-outline",       route: "AddSubAdmin" },
  { label: "Insurance",         icon: "shield-checkmark-outline", route: "Insurance" },
  { label: "Cover Letter",      icon: "document-text-outline",    route: "CoverLetters" },
  { label: "Reports",           icon: "bar-chart-outline",        route: "Reports"},
  { label: "API Settings",      icon: "code-slash-outline",       route: "ApiSettings" },
  { label: "Reports Analytics", icon: "analytics-outline",        route: "ReportsAnalytics" },
];

export const CORPORATE_NAV_BOTTOM: NavItem[] = [
  { label: "Settings", icon: "settings-outline", route: "Settings" },
  { label: "Profile",  icon: "person-outline",   route: "Profile" },
  { label: "Logout",   icon: "log-out-outline",  route: "Login", danger: true },
];

export const HOSPITAL_NAV_ITEMS: NavItem[] = [
  { label: "Home",      icon: "home-outline",          route: "HospitalAdminHome" },
  { label: "Departments", icon: "business-outline",      route: "Departments" },
  { label: "Doctors",     icon: "medkit-outline",          route: "Doctors" },
  { label: "Create Admin", icon: "person-add-outline",     route: "CreateAdmin" },
  { label: "Pre-Intimations", icon: "notifications-outline", route: "PreIntimations" },
  { label: "Invoices",     icon: "receipt-outline",         route: "Invoices" },
  { label: "Financial Dashboard",      icon: "bar-chart-outline",       route: "FinancialDashboard" },
  { label: "Pre Intimation Status", icon: "alert-circle-outline", route: "PreIntimationStatus" },
  { label: "Issued GOP", icon: "alert-circle-outline", route: "IssuedGOP" },
  { label: "Financial Dashboard", icon: "bar-chart-outline", route: "FinancialDashboard" },
  { label: "My Approvals", icon: "checkmark-circle-outline", route: "MyApprovals" },
  { label: "Share Access", icon: "share-social-outline", route: "ShareAccess" },
  { label: "Services Management", icon: "construct-outline", route: "ServicesManagement" },
  { label:"Services List", icon:"document-text-outline", route:"ServicesList" },
  { label: "Services Status", icon:"document-text-outline", route:"ServicesStatus" },
  { label: "Request Withdrawal", icon:"cash-outline", route:"RequestWithdrawal" },
  { label: "Hospital Wallet", icon:"wallet-outline", route:"HospitalWallet" },
  { label: "My Cases", icon:"file-tray-full-outline", route:"MyCases" },
  { label: "Hospital Profile", icon:"person-outline", route:"HospitalProfile" },
];