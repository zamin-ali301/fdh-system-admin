// app/system-admin/reports/financial.tsx
import Ionicons from "react-native-vector-icons/Ionicons";

import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useLang } from "../../../context/LangContext";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../../navigation/types";

// ─── Types ────────────────────────────────────────────────────────────────────
interface SummaryData {
  totalAmount: number;
  settled: number;
  dailySpend: number;
  monthlySpend: number;
  yearlySpend: number;
  outstanding: number;
}

interface GopRow {
  id: string | number;
  corporate: string;
  company: string;
  employeeName: string;
  issuedDate: string;
  folioNumber: string;
  patientName: string;
  gopNumber: string;
  admissionDate: string;
  dischargeDate: string;
  serviceType: string;
  amount: number;
  status: "PENDING" | "SETTLED" | "REJECTED" | string;
  deduction: number;
  netPayable: number;
  hospital: string;
  policyNumber: string;
}

interface Corporate {
  id: number;
  name: string;
  total: number;
  companies: { name: string; amount: number }[];
}

// ─── Mock data ────────────────────────────────────────────────────────────────
const CORPORATES_LIST = ["Sample Insurance CO", "AGICO", "jazzcash", "TechNova Solutions", "Test Corporate"];
const COMPANIES_LIST  = ["NATIONAL GRID COMPANY", "GLOBAL PHARMACEUTICALS", "PPHI SINDH", "Unassigned", "TELENOR PAKISTAN"];
const EMPLOYEES_LIST  = ["NOOR FATIMA", "AHMED RAZA", "SARA KHAN", "BILAL AHMAD", "FATIMA ZIA", "USMAN ALI", "HINA MALIK", "TARIQ MEHMOOD"];
const HOSPITALS_LIST  = ["Shaukat Khanum", "Aga Khan Hospital", "PIMS", "CMH Rawalpindi", "Services Hospital"];
const SERVICE_TYPES   = ["Default 1 Service", "OPD Service", "IPD Service", "Emergency", "Maternity"];

function generateMockRow(index: number): GopRow {
  const admDate = new Date(2026, 4, (index % 28) + 1);
  const disDate = new Date(admDate);
  disDate.setDate(disDate.getDate() + ((index % 5) + 1) * 3);
  const status  = index % 5 === 0 ? "PENDING" : index % 7 === 0 ? "REJECTED" : "SETTLED";
  return {
    id:            index + 1,
    corporate:     CORPORATES_LIST[index % CORPORATES_LIST.length],
    company:       COMPANIES_LIST[index % COMPANIES_LIST.length],
    employeeName:  EMPLOYEES_LIST[index % EMPLOYEES_LIST.length],
    issuedDate:    `${admDate.getMonth() + 1}/${admDate.getDate()}/${admDate.getFullYear()}`,
    folioNumber:   `2026/05/${String(index + 1).padStart(5, "0")}HH`,
    patientName:   EMPLOYEES_LIST[(index + 2) % EMPLOYEES_LIST.length],
    gopNumber:     `GOP-OPD-${9000 + index}`,
    admissionDate: admDate.toLocaleDateString("en-US"),
    dischargeDate: status === "PENDING" ? "—" : disDate.toLocaleDateString("en-US"),
    serviceType:   SERVICE_TYPES[index % SERVICE_TYPES.length],
    amount:        (index % 10 + 1) * 2000,
    status,
    deduction:     status === "REJECTED" ? (index % 3 + 1) * 500 : 0,
    netPayable:    status === "SETTLED"  ? (index % 10 + 1) * 1800 : 0,
    hospital:      HOSPITALS_LIST[index % HOSPITALS_LIST.length],
    policyNumber:  `POL-${String(10000 + index * 7).padStart(6, "0")}`,
  };
}

const ALL_MOCK_ROWS: GopRow[] = Array.from({ length: 226 }, (_, i) => generateMockRow(i));

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmt = (n: number) => {
  if (n >= 1_000_000) return `PKR ${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `PKR ${Math.round(n / 1_000)}K`;
  return `PKR ${n}`;
};

const STATUS_COLOR: Record<string, string> = {
  PENDING:  "#F59E0B",
  SETTLED:  "#10B981",
  REJECTED: "#EF4444",
};

const PER_PAGE_OPTIONS = [10, 25, 50];

// ─── CSV builders ─────────────────────────────────────────────────────────────
const csvCell = (val: string | number): string => {
  const s = String(val ?? "");
  return s.includes(",") || s.includes('"') || s.includes("\n")
    ? `"${s.replace(/"/g, '""')}"`
    : s;
};

function buildGopCsv(rows: GopRow[]): string {
  const header = [
    "No.", "Corporate", "Company", "Employee Name", "Patient Name",
    "Issued Date", "Folio Number", "GOP Number", "Policy Number",
    "Hospital", "Service Type", "Admission Date", "Discharge Date",
    "Status", "Amount (PKR)", "Deduction (PKR)", "Net Payable (PKR)",
  ].join(",");
  const body = rows.map((r, i) =>
    [
      i + 1, r.corporate, r.company, r.employeeName, r.patientName,
      r.issuedDate, r.folioNumber, r.gopNumber, r.policyNumber,
      r.hospital, r.serviceType, r.admissionDate, r.dischargeDate,
      r.status, r.amount, r.deduction, r.netPayable,
    ].map(csvCell).join(",")
  );
  return [header, ...body].join("\r\n");
}

function buildSummaryCsv(s: SummaryData): string {
  return [
    "Metric,Value (PKR)",
    `Total Amount,${s.totalAmount}`,
    `Settled,${s.settled}`,
    `Outstanding,${s.outstanding}`,
    `Daily Spend,${s.dailySpend}`,
    `Monthly Spend,${s.monthlySpend}`,
    `Yearly Spend,${s.yearlySpend}`,
  ].join("\r\n");
}

function buildCorporateCsv(corps: Corporate[]): string {
  const lines = ["Corporate ID,Corporate Name,Company,Amount (PKR),Total (PKR)"];
  corps.forEach((corp) => {
    corp.companies.forEach((c, idx) => {
      lines.push(
        [
          idx === 0 ? corp.id   : "",
          idx === 0 ? corp.name : "",
          c.name || "Unassigned",
          c.amount,
          idx === 0 ? corp.total : "",
        ].map(csvCell).join(",")
      );
    });
  });
  return lines.join("\r\n");
}

/**
 * Share CSV content using React Native's built-in Share API.
 * On iOS/Android this opens the native share sheet with the CSV as a plain-text message.
 * The user can copy the text, share to WhatsApp, email it, etc.
 */
async function shareAsCsv(filename: string, csv: string): Promise<void> {
  const ts      = new Date().toLocaleString();
  const message = `📊 ${filename}\nGenerated: ${ts}\n\n${csv}`;

  await Share.share(
    {
      title:   filename,
      message: Platform.OS === "android" ? message : csv,
      url:     Platform.OS === "ios"
        ? `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`
        : undefined,
    },
    { dialogTitle: `Export ${filename}` }
  );
}

// ─── Export Menu ──────────────────────────────────────────────────────────────
interface ExportOption {
  key:   "gop_all" | "gop_filtered" | "summary" | "corporates";
  label: string;
  sub:   string;
  icon:  string;
}

function ExportMenu({
  visible, onClose, onSelect, colors, isDark, activeTab,
}: {
  visible: boolean;
  onClose: () => void;
  onSelect: (k: ExportOption["key"]) => void;
  colors: any;
  isDark: boolean;
  activeTab: "summary" | "gop" | "corporate";
}) {
  const PRIMARY = colors.primary ?? "#2563EB";
  const TEXT    = colors.text    ?? (isDark ? "#F1F5F9" : "#111827");
  const BORDER  = isDark ? "#273449" : "#E5E7EB";
  const BG      = isDark ? "#0F172A" : "#FFFFFF";
  const MUTED   = isDark ? "#64748B" : "#6B7280";

  const allOptions: ExportOption[] = [
    { key: "gop_filtered", label: "Export Current View",  sub: "GOP rows matching active filters",  icon: "funnel-outline"         },
    { key: "gop_all",      label: "Export All GOP Rows",  sub: "All 226 records, no filters",       icon: "document-text-outline"  },
    { key: "summary",      label: "Export Summary Data",  sub: "Financial KPIs",                    icon: "stats-chart-outline"    },
    { key: "corporates",   label: "Export Corporates",    sub: "Corporate & subsidiary breakdown",  icon: "business-outline"       },
  ];

  // Float the most-relevant option to the top based on active tab
  const options =
    activeTab === "gop"       ? allOptions :
    activeTab === "corporate" ? [allOptions[3], allOptions[1], allOptions[2], allOptions[0]] :
                                [allOptions[2], allOptions[1], allOptions[3], allOptions[0]];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={emS.backdrop} activeOpacity={1} onPress={onClose} />
      <View style={[emS.card, { backgroundColor: BG, borderColor: BORDER }]}>

        {/* Header */}
        <View style={[emS.header, { borderBottomColor: BORDER }]}>
          <View style={emS.headerLeft}>
            <View style={[emS.headerIcon, { backgroundColor: PRIMARY + "18" }]}>
              <Ionicons name="download-outline" size={16} color={PRIMARY} />
            </View>
            <View>
              <Text style={[emS.title,   { color: TEXT  }]}>Export Data</Text>
              <Text style={[emS.titleSub, { color: MUTED }]}>Shared as text / CSV</Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={onClose}
            style={[emS.closeBtn, { backgroundColor: isDark ? "#1E293B" : "#F3F4F6" }]}
          >
            <Ionicons name="close" size={16} color={MUTED} />
          </TouchableOpacity>
        </View>

        {/* Options */}
        {options.map((opt, i) => (
          <TouchableOpacity
            key={opt.key}
            style={[
              emS.option,
              { borderTopColor: i === 0 ? "transparent" : BORDER },
            ]}
            onPress={() => { onClose(); onSelect(opt.key); }}
            activeOpacity={0.7}
          >
            <View style={[emS.optIcon, { backgroundColor: PRIMARY + "12" }]}>
              <Ionicons name={opt.icon as any} size={17} color={PRIMARY} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[emS.optLabel, { color: TEXT  }]}>{opt.label}</Text>
              <Text style={[emS.optSub,   { color: MUTED }]}>{opt.sub}</Text>
            </View>
            <Ionicons name="chevron-forward" size={13} color={MUTED} />
          </TouchableOpacity>
        ))}
      </View>
    </Modal>
  );
}

const emS = StyleSheet.create({
  backdrop:   { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.4)" },
  card: {
    position: "absolute",
    top: Platform.OS === "android" ? 68 : 88,
    right: 14,
    width: 295,
    borderRadius: 16,
    borderWidth: 0.5,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 24,
  },
  header:     { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 0.5 },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  headerIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  title:      { fontSize: 13, fontWeight: "800" },
  titleSub:   { fontSize: 10, marginTop: 1 },
  closeBtn:   { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  option:     { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 13, borderTopWidth: 0.5 },
  optIcon:    { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  optLabel:   { fontSize: 13, fontWeight: "700", marginBottom: 2 },
  optSub:     { fontSize: 10 },
});

// ─── Status Badge ─────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const color = STATUS_COLOR[status] ?? "#94A3B8";
  return (
    <View style={[sbS.wrap, { backgroundColor: color + "1A", borderColor: color + "66" }]}>
      <Text style={[sbS.txt, { color }]}>{status}</Text>
    </View>
  );
}
const sbS = StyleSheet.create({
  wrap: { borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2, borderWidth: 1 },
  txt:  { fontSize: 10, fontWeight: "700" },
});

// ─── Summary Card ─────────────────────────────────────────────────────────────
function SummaryCard({ label, value, icon, accent, colors }: {
  label: string; value: string; icon: string; accent: string; colors: any;
}) {
  return (
    <View style={[scS.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[scS.iconBox, { backgroundColor: accent + "18" }]}>
        <Ionicons name={icon as any} size={18} color={accent} />
      </View>
      <Text style={[scS.value, { color: accent }]}>{value}</Text>
      <Text style={[scS.label, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );
}
const scS = StyleSheet.create({
  card:    { width: 148, borderRadius: 14, padding: 12, borderWidth: 0.5, marginRight: 10, alignItems: "flex-start" },
  iconBox: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center", marginBottom: 7 },
  value:   { fontSize: 15, fontWeight: "800", marginBottom: 2 },
  label:   { fontSize: 10, fontWeight: "500" },
});

// ─── Corporate Card ───────────────────────────────────────────────────────────
function CorporateCard({ corp, colors }: { corp: Corporate; colors: any }) {
  const accent = corp.total >= 1_000_000 ? "#EF4444" : colors.primary;
  return (
    <View style={[ccS.card, { backgroundColor: colors.card, borderColor: accent }]}>
      <View style={ccS.header}>
        <View style={{ flex: 1 }}>
          <Text style={[ccS.name, { color: colors.text }]} numberOfLines={1}>{corp.name}</Text>
          <Text style={[ccS.id,   { color: colors.textSecondary }]}>ID: {corp.id}</Text>
        </View>
        <View>
          <Text style={[ccS.totalLbl, { color: colors.textSecondary }]}>TOTAL</Text>
          <Text style={[ccS.total,    { color: accent }]}>{fmt(corp.total)}</Text>
        </View>
      </View>
      <View style={[ccS.divider, { backgroundColor: colors.border }]} />
      {corp.companies.map((c, i) => (
        <View key={i} style={ccS.row}>
          <Text style={[ccS.cName, { color: colors.textSecondary }]} numberOfLines={1}>{c.name || "Unassigned"}</Text>
          <Text style={[ccS.cAmt,  { color: colors.text }]}>{fmt(c.amount)}</Text>
        </View>
      ))}
    </View>
  );
}
const ccS = StyleSheet.create({
  card:     { borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderTopWidth: 3 },
  header:   { flexDirection: "row", justifyContent: "space-between", marginBottom: 10 },
  name:     { fontSize: 13, fontWeight: "800" },
  id:       { fontSize: 10, marginTop: 2 },
  totalLbl: { fontSize: 9, fontWeight: "600", textAlign: "right" },
  total:    { fontSize: 14, fontWeight: "800", textAlign: "right" },
  divider:  { height: 1, marginBottom: 8 },
  row:      { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
  cName:    { fontSize: 11, flex: 1, marginRight: 8 },
  cAmt:     { fontSize: 11, fontWeight: "600" },
});

// ─── Detail Row ───────────────────────────────────────────────────────────────
function DetailBar({ label, value, accent, colors }: {
  label: string; value: string; accent?: string; colors: any;
}) {
  return (
    <View style={[dbS.row, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[dbS.label, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[dbS.value, { color: accent ?? colors.text }]} numberOfLines={1}>{value}</Text>
    </View>
  );
}
const dbS = StyleSheet.create({
  row:   { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderRadius: 9, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 6, borderWidth: 0.5 },
  label: { fontSize: 12, fontWeight: "500", flex: 1 },
  value: { fontSize: 12, fontWeight: "700", flex: 1, textAlign: "right" },
});

// ─── GOP Row Card ─────────────────────────────────────────────────────────────
function GopCard({ row, index, colors, onPress }: {
  row: GopRow; index: number; colors: any; onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[gcS.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={gcS.topRow}>
        <Text style={[gcS.num, { color: colors.textSecondary }]}>#{index + 1}</Text>
        <StatusBadge status={row.status} />
      </View>
      <Text style={[gcS.corporate, { color: colors.text }]} numberOfLines={1}>{row.corporate}</Text>
      <Text style={[gcS.company,   { color: colors.textSecondary }]} numberOfLines={1}>{row.company}</Text>
      <View style={[gcS.divider, { backgroundColor: colors.border }]} />
      <View style={gcS.metaRow}>
        <View style={gcS.metaItem}>
          <Ionicons name="person-outline" size={11} color={colors.textSecondary} />
          <Text style={[gcS.metaTxt, { color: colors.textSecondary }]} numberOfLines={1}>{row.employeeName}</Text>
        </View>
        <View style={gcS.metaItem}>
          <Ionicons name="calendar-outline" size={11} color={colors.textSecondary} />
          <Text style={[gcS.metaTxt, { color: colors.textSecondary }]}>{row.issuedDate}</Text>
        </View>
      </View>
      <View style={gcS.metaRow}>
        <View style={gcS.metaItem}>
          <Ionicons name="medical-outline" size={11} color={colors.textSecondary} />
          <Text style={[gcS.metaTxt, { color: colors.textSecondary }]} numberOfLines={1}>{row.hospital}</Text>
        </View>
        <View style={gcS.metaItem}>
          <Ionicons name="document-text-outline" size={11} color={colors.textSecondary} />
          <Text style={[gcS.metaTxt, { color: colors.textSecondary }]} numberOfLines={1}>{row.gopNumber}</Text>
        </View>
      </View>
      <View style={gcS.tapHint}>
        <Text style={[gcS.tapTxt, { color: colors.primary }]}>View Details</Text>
        <Ionicons name="chevron-forward" size={12} color={colors.primary} />
      </View>
    </TouchableOpacity>
  );
}
const gcS = StyleSheet.create({
  card:      { borderRadius: 14, padding: 13, marginBottom: 10, borderWidth: 0.5 },
  topRow:    { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  num:       { fontSize: 11, fontWeight: "600" },
  corporate: { fontSize: 13, fontWeight: "800", marginBottom: 2 },
  company:   { fontSize: 11, marginBottom: 8 },
  divider:   { height: 0.5, marginBottom: 8 },
  metaRow:   { flexDirection: "row", gap: 16, marginBottom: 6 },
  metaItem:  { flexDirection: "row", alignItems: "center", gap: 4, flex: 1 },
  metaTxt:   { fontSize: 11, flex: 1 },
  tapHint:   { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 2, marginTop: 2 },
  tapTxt:    { fontSize: 11, fontWeight: "700" },
});

// ─── Dropdown Selector ────────────────────────────────────────────────────────
function DropdownSelector({ label, value, options, onSelect, colors, isDark }: {
  label: string; value: string; options: string[];
  onSelect: (v: string) => void; colors: any; isDark: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ flex: 1, minWidth: 120 }}>
      <Text style={[ddS.label, { color: colors.textSecondary ?? "#94A3B8" }]}>{label}</Text>
      <TouchableOpacity
        style={[ddS.select, { borderColor: colors.border, backgroundColor: colors.card }]}
        onPress={() => setOpen(true)}
        activeOpacity={0.8}
      >
        <Text style={[ddS.selectTxt, { color: colors.text }]} numberOfLines={1}>{value}</Text>
        <Ionicons name="chevron-down" size={13} color={colors.textSecondary ?? "#94A3B8"} />
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={ddS.backdrop} activeOpacity={1} onPress={() => setOpen(false)} />
        <View style={[ddS.menu, { backgroundColor: isDark ? "#1E293B" : "#FFFFFF", borderColor: colors.border }]}>
          <Text style={[ddS.menuTitle, { color: colors.textSecondary ?? "#94A3B8", borderBottomColor: colors.border }]}>{label}</Text>
          <ScrollView style={{ maxHeight: 240 }}>
            {options.map((opt) => (
              <TouchableOpacity
                key={opt}
                style={[ddS.menuItem, opt === value && { backgroundColor: colors.primary + "15" }]}
                onPress={() => { onSelect(opt); setOpen(false); }}
              >
                <Text style={[ddS.menuItemTxt, { color: opt === value ? colors.primary : colors.text }]}>{opt}</Text>
                {opt === value && <Ionicons name="checkmark" size={14} color={colors.primary} />}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}
const ddS = StyleSheet.create({
  label:      { fontSize: 9, fontWeight: "700", letterSpacing: 0.5, marginBottom: 4, textTransform: "uppercase" },
  select:     { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 },
  selectTxt:  { fontSize: 12, flex: 1, marginRight: 4 },
  backdrop:   { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  menu:       { position: "absolute", left: 20, right: 20, top: "35%", borderRadius: 12, borderWidth: 1, overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 20 },
  menuTitle:  { fontSize: 11, fontWeight: "700", paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 0.5, textTransform: "uppercase", letterSpacing: 0.5 },
  menuItem:   { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 11 },
  menuItemTxt:{ fontSize: 13 },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function FinancialReportsScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";

  const PRIMARY = colors.primary    ?? "#2563EB";
  const TEXT    = colors.text       ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED   = isDark ? "#64748B" : "#6B7280";
  const BG      = colors.background ?? (isDark ? "#0D1117" : "#F1F5F9");
  const SURFACE = isDark ? "#1E293B" : "#FFFFFF";
  const BORDER  = isDark ? "#273449" : "#E5E7EB";

  const [tab,           setTab]           = useState<"summary" | "gop" | "corporate">("summary");
  const [exportOpen,    setExportOpen]    = useState(false);
  const [exporting,     setExporting]     = useState(false);
  const [summary,       setSummary]       = useState<SummaryData | null>(null);

  const [fCorporate,    setFCorporate]    = useState("All Corporates");
  const [fCompany,      setFCompany]      = useState("All Companies");
  const [fFrom,         setFFrom]         = useState("");
  const [fTo,           setFTo]           = useState("");
  const [fPolicySearch, setFPolicySearch] = useState("");
  const [fHospital,     setFHospital]     = useState("");
  const [fGopNumber,    setFGopNumber]    = useState("");
  const [search,        setSearch]        = useState("");
  const [filterOpen,    setFilterOpen]    = useState(false);
  const [statusFilter,  setStatusFilter]  = useState("ALL");
  const [gopPage,       setGopPage]       = useState(1);
  const [perPage,       setPerPage]       = useState(10);
  const [selectedRow,   setSelectedRow]   = useState<GopRow | null>(null);

  const [corporates, setCorporates] = useState<Corporate[]>([]);
  const [fromDate,   setFromDate]   = useState("");
  const [toDate,     setToDate]     = useState("");

  const uniqueCorporates = useMemo(() => ["All Corporates", ...Array.from(new Set(ALL_MOCK_ROWS.map((r) => r.corporate)))], []);
  const uniqueCompanies  = useMemo(() => ["All Companies",  ...Array.from(new Set(ALL_MOCK_ROWS.map((r) => r.company)))],   []);

  const filteredRows = useMemo(() => ALL_MOCK_ROWS.filter((r) => {
    if (fCorporate !== "All Corporates" && r.corporate !== fCorporate) return false;
    if (fCompany   !== "All Companies"  && r.company   !== fCompany)   return false;
    if (fPolicySearch.trim() && !r.policyNumber.toLowerCase().includes(fPolicySearch.toLowerCase()) && !r.folioNumber.toLowerCase().includes(fPolicySearch.toLowerCase())) return false;
    if (fHospital  !== "" && fHospital !== "All Hospitals" && !r.hospital.toLowerCase().includes(fHospital.toLowerCase())) return false;
    if (fGopNumber.trim() && !r.gopNumber.toLowerCase().includes(fGopNumber.toLowerCase())) return false;
    if (fFrom.trim()) { const d = new Date(fFrom); if (!isNaN(d.getTime()) && new Date(r.issuedDate) < d) return false; }
    if (fTo.trim())   { const d = new Date(fTo);   if (!isNaN(d.getTime()) && new Date(r.issuedDate) > d) return false; }
    if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      if (![r.corporate, r.company, r.employeeName, r.gopNumber, r.folioNumber, r.patientName, r.hospital].some((v) => v.toLowerCase().includes(q))) return false;
    }
    return true;
  }), [fCorporate, fCompany, fPolicySearch, fHospital, fGopNumber, fFrom, fTo, statusFilter, search]);

  const totalFiltered = filteredRows.length;
  const totalPages    = Math.max(1, Math.ceil(totalFiltered / perPage));
  const safePage      = Math.min(gopPage, totalPages);
  const pageRows      = useMemo(() => filteredRows.slice((safePage - 1) * perPage, safePage * perPage), [filteredRows, safePage, perPage]);

  useEffect(() => { setGopPage(1); }, [fCorporate, fCompany, fPolicySearch, fHospital, fGopNumber, fFrom, fTo, statusFilter, search, perPage]);

  useEffect(() => {
    setSummary({ totalAmount: 5_420_000, settled: 3_100_000, dailySpend: 48_000, monthlySpend: 1_200_000, yearlySpend: 5_420_000, outstanding: 2_320_000 });
  }, []);

  useEffect(() => {
    if (tab === "corporate") {
      setCorporates([
        { id: 42152, name: "aa",                           total: 300_000,   companies: [{ name: "Unassigned", amount: 300_000 }] },
        { id: 42418, name: "AGICO",                        total: 48_000,    companies: [{ name: "Unassigned", amount: 48_000  }] },
        { id: 73636, name: "Coverages",                    total: 1_000,     companies: [{ name: "A",          amount: 1_000   }] },
        { id: 73246, name: "Financial",                    total: 2_000,     companies: [{ name: "N", amount: 1_000 }, { name: "Ps19", amount: 1_000 }] },
        { id: 42362, name: "jazzcash",                     total: 2_600_000, companies: [{ name: "AGICO", amount: 10 }, { name: "Unassigned", amount: 2_600_000 }] },
        { id: 55104, name: "Sample Insurance CO",          total: 2_500_000, companies: [{ name: "ajiko", amount: 5_000 }, { name: "GLOBAL PHARMACEUTICALS (PVT) LTD", amount: 125_000 }, { name: "NATIONAL GRID COMPANY OF PAKISTAN", amount: 30_000 }, { name: "NATIONAL GRID COMPANY OF PAKISTAN (OPD)", amount: 940_000 }, { name: "PowerSoft19", amount: 0 }, { name: "PPHI SINDH", amount: 488_000 }, { name: "Unassigned", amount: 907_000 }] },
        { id: 40457, name: "TechNova Solutions (Pvt) Ltd", total: 30_000,    companies: [{ name: "Unassigned", amount: 30_000 }] },
        { id: 74394, name: "telenor",                      total: 50,        companies: [{ name: "AGICO", amount: 50 }] },
        { id: 52916, name: "Test Corporate System",        total: 1_100_000, companies: [{ name: "Company", amount: 6_000 }, { name: "fdh team", amount: 25_000 }, { name: "Powersoft19.1", amount: 329 }, { name: "powersoft19.2", amount: 629 }, { name: "ps19 gulberg", amount: 782_000 }, { name: "TELENOR PAKISTAN (PRIVATE) LIMITED", amount: 1 }, { name: "Unassigned", amount: 329_000 }, { name: "xyz", amount: 0 }] },
        { id: 60658, name: "TestH012",                     total: 1_000,     companies: [{ name: "ps19", amount: 0 }, { name: "Unassigned", amount: 1_000 }] },
      ]);
    }
  }, [tab]);

  // ── Export handler ──────────────────────────────────────────────────────────
  const handleExport = async (key: ExportOption["key"]) => {
    if (exporting) return;
    setExporting(true);
    try {
      const ts = new Date().toISOString().slice(0, 10); // e.g. 2026-06-17

      if (key === "gop_all" || key === "gop_filtered") {
        const rows     = key === "gop_all" ? ALL_MOCK_ROWS : filteredRows;
        const filename = key === "gop_all"
          ? `GOP_All_${ts}.csv`
          : `GOP_Filtered_${rows.length}rows_${ts}.csv`;

        if (rows.length === 0) {
          Alert.alert("Nothing to Export", "No records match the current filters.");
          return;
        }
        await shareAsCsv(filename, buildGopCsv(rows));

      } else if (key === "summary") {
        if (!summary) { Alert.alert("No Data", "Summary data is not loaded yet."); return; }
        await shareAsCsv(`Financial_Summary_${ts}.csv`, buildSummaryCsv(summary));

      } else if (key === "corporates") {
        if (corporates.length === 0) {
          Alert.alert(
            "No Corporate Data",
            "Open the Corporates tab first so the data loads, then export.",
          );
          return;
        }
        await shareAsCsv(`Corporates_${ts}.csv`, buildCorporateCsv(corporates));
      }
    } catch (err: any) {
      // "User cancelled" is not an error worth alerting
      const msg = String(err?.message ?? "").toLowerCase();
      if (!msg.includes("cancel") && !msg.includes("dismiss")) {
        Alert.alert("Export Failed", err?.message ?? "Something went wrong.");
      }
    } finally {
      setExporting(false);
    }
  };

  const s = styles(colors, isDark);

  const summaryCards = summary ? [
    { label: "Total Amount", value: fmt(summary.totalAmount),  icon: "cash-outline",             accent: PRIMARY    },
    { label: "Settled",      value: fmt(summary.settled),      icon: "checkmark-circle-outline", accent: "#10B981"  },
    { label: "Outstanding",  value: fmt(summary.outstanding),  icon: "time-outline",             accent: "#F59E0B"  },
    { label: "Daily Spend",  value: fmt(summary.dailySpend),   icon: "today-outline",            accent: "#6366F1"  },
    { label: "Monthly",      value: fmt(summary.monthlySpend), icon: "calendar-outline",         accent: "#EC4899"  },
    { label: "Yearly",       value: fmt(summary.yearlySpend),  icon: "trending-up-outline",      accent: "#8B5CF6"  },
  ] : [];

  const hasActiveFilters =
    fCorporate !== "All Corporates" || fCompany !== "All Companies" ||
    fPolicySearch !== "" || (fHospital !== "" && fHospital !== "All Hospitals") ||
    fGopNumber !== "" || fFrom !== "" || fTo !== "" || statusFilter !== "ALL";

  const clearAllFilters = () => {
    setFCorporate("All Corporates"); setFCompany("All Companies");
    setFFrom(""); setFTo(""); setFPolicySearch(""); setFHospital("");
    setFGopNumber(""); setStatusFilter("ALL"); setSearch("");
  };

  const pageButtons = useMemo(() => {
    const start = Math.max(1, Math.min(safePage - 2, totalPages - 4));
    return Array.from({ length: Math.min(5, totalPages) }, (_, i) => start + i);
  }, [safePage, totalPages]);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[s.safe, { backgroundColor: BG }]}>

        {/* ── Header ── */}
        <View style={[s.header, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
          <TouchableOpacity
            style={[s.backBox, { backgroundColor: PRIMARY + "18" }]}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={18} color={PRIMARY} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[s.headerTitle, { color: TEXT }]}>Financial Reports</Text>
            <Text style={[s.headerSub,   { color: MUTED }]}>GOP claims, settlements & corporate spend</Text>
          </View>
          <TouchableOpacity
            style={[s.exportBtn, { backgroundColor: exporting ? PRIMARY + "80" : PRIMARY }]}
            onPress={() => !exporting && setExportOpen(true)}
            disabled={exporting}
            activeOpacity={0.85}
          >
            <Ionicons name={exporting ? "hourglass-outline" : "download-outline"} size={15} color="#fff" />
            <Text style={s.exportTxt}>{exporting ? "…" : "Export"}</Text>
          </TouchableOpacity>
        </View>

        {/* ── Tabs ── */}
        <View style={[s.tabRow, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
          {(["summary", "gop", "corporate"] as const).map((t) => (
            <TouchableOpacity
              key={t}
              style={[s.tabBtn, tab === t && { borderBottomColor: PRIMARY, borderBottomWidth: 2.5 }]}
              onPress={() => setTab(t)}
            >
              <Text style={[s.tabTxt, { color: tab === t ? PRIMARY : MUTED }]}>
                {t === "summary" ? "Summary" : t === "gop" ? "GOP Table" : "Corporates"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ══════════ SUMMARY TAB ══════════ */}
        {tab === "summary" && (
          <ScrollView contentContainerStyle={s.pad} showsVerticalScrollIndicator={false}>
            <View style={s.overviewTitleRow}>
              <Text style={[s.secTitle, { color: TEXT, marginBottom: 0 }]}>Overview</Text>
              <View style={s.scrollHint}>
                <Text style={[s.scrollHintTxt, { color: MUTED }]}>scroll</Text>
                <Ionicons name="chevron-forward" size={13} color={MUTED} />
              </View>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 20, marginTop: 10 }}>
              {summaryCards.map((c) => <SummaryCard key={c.label} {...c} colors={colors} />)}
            </ScrollView>
            <Text style={[s.secTitle, { color: TEXT }]}>Quick Actions</Text>
            <View style={s.actionGrid}>
              {[
                { label: "Full Report",   icon: "document-text-outline", color: PRIMARY,   key: "gop_all"      as ExportOption["key"] },
                { label: "Export CSV",    icon: "download-outline",       color: "#10B981", key: "gop_filtered" as ExportOption["key"] },
                { label: "Summary Data",  icon: "stats-chart-outline",    color: "#F59E0B", key: "summary"      as ExportOption["key"] },
                { label: "Corporates",    icon: "business-outline",       color: "#6366F1", key: "corporates"   as ExportOption["key"] },
              ].map((a) => (
                <TouchableOpacity
                  key={a.label}
                  style={[s.actionCard, { backgroundColor: colors.card, borderColor: a.color + "44" }]}
                  onPress={() => handleExport(a.key)}
                  activeOpacity={0.8}
                >
                  <View style={[s.actionIcon, { backgroundColor: a.color + "18" }]}>
                    <Ionicons name={a.icon as any} size={22} color={a.color} />
                  </View>
                  <Text style={[s.actionLabel, { color: TEXT }]}>{a.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        )}

        {/* ══════════ GOP TABLE TAB ══════════ */}
        {tab === "gop" && (
          <View style={{ flex: 1 }}>
            <View style={[s.searchBarRow, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
              <View style={[s.searchWrap, { backgroundColor: colors.card, borderColor: BORDER }]}>
                <Ionicons name="search-outline" size={14} color={MUTED} />
                <TextInput
                  style={[s.searchInput, { color: TEXT }]}
                  placeholder="Search by name, GOP, folio"
                  placeholderTextColor={MUTED}
                  value={search}
                  onChangeText={setSearch}
                />
                {search.length > 0 && (
                  <TouchableOpacity onPress={() => setSearch("")}>
                    <Ionicons name="close-circle" size={14} color={MUTED} />
                  </TouchableOpacity>
                )}
              </View>
              <TouchableOpacity
                style={[s.filterIconBtn, { backgroundColor: hasActiveFilters ? PRIMARY : colors.card, borderColor: BORDER }]}
                onPress={() => setFilterOpen(true)}
              >
                <Ionicons name="options-outline" size={18} color={hasActiveFilters ? "#fff" : PRIMARY} />
                {hasActiveFilters && <View style={[s.filterActiveDot, { backgroundColor: "#fff" }]} />}
              </TouchableOpacity>
            </View>

            <View style={[s.recordBar, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
              <Text style={[s.recordCount, { color: MUTED }]}>
                {totalFiltered === 0
                  ? "No records"
                  : `${(safePage - 1) * perPage + 1}–${Math.min(safePage * perPage, totalFiltered)} of ${totalFiltered}`}
              </Text>
              <View style={s.perPageRow}>
                <Text style={[s.perPageLabel, { color: MUTED }]}>Per page:</Text>
                {PER_PAGE_OPTIONS.map((n) => (
                  <TouchableOpacity
                    key={n}
                    style={[s.perPageBtn, { backgroundColor: perPage === n ? PRIMARY : colors.card, borderColor: perPage === n ? PRIMARY : BORDER }]}
                    onPress={() => setPerPage(n)}
                  >
                    <Text style={[s.perPageTxt, { color: perPage === n ? "#fff" : MUTED }]}>{n}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
              {pageRows.length === 0 ? (
                <View style={s.emptyState}>
                  <Ionicons name="search-outline" size={36} color={MUTED} />
                  <Text style={[s.emptyTxt, { color: MUTED }]}>No matching records</Text>
                  {hasActiveFilters && (
                    <TouchableOpacity onPress={clearAllFilters} style={[s.clearAllBtn, { borderColor: PRIMARY }]}>
                      <Text style={[s.clearAllTxt, { color: PRIMARY }]}>Clear filters</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ) : (
                pageRows.map((row, i) => (
                  <GopCard
                    key={`${row.id}`}
                    row={row}
                    index={(safePage - 1) * perPage + i}
                    colors={colors}
                    onPress={() => setSelectedRow(row)}
                  />
                ))
              )}

              {totalPages > 1 && (
                <View style={s.pagination}>
                  <TouchableOpacity style={[s.pgBtn, { borderColor: BORDER }]} disabled={safePage === 1} onPress={() => setGopPage(1)}>
                    <Text style={[s.pgBtnTxt, { color: safePage === 1 ? MUTED : TEXT }]}>First</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[s.pgBtn, { borderColor: BORDER }]} disabled={safePage === 1} onPress={() => setGopPage((p) => p - 1)}>
                    <Text style={[s.pgBtnTxt, { color: safePage === 1 ? MUTED : TEXT }]}>‹</Text>
                  </TouchableOpacity>
                  {pageButtons.map((pg) => (
                    <TouchableOpacity
                      key={pg}
                      style={[s.pgBtn, { borderColor: BORDER, backgroundColor: pg === safePage ? PRIMARY : "transparent" }]}
                      onPress={() => setGopPage(pg)}
                    >
                      <Text style={[s.pgBtnTxt, { color: pg === safePage ? "#fff" : TEXT }]}>{pg}</Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity style={[s.pgBtn, { borderColor: BORDER }]} disabled={safePage === totalPages} onPress={() => setGopPage((p) => p + 1)}>
                    <Text style={[s.pgBtnTxt, { color: safePage === totalPages ? MUTED : TEXT }]}>›</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[s.pgBtn, { borderColor: BORDER }]} disabled={safePage === totalPages} onPress={() => setGopPage(totalPages)}>
                    <Text style={[s.pgBtnTxt, { color: safePage === totalPages ? MUTED : TEXT }]}>Last</Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          </View>
        )}

        {/* ══════════ CORPORATES TAB ══════════ */}
        {tab === "corporate" && (
          <ScrollView contentContainerStyle={s.pad} showsVerticalScrollIndicator={false}>
            <View style={[s.dateFilterRow, { backgroundColor: SURFACE, borderColor: BORDER }]}>
              <View style={s.dateGroup}>
                <Text style={[s.dateLabel, { color: MUTED }]}>FROM</Text>
                <TextInput style={[s.dateInput, { color: TEXT, borderColor: BORDER }]} placeholder="mm/dd/yyyy" placeholderTextColor={MUTED} value={fromDate} onChangeText={setFromDate} />
              </View>
              <View style={s.dateGroup}>
                <Text style={[s.dateLabel, { color: MUTED }]}>TO</Text>
                <TextInput style={[s.dateInput, { color: TEXT, borderColor: BORDER }]} placeholder="mm/dd/yyyy" placeholderTextColor={MUTED} value={toDate} onChangeText={setToDate} />
              </View>
              <TouchableOpacity style={[s.resetBtn, { borderColor: BORDER }]} onPress={() => { setFromDate(""); setToDate(""); }}>
                <Text style={[s.resetTxt, { color: TEXT }]}>Reset</Text>
              </TouchableOpacity>
            </View>
            <Text style={[s.secTitle, { color: TEXT, marginTop: 16 }]}>Corporate & Subsidiary Summary</Text>
            {Array.from({ length: Math.ceil(corporates.length / 2) }, (_, row) => (
              <View key={row} style={s.corpGrid}>
                {corporates.slice(row * 2, row * 2 + 2).map((corp) => (
                  <View key={corp.id} style={{ flex: 1 }}>
                    <CorporateCard corp={corp} colors={colors} />
                  </View>
                ))}
                {corporates.slice(row * 2, row * 2 + 2).length === 1 && <View style={{ flex: 1 }} />}
              </View>
            ))}
          </ScrollView>
        )}

        {/* ══════════ EXPORT MENU ══════════ */}
        <ExportMenu
          visible={exportOpen}
          onClose={() => setExportOpen(false)}
          onSelect={handleExport}
          colors={colors}
          isDark={isDark}
          activeTab={tab}
        />

        {/* ══════════ FILTER SIDEBAR ══════════ */}
        <Modal visible={filterOpen} transparent animationType="fade" onRequestClose={() => setFilterOpen(false)}>
          <TouchableOpacity style={s.modalBackdrop} activeOpacity={1} onPress={() => setFilterOpen(false)} />
          <View style={[s.filterSidebar, { backgroundColor: isDark ? "#0F172A" : "#FFFFFF" }]}>
            <View style={s.filterSidebarHeader}>
              <Text style={[s.filterSidebarTitle, { color: TEXT }]}>Filters</Text>
              <TouchableOpacity onPress={() => setFilterOpen(false)}>
                <Ionicons name="close" size={22} color={TEXT} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
              <Text style={[s.filterGroupLabel, { color: MUTED }]}>CORPORATES</Text>
              <View style={[s.sidebarSelectWrap, { borderColor: BORDER, backgroundColor: colors.surface }]}>
                {uniqueCorporates.map((opt) => (
                  <TouchableOpacity key={opt} style={[s.filterOption, { backgroundColor: fCorporate === opt ? PRIMARY + "18" : "transparent", borderColor: fCorporate === opt ? PRIMARY : BORDER }]} onPress={() => setFCorporate(opt)}>
                    <View style={[s.filterRadio, { borderColor: fCorporate === opt ? PRIMARY : BORDER }]}>
                      {fCorporate === opt && <View style={[s.filterRadioFill, { backgroundColor: PRIMARY }]} />}
                    </View>
                    <Text style={[s.filterOptionTxt, { color: fCorporate === opt ? PRIMARY : TEXT }]} numberOfLines={1}>{opt}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={[s.filterDividerH, { backgroundColor: BORDER }]} />
              <Text style={[s.filterGroupLabel, { color: MUTED }]}>COMPANIES</Text>
              <View style={[s.sidebarSelectWrap, { borderColor: BORDER, backgroundColor: colors.surface }]}>
                {uniqueCompanies.map((opt) => (
                  <TouchableOpacity key={opt} style={[s.filterOption, { backgroundColor: fCompany === opt ? PRIMARY + "18" : "transparent", borderColor: fCompany === opt ? PRIMARY : BORDER }]} onPress={() => setFCompany(opt)}>
                    <View style={[s.filterRadio, { borderColor: fCompany === opt ? PRIMARY : BORDER }]}>
                      {fCompany === opt && <View style={[s.filterRadioFill, { backgroundColor: PRIMARY }]} />}
                    </View>
                    <Text style={[s.filterOptionTxt, { color: fCompany === opt ? PRIMARY : TEXT }]} numberOfLines={1}>{opt}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={[s.filterDividerH, { backgroundColor: BORDER }]} />
              <Text style={[s.filterGroupLabel, { color: MUTED }]}>DATE RANGE</Text>
              <View style={s.dateRangeRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.filterSubLabel, { color: MUTED }]}>FROM</Text>
                  <TextInput style={[s.sidebarInput, { borderColor: BORDER, color: TEXT, backgroundColor: colors.card }]} placeholder="mm/dd/yyyy" placeholderTextColor={MUTED} value={fFrom} onChangeText={setFFrom} />
                </View>
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={[s.filterSubLabel, { color: MUTED }]}>TO</Text>
                  <TextInput style={[s.sidebarInput, { borderColor: BORDER, color: TEXT, backgroundColor: colors.card }]} placeholder="mm/dd/yyyy" placeholderTextColor={MUTED} value={fTo} onChangeText={setFTo} />
                </View>
              </View>

              <View style={[s.filterDividerH, { backgroundColor: BORDER }]} />
              <Text style={[s.filterGroupLabel, { color: MUTED }]}>POLICY / FOLIO NO</Text>
              <TextInput style={[s.sidebarInput, { borderColor: BORDER, color: TEXT, backgroundColor: colors.card }]} placeholder="Search No..." placeholderTextColor={MUTED} value={fPolicySearch} onChangeText={setFPolicySearch} />

              <View style={[s.filterDividerH, { backgroundColor: BORDER }]} />
              <Text style={[s.filterGroupLabel, { color: MUTED }]}>HOSPITAL</Text>
              <TextInput style={[s.sidebarInput, { borderColor: BORDER, color: TEXT, backgroundColor: colors.card }]} placeholder="Hospital name" placeholderTextColor={MUTED} value={fHospital === "All Hospitals" ? "" : fHospital} onChangeText={setFHospital} />

              <View style={[s.filterDividerH, { backgroundColor: BORDER }]} />
              <Text style={[s.filterGroupLabel, { color: MUTED }]}>GOP NUMBER</Text>
              <TextInput style={[s.sidebarInput, { borderColor: BORDER, color: TEXT, backgroundColor: colors.card }]} placeholder="GOP-100..." placeholderTextColor={MUTED} value={fGopNumber} onChangeText={setFGopNumber} />

              <View style={[s.filterDividerH, { backgroundColor: BORDER }]} />
              <Text style={[s.filterGroupLabel, { color: MUTED }]}>STATUS</Text>
              {["ALL", "PENDING", "SETTLED", "REJECTED"].map((st) => (
                <TouchableOpacity key={st} style={[s.filterOption, { backgroundColor: statusFilter === st ? PRIMARY + "18" : "transparent", borderColor: statusFilter === st ? PRIMARY : BORDER }]} onPress={() => setStatusFilter(st)}>
                  <View style={[s.filterRadio, { borderColor: statusFilter === st ? PRIMARY : BORDER }]}>
                    {statusFilter === st && <View style={[s.filterRadioFill, { backgroundColor: PRIMARY }]} />}
                  </View>
                  <Text style={[s.filterOptionTxt, { color: statusFilter === st ? PRIMARY : TEXT }]}>{st}</Text>
                  {st !== "ALL" && <StatusBadge status={st} />}
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={[s.filterFooter, { borderTopColor: BORDER }]}>
              <TouchableOpacity style={[s.filterClearBtn, { borderColor: BORDER }]} onPress={clearAllFilters}>
                <Text style={[s.filterClearTxt, { color: TEXT }]}>Clear All</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.filterApplyBtn, { backgroundColor: PRIMARY }]} onPress={() => setFilterOpen(false)}>
                <Text style={s.filterApplyTxt}>Apply</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* ══════════ ROW DETAIL BOTTOM SHEET ══════════ */}
        <Modal visible={!!selectedRow} transparent animationType="slide" onRequestClose={() => setSelectedRow(null)}>
          <TouchableOpacity style={s.modalBackdrop} activeOpacity={1} onPress={() => setSelectedRow(null)} />
          {selectedRow && (
            <View style={[s.detailSheet, { backgroundColor: isDark ? "#0F172A" : "#FFFFFF" }]}>
              <View style={[s.sheetHandle, { backgroundColor: BORDER }]} />
              <View style={s.detailHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.detailTitle, { color: TEXT }]} numberOfLines={1}>{selectedRow.corporate}</Text>
                  <Text style={[s.detailSub,   { color: MUTED }]}>{selectedRow.gopNumber}</Text>
                </View>
                <StatusBadge status={selectedRow.status} />
                <TouchableOpacity onPress={() => setSelectedRow(null)} style={{ marginLeft: 10 }}>
                  <Ionicons name="close" size={22} color={TEXT} />
                </TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16 }}>
                <DetailBar label="Corporate"    value={selectedRow.corporate}     colors={colors} />
                <DetailBar label="Company"      value={selectedRow.company}       colors={colors} />
                <DetailBar label="Employee"     value={selectedRow.employeeName}  colors={colors} />
                <DetailBar label="Patient"      value={selectedRow.patientName}   colors={colors} />
                <DetailBar label="Issued"       value={selectedRow.issuedDate}    colors={colors} />
                <DetailBar label="Folio No."    value={selectedRow.folioNumber}   colors={colors} />
                <DetailBar label="GOP No."      value={selectedRow.gopNumber}     colors={colors} />
                <DetailBar label="Policy No."   value={selectedRow.policyNumber}  colors={colors} />
                <DetailBar label="Hospital"     value={selectedRow.hospital}      colors={colors} />
                <DetailBar label="Service"      value={selectedRow.serviceType}   colors={colors} />
                <DetailBar label="Admission"    value={selectedRow.admissionDate} colors={colors} />
                <DetailBar label="Discharge"    value={selectedRow.dischargeDate} colors={colors} />
                <View style={[s.amountSection, { backgroundColor: colors.surface, borderColor: BORDER }]}>
                  <DetailBar label="Total"       value={fmt(selectedRow.amount)}     colors={colors} accent={PRIMARY}   />
                  <DetailBar label="Deduction"   value={fmt(selectedRow.deduction)}  colors={colors} accent="#EF4444"  />
                  <DetailBar label="Net Payable" value={fmt(selectedRow.netPayable)} colors={colors} accent="#10B981"  />
                </View>
              </ScrollView>
            </View>
          )}
        </Modal>

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

// ─── StyleSheet ───────────────────────────────────────────────────────────────
function styles(colors: any, isDark: boolean) {
  return StyleSheet.create({
    safe: { flex: 1 },

    header:      { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1 },
    backBox:     { width: 34, height: 34, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    headerTitle: { fontSize: 15, fontWeight: "700" },
    headerSub:   { fontSize: 11, marginTop: 1 },
    exportBtn:   { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
    exportTxt:   { color: "#fff", fontSize: 12, fontWeight: "700" },

    tabRow: { flexDirection: "row", borderBottomWidth: 0.5 },
    tabBtn: { flex: 1, alignItems: "center", paddingVertical: 11, borderBottomWidth: 2.5, borderBottomColor: "transparent" },
    tabTxt: { fontSize: 13, fontWeight: "700" },

    pad:              { padding: 16, paddingBottom: 40 },
    secTitle:         { fontSize: 15, fontWeight: "800", marginBottom: 12 },
    overviewTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 0 },
    scrollHint:       { flexDirection: "row", alignItems: "center", gap: 2 },
    scrollHintTxt:    { fontSize: 10, fontWeight: "500" },
    actionGrid:       { flexDirection: "row", flexWrap: "wrap", gap: 12 },
    actionCard:       { width: "46%", borderRadius: 14, padding: 14, alignItems: "center", borderWidth: 1, gap: 8 },
    actionIcon:       { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    actionLabel:      { fontSize: 12, fontWeight: "700", textAlign: "center" },

    searchBarRow:    { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 8, gap: 8, borderBottomWidth: 0.5 },
    searchWrap:      { flex: 1, flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6, borderWidth: 0.5 },
    searchInput:     { flex: 1, fontSize: 12, padding: 0 },
    filterIconBtn:   { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 0.5, position: "relative" },
    filterActiveDot: { position: "absolute", top: 5, right: 5, width: 6, height: 6, borderRadius: 3 },

    recordBar:    { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: 0.5 },
    recordCount:  { fontSize: 11 },
    perPageRow:   { flexDirection: "row", alignItems: "center", gap: 4 },
    perPageLabel: { fontSize: 10, marginRight: 2 },
    perPageBtn:   { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 6, borderWidth: 0.5 },
    perPageTxt:   { fontSize: 11, fontWeight: "700" },

    emptyState:  { alignItems: "center", paddingVertical: 50, gap: 10 },
    emptyTxt:    { fontSize: 14 },
    clearAllBtn: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 8, marginTop: 4 },
    clearAllTxt: { fontSize: 13, fontWeight: "700" },

    pagination: { flexDirection: "row", justifyContent: "center", gap: 4, paddingTop: 8, flexWrap: "wrap" },
    pgBtn:    { minWidth: 40, height: 34, borderRadius: 8, borderWidth: 0.5, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
    pgBtnTxt: { fontSize: 12, fontWeight: "700" },

    dateFilterRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, padding: 12, borderRadius: 12, borderWidth: 0.5, marginBottom: 4 },
    dateGroup:     { flex: 1, minWidth: 100 },
    dateLabel:     { fontSize: 9, fontWeight: "700", letterSpacing: 0.5, marginBottom: 4 },
    dateInput:     { borderWidth: 0.5, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6, fontSize: 12 },
    resetBtn:      { borderWidth: 0.5, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, alignSelf: "flex-end" },
    resetTxt:      { fontSize: 12, fontWeight: "600" },
    corpGrid:      { flexDirection: "row", gap: 10 },

    modalBackdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.45)" },

    filterSidebar:       { position: "absolute", top: 0, right: 0, bottom: 0, width: 260, paddingTop: Platform.OS === "android" ? 32 : 54, shadowColor: "#000", shadowOffset: { width: -4, height: 0 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 20 },
    filterSidebarHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12 },
    filterSidebarTitle:  { fontSize: 17, fontWeight: "800" },
    filterGroupLabel:    { fontSize: 10, fontWeight: "700", letterSpacing: 0.8, marginBottom: 8, marginTop: 4 },
    filterSubLabel:      { fontSize: 9, fontWeight: "600", letterSpacing: 0.5, marginBottom: 4, textTransform: "uppercase" as const },
    filterOption:        { flexDirection: "row" as const, alignItems: "center" as const, gap: 10, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 6, borderWidth: 0.5 },
    filterOptionTxt:     { fontSize: 13, fontWeight: "600" as const, flex: 1 },
    filterRadio:         { width: 18, height: 18, borderRadius: 9, borderWidth: 2, alignItems: "center" as const, justifyContent: "center" as const },
    filterRadioFill:     { width: 8, height: 8, borderRadius: 4 },
    filterDividerH:      { height: 1, marginVertical: 14 },
    sidebarSelectWrap:   { borderRadius: 10, borderWidth: 0.5, overflow: "hidden" as const, marginBottom: 4 },
    sidebarInput:        { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 9, fontSize: 12, marginBottom: 4 },
    dateRangeRow:        { flexDirection: "row" as const, gap: 0 },
    filterFooter:        { flexDirection: "row" as const, gap: 10, padding: 16, borderTopWidth: 0.5 },
    filterClearBtn:      { flex: 1, borderWidth: 1, borderRadius: 12, alignItems: "center" as const, paddingVertical: 12 },
    filterClearTxt:      { fontSize: 13, fontWeight: "700" as const },
    filterApplyBtn:      { flex: 1, borderRadius: 12, alignItems: "center" as const, paddingVertical: 12 },
    filterApplyTxt:      { fontSize: 13, fontWeight: "700" as const, color: "#fff" },

    detailSheet:  { position: "absolute", left: 0, right: 0, bottom: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: "82%", shadowColor: "#000", shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 20 },
    sheetHandle:  { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginTop: 10, marginBottom: 6 },
    detailHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 10, gap: 8 },
    detailTitle:  { fontSize: 15, fontWeight: "800" },
    detailSub:    { fontSize: 11, marginTop: 2 },
    amountSection:{ borderRadius: 12, padding: 4, borderWidth: 0.5, marginTop: 6 },
  });
}