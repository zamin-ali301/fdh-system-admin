// app/system-admin/reports/financial.tsx
import Ionicons from "react-native-vector-icons/Ionicons";


import React, { useEffect, useMemo, useState } from "react";
import {
  Modal,
  Platform,
  ScrollView,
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

// ─── Mock data generator ──────────────────────────────────────────────────────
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

// ─── Detail Row (popup) ───────────────────────────────────────────────────────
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
function GopCard({
  row, index, colors, onPress,
}: { row: GopRow; index: number; colors: any; onPress: () => void }) {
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
function DropdownSelector({
  label, value, options, onSelect, colors, isDark,
}: {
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

  const [tab, setTab] = useState<"summary" | "gop" | "corporate">("summary");

  // ── Summary state ──
  const [summary, setSummary] = useState<SummaryData | null>(null);

  // ── GOP filter state ──────────────────────────────────────────────────────
  // Inline filter bar (matches screenshot exactly)
  const [fCorporate,   setFCorporate]   = useState("All Corporates");
  const [fCompany,     setFCompany]     = useState("All Companies");
  const [fFrom,        setFFrom]        = useState("");
  const [fTo,          setFTo]          = useState("");
  const [fPolicySearch,setFPolicySearch]= useState("");
  const [fHospital,    setFHospital]    = useState("");
  const [fGopNumber,   setFGopNumber]   = useState("");

  // Search + extra filter sidebar
  const [search,       setSearch]       = useState("");
  const [filterOpen,   setFilterOpen]   = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Pagination
  const [gopPage, setGopPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  // Detail popup
  const [selectedRow, setSelectedRow] = useState<GopRow | null>(null);

  // ── Corporate tab ──
  const [corporates, setCorporates] = useState<Corporate[]>([]);
  const [fromDate,   setFromDate]   = useState("");
  const [toDate,     setToDate]     = useState("");

  // ── Unique dropdown options ──
  const uniqueCorporates = useMemo(() => ["All Corporates", ...Array.from(new Set(ALL_MOCK_ROWS.map((r) => r.corporate)))], []);
  const uniqueCompanies  = useMemo(() => ["All Companies",  ...Array.from(new Set(ALL_MOCK_ROWS.map((r) => r.company)))], []);
  const uniqueHospitals  = useMemo(() => ["All Hospitals",  ...Array.from(new Set(ALL_MOCK_ROWS.map((r) => r.hospital)))], []);

  // ── Derived / filtered rows ────────────────────────────────────────────────
  const filteredRows = useMemo(() => {
    return ALL_MOCK_ROWS.filter((r) => {
      // Inline filter bar
      if (fCorporate !== "All Corporates" && r.corporate !== fCorporate) return false;
      if (fCompany   !== "All Companies"  && r.company   !== fCompany)   return false;
      if (fPolicySearch.trim() && !r.policyNumber.toLowerCase().includes(fPolicySearch.toLowerCase()) && !r.folioNumber.toLowerCase().includes(fPolicySearch.toLowerCase())) return false;
      if (fHospital  !== "" && fHospital !== "All Hospitals" && !r.hospital.toLowerCase().includes(fHospital.toLowerCase())) return false;
      if (fGopNumber.trim() && !r.gopNumber.toLowerCase().includes(fGopNumber.toLowerCase())) return false;
      // Date range filter
      if (fFrom.trim()) {
        const from = new Date(fFrom);
        const rowDate = new Date(r.issuedDate);
        if (!isNaN(from.getTime()) && rowDate < from) return false;
      }
      if (fTo.trim()) {
        const to = new Date(fTo);
        const rowDate = new Date(r.issuedDate);
        if (!isNaN(to.getTime()) && rowDate > to) return false;
      }
      // Status filter
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      // General search
      if (search.trim()) {
        const q = search.toLowerCase();
        const hit = [r.corporate, r.company, r.employeeName, r.gopNumber, r.folioNumber, r.patientName, r.hospital]
          .some((v) => v.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [fCorporate, fCompany, fPolicySearch, fHospital, fGopNumber, fFrom, fTo, statusFilter, search]);

  const totalFiltered = filteredRows.length;
  const totalPages    = Math.max(1, Math.ceil(totalFiltered / perPage));
  const safePage      = Math.min(gopPage, totalPages);

  // ← KEY FIX: correct slice so each page shows DIFFERENT rows
  const pageRows = useMemo(
    () => filteredRows.slice((safePage - 1) * perPage, safePage * perPage),
    [filteredRows, safePage, perPage]
  );

  // Reset page when any filter changes
  useEffect(() => { setGopPage(1); }, [fCorporate, fCompany, fPolicySearch, fHospital, fGopNumber, fFrom, fTo, statusFilter, search, perPage]);

  // Load summary
  useEffect(() => {
    setSummary({ totalAmount: 5_420_000, settled: 3_100_000, dailySpend: 48_000, monthlySpend: 1_200_000, yearlySpend: 5_420_000, outstanding: 2_320_000 });
  }, []);

  // Load corporates
  useEffect(() => {
    if (tab === "corporate") {
      setCorporates([
        { id: 42152, name: "aa",                        total: 300_000,   companies: [{ name: "Unassigned", amount: 300_000 }] },
        { id: 42418, name: "AGICO",                     total: 48_000,    companies: [{ name: "Unassigned", amount: 48_000  }] },
        { id: 73636, name: "Coverages",                 total: 1_000,     companies: [{ name: "A",          amount: 1_000   }] },
        { id: 73246, name: "Financial",                 total: 2_000,     companies: [{ name: "N", amount: 1_000 }, { name: "Ps19", amount: 1_000 }] },
        { id: 42362, name: "jazzcash",                  total: 2_600_000, companies: [{ name: "AGICO", amount: 10 }, { name: "Unassigned", amount: 2_600_000 }] },
        { id: 55104, name: "Sample Insurance CO",       total: 2_500_000, companies: [{ name: "ajiko", amount: 5_000 }, { name: "GLOBAL PHARMACEUTICALS (PVT) LTD", amount: 125_000 }, { name: "NATIONAL GRID COMPANY OF PAKISTAN", amount: 30_000 }, { name: "NATIONAL GRID COMPANY OF PAKISTAN (OPD)", amount: 940_000 }, { name: "PowerSoft19", amount: 0 }, { name: "PPHI SINDH", amount: 488_000 }, { name: "Unassigned", amount: 907_000 }] },
        { id: 40457, name: "TechNova Solutions (Pvt) Ltd", total: 30_000, companies: [{ name: "Unassigned", amount: 30_000 }] },
        { id: 74394, name: "telenor",                   total: 50,        companies: [{ name: "AGICO", amount: 50 }] },
        { id: 52916, name: "Test Corporate System",     total: 1_100_000, companies: [{ name: "Company", amount: 6_000 }, { name: "fdh team", amount: 25_000 }, { name: "Powersoft19.1", amount: 329 }, { name: "powersoft19.2", amount: 629 }, { name: "ps19 gulberg", amount: 782_000 }, { name: "TELENOR PAKISTAN (PRIVATE) LIMITED", amount: 1 }, { name: "Unassigned", amount: 329_000 }, { name: "xyz", amount: 0 }] },
        { id: 60658, name: "TestH012",                  total: 1_000,     companies: [{ name: "ps19", amount: 0 }, { name: "Unassigned", amount: 1_000 }] },
      ]);
    }
  }, [tab]);

  const s = styles(colors, isDark);

  const summaryCards = summary ? [
    { label: "Total Amount",  value: fmt(summary.totalAmount),  icon: "cash-outline",              accent: colors.primary },
    { label: "Settled",       value: fmt(summary.settled),      icon: "checkmark-circle-outline",  accent: "#10B981" },
    { label: "Outstanding",   value: fmt(summary.outstanding),  icon: "time-outline",              accent: "#F59E0B" },
    { label: "Daily Spend",   value: fmt(summary.dailySpend),   icon: "today-outline",             accent: "#6366F1" },
    { label: "Monthly",       value: fmt(summary.monthlySpend), icon: "calendar-outline",          accent: "#EC4899" },
    { label: "Yearly",        value: fmt(summary.yearlySpend),  icon: "trending-up-outline",       accent: "#8B5CF6" },
  ] : [];

  const hasActiveFilters = fCorporate !== "All Corporates" || fCompany !== "All Companies" || fPolicySearch !== "" || fHospital !== "" && fHospital !== "All Hospitals" || fGopNumber !== "" || fFrom !== "" || fTo !== "" || statusFilter !== "ALL";

  const clearAllFilters = () => {
    setFCorporate("All Corporates");
    setFCompany("All Companies");
    setFFrom(""); setFTo("");
    setFPolicySearch(""); setFHospital(""); setFGopNumber("");
    setStatusFilter("ALL"); setSearch("");
  };

  // Pagination range (5 pages around current)
  const pageButtons = useMemo(() => {
    const start = Math.max(1, Math.min(safePage - 2, totalPages - 4));
    return Array.from({ length: Math.min(5, totalPages) }, (_, i) => start + i);
  }, [safePage, totalPages]);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[s.safe, { backgroundColor: colors.background }]}>

        {/* ── Header ── */}
        <View style={[s.header, { backgroundColor: colors.background, borderBottomColor: colors.border }]}>
          <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={colors.primary} />
          </TouchableOpacity>
          <Text style={[s.headerTitle, { color: colors.text }]}>Financial Reports</Text>
          <TouchableOpacity style={[s.exportBtn, { backgroundColor: colors.primary }]}>
            <Ionicons name="download-outline" size={15} color="#fff" />
            <Text style={s.exportTxt}>Export</Text>
          </TouchableOpacity>
        </View>

        {/* ── Tab Selector ── */}
        <View style={[s.tabRow, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          {(["summary", "gop", "corporate"] as const).map((t) => (
            <TouchableOpacity
              key={t}
              style={[s.tabBtn, tab === t && { borderBottomColor: colors.primary, borderBottomWidth: 2.5 }]}
              onPress={() => setTab(t)}
            >
              <Text style={[s.tabTxt, { color: tab === t ? colors.primary : colors.textSecondary }]}>
                {t === "summary" ? "Summary" : t === "gop" ? "GOP Table" : "Corporates"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ══════════ SUMMARY TAB ══════════ */}
        {tab === "summary" && (
          <ScrollView contentContainerStyle={s.pad} showsVerticalScrollIndicator={false}>
            {/* Overview title + scroll-right hint arrow */}
            <View style={s.overviewTitleRow}>
              <Text style={[s.secTitle, { color: colors.text, marginBottom: 0 }]}>Overview</Text>
              <View style={s.scrollHint}>
                <Text style={[s.scrollHintTxt, { color: colors.textSecondary ?? "#94A3B8" }]}>scroll</Text>
                <Ionicons name="chevron-forward" size={13} color={colors.textSecondary ?? "#94A3B8"} />
              </View>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 20, marginTop: 10 }}>
              {summaryCards.map((c) => <SummaryCard key={c.label} {...c} colors={colors} />)}
            </ScrollView>
            <Text style={[s.secTitle, { color: colors.text }]}>Quick Actions</Text>
            <View style={s.actionGrid}>
              {[
                { label: "Full Report",   icon: "document-text-outline", color: colors.primary },
                { label: "Export CSV",    icon: "download-outline",       color: "#10B981" },
                { label: "Backfill Data", icon: "refresh-outline",        color: "#F59E0B" },
                { label: "Filter Corps",  icon: "filter-outline",         color: "#6366F1" },
              ].map((a) => (
                <TouchableOpacity key={a.label} style={[s.actionCard, { backgroundColor: colors.card, borderColor: a.color + "44" }]}>
                  <View style={[s.actionIcon, { backgroundColor: a.color + "18" }]}>
                    <Ionicons name={a.icon as any} size={22} color={a.color} />
                  </View>
                  <Text style={[s.actionLabel, { color: colors.text }]}>{a.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        )}

        {/* ══════════ GOP TABLE TAB ══════════ */}
        {tab === "gop" && (
          <View style={{ flex: 1 }}>

            {/* ── 1. Search bar + filter icon ── */}
            <View style={[s.searchBarRow, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
              <View style={[s.searchWrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Ionicons name="search-outline" size={14} color={colors.textSecondary} />
                <TextInput
                  style={[s.searchInput, { color: colors.text }]}
                  placeholder="Search by name, GOP, folio, hospital…"
                  placeholderTextColor={colors.textSecondary}
                  value={search}
                  onChangeText={setSearch}
                />
                {search.length > 0 && (
                  <TouchableOpacity onPress={() => setSearch("")}>
                    <Ionicons name="close-circle" size={14} color={colors.textSecondary} />
                  </TouchableOpacity>
                )}
              </View>
              <TouchableOpacity
                style={[s.filterIconBtn, {
                  backgroundColor: hasActiveFilters ? colors.primary : colors.card,
                  borderColor: colors.border,
                }]}
                onPress={() => setFilterOpen(true)}
              >
                <Ionicons name="options-outline" size={18} color={hasActiveFilters ? "#fff" : colors.primary} />
                {hasActiveFilters && <View style={[s.filterActiveDot, { backgroundColor: "#fff" }]} />}
              </TouchableOpacity>
            </View>

            {/* ── 3. Record count + per-page bar — BELOW search, OUTSIDE scroll ── */}
            <View style={[s.recordBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
              <Text style={[s.recordCount, { color: colors.textSecondary }]}>
                {totalFiltered === 0
                  ? "No records found"
                  : `Showing ${(safePage - 1) * perPage + 1}–${Math.min(safePage * perPage, totalFiltered)} of ${totalFiltered} records`}
              </Text>
              <View style={s.perPageRow}>
                <Text style={[s.perPageLabel, { color: colors.textSecondary }]}>Per page:</Text>
                {PER_PAGE_OPTIONS.map((n) => (
                  <TouchableOpacity
                    key={n}
                    style={[s.perPageBtn, {
                      backgroundColor: perPage === n ? colors.primary : colors.card,
                      borderColor: perPage === n ? colors.primary : colors.border,
                    }]}
                    onPress={() => setPerPage(n)}
                  >
                    <Text style={[s.perPageTxt, { color: perPage === n ? "#fff" : colors.textSecondary }]}>{n}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* ── 4. Card list (scrollable) ── */}
            <ScrollView
              contentContainerStyle={{ padding: 12, paddingBottom: 30 }}
              showsVerticalScrollIndicator={false}
            >
              {pageRows.length === 0 ? (
                <View style={s.emptyState}>
                  <Ionicons name="search-outline" size={36} color={colors.textSecondary} />
                  <Text style={[s.emptyTxt, { color: colors.textSecondary }]}>No matching records</Text>
                  {hasActiveFilters && (
                    <TouchableOpacity onPress={clearAllFilters} style={[s.clearAllBtn, { borderColor: colors.primary }]}>
                      <Text style={[s.clearAllTxt, { color: colors.primary }]}>Clear all filters</Text>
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

              {/* ── 5. Pagination ── */}
              {totalPages > 1 && (
                <View style={s.pagination}>
                  <TouchableOpacity
                    style={[s.pgBtn, { borderColor: colors.border }]}
                    disabled={safePage === 1}
                    onPress={() => setGopPage(1)}
                  >
                    <Text style={[s.pgBtnTxt, { color: safePage === 1 ? colors.textSecondary : colors.text }]}>First</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.pgBtn, { borderColor: colors.border }]}
                    disabled={safePage === 1}
                    onPress={() => setGopPage((p) => p - 1)}
                  >
                    <Text style={[s.pgBtnTxt, { color: safePage === 1 ? colors.textSecondary : colors.text }]}>‹</Text>
                  </TouchableOpacity>
                  {pageButtons.map((pg) => (
                    <TouchableOpacity
                      key={pg}
                      style={[s.pgBtn, {
                        borderColor: colors.border,
                        backgroundColor: pg === safePage ? colors.primary : "transparent",
                      }]}
                      onPress={() => setGopPage(pg)}
                    >
                      <Text style={[s.pgBtnTxt, { color: pg === safePage ? "#fff" : colors.text }]}>{pg}</Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity
                    style={[s.pgBtn, { borderColor: colors.border }]}
                    disabled={safePage === totalPages}
                    onPress={() => setGopPage((p) => p + 1)}
                  >
                    <Text style={[s.pgBtnTxt, { color: safePage === totalPages ? colors.textSecondary : colors.text }]}>›</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.pgBtn, { borderColor: colors.border }]}
                    disabled={safePage === totalPages}
                    onPress={() => setGopPage(totalPages)}
                  >
                    <Text style={[s.pgBtnTxt, { color: safePage === totalPages ? colors.textSecondary : colors.text }]}>Last</Text>
                  </TouchableOpacity>
                </View>
              )}
            </ScrollView>
          </View>
        )}

        {/* ══════════ CORPORATES TAB ══════════ */}
        {tab === "corporate" && (
          <ScrollView contentContainerStyle={s.pad} showsVerticalScrollIndicator={false}>
            <View style={[s.dateFilterRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={s.dateGroup}>
                <Text style={[s.dateLabel, { color: colors.textSecondary }]}>FROM</Text>
                <TextInput
                  style={[s.dateInput, { color: colors.text, borderColor: colors.border }]}
                  placeholder="mm/dd/yyyy"
                  placeholderTextColor={colors.textSecondary}
                  value={fromDate}
                  onChangeText={setFromDate}
                />
              </View>
              <View style={s.dateGroup}>
                <Text style={[s.dateLabel, { color: colors.textSecondary }]}>TO</Text>
                <TextInput
                  style={[s.dateInput, { color: colors.text, borderColor: colors.border }]}
                  placeholder="mm/dd/yyyy"
                  placeholderTextColor={colors.textSecondary}
                  value={toDate}
                  onChangeText={setToDate}
                />
              </View>
              <TouchableOpacity
                style={[s.resetBtn, { borderColor: colors.border }]}
                onPress={() => { setFromDate(""); setToDate(""); }}
              >
                <Text style={[s.resetTxt, { color: colors.text }]}>Reset</Text>
              </TouchableOpacity>
            </View>
            <Text style={[s.secTitle, { color: colors.text, marginTop: 16 }]}>Corporate & Subsidiary Summary</Text>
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

        {/* ══════════ FULL FILTER SIDEBAR ══════════ */}
        <Modal visible={filterOpen} transparent animationType="fade" onRequestClose={() => setFilterOpen(false)}>
          <TouchableOpacity style={s.modalBackdrop} activeOpacity={1} onPress={() => setFilterOpen(false)} />
          <View style={[s.filterSidebar, { backgroundColor: isDark ? "#0F172A" : "#FFFFFF" }]}>
            <View style={s.filterSidebarHeader}>
              <Text style={[s.filterSidebarTitle, { color: colors.text }]}>Filters</Text>
              <TouchableOpacity onPress={() => setFilterOpen(false)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>

              {/* ── Corporates ── */}
              <Text style={[s.filterGroupLabel, { color: colors.textSecondary }]}>CORPORATES</Text>
              <View style={[s.sidebarSelectWrap, { borderColor: colors.border, backgroundColor: colors.surface }]}>
                {uniqueCorporates.map((opt) => (
                  <TouchableOpacity
                    key={opt}
                    style={[s.filterOption, {
                      backgroundColor: fCorporate === opt ? colors.primary + "18" : "transparent",
                      borderColor:     fCorporate === opt ? colors.primary : colors.border,
                    }]}
                    onPress={() => setFCorporate(opt)}
                  >
                    <View style={[s.filterRadio, { borderColor: fCorporate === opt ? colors.primary : colors.border }]}>
                      {fCorporate === opt && <View style={[s.filterRadioFill, { backgroundColor: colors.primary }]} />}
                    </View>
                    <Text style={[s.filterOptionTxt, { color: fCorporate === opt ? colors.primary : colors.text }]} numberOfLines={1}>{opt}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={[s.filterDividerH, { backgroundColor: colors.border }]} />

              {/* ── Companies ── */}
              <Text style={[s.filterGroupLabel, { color: colors.textSecondary }]}>COMPANIES</Text>
              <View style={[s.sidebarSelectWrap, { borderColor: colors.border, backgroundColor: colors.surface }]}>
                {uniqueCompanies.map((opt) => (
                  <TouchableOpacity
                    key={opt}
                    style={[s.filterOption, {
                      backgroundColor: fCompany === opt ? colors.primary + "18" : "transparent",
                      borderColor:     fCompany === opt ? colors.primary : colors.border,
                    }]}
                    onPress={() => setFCompany(opt)}
                  >
                    <View style={[s.filterRadio, { borderColor: fCompany === opt ? colors.primary : colors.border }]}>
                      {fCompany === opt && <View style={[s.filterRadioFill, { backgroundColor: colors.primary }]} />}
                    </View>
                    <Text style={[s.filterOptionTxt, { color: fCompany === opt ? colors.primary : colors.text }]} numberOfLines={1}>{opt}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={[s.filterDividerH, { backgroundColor: colors.border }]} />

              {/* ── Date Range ── */}
              <Text style={[s.filterGroupLabel, { color: colors.textSecondary }]}>DATE RANGE</Text>
              <View style={s.dateRangeRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.filterSubLabel, { color: colors.textSecondary }]}>FROM</Text>
                  <TextInput
                    style={[s.sidebarInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                    placeholder="mm/dd/yyyy"
                    placeholderTextColor={colors.textSecondary ?? "#94A3B8"}
                    value={fFrom}
                    onChangeText={setFFrom}
                  />
                </View>
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Text style={[s.filterSubLabel, { color: colors.textSecondary }]}>TO</Text>
                  <TextInput
                    style={[s.sidebarInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                    placeholder="mm/dd/yyyy"
                    placeholderTextColor={colors.textSecondary ?? "#94A3B8"}
                    value={fTo}
                    onChangeText={setFTo}
                  />
                </View>
              </View>

              <View style={[s.filterDividerH, { backgroundColor: colors.border }]} />

              {/* ── Policy / Folio No ── */}
              <Text style={[s.filterGroupLabel, { color: colors.textSecondary }]}>POLICY / FOLIO NO</Text>
              <TextInput
                style={[s.sidebarInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                placeholder="Search No..."
                placeholderTextColor={colors.textSecondary ?? "#94A3B8"}
                value={fPolicySearch}
                onChangeText={setFPolicySearch}
              />

              <View style={[s.filterDividerH, { backgroundColor: colors.border }]} />

              {/* ── Hospital ── */}
              <Text style={[s.filterGroupLabel, { color: colors.textSecondary }]}>HOSPITAL</Text>
              <TextInput
                style={[s.sidebarInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                placeholder="Hospital Name"
                placeholderTextColor={colors.textSecondary ?? "#94A3B8"}
                value={fHospital === "All Hospitals" ? "" : fHospital}
                onChangeText={setFHospital}
              />

              <View style={[s.filterDividerH, { backgroundColor: colors.border }]} />

              {/* ── GOP Number ── */}
              <Text style={[s.filterGroupLabel, { color: colors.textSecondary }]}>GOP NUMBER (TYPE)</Text>
              <TextInput
                style={[s.sidebarInput, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                placeholder="GOP-100..."
                placeholderTextColor={colors.textSecondary ?? "#94A3B8"}
                value={fGopNumber}
                onChangeText={setFGopNumber}
              />

              <View style={[s.filterDividerH, { backgroundColor: colors.border }]} />

              {/* ── Status ── */}
              <Text style={[s.filterGroupLabel, { color: colors.textSecondary }]}>STATUS</Text>
              {["ALL", "PENDING", "SETTLED", "REJECTED"].map((st) => (
                <TouchableOpacity
                  key={st}
                  style={[s.filterOption, {
                    backgroundColor: statusFilter === st ? colors.primary + "18" : "transparent",
                    borderColor:     statusFilter === st ? colors.primary : colors.border,
                  }]}
                  onPress={() => setStatusFilter(st)}
                >
                  <View style={[s.filterRadio, { borderColor: statusFilter === st ? colors.primary : colors.border }]}>
                    {statusFilter === st && <View style={[s.filterRadioFill, { backgroundColor: colors.primary }]} />}
                  </View>
                  <Text style={[s.filterOptionTxt, { color: statusFilter === st ? colors.primary : colors.text }]}>{st}</Text>
                  {st !== "ALL" && <StatusBadge status={st} />}
                </TouchableOpacity>
              ))}

            </ScrollView>

            {/* Footer buttons */}
            <View style={[s.filterFooter, { borderTopColor: colors.border }]}>
              <TouchableOpacity
                style={[s.filterClearBtn, { borderColor: colors.border }]}
                onPress={clearAllFilters}
              >
                <Text style={[s.filterClearTxt, { color: colors.text }]}>Clear All</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.filterApplyBtn, { backgroundColor: colors.primary }]}
                onPress={() => setFilterOpen(false)}
              >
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
              <View style={[s.sheetHandle, { backgroundColor: colors.border }]} />
              <View style={s.detailHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.detailTitle, { color: colors.text }]} numberOfLines={1}>{selectedRow.corporate}</Text>
                  <Text style={[s.detailSub,   { color: colors.textSecondary }]}>{selectedRow.gopNumber}</Text>
                </View>
                <StatusBadge status={selectedRow.status} />
                <TouchableOpacity onPress={() => setSelectedRow(null)} style={{ marginLeft: 10 }}>
                  <Ionicons name="close" size={22} color={colors.text} />
                </TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 16 }}>
                <DetailBar label="Corporate"     value={selectedRow.corporate}          colors={colors} />
                <DetailBar label="Company"       value={selectedRow.company}            colors={colors} />
                <DetailBar label="Employee"      value={selectedRow.employeeName}       colors={colors} />
                <DetailBar label="Patient Name"  value={selectedRow.patientName}        colors={colors} />
                <DetailBar label="Issued Date"   value={selectedRow.issuedDate}         colors={colors} />
                <DetailBar label="Folio Number"  value={selectedRow.folioNumber}        colors={colors} />
                <DetailBar label="GOP Number"    value={selectedRow.gopNumber}          colors={colors} />
                <DetailBar label="Policy No."    value={selectedRow.policyNumber}       colors={colors} />
                <DetailBar label="Hospital"      value={selectedRow.hospital}           colors={colors} />
                <DetailBar label="Service Type"  value={selectedRow.serviceType}        colors={colors} />
                <DetailBar label="Admission"     value={selectedRow.admissionDate}      colors={colors} />
                <DetailBar label="Discharge"     value={selectedRow.dischargeDate}      colors={colors} />
                <View style={[s.amountSection, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <DetailBar label="Total Amount" value={fmt(selectedRow.amount)}      colors={colors} accent={colors.primary} />
                  <DetailBar label="Deduction"    value={fmt(selectedRow.deduction)}   colors={colors} accent="#EF4444" />
                  <DetailBar label="Net Payable"  value={fmt(selectedRow.netPayable)}  colors={colors} accent="#10B981" />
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

    // Header
    header: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16,
      paddingTop: Platform.OS === "android" ? 14 : 8,
      paddingBottom: 10, borderBottomWidth: 0.5, gap: 10,
    },
    backBtn:     { padding: 4 },
    headerTitle: { flex: 1, fontSize: 18, fontWeight: "800" },
    exportBtn:   { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10 },
    exportTxt:   { color: "#fff", fontSize: 12, fontWeight: "700" },

    // Tabs
    tabRow: { flexDirection: "row", borderBottomWidth: 0.5 },
    tabBtn: { flex: 1, alignItems: "center", paddingVertical: 11, borderBottomWidth: 2.5, borderBottomColor: "transparent" },
    tabTxt: { fontSize: 13, fontWeight: "700" },

    // Summary tab
    pad:        { padding: 16, paddingBottom: 40 },
    secTitle:   { fontSize: 15, fontWeight: "800", marginBottom: 12 },

    // Overview title row with scroll hint
    overviewTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 0 },
    scrollHint:       { flexDirection: "row", alignItems: "center", gap: 2 },
    scrollHintTxt:    { fontSize: 10, fontWeight: "500" },
    actionGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
    actionCard: { width: "46%", borderRadius: 14, padding: 14, alignItems: "center", borderWidth: 1, gap: 8 },
    actionIcon: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    actionLabel:{ fontSize: 12, fontWeight: "700", textAlign: "center" },

    // ── Inline filter bar (horizontal scroll) ──
    filterBarScroll: { borderBottomWidth: 0.5, flexGrow: 0 },
    filterBarContent: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 12, paddingVertical: 10, gap: 0,
    },
    filterDividerV: { width: 1, height: 38, backgroundColor: isDark ? "#1E293B" : "#E2E8F0", marginHorizontal: 10 },
    filterField: { width: 140 },
    filterFieldNarrow: { width: 110 },
    filterFieldLabel: { fontSize: 9, fontWeight: "700", letterSpacing: 0.5, marginBottom: 4, textTransform: "uppercase" },
    filterFieldInput: {
      borderWidth: 1, borderRadius: 8,
      paddingHorizontal: 9, paddingVertical: 7,
      fontSize: 12,
    },
    clearFilterBtn: {
      flexDirection: "row", alignItems: "center", gap: 4,
      borderWidth: 1, borderRadius: 8,
      paddingHorizontal: 10, paddingVertical: 7,
      alignSelf: "flex-end",
    },
    clearFilterTxt: { fontSize: 11, fontWeight: "700", color: "#EF4444" },

    // ── Search bar ──
    searchBarRow: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 12, paddingVertical: 8, gap: 8, borderBottomWidth: 0.5,
    },
    searchWrap: {
      flex: 1, flexDirection: "row", alignItems: "center", gap: 6,
      borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6, borderWidth: 0.5,
    },
    searchInput: { flex: 1, fontSize: 12, padding: 0 },
    filterIconBtn: {
      width: 36, height: 36, borderRadius: 10,
      alignItems: "center", justifyContent: "center", borderWidth: 0.5, position: "relative",
    },
    filterActiveDot: {
      position: "absolute", top: 5, right: 5,
      width: 6, height: 6, borderRadius: 3,
    },

    // ── Record bar (below search, outside scroll) ──
    recordBar: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 12, paddingVertical: 8,
      borderBottomWidth: 0.5,
    },
    recordCount:  { fontSize: 11 },
    perPageRow:   { flexDirection: "row", alignItems: "center", gap: 4 },
    perPageLabel: { fontSize: 10, marginRight: 2 },
    perPageBtn:   { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 6, borderWidth: 0.5 },
    perPageTxt:   { fontSize: 11, fontWeight: "700" },

    // Empty state
    emptyState:  { alignItems: "center", paddingVertical: 50, gap: 10 },
    emptyTxt:    { fontSize: 14 },
    clearAllBtn: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 8, marginTop: 4 },
    clearAllTxt: { fontSize: 13, fontWeight: "700" },

    // Pagination
    pagination: { flexDirection: "row", justifyContent: "center", gap: 4, paddingTop: 8, flexWrap: "wrap" },
    pgBtn:    { minWidth: 40, height: 34, borderRadius: 8, borderWidth: 0.5, alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
    pgBtnTxt: { fontSize: 12, fontWeight: "700" },

    // Corporate tab
    dateFilterRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, padding: 12, borderRadius: 12, borderWidth: 0.5, marginBottom: 4 },
    dateGroup:  { flex: 1, minWidth: 100 },
    dateLabel:  { fontSize: 9, fontWeight: "700", letterSpacing: 0.5, marginBottom: 4 },
    dateInput:  { borderWidth: 0.5, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6, fontSize: 12 },
    resetBtn:   { borderWidth: 0.5, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, alignSelf: "flex-end" },
    resetTxt:   { fontSize: 12, fontWeight: "600" },
    corpGrid:   { flexDirection: "row", gap: 10 },

    // Modal backdrop
    modalBackdrop: {
      position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: "rgba(0,0,0,0.45)",
    },

    // Status filter sidebar
    filterSidebar: {
      position: "absolute", top: 0, right: 0, bottom: 0, width: 260,
      paddingTop: Platform.OS === "android" ? 32 : 54,
      shadowColor: "#000", shadowOffset: { width: -4, height: 0 },
      shadowOpacity: 0.15, shadowRadius: 12, elevation: 20,
    },
    filterSidebarHeader: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 16, paddingBottom: 12,
    },
    filterSidebarTitle: { fontSize: 17, fontWeight: "800" },
    filterGroupLabel:   { fontSize: 10, fontWeight: "700", letterSpacing: 0.8, marginBottom: 8, marginTop: 4 },
    filterSubLabel:     { fontSize: 9, fontWeight: "600", letterSpacing: 0.5, marginBottom: 4, textTransform: "uppercase" as const },
    filterOption: {
      flexDirection: "row" as const, alignItems: "center" as const, gap: 10,
      borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 6, borderWidth: 0.5,
    },
    filterOptionTxt:  { fontSize: 13, fontWeight: "600" as const, flex: 1 },
    filterRadio:      { width: 18, height: 18, borderRadius: 9, borderWidth: 2, alignItems: "center" as const, justifyContent: "center" as const },
    filterRadioFill:  { width: 8, height: 8, borderRadius: 4 },
    filterDividerH:   { height: 1, marginVertical: 14 },
    sidebarSelectWrap:{ borderRadius: 10, borderWidth: 0.5, overflow: "hidden" as const, marginBottom: 4 },
    sidebarInput:     { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 9, fontSize: 12, marginBottom: 4 },
    dateRangeRow:     { flexDirection: "row" as const, gap: 0 },
    filterFooter:     { flexDirection: "row" as const, gap: 10, padding: 16, borderTopWidth: 0.5 },
    filterClearBtn:   { flex: 1, borderWidth: 1, borderRadius: 12, alignItems: "center" as const, paddingVertical: 12 },
    filterClearTxt:   { fontSize: 13, fontWeight: "700" as const },
    filterApplyBtn:   { flex: 1, borderRadius: 12, alignItems: "center" as const, paddingVertical: 12 },
    filterApplyTxt:   { fontSize: 13, fontWeight: "700" as const, color: "#fff" },

    // Detail bottom sheet
    detailSheet: {
      position: "absolute", left: 0, right: 0, bottom: 0,
      borderTopLeftRadius: 24, borderTopRightRadius: 24,
      maxHeight: "82%",
      shadowColor: "#000", shadowOffset: { width: 0, height: -4 },
      shadowOpacity: 0.15, shadowRadius: 12, elevation: 20,
    },
    sheetHandle:  { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginTop: 10, marginBottom: 6 },
    detailHeader: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 10, gap: 8 },
    detailTitle:  { fontSize: 15, fontWeight: "800" },
    detailSub:    { fontSize: 11, marginTop: 2 },
    amountSection:{ borderRadius: 12, padding: 4, borderWidth: 0.5, marginTop: 6 },
  });
}