// screens/InsuranceScreen.tsx
// Fetches live data from:
//   GET /api/v1/InsuranceCase/corporate/{orgFhirId}/invoices/Panel
//   ?IsGop=true|false&Page=N&PageSize=100
// Auth: Bearer token from AsyncStorage ("fdh_access_token")
// Org ID: from AsyncStorage ("fdh_user") → employee.organizationFhirId

import Ionicons from "react-native-vector-icons/Ionicons";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";


import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  Modal,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors, useThemeLanguage } from "../context/LangContext";
import type { RootStackParamList } from "../navigation/types";

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────
const BASE_URL          = "http://68.178.167.169/fdh";
const API_VER           = "v1";
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
const FILTER_W          = 270;

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────
type CaseEntry = {
  id:              string;
  caseId:          string;
  invoiceId:       string;
  patientName:     string;
  employee:        string;
  relation:        string;
  assignedTo:      string;
  corporate:       string;
  company:         string;
  folioNo:         string;
  policyNo:        string;
  caseType:        string;
  caseSubType:     string;
  status:          string;
  gopNo:           string;
  requestedAmount: string;
  approvedAmount:  string;
  fdhId:           string;
  diagnosis:       string;
  treatmentType:   string;
  estimatedAmount: string;
  date:            string;
  createdDate:     string;
  hospital:        string;
  rawStatus:       string;
};

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────
function fmtMoney(val: any): string {
  if (val === null || val === undefined || val === "") return "—";
  const n = Number(val);
  if (!isNaN(n) && n > 0) return `Rs. ${n.toLocaleString("en-PK")}.00`;
  if (!isNaN(n) && n === 0) return "—";
  return String(val);
}

function fmtDate(val: any): string {
  if (!val) return "—";
  try {
    return new Date(val).toLocaleString("en-US", {
      month: "numeric", day: "numeric", year: "numeric",
      hour: "numeric", minute: "2-digit",
    });
  } catch { return String(val); }
}

function str(val: any, fb = "—"): string {
  if (val === null || val === undefined || val === "" || val === "null") return fb;
  return String(val);
}

function extractOrgFhirId(data: any): number | null {
  if (!data || typeof data !== "object") return null;
  const candidates = [
    data?.data?.employee?.organizationFhirId,
    data?.data?.employer?.organizationFhirId,
    data?.data?.organizationFhirId,
    data?.employee?.organizationFhirId,
    data?.employer?.organizationFhirId,
    data?.organizationFhirId,
    data?.orgFhirId,
  ];
  for (const c of candidates) {
    const n = Number(c);
    if (!isNaN(n) && n > 0) return n;
  }
  return null;
}

function mapRow(raw: any): CaseEntry {
  const rawStatus = str(raw?.status ?? raw?.gopStatus ?? raw?.caseStatus, "Unknown");
  return {
    id:              str(raw?.caseId ?? raw?.id ?? raw?.invoiceId, String(Math.random())),
    caseId:          str(raw?.caseId        ?? raw?.caseNumber ?? raw?.id),
    invoiceId:       str(raw?.invoiceId     ?? raw?.invoice?.id),
    patientName:     str(raw?.patientName   ?? raw?.patient?.name ?? raw?.patient?.fullName),
    employee:        str(raw?.employeeName  ?? raw?.employee       ?? raw?.insuredName),
    relation:        str(raw?.relation      ?? raw?.relationship   ?? raw?.patientRelation),
    assignedTo:      str(raw?.assignedTo    ?? raw?.assignedUser   ?? raw?.assignee),
    corporate:       str(raw?.corporateName ?? raw?.corporate      ?? raw?.insurer),
    company:         str(raw?.companyName   ?? raw?.company        ?? raw?.employerName),
    folioNo:         str(raw?.folioNo       ?? raw?.folio          ?? raw?.folioNumber),
    policyNo:        str(raw?.policyNo      ?? raw?.policy         ?? raw?.policyNumber),
    caseType:        str(raw?.caseType      ?? "Insurance"),
    caseSubType:     str(raw?.caseSubType   ?? raw?.subType        ?? (raw?.isGop ? "GOP" : "Settlement"), "GOP"),
    status:          rawStatus,
    rawStatus,
    gopNo:           str(raw?.gopNo         ?? raw?.gopNumber      ?? raw?.gop?.gopNumber ?? raw?.gopId),
    requestedAmount: fmtMoney(raw?.requestedAmount ?? raw?.totalAmount ?? raw?.invoiceAmount),
    approvedAmount:  fmtMoney(raw?.approvedAmount  ?? raw?.gopAmount   ?? raw?.gop?.approvedAmount),
    fdhId:           str(raw?.fdhId         ?? raw?.fdh_id         ?? raw?.patientFdhId),
    diagnosis:       str(raw?.diagnosis     ?? raw?.diagnosisText  ?? raw?.icdCode),
    treatmentType:   str(raw?.treatmentType ?? raw?.treatment),
    estimatedAmount: fmtMoney(raw?.estimatedAmount ?? raw?.initialAmount),
    date:            fmtDate(raw?.date         ?? raw?.admissionDate ?? raw?.createdAt),
    createdDate:     fmtDate(raw?.createdDate  ?? raw?.createdAt     ?? raw?.submittedDate),
    hospital:        str(raw?.hospitalName  ?? raw?.hospital?.name  ?? raw?.hospitalOrgName),
  };
}

function extractRows(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== "object") return [];
  const candidates = [
    data?.items, data?.data?.items,
    data?.cases, data?.data?.cases,
    data?.invoices, data?.data?.invoices,
    data?.panel, data?.data?.panel,
    data?.results, data?.data?.results,
    data?.records, data?.data?.records,
    data?.data,
  ];
  for (const c of candidates) {
    if (Array.isArray(c) && c.length > 0) return c;
  }
  return [];
}

function extractTotal(data: any): number {
  if (!data || typeof data !== "object") return 0;
  const candidates = [
    data?.totalCount, data?.total, data?.count,
    data?.data?.totalCount, data?.data?.total,
    data?.pagination?.total, data?.meta?.total,
  ];
  for (const c of candidates) {
    const n = Number(c);
    if (!isNaN(n) && n > 0) return n;
  }
  return 0;
}

// ─────────────────────────────────────────────────────────────────────────────
// Status helpers
// ─────────────────────────────────────────────────────────────────────────────
function statusColor(status: string): string {
  const s = (status ?? "").toLowerCase();
  if (s.includes("issued") || s.includes("approved") || s.includes("settled")) return "#16A34A";
  if (s.includes("rejected") || s.includes("reject"))  return "#DC2626";
  if (s.includes("revoked"))   return "#9333EA";
  if (s.includes("requested") || s.includes("pending")) return "#D97706";
  if (s.includes("active") || s.includes("open"))      return "#2563EB";
  return "#6B7280";
}

function statusLabel(status: string): string {
  return (status ?? "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

// ─────────────────────────────────────────────────────────────────────────────
// Table columns
// ─────────────────────────────────────────────────────────────────────────────
const COLS: { label: string; key: keyof CaseEntry; width: number }[] = [
  { label: "Patient Name",   key: "patientName",     width: 140 },
  { label: "Employee",       key: "employee",         width: 120 },
  { label: "Relation",       key: "relation",         width: 80  },
  { label: "Hospital",       key: "hospital",         width: 130 },
  { label: "Corporate",      key: "corporate",        width: 130 },
  { label: "Company",        key: "company",          width: 130 },
  { label: "Folio No",       key: "folioNo",          width: 100 },
  { label: "Policy No",      key: "policyNo",         width: 120 },
  { label: "Type",           key: "caseType",         width: 80  },
  { label: "Sub-Type",       key: "caseSubType",      width: 80  },
  { label: "Status",         key: "status",           width: 130 },
  { label: "GOP No",         key: "gopNo",            width: 160 },
  { label: "Req. Amt",       key: "requestedAmount",  width: 120 },
  { label: "Appr. Amt",      key: "approvedAmount",   width: 120 },
];

const FILTER_FIELDS = [
  "Patient", "Employee", "Company", "Corporate",
  "Hospital", "Status", "GOP No", "Folio No", "Policy No",
];

// ─────────────────────────────────────────────────────────────────────────────
// Detail modal
// ─────────────────────────────────────────────────────────────────────────────
function DetailModal({
  visible, entry, colors, onClose, onUnassign, unassigning,
}: {
  visible:     boolean;
  entry:       CaseEntry | null;
  colors:      Colors;
  onClose:     () => void;
  onUnassign:  () => void;
  unassigning: boolean;
}) {
  if (!entry) return null;
  const sc = statusColor(entry.status);

  const Section = ({ title }: { title: string }) => (
    <Text style={[dm.sectionTitle, { color: colors.text }]}>{title}</Text>
  );
  const Divider = () => (
    <View style={[dm.divider, { backgroundColor: colors.border }]} />
  );
  const Row = ({ label, value, accent }: { label: string; value: string; accent?: string }) => (
    <View style={dm.row}>
      <Text style={[dm.label, { color: colors.textMuted ?? "#888" }]}>{label}</Text>
      <Text style={[dm.value, { color: accent ?? colors.text }]} numberOfLines={2}>{value}</Text>
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={dm.overlay}>
        <View style={[dm.sheet, { backgroundColor: colors.modalBg ?? colors.card ?? "#fff" }]}>
          <View style={[dm.handle, { backgroundColor: colors.border }]} />
          <TouchableOpacity style={dm.closeBtn} onPress={onClose}>
            <Ionicons name="close" size={22} color={colors.text} />
          </TouchableOpacity>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
            {/* Status badge up top */}
            <View style={[dm.statusRow, { backgroundColor: sc + "12", borderColor: sc + "30", borderWidth: 1 }]}>
              <View style={[dm.statusDot, { backgroundColor: sc }]} />
              <Text style={[dm.statusText, { color: sc }]}>{statusLabel(entry.status)}</Text>
            </View>

            <Section title="Case Information" />
            <Divider />
            <Row label="Case ID"    value={entry.caseId} />
            <Row label="Invoice ID" value={entry.invoiceId} />
            <Row label="GOP No"     value={entry.gopNo} />
            <Row label="FDH ID"     value={entry.fdhId} />

            <Section title="Assignment" />
            <Divider />
            <Row label="Assigned To" value={entry.assignedTo} accent={colors.primary} />
            <Row label="Type"        value={entry.caseType} />
            <Row label="Sub-Type"    value={entry.caseSubType} />

            <Section title="Patient Details" />
            <Divider />
            <Row label="Patient Name" value={entry.patientName} />
            <Row label="Employee"     value={entry.employee} />
            <Row label="Relation"     value={entry.relation} />
            <Row label="Corporate"    value={entry.corporate} />
            <Row label="Company"      value={entry.company} />
            <Row label="Hospital"     value={entry.hospital} />
            <Row label="Folio No"     value={entry.folioNo} />
            <Row label="Policy No"    value={entry.policyNo} />

            <Section title="Clinical Details" />
            <Divider />
            <Row label="Diagnosis"   value={entry.diagnosis} />
            <Row label="Treatment"   value={entry.treatmentType} />

            <Section title="Financials" />
            <Divider />
            <Row label="Estimated" value={entry.estimatedAmount} accent={colors.primary} />
            <Row label="Requested" value={entry.requestedAmount} accent={colors.primary} />
            <Row label="Approved"  value={entry.approvedAmount}  accent="#16A34A" />

            <Section title="Timeline" />
            <Divider />
            <Row label="Date"         value={entry.date} />
            <Row label="Created Date" value={entry.createdDate} />

            <TouchableOpacity
              style={[dm.unassignBtn, unassigning && { opacity: 0.6 }]}
              onPress={onUnassign}
              disabled={unassigning}
            >
              {unassigning
                ? <ActivityIndicator color="#fff" />
                : (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Ionicons name="person-remove-outline" size={18} color="#fff" />
                    <Text style={dm.unassignText}>Unassign Case</Text>
                  </View>
                )
              }
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const dm = StyleSheet.create({
  overlay:      { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  sheet:        { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "92%" },
  handle:       { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 14 },
  closeBtn:     { alignSelf: "flex-end", marginBottom: 6 },
  statusRow:    { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 18 },
  statusDot:    { width: 8, height: 8, borderRadius: 4 },
  statusText:   { fontSize: 13, fontWeight: "700" },
  sectionTitle: { fontSize: 12, fontWeight: "800", marginTop: 18, marginBottom: 6, letterSpacing: 0.4, textTransform: "uppercase" },
  divider:      { height: StyleSheet.hairlineWidth, marginBottom: 6 },
  row:          { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingVertical: 8 },
  label:        { fontSize: 13, flex: 1 },
  value:        { fontSize: 13, fontWeight: "600", flex: 1.4, textAlign: "right" },
  unassignBtn:  { backgroundColor: "#EF4444", borderRadius: 12, paddingVertical: 15, alignItems: "center", marginTop: 28 },
  unassignText: { color: "#fff", fontWeight: "700", fontSize: 15 },
});

// ─────────────────────────────────────────────────────────────────────────────
// Main screen
// ─────────────────────────────────────────────────────────────────────────────
export default function InsuranceScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { t, colors } = useThemeLanguage();

  // ── State ─────────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab]         = useState<"GOPs" | "Settlements">("GOPs");
  const [allEntries, setAllEntries]       = useState<CaseEntry[]>([]);
  const [loading, setLoading]             = useState(false);
  const [refreshing, setRefreshing]       = useState(false);
  const [error, setError]                 = useState<string | null>(null);
  const [searchText, setSearchText]       = useState("");
  const [pageSize, setPageSize]           = useState(10);
  const [currentPage, setCurrentPage]     = useState(1);
  const [selectedEntry, setSelectedEntry] = useState<CaseEntry | null>(null);
  const [detailVisible, setDetailVisible] = useState(false);
  const [unassigning, setUnassigning]     = useState(false);
  const [filterOpen, setFilterOpen]       = useState(false);
  const [filterValues, setFilterValues]   = useState<Record<string, string>>({});
  const [totalFromApi, setTotalFromApi]   = useState(0);

  const slideAnim = useRef(new Animated.Value(FILTER_W)).current;

  const openFilter = () => {
    setFilterOpen(true);
    Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, friction: 8 }).start();
  };
  const closeFilter = () => {
    Animated.timing(slideAnim, { toValue: FILTER_W, useNativeDriver: true, duration: 220 }).start(() =>
      setFilterOpen(false)
    );
  };

  // ── Fetch ─────────────────────────────────────────────────────────────────
  const fetchCases = useCallback(async (silent = false) => {
    if (!silent) { setLoading(true); setAllEntries([]); }
    setCurrentPage(1);
    setTotalFromApi(0);
    setError(null);

    try {
      const [token, rawUser] = await Promise.all([
        AsyncStorage.getItem("fdh_access_token"),
        AsyncStorage.getItem("fdh_user"),
      ]);

      if (!token) {
        Alert.alert("Session expired", "Please log in again.");
        return;
      }

      const headers: Record<string, string> = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      };

      // Resolve org FHIR ID
      const user = rawUser ? JSON.parse(rawUser) : {};
      let orgFhirId: number | null = extractOrgFhirId(user);

      if (!orgFhirId) {
        const meRes = await fetch(
          `${BASE_URL}/api/${API_VER}/Corporate/me/employee-details`,
          { headers }
        ).catch(() => null);
        if (meRes?.ok) {
          const meData = await meRes.json();
          orgFhirId = extractOrgFhirId(meData);
        }
      }

      if (!orgFhirId) {
        setError("Could not determine your organization. Please log out and log in again.");
        return;
      }

      // Fetch all pages (up to 500 rows)
      const isGop      = activeTab === "GOPs";
      const allRows: CaseEntry[] = [];
      let page          = 1;
      const batchSize   = 100;
      let hasMore       = true;

      while (hasMore) {
        const url =
          `${BASE_URL}/api/${API_VER}/InsuranceCase/corporate/${orgFhirId}/invoices/Panel` +
          `?IsGop=${isGop}&Page=${page}&PageSize=${batchSize}`;

        const res = await fetch(url, { headers });

        if (!res.ok) {
          // Fallback: try without IsGop param on first page
          if (page === 1) {
            const url2 =
              `${BASE_URL}/api/${API_VER}/InsuranceCase/corporate/${orgFhirId}/invoices/Panel` +
              `?Page=1&PageSize=${batchSize}`;
            const res2 = await fetch(url2, { headers });
            if (res2.ok) {
              const data2 = await res2.json();
              allRows.push(...extractRows(data2).map(mapRow));
              setTotalFromApi(extractTotal(data2));
            } else {
              setError(`API error ${res.status}. Check your connection or credentials.`);
            }
          }
          break;
        }

        const data = await res.json();
        const rows = extractRows(data);
        allRows.push(...rows.map(mapRow));

        if (page === 1) setTotalFromApi(extractTotal(data));

        if (rows.length < batchSize || allRows.length >= 500) {
          hasMore = false;
        } else {
          page++;
        }
      }

      setAllEntries(allRows);
    } catch (err: any) {
      setError(err?.message ?? "Network error. Please try again.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTab]);

  useEffect(() => { fetchCases(); }, [fetchCases]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchCases(true);
  }, [fetchCases]);

  // ── Unassign ──────────────────────────────────────────────────────────────
  const handleUnassign = () => {
    if (!selectedEntry) return;
    Alert.alert(
      "Unassign Case",
      `Remove assignment for case ${selectedEntry.caseId}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Unassign", style: "destructive",
          onPress: async () => {
            setUnassigning(true);
            try {
              const token = await AsyncStorage.getItem("fdh_access_token");
              const res = await fetch(
                `${BASE_URL}/api/${API_VER}/Corporate/cases/${selectedEntry.caseId}/assign`,
                { method: "DELETE", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }
              );
              if (res.ok) {
                Alert.alert("Success", "Case unassigned successfully.");
                setDetailVisible(false);
                fetchCases(true);
              } else {
                Alert.alert("Error", "Failed to unassign. Please try again.");
              }
            } catch {
              Alert.alert("Error", "Network error.");
            } finally {
              setUnassigning(false);
            }
          },
        },
      ]
    );
  };

  // ── Client-side filter + paginate ─────────────────────────────────────────
  const q = searchText.toLowerCase();
  const filtered = allEntries.filter((e) => {
    const matchSearch =
      e.patientName.toLowerCase().includes(q) ||
      e.caseId.toLowerCase().includes(q)      ||
      e.employee.toLowerCase().includes(q)    ||
      e.corporate.toLowerCase().includes(q)   ||
      e.company.toLowerCase().includes(q)     ||
      e.hospital.toLowerCase().includes(q)    ||
      e.gopNo.toLowerCase().includes(q)       ||
      e.folioNo.toLowerCase().includes(q)     ||
      e.policyNo.toLowerCase().includes(q);

    const matchFilters = FILTER_FIELDS.every((field) => {
      const fv = (filterValues[field] ?? "").toLowerCase();
      if (!fv) return true;
      switch (field) {
        case "Patient":   return e.patientName.toLowerCase().includes(fv);
        case "Employee":  return e.employee.toLowerCase().includes(fv);
        case "Company":   return e.company.toLowerCase().includes(fv);
        case "Corporate": return e.corporate.toLowerCase().includes(fv);
        case "Hospital":  return e.hospital.toLowerCase().includes(fv);
        case "Status":    return e.status.toLowerCase().includes(fv);
        case "GOP No":    return e.gopNo.toLowerCase().includes(fv);
        case "Folio No":  return e.folioNo.toLowerCase().includes(fv);
        case "Policy No": return e.policyNo.toLowerCase().includes(fv);
        default:          return true;
      }
    });

    return matchSearch && matchFilters;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage   = Math.min(currentPage, totalPages);
  const pageStart  = (safePage - 1) * pageSize;
  const pageData   = filtered.slice(pageStart, pageStart + pageSize);
  const goTo       = (p: number) => setCurrentPage(Math.min(Math.max(1, p), totalPages));

  const pageButtons = () => {
    const pages: number[] = [];
    const start = Math.max(1, safePage - 2);
    const end   = Math.min(totalPages, start + 4);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  };

  const activeFilterCount = Object.values(filterValues).filter(Boolean).length;
  const s = makeStyles(colors);

  // ── Summary counts ─────────────────────────────────────────────────────────
  const totalAll     = allEntries.length;
  const totalIssued  = allEntries.filter((e) => e.status.toLowerCase().includes("issued") || e.status.toLowerCase().includes("approved")).length;
  const totalPending = allEntries.filter((e) => e.status.toLowerCase().includes("pending") || e.status.toLowerCase().includes("requested")).length;

  // ── Row renderer ──────────────────────────────────────────────────────────
  const renderRow = ({ item, index }: { item: CaseEntry; index: number }) => (
    <TouchableOpacity
      style={[s.tableRow, index % 2 === 1 && s.tableRowAlt]}
      onPress={() => { setSelectedEntry(item); setDetailVisible(true); }}
      activeOpacity={0.72}
    >
      {COLS.map((col) => {
        if (col.key === "status") {
          const c = statusColor(item.status);
          return (
            <View key={col.key} style={[s.cell, { width: col.width }]}>
              <View style={[s.statusBadge, { backgroundColor: c + "15", borderColor: c + "40", borderWidth: 1 }]}>
                <Text style={[s.statusText, { color: c }]} numberOfLines={1}>
                  {statusLabel(item.status)}
                </Text>
              </View>
            </View>
          );
        }
        const val = item[col.key] as string;
        const isAmount = col.key === "requestedAmount" || col.key === "approvedAmount" || col.key === "estimatedAmount";
        return (
          <Text
            key={col.key}
            style={[
              s.cell, s.cellText, { width: col.width },
              isAmount && val !== "—" && { color: "#16A34A", fontWeight: "700" },
            ]}
            numberOfLines={1}
          >
            {val}
          </Text>
        );
      })}
    </TouchableOpacity>
  );

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={s.container}>

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <View style={s.header}>
        <TouchableOpacity style={s.iconBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.headerTitle}>Insurance Panel</Text>
          <Text style={s.headerSubtitle} numberOfLines={1}>GOPs & Settlements tracker</Text>
        </View>
        <TouchableOpacity style={s.iconBtn} onPress={() => fetchCases(true)}>
          <Ionicons name="refresh-outline" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* ── Summary cards ──────────────────────────────────────────────────── */}
      <View style={s.summaryRow}>
        <View style={[s.summaryCard, { borderLeftColor: colors.primary ?? "#1A56A4" }]}>
          <Text style={s.summaryNum}>{totalAll}</Text>
          <Text style={s.summaryLabel}>Total</Text>
        </View>
        <View style={[s.summaryCard, { borderLeftColor: "#16A34A" }]}>
          <Text style={[s.summaryNum, { color: "#16A34A" }]}>{totalIssued}</Text>
          <Text style={s.summaryLabel}>Issued</Text>
        </View>
        <View style={[s.summaryCard, { borderLeftColor: "#D97706" }]}>
          <Text style={[s.summaryNum, { color: "#D97706" }]}>{totalPending}</Text>
          <Text style={s.summaryLabel}>Pending</Text>
        </View>
      </View>

      {/* ── Tabs ───────────────────────────────────────────────────────────── */}
      <View style={s.tabRow}>
        {(["GOPs", "Settlements"] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[s.tab, activeTab === tab && s.activeTab]}
            onPress={() => { setActiveTab(tab); setCurrentPage(1); }}
          >
            <Text style={[s.tabText, activeTab === tab && s.activeTabText]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Search + Filter toggle ─────────────────────────────────────────── */}
      <View style={s.searchRow}>
        <View style={s.searchBox}>
          <Ionicons name="search-outline" size={14} color={colors.textMuted} />
          <TextInput
            style={s.searchInput}
            placeholder="Search patient, company, GOP, folio…"
            placeholderTextColor={colors.placeholder}
            value={searchText}
            onChangeText={(t) => { setSearchText(t); setCurrentPage(1); }}
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={() => setSearchText("")}>
              <Ionicons name="close-circle" size={14} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity style={s.filterBtn} onPress={openFilter}>
          <Ionicons name="options-outline" size={16} color={colors.primary} />
          <Text style={[s.filterBtnText, { color: colors.primary }]}>Filters</Text>
          {activeFilterCount > 0 && (
            <View style={[s.filterBadge, { backgroundColor: colors.primary }]}>
              <Text style={s.filterBadgeText}>{activeFilterCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* ── Body ───────────────────────────────────────────────────────────── */}
      {loading ? (
        <View style={s.centerState}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={s.centerText}>Loading {activeTab}…</Text>
        </View>
      ) : error ? (
        <View style={s.centerState}>
          <MaterialCommunityIcons name="cloud-off-outline" size={52} color={colors.danger ?? "#EF4444"} />
          <Text style={[s.centerText, { color: colors.danger ?? "#EF4444", marginTop: 10 }]}>{error}</Text>
          <TouchableOpacity style={[s.retryBtn, { backgroundColor: colors.primary }]} onPress={() => fetchCases()}>
            <Text style={s.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
        >
          {/* Horizontal table */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View>
              {/* Table header */}
              <View style={s.tableHeader}>
                {COLS.map((col) => (
                  <Text key={col.key} style={[s.headerCell, { width: col.width }]} numberOfLines={1}>
                    {col.label.toUpperCase()}
                  </Text>
                ))}
              </View>

              {/* Table body */}
              {pageData.length === 0 ? (
                <View style={s.emptyState}>
                  <MaterialCommunityIcons name="file-search-outline" size={48} color={colors.border ?? "#ccc"} />
                  <Text style={s.emptyTitle}>No cases found</Text>
                  <Text style={s.emptySubtitle}>
                    {allEntries.length === 0
                      ? "Pull to refresh or check your connection"
                      : "Adjust your search or clear filters"}
                  </Text>
                </View>
              ) : (
                <FlatList
                  data={pageData}
                  keyExtractor={(item) => item.id + item.invoiceId}
                  renderItem={renderRow}
                  scrollEnabled={false}
                />
              )}
            </View>
          </ScrollView>

          {/* ── Pagination ─────────────────────────────────────────────────── */}
          {filtered.length > 0 && (
            <View style={s.paginationBar}>
              {/* Info + per-page selector */}
              <View>
                <Text style={s.paginationInfo}>
                  {pageStart + 1}–{Math.min(pageStart + pageSize, filtered.length)} of {filtered.length}
                  {totalFromApi > filtered.length ? ` (${totalFromApi} total on server)` : ""}
                </Text>
                <View style={s.perPageRow}>
                  <Text style={s.perPageLabel}>Per page: </Text>
                  {PAGE_SIZE_OPTIONS.map((sz) => (
                    <TouchableOpacity
                      key={sz}
                      style={[s.perPageBtn, pageSize === sz && s.perPageBtnActive]}
                      onPress={() => { setPageSize(sz); setCurrentPage(1); }}
                    >
                      <Text style={[s.perPageText, pageSize === sz && s.perPageTextActive]}>{sz}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Page buttons */}
              <View style={s.pageButtons}>
                <TouchableOpacity style={[s.pageBtn, safePage === 1 && s.pageBtnDisabled]} onPress={() => goTo(1)} disabled={safePage === 1}>
                  <Text style={s.pageBtnText}>«</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.pageBtn, safePage === 1 && s.pageBtnDisabled]} onPress={() => goTo(safePage - 1)} disabled={safePage === 1}>
                  <Text style={s.pageBtnText}>‹</Text>
                </TouchableOpacity>
                {pageButtons().map((p) => (
                  <TouchableOpacity
                    key={p}
                    style={[s.pageBtn, p === safePage && s.pageBtnActive]}
                    onPress={() => goTo(p)}
                  >
                    <Text style={[s.pageBtnText, p === safePage && s.pageBtnTextActive]}>{p}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity style={[s.pageBtn, safePage === totalPages && s.pageBtnDisabled]} onPress={() => goTo(safePage + 1)} disabled={safePage === totalPages}>
                  <Text style={s.pageBtnText}>›</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.pageBtn, safePage === totalPages && s.pageBtnDisabled]} onPress={() => goTo(totalPages)} disabled={safePage === totalPages}>
                  <Text style={s.pageBtnText}>»</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      )}

      {/* ── Filter sidebar ─────────────────────────────────────────────────── */}
      {filterOpen && (
        <TouchableOpacity style={s.filterOverlay} activeOpacity={1} onPress={closeFilter} />
      )}
      {filterOpen && (
        <Animated.View style={[
          s.filterSidebar,
          { backgroundColor: colors.card ?? colors.surface ?? "#fff", transform: [{ translateX: slideAnim }] },
        ]}>
          <View style={s.filterHead}>
            <Text style={[s.filterTitle, { color: colors.text }]}>Filters</Text>
            <TouchableOpacity onPress={() => { setFilterValues({}); }}>
              <Text style={[s.filterClear, { color: colors.primary }]}>Clear all</Text>
            </TouchableOpacity>
          </View>
          <View style={[s.filterDivider, { backgroundColor: colors.border }]} />

          <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
            {FILTER_FIELDS.map((field) => (
              <View key={field} style={s.filterGroup}>
                <Text style={[s.filterFieldLabel, { color: colors.textMuted }]}>{field}</Text>
                <TextInput
                  style={[s.filterFieldInput, {
                    backgroundColor: colors.inputBg ?? colors.surface ?? "#f5f5f5",
                    color: colors.text,
                    borderColor: filterValues[field] ? colors.primary : colors.border,
                  }]}
                  placeholder={`Filter by ${field}…`}
                  placeholderTextColor={colors.placeholder}
                  value={filterValues[field] ?? ""}
                  onChangeText={(t) => {
                    setFilterValues((prev) => ({ ...prev, [field]: t }));
                    setCurrentPage(1);
                  }}
                />
              </View>
            ))}
          </ScrollView>

          <TouchableOpacity
            style={[s.filterApply, { backgroundColor: colors.primary }]}
            onPress={closeFilter}
          >
            <Text style={s.filterApplyText}>Apply Filters</Text>
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* ── Detail modal ───────────────────────────────────────────────────── */}
      <DetailModal
        visible={detailVisible}
        entry={selectedEntry}
        colors={colors}
        onClose={() => setDetailVisible(false)}
        onUnassign={handleUnassign}
        unassigning={unassigning}
      />
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────────────
function makeStyles(colors: Colors) {
  const primary = colors.primary ?? "#1A56A4";
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },

    // Header
    header: {
      flexDirection: "row", alignItems: "center", gap: 12,
      paddingHorizontal: 16, paddingVertical: 12,
      backgroundColor: colors.topBar ?? colors.surface,
      borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    iconBtn: {
      width: 36, height: 36, borderRadius: 8,
      borderWidth: 1, borderColor: colors.border,
      backgroundColor: colors.primaryLight ?? colors.surface,
      alignItems: "center", justifyContent: "center",
    },
    headerTitle:    { fontSize: 16, fontWeight: "700", color: colors.text },
    headerSubtitle: { fontSize: 11, color: colors.textMuted, marginTop: 1 },

    // Summary cards
    summaryRow: {
      flexDirection: "row", paddingHorizontal: 16, paddingTop: 14,
      paddingBottom: 4, gap: 10,
    },
    summaryCard: {
      flex: 1, backgroundColor: colors.card ?? colors.surface,
      borderRadius: 12, padding: 14, borderLeftWidth: 4,
      elevation: 2, shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.08, shadowRadius: 4,
    },
    summaryNum:   { fontSize: 22, fontWeight: "800", color: colors.text },
    summaryLabel: { fontSize: 11, color: colors.textMuted, marginTop: 2 },

    // Tabs
    tabRow: { flexDirection: "row", paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
    tab: {
      paddingHorizontal: 22, paddingVertical: 8, borderRadius: 8,
      backgroundColor: colors.surface ?? "#f0f0f0",
      borderWidth: 1, borderColor: colors.border,
    },
    activeTab:     { backgroundColor: primary, borderColor: primary },
    tabText:       { fontSize: 13, fontWeight: "600", color: colors.textMuted },
    activeTabText: { color: "#fff" },

    // Search + filter
    searchRow: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16, paddingVertical: 8, gap: 8,
      borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    searchBox: {
      flex: 1, flexDirection: "row", alignItems: "center", gap: 6,
      backgroundColor: colors.searchBg ?? colors.surface,
      borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8,
      borderWidth: 1, borderColor: colors.border,
    },
    searchInput:    { flex: 1, fontSize: 13, color: colors.inputText ?? colors.text },
    filterBtn: {
      flexDirection: "row", alignItems: "center", gap: 5,
      paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8,
      borderWidth: 1, borderColor: primary,
      backgroundColor: colors.primaryLight ?? colors.surface,
    },
    filterBtnText:   { fontSize: 13, fontWeight: "600" },
    filterBadge: {
      width: 16, height: 16, borderRadius: 8,
      alignItems: "center", justifyContent: "center",
    },
    filterBadgeText: { fontSize: 9, color: "#fff", fontWeight: "700" },

    // States
    centerState: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 80 },
    centerText:  { fontSize: 14, color: colors.textMuted, marginTop: 12, textAlign: "center", paddingHorizontal: 32 },
    retryBtn:    { marginTop: 18, borderRadius: 8, paddingHorizontal: 28, paddingVertical: 11 },
    retryText:   { color: "#fff", fontWeight: "700", fontSize: 14 },

    // Table
    tableHeader: {
      flexDirection: "row",
      backgroundColor: colors.surfaceSecondary ?? colors.primaryLight ?? "#EFF3FA",
      borderBottomWidth: 2, borderBottomColor: colors.border,
      paddingVertical: 11, paddingHorizontal: 14,
    },
    headerCell: {
      fontSize: 10, fontWeight: "800",
      color: colors.textMuted ?? "#888",
      letterSpacing: 0.4,
    },
    tableRow: {
      flexDirection: "row", alignItems: "center",
      paddingVertical: 11, paddingHorizontal: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderLight ?? colors.border,
      backgroundColor: colors.surface,
    },
    tableRowAlt: { backgroundColor: colors.surfaceSecondary ?? colors.background },
    cell:        { paddingRight: 8, justifyContent: "center" },
    cellText:    { fontSize: 12, color: colors.text },
    statusBadge: { borderRadius: 5, paddingHorizontal: 7, paddingVertical: 3, alignSelf: "flex-start" },
    statusText:  { fontSize: 10, fontWeight: "700" },

    // Empty
    emptyState:    { alignItems: "center", paddingVertical: 60, minWidth: 420 },
    emptyTitle:    { fontSize: 15, fontWeight: "600", color: colors.textMuted, marginTop: 12 },
    emptySubtitle: { fontSize: 12, color: colors.placeholder, marginTop: 4, textAlign: "center" },

    // Pagination
    paginationBar: {
      flexDirection: "row", alignItems: "center",
      justifyContent: "space-between", flexWrap: "wrap",
      paddingHorizontal: 16, paddingVertical: 12, gap: 8,
      borderTopWidth: 1, borderTopColor: colors.border,
      backgroundColor: colors.surface,
    },
    paginationInfo: { fontSize: 11, color: colors.textMuted, marginBottom: 4 },
    perPageRow:     { flexDirection: "row", alignItems: "center", gap: 4 },
    perPageLabel:   { fontSize: 11, color: colors.textMuted },
    perPageBtn: {
      paddingHorizontal: 8, paddingVertical: 4,
      borderRadius: 5, borderWidth: 1, borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    perPageBtnActive:  { backgroundColor: primary, borderColor: primary },
    perPageText:       { fontSize: 11, color: colors.textMuted },
    perPageTextActive: { color: "#fff", fontWeight: "700" },
    pageButtons:       { flexDirection: "row", gap: 4 },
    pageBtn: {
      paddingHorizontal: 10, paddingVertical: 6,
      borderRadius: 6, borderWidth: 1, borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    pageBtnActive:     { backgroundColor: primary, borderColor: primary },
    pageBtnDisabled:   { opacity: 0.3 },
    pageBtnText:       { fontSize: 13, color: colors.text, fontWeight: "500" },
    pageBtnTextActive: { color: "#fff", fontWeight: "700" },

    // Filter sidebar
    filterOverlay: {
      position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: "rgba(0,0,0,0.35)", zIndex: 10,
    },
    filterSidebar: {
      position: "absolute", top: 0, right: 0, bottom: 0,
      width: FILTER_W, zIndex: 11,
      paddingTop: 16, paddingHorizontal: 16, paddingBottom: 24,
      elevation: 16, shadowColor: "#000",
      shadowOffset: { width: -4, height: 0 },
      shadowOpacity: 0.15, shadowRadius: 12,
    },
    filterHead:      { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
    filterTitle:     { fontSize: 16, fontWeight: "700" },
    filterClear:     { fontSize: 13, fontWeight: "600" },
    filterDivider:   { height: 1, marginBottom: 14 },
    filterGroup:     { marginBottom: 14 },
    filterFieldLabel:{ fontSize: 11, fontWeight: "600", marginBottom: 5, letterSpacing: 0.3 },
    filterFieldInput:{
      borderWidth: 1, borderRadius: 8,
      paddingHorizontal: 10, paddingVertical: 8, fontSize: 13,
    },
    filterApply:     { borderRadius: 10, paddingVertical: 13, alignItems: "center", marginTop: 12 },
    filterApplyText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  });
}