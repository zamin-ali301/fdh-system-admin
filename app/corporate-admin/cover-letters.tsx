// app/corporate-admin/cover-letter.tsx
//
// Fetches live data from:
//   GET /api/v1/InsuranceCase/corporate/{orgFhirId}/invoices/Panel
//   ?IsGop=false&Page=N&PageSize=100   (Cover Letters = Settlements, IsGop=false)
//
// Org FHIR ID is resolved from:
//   1. AsyncStorage "fdh_user" → employee.organizationFhirId
//   2. GET /api/v1/Corporate/me/employee-details  (fallback)
//
// Auth: Bearer token from AsyncStorage "fdh_access_token"

import Ionicons from "react-native-vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Colors, useThemeLanguage } from "../../context/LangContext";

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────
const BASE_URL          = "http://68.178.167.169/fdh";
const API_VER           = "v1";
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
const FILTER_W          = 260;
const MAX_FETCH_ROWS    = 500;
const BATCH_SIZE        = 100;

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────
type CoverEntry = {
  id:              string;
  patientName:     string;
  cnic:            string;
  employee:        string;
  relation:        string;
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
  assignedTo:      string;
  caseId:          string;
  invoiceId:       string;
  hospital:        string;
  diagnosis:       string;
  date:            string;
  createdDate:     string;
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

function getInitials(name: string): string {
  if (!name || name === "—") return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// Pastel avatar background based on first char
const AVATAR_COLORS = [
  "#A8D8EA", "#B8E0D2", "#D6EADF", "#E8D5B7", "#D4A5A5",
  "#C9B8E8", "#B8D8E8", "#E8C9B8", "#B8E8C9", "#E8E8B8",
];
function avatarColor(name: string): string {
  if (!name || name === "—") return "#CBD5E1";
  const code = name.charCodeAt(0) + (name.charCodeAt(1) || 0);
  return AVATAR_COLORS[code % AVATAR_COLORS.length];
}

// Resolve org FHIR ID from various response shapes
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
    data?.corporateFhirId,
    data?.fhirId,
  ];
  for (const c of candidates) {
    const n = Number(c);
    if (!isNaN(n) && n > 0) return n;
  }
  return null;
}

// Map a raw Panel row → CoverEntry
function mapEntry(raw: any): CoverEntry {
  return {
    id:              str(raw?.caseId ?? raw?.id ?? raw?.invoiceId, String(Math.random())),
    patientName:     str(raw?.patientName   ?? raw?.patient?.name     ?? raw?.patient?.fullName),
    cnic:            str(raw?.cnic          ?? raw?.patient?.cnic     ?? raw?.patientCnic),
    employee:        str(raw?.employeeName  ?? raw?.employee          ?? raw?.insuredName),
    relation:        str(raw?.relation      ?? raw?.relationship      ?? raw?.patientRelation),
    corporate:       str(raw?.corporateName ?? raw?.corporate         ?? raw?.insurer),
    company:         str(raw?.companyName   ?? raw?.company           ?? raw?.employerName),
    folioNo:         str(raw?.folioNo       ?? raw?.folio             ?? raw?.folioNumber),
    policyNo:        str(raw?.policyNo      ?? raw?.policy            ?? raw?.policyNumber),
    caseType:        str(raw?.caseType      ?? "Insurance"),
    caseSubType:     str(raw?.caseSubType   ?? raw?.subType           ?? "Settlement"),
    status:          str(raw?.status        ?? raw?.gopStatus         ?? raw?.caseStatus),
    gopNo:           str(raw?.gopNo         ?? raw?.gopNumber         ?? raw?.gop?.gopNumber ?? raw?.gopId),
    requestedAmount: fmtMoney(raw?.requestedAmount ?? raw?.totalAmount    ?? raw?.invoiceAmount),
    approvedAmount:  fmtMoney(raw?.approvedAmount  ?? raw?.gopAmount      ?? raw?.gop?.approvedAmount),
    assignedTo:      str(raw?.assignedTo    ?? raw?.assignedUser      ?? raw?.assignee),
    caseId:          str(raw?.caseId        ?? raw?.caseNumber        ?? raw?.id),
    invoiceId:       str(raw?.invoiceId     ?? raw?.invoice?.id),
    hospital:        str(raw?.hospitalName  ?? raw?.hospital?.name    ?? raw?.hospitalOrgName),
    diagnosis:       str(raw?.diagnosis     ?? raw?.diagnosisText     ?? raw?.icdCode),
    date:            fmtDate(raw?.date         ?? raw?.admissionDate  ?? raw?.createdAt),
    createdDate:     fmtDate(raw?.createdDate  ?? raw?.createdAt      ?? raw?.submittedDate),
  };
}

// Unwrap paginated response shapes
function extractRows(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== "object") return [];
  const candidates = [
    data?.items,    data?.data?.items,
    data?.cases,    data?.data?.cases,
    data?.invoices, data?.data?.invoices,
    data?.panel,    data?.data?.panel,
    data?.results,  data?.data?.results,
    data?.records,  data?.data?.records,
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
    data?.totalCount, data?.total,       data?.count,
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
// Status colours & labels
// ─────────────────────────────────────────────────────────────────────────────
function statusColor(status: string): string {
  const s = (status ?? "").toLowerCase();
  if (s.includes("issued") || s.includes("approved") || s.includes("settled")) return "#16A34A";
  if (s.includes("rejected") || s.includes("reject"))  return "#DC2626";
  if (s.includes("revoked"))   return "#9333EA";
  if (s.includes("settlement") && !s.includes("rejected")) return "#2563EB";
  if (s.includes("requested") || s.includes("pending")) return "#D97706";
  if (s.includes("active") || s.includes("open"))      return "#2563EB";
  return "#6B7280";
}

function statusLabel(status: string): string {
  return (status ?? "")
    .replace(/_/g, " ")
    .replace(/([A-Z])/g, " $1")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const FILTER_FIELDS = [
  "Patient", "CNIC", "Employee", "Company",
  "Corporate", "Hospital", "Status", "GOP No", "Folio No", "Policy No",
];

// ─────────────────────────────────────────────────────────────────────────────
// Detail modal helpers
// ─────────────────────────────────────────────────────────────────────────────
const DetailRow = ({
  label, value, valueColor, colors,
}: { label: string; value: string; valueColor?: string; colors: Colors }) => (
  <View style={dm.row}>
    <Text style={[dm.label, { color: colors.textMuted ?? "#888" }]}>{label}</Text>
    <Text style={[dm.val, { color: valueColor ?? colors.text }]} numberOfLines={2}>{value}</Text>
  </View>
);

const SectionTitle = ({ title, colors }: { title: string; colors: Colors }) => (
  <Text style={[dm.sectionTitle, { color: colors.text }]}>{title}</Text>
);

const HDivider = ({ colors }: { colors: Colors }) => (
  <View style={[dm.divider, { backgroundColor: colors.border }]} />
);

// ─────────────────────────────────────────────────────────────────────────────
// Main screen
// ─────────────────────────────────────────────────────────────────────────────
export default function CoverLettersScreen() {
  const navigation = useNavigation<any>();
  const { colors } = useThemeLanguage();

  // ── State ─────────────────────────────────────────────────────────────────
  const [entries, setEntries]             = useState<CoverEntry[]>([]);
  const [loading, setLoading]             = useState(false);
  const [error, setError]                 = useState<string | null>(null);
  const [searchText, setSearchText]       = useState("");
  const [pageSize, setPageSize]           = useState(10);
  const [currentPage, setCurrentPage]     = useState(1);
  const [selected, setSelected]           = useState<CoverEntry | null>(null);
  const [detailVisible, setDetailVisible] = useState(false);
  const [filterOpen, setFilterOpen]       = useState(false);
  const [filterValues, setFilterValues]   = useState<Record<string, string>>({});
  const [totalFromApi, setTotalFromApi]   = useState(0);

  const slideAnim = useRef(new Animated.Value(FILTER_W)).current;

  const openFilter = () => {
    setFilterOpen(true);
    Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, friction: 8 }).start();
  };

  const closeFilter = () => {
    Animated.timing(slideAnim, { toValue: FILTER_W, useNativeDriver: true, duration: 200 }).start(
      () => setFilterOpen(false)
    );
  };

  // ── Fetch ─────────────────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    setLoading(true);
    setEntries([]);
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
        setLoading(false);
        return;
      }

      const headers: Record<string, string> = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      };

      const user = rawUser ? JSON.parse(rawUser) : {};
      let orgFhirId: number | null = extractOrgFhirId(user);

      if (!orgFhirId) {
        try {
          const meRes = await fetch(
            `${BASE_URL}/api/${API_VER}/Corporate/me/employee-details`,
            { headers }
          );
          if (meRes.ok) {
            const meData = await meRes.json();
            orgFhirId = extractOrgFhirId(meData);
          }
        } catch { /* silent */ }
      }

      if (!orgFhirId) {
        setError("Could not determine your organization. Please log out and log in again.");
        setLoading(false);
        return;
      }

      const allRows: CoverEntry[] = [];
      let page    = 1;
      let hasMore = true;

      while (hasMore) {
        const url =
          `${BASE_URL}/api/${API_VER}/InsuranceCase/corporate/${orgFhirId}/invoices/Panel` +
          `?IsGop=false&Page=${page}&PageSize=${BATCH_SIZE}`;

        const res = await fetch(url, { headers });

        if (!res.ok) {
          if (page === 1) {
            const fallbackUrl =
              `${BASE_URL}/api/${API_VER}/InsuranceCase/corporate/${orgFhirId}/invoices/Panel` +
              `?Page=1&PageSize=${BATCH_SIZE}`;
            const res2 = await fetch(fallbackUrl, { headers });
            if (res2.ok) {
              const data2 = await res2.json();
              const rows2 = extractRows(data2);
              allRows.push(...rows2.map(mapEntry));
              setTotalFromApi(extractTotal(data2));
            } else {
              setError(
                `Server returned ${res.status}. ` +
                "Check your network connection or contact support."
              );
            }
          }
          break;
        }

        const data = await res.json();
        const rows = extractRows(data);
        allRows.push(...rows.map(mapEntry));

        if (page === 1) setTotalFromApi(extractTotal(data));

        if (rows.length < BATCH_SIZE || allRows.length >= MAX_FETCH_ROWS) {
          hasMore = false;
        } else {
          page++;
        }
      }

      setEntries(allRows);
    } catch (err: any) {
      setError(err?.message ?? "Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // ── Filter + paginate ──────────────────────────────────────────────────────
  const q = searchText.toLowerCase();

  const filtered = entries.filter((e) => {
    const matchSearch =
      e.patientName.toLowerCase().includes(q) ||
      e.cnic.toLowerCase().includes(q)        ||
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
        case "CNIC":      return e.cnic.toLowerCase().includes(fv);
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

  const totalSettled  = entries.filter((e) => e.status.toLowerCase().includes("settled")).length;
  const totalPending  = entries.filter((e) =>
    e.status.toLowerCase().includes("pending") || e.status.toLowerCase().includes("requested")
  ).length;

  // ── Card renderer ──────────────────────────────────────────────────────────
  const renderCard = ({ item }: { item: CoverEntry }) => {
    const initials = getInitials(item.patientName);
    const bgColor  = avatarColor(item.patientName);
    const sColor   = statusColor(item.status);

    return (
      <TouchableOpacity
        style={s.card}
        onPress={() => { setSelected(item); setDetailVisible(true); }}
        activeOpacity={0.75}
      >
        {/* ── Top row: avatar + name/date + action buttons ── */}
        <View style={s.cardTopRow}>
          <View style={[s.avatar, { backgroundColor: bgColor }]}>
            <Text style={s.avatarText}>{initials}</Text>
          </View>

          <View style={s.cardTitleBlock}>
            <Text style={[s.cardName, { color: colors.text }]} numberOfLines={1}>
              {item.patientName}
            </Text>
            <Text style={[s.cardCreated, { color: colors.textMuted }]} numberOfLines={1}>
              Created: {item.createdDate}
            </Text>
          </View>

          <View style={s.cardActions}>
            <TouchableOpacity
              style={s.editBtn}
              onPress={() => { setSelected(item); setDetailVisible(true); }}
              activeOpacity={0.8}
            >
              <Ionicons name="pencil" size={15} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity
              style={s.deleteBtn}
              onPress={() =>
                Alert.alert("Delete", `Remove cover letter for ${item.patientName}?`, [
                  { text: "Cancel", style: "cancel" },
                  { text: "Delete", style: "destructive" },
                ])
              }
              activeOpacity={0.8}
            >
              <Ionicons name="trash" size={15} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Divider ── */}
        <View style={[s.cardDivider, { backgroundColor: colors.border }]} />

        {/* ── Employee row ── */}
        <View style={s.cardMetaRow}>
          <Ionicons name="person-outline" size={13} color={colors.textMuted} style={s.metaIcon} />
          <Text style={[s.metaLabel, { color: colors.textMuted }]}>Employee</Text>
          <View style={[s.chip, { backgroundColor: colors.primaryLight ?? "#EBF3FF" }]}>
            <Text style={[s.chipText, { color: colors.primary ?? "#1A56A4" }]} numberOfLines={1}>
              {item.employee}
            </Text>
          </View>
        </View>

        {/* ── Divider ── */}
        <View style={[s.cardDivider, { backgroundColor: colors.border }]} />

        {/* ── Hospital row ── */}
        <View style={s.cardMetaRow}>
          <Ionicons name="business-outline" size={13} color={colors.textMuted} style={s.metaIcon} />
          <Text style={[s.metaLabel, { color: colors.textMuted }]}>Hospital</Text>
          <Text style={[s.metaValue, { color: colors.text }]} numberOfLines={1}>
            {item.hospital}
          </Text>
        </View>

        {/* ── Divider ── */}
        <View style={[s.cardDivider, { backgroundColor: colors.border }]} />

        {/* ── Status + amounts row ── */}
        <View style={s.cardFooterRow}>
          <View style={[s.statusChip, {
            backgroundColor: sColor + "15",
            borderColor: sColor + "40",
            borderWidth: 1,
          }]}>
            <View style={[s.statusDot, { backgroundColor: sColor }]} />
            <Text style={[s.statusChipText, { color: sColor }]} numberOfLines={1}>
              {statusLabel(item.status)}
            </Text>
          </View>

          {item.approvedAmount !== "—" && (
            <Text style={s.amountText}>{item.approvedAmount}</Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={s.container}>

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <View style={s.header}>
        <TouchableOpacity style={s.iconBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
        </TouchableOpacity>
        <View style={{ flex: 1, overflow: "hidden" }}>
          <Text style={s.headerTitle}>Cover Letters</Text>
          <Text style={s.headerSubtitle} numberOfLines={1} ellipsizeMode="tail">
            Settlements issued to your corporate account
          </Text>
        </View>
        <TouchableOpacity
          style={[s.newGroupBtn, { backgroundColor: colors.primary }]}
          onPress={() => {/* navigate to create */ }}
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={16} color="#fff" />
          <Text style={s.newGroupText}>New Letter</Text>
        </TouchableOpacity>
      </View>

      {/* ── Summary strip ──────────────────────────────────────────────────── */}
      <View style={s.summaryRow}>
        <View style={[s.summaryCard, { borderLeftColor: colors.primary ?? "#1A56A4" }]}>
          <Text style={s.summaryNum}>{entries.length}</Text>
          <Text style={s.summaryLabel}>Total</Text>
        </View>
        <View style={[s.summaryCard, { borderLeftColor: "#16A34A" }]}>
          <Text style={[s.summaryNum, { color: "#16A34A" }]}>{totalSettled}</Text>
          <Text style={s.summaryLabel}>Settled</Text>
        </View>
        <View style={[s.summaryCard, { borderLeftColor: "#D97706" }]}>
          <Text style={[s.summaryNum, { color: "#D97706" }]}>{totalPending}</Text>
          <Text style={s.summaryLabel}>Pending</Text>
        </View>
      </View>

      {/* ── Search + Filter toggle ─────────────────────────────────────────── */}
      <View style={s.searchRow}>
        <View style={s.searchBox}>
          <Ionicons name="search-outline" size={14} color={colors.textMuted} />
          <TextInput
            style={s.searchInput}
            placeholder="Search patient, CNIC, GOP, folio, company…"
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
          <Ionicons name="options-outline" size={18} color={colors.primary} />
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
          <Text style={s.centerText}>Loading cover letters…</Text>
        </View>
      ) : error ? (
        <View style={s.centerState}>
          <Ionicons name="cloud-offline-outline" size={52} color={colors.danger ?? "#EF4444"} />
          <Text style={[s.centerText, { color: colors.danger ?? "#EF4444" }]}>{error}</Text>
          <TouchableOpacity
            style={[s.retryBtn, { backgroundColor: colors.primary }]}
            onPress={fetchData}
          >
            <Text style={s.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          {pageData.length === 0 ? (
            <View style={s.centerState}>
              <Ionicons name="document-text-outline" size={48} color={colors.border ?? "#ccc"} />
              <Text style={s.emptyTitle}>No cover letters found</Text>
              <Text style={s.emptySubtitle}>
                {entries.length === 0
                  ? "Tap refresh or check your connection"
                  : "Try adjusting your search or filters"}
              </Text>
            </View>
          ) : (
            <FlatList
              data={pageData}
              keyExtractor={(item) => item.id + item.invoiceId}
              renderItem={renderCard}
              contentContainerStyle={s.listContent}
              showsVerticalScrollIndicator={false}
            />
          )}

          {/* ── Pagination ─────────────────────────────────────────────────── */}
          {filtered.length > 0 && (
            <View style={s.paginationBar}>
              <View style={s.paginationLeft}>
                <Text style={s.paginationInfo}>
                  {pageStart + 1}–{Math.min(pageStart + pageSize, filtered.length)} of {filtered.length} records
                  {totalFromApi > filtered.length ? ` (${totalFromApi} on server)` : ""}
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
        </View>
      )}

      {/* ── Filter Sidebar ─────────────────────────────────────────────────── */}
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
            <TouchableOpacity onPress={closeFilter}>
              <Ionicons name="close" size={20} color={colors.textMuted} />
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

          <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
            <TouchableOpacity
              style={[s.filterApplyBtn, { flex: 1, backgroundColor: colors.border }]}
              onPress={() => { setFilterValues({}); setCurrentPage(1); }}
            >
              <Text style={[s.filterApplyText, { color: colors.text }]}>Clear</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.filterApplyBtn, { flex: 2, backgroundColor: colors.primary }]}
              onPress={closeFilter}
            >
              <Text style={s.filterApplyText}>Apply Filters</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      )}

      {/* ── Detail Modal ────────────────────────────────────────────────────── */}
      <Modal
        visible={detailVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setDetailVisible(false)}
      >
        <View style={dm.backdrop}>
          <View style={[dm.sheet, { backgroundColor: colors.card ?? colors.surface ?? "#fff" }]}>
            <View style={[dm.handle, { backgroundColor: colors.border }]} />
            <TouchableOpacity style={dm.closeBtn} onPress={() => setDetailVisible(false)}>
              <Ionicons name="close" size={22} color={colors.text} />
            </TouchableOpacity>

            {selected && (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
                <View style={[dm.statusRow, {
                  backgroundColor: statusColor(selected.status) + "12",
                  borderColor:     statusColor(selected.status) + "30",
                  borderWidth: 1,
                }]}>
                  <View style={[dm.statusDot, { backgroundColor: statusColor(selected.status) }]} />
                  <Text style={[dm.statusLabel, { color: statusColor(selected.status) }]}>
                    {statusLabel(selected.status)}
                  </Text>
                </View>

                <SectionTitle title="Case Information" colors={colors} />
                <HDivider colors={colors} />
                <DetailRow label="Invoice ID"  value={selected.invoiceId}  colors={colors} />
                <DetailRow label="Case ID"     value={selected.caseId}     colors={colors} />
                <DetailRow label="GOP No"      value={selected.gopNo}      colors={colors} />

                <SectionTitle title="Patient Details" colors={colors} />
                <HDivider colors={colors} />
                <DetailRow label="Patient Name" value={selected.patientName} colors={colors} />
                <DetailRow label="CNIC"         value={selected.cnic}        colors={colors} />
                <DetailRow label="Employee"     value={selected.employee}    colors={colors} />
                <DetailRow label="Relation"     value={selected.relation}    colors={colors} />
                <DetailRow label="Hospital"     value={selected.hospital}    colors={colors} />
                <DetailRow label="Corporate"    value={selected.corporate}   colors={colors} />
                <DetailRow label="Company"      value={selected.company}     colors={colors} />
                <DetailRow label="Folio No"     value={selected.folioNo}     colors={colors} />
                <DetailRow label="Policy No"    value={selected.policyNo}    colors={colors} />

                <SectionTitle title="Case Details" colors={colors} />
                <HDivider colors={colors} />
                <DetailRow label="Type"        value={selected.caseType}    colors={colors} />
                <DetailRow label="Sub-Type"    value={selected.caseSubType} colors={colors} />
                <DetailRow label="Diagnosis"   value={selected.diagnosis}   colors={colors} />
                <DetailRow label="Assigned To" value={selected.assignedTo}  colors={colors} valueColor={colors.primary} />

                <SectionTitle title="Financial Details" colors={colors} />
                <HDivider colors={colors} />
                <DetailRow label="Requested Amount" value={selected.requestedAmount} colors={colors} valueColor={colors.primary} />
                <DetailRow label="Approved Amount"  value={selected.approvedAmount}  colors={colors} valueColor="#16A34A" />

                <SectionTitle title="Timeline" colors={colors} />
                <HDivider colors={colors} />
                <DetailRow label="Date"         value={selected.date}        colors={colors} />
                <DetailRow label="Created Date" value={selected.createdDate} colors={colors} />
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────────────
function makeStyles(colors: Colors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },

    // Header
    header: {
      flexDirection: "row", alignItems: "center", gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
      paddingTop: Platform.OS === "android" ? 44 : 12,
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
    newGroupBtn: {
      flexDirection: "row", alignItems: "center", gap: 5,
      paddingHorizontal: 14, paddingVertical: 9,
      borderRadius: 10,
    },
    newGroupText: { fontSize: 13, fontWeight: "700", color: "#fff" },

    // Summary
    summaryRow: {
      flexDirection: "row", paddingHorizontal: 16,
      paddingTop: 12, paddingBottom: 4, gap: 10,
    },
    summaryCard: {
      flex: 1, backgroundColor: colors.card ?? colors.surface,
      borderRadius: 12, padding: 14, borderLeftWidth: 4,
      elevation: 2, shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.07, shadowRadius: 4,
    },
    summaryNum:   { fontSize: 22, fontWeight: "800", color: colors.text },
    summaryLabel: { fontSize: 11, color: colors.textMuted, marginTop: 2 },

    // Search row
    searchRow: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16, paddingVertical: 10, gap: 8,
      borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    searchBox: {
      flex: 1, flexDirection: "row", alignItems: "center", gap: 6,
      backgroundColor: colors.searchBg ?? colors.surface,
      borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8,
      borderWidth: 1, borderColor: colors.border,
    },
    searchInput: { flex: 1, fontSize: 13, color: colors.inputText ?? colors.text },
    filterBtn: {
      width: 38, height: 38, borderRadius: 8,
      borderWidth: 1, borderColor: colors.primary,
      backgroundColor: colors.primaryLight ?? colors.surface,
      alignItems: "center", justifyContent: "center",
    },
    filterBadge: {
      position: "absolute", top: -4, right: -4,
      width: 16, height: 16, borderRadius: 8,
      alignItems: "center", justifyContent: "center",
    },
    filterBadgeText: { fontSize: 9, color: "#fff", fontWeight: "700" },

    // States
    centerState: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 80 },
    centerText:  { fontSize: 14, color: colors.textMuted, marginTop: 12, textAlign: "center", paddingHorizontal: 32 },
    retryBtn:    { marginTop: 18, borderRadius: 8, paddingHorizontal: 28, paddingVertical: 11 },
    retryText:   { color: "#fff", fontWeight: "700", fontSize: 14 },
    emptyTitle:    { fontSize: 15, fontWeight: "600", color: colors.textMuted, marginTop: 12 },
    emptySubtitle: { fontSize: 12, color: colors.placeholder, marginTop: 4, textAlign: "center" },

    // Card list
    listContent: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, gap: 12 },

    // Card
    card: {
      backgroundColor: colors.card ?? colors.surface ?? "#fff",
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: "hidden",
      elevation: 2,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.07,
      shadowRadius: 4,
    },
    cardTopRow: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 14, paddingVertical: 14, gap: 12,
    },
    avatar: {
      width: 46, height: 46, borderRadius: 12,
      alignItems: "center", justifyContent: "center",
    },
    avatarText: { fontSize: 15, fontWeight: "800", color: "#1E3A5F" },
    cardTitleBlock: { flex: 1 },
    cardName: { fontSize: 15, fontWeight: "700" },
    cardCreated: { fontSize: 11, marginTop: 2 },
    cardActions: { flexDirection: "row", gap: 8 },
    editBtn: {
      width: 34, height: 34, borderRadius: 8,
      backgroundColor: "#1A56A4",
      alignItems: "center", justifyContent: "center",
    },
    deleteBtn: {
      width: 34, height: 34, borderRadius: 8,
      backgroundColor: "#DC2626",
      alignItems: "center", justifyContent: "center",
    },

    cardDivider: { height: StyleSheet.hairlineWidth, marginHorizontal: 0 },

    cardMetaRow: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 14, paddingVertical: 10, gap: 6,
    },
    metaIcon: { marginRight: 2 },
    metaLabel: { fontSize: 13, width: 72 },
    metaValue: { flex: 1, fontSize: 13, fontWeight: "500" },

    chip: {
      borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3,
      flexShrink: 1,
    },
    chipText: { fontSize: 12, fontWeight: "600" },

    cardFooterRow: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 14, paddingVertical: 10,
    },
    statusChip: {
      flexDirection: "row", alignItems: "center", gap: 5,
      borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4,
    },
    statusDot:     { width: 6, height: 6, borderRadius: 3 },
    statusChipText:{ fontSize: 11, fontWeight: "700" },
    amountText:    { fontSize: 13, fontWeight: "700", color: "#16A34A" },

    // Pagination
    paginationBar: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 16, paddingVertical: 10,
      borderTopWidth: 1, borderTopColor: colors.border,
      backgroundColor: colors.surface, flexWrap: "wrap", gap: 6,
    },
    paginationLeft:    { flexDirection: "column", gap: 4 },
    paginationInfo:    { fontSize: 11, color: colors.textMuted },
    perPageRow:        { flexDirection: "row", alignItems: "center", gap: 3 },
    perPageLabel:      { fontSize: 11, color: colors.textMuted },
    perPageBtn: {
      paddingHorizontal: 7, paddingVertical: 3,
      borderRadius: 4, borderWidth: 1, borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    perPageBtnActive:  { backgroundColor: colors.primary, borderColor: colors.primary },
    perPageText:       { fontSize: 11, color: colors.textMuted },
    perPageTextActive: { color: "#fff", fontWeight: "700" },
    pageButtons:       { flexDirection: "row", gap: 3 },
    pageBtn: {
      paddingHorizontal: 9, paddingVertical: 5,
      borderRadius: 6, borderWidth: 1, borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    pageBtnActive:     { backgroundColor: colors.primary, borderColor: colors.primary },
    pageBtnDisabled:   { opacity: 0.35 },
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
      paddingTop: 20, paddingHorizontal: 16, paddingBottom: 24,
      elevation: 16, shadowColor: "#000",
      shadowOffset: { width: -4, height: 0 }, shadowOpacity: 0.15, shadowRadius: 12,
    },
    filterHead:       { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
    filterTitle:      { fontSize: 16, fontWeight: "700" },
    filterDivider:    { height: 1, marginBottom: 14 },
    filterGroup:      { marginBottom: 14 },
    filterFieldLabel: { fontSize: 11, fontWeight: "600", marginBottom: 5, letterSpacing: 0.3 },
    filterFieldInput: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13 },
    filterApplyBtn:   { borderRadius: 10, paddingVertical: 13, alignItems: "center" },
    filterApplyText:  { color: "#fff", fontWeight: "700", fontSize: 14 },
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Detail modal styles
// ─────────────────────────────────────────────────────────────────────────────
const dm = StyleSheet.create({
  backdrop:    { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  sheet:       { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "92%" },
  handle:      { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 14 },
  closeBtn:    { alignSelf: "flex-end", marginBottom: 4 },
  statusRow:   {
    flexDirection: "row", alignItems: "center", gap: 8,
    borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 16,
  },
  statusDot:   { width: 8, height: 8, borderRadius: 4 },
  statusLabel: { fontSize: 13, fontWeight: "700" },
  sectionTitle:{ fontSize: 12, fontWeight: "800", marginTop: 18, marginBottom: 6, letterSpacing: 0.4, textTransform: "uppercase" },
  divider:     { height: StyleSheet.hairlineWidth, marginBottom: 6 },
  row: {
    flexDirection: "row", justifyContent: "space-between",
    alignItems: "flex-start", paddingVertical: 8,
  },
  label:       { fontSize: 13, flex: 1 },
  val:         { fontSize: 13, fontWeight: "600", flex: 1.4, textAlign: "right" },
  statusBadge: { borderRadius: 5, paddingHorizontal: 8, paddingVertical: 3 },
  statusText:  { fontSize: 11, fontWeight: "700" },
});