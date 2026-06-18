import Ionicons from "react-native-vector-icons/Ionicons";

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
  Platform,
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

const BASE_URL          = "http://68.178.167.169/fdh";
const API_VER           = "v1";
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
const FILTER_W          = 260;

// ── Types ──────────────────────────────────────────────────────────────────────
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
};

// ── Helpers ────────────────────────────────────────────────────────────────────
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

function mapPanelRow(raw: any): CaseEntry {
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
    status:          str(raw?.status        ?? raw?.gopStatus      ?? raw?.caseStatus),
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

// Generate avatar initials + pastel background color from a string
function getAvatar(name: string): { initials: string; bg: string } {
  const clean = (name ?? "").trim();
  if (!clean || clean === "—") return { initials: "?", bg: "#CBD5E1" };
  const words = clean.split(/\s+/);
  const initials = words.length >= 2
    ? (words[0][0] + words[1][0]).toUpperCase()
    : clean.slice(0, 2).toUpperCase();
  // Deterministic pastel from char codes
  const hue = (clean.charCodeAt(0) * 37 + (clean.charCodeAt(1) ?? 0) * 17) % 360;
  return { initials, bg: `hsl(${hue}, 55%, 78%)` };
}

const FILTER_FIELDS = ["Patient", "Company", "Corporate", "Status", "Hospital", "GOP No", "Folio No", "Policy No"];

// ── Component ──────────────────────────────────────────────────────────────────
export default function PanelScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors } = useThemeLanguage();

  const [activeTab, setActiveTab]         = useState<"GOPs" | "Settlements">("GOPs");
  const [allEntries, setAllEntries]       = useState<CaseEntry[]>([]);
  const [loading, setLoading]             = useState(false);
  const [searchText, setSearchText]       = useState("");
  const [pageSize, setPageSize]           = useState(10);
  const [currentPage, setCurrentPage]     = useState(1);
  const [selectedCase, setSelectedCase]   = useState<CaseEntry | null>(null);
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
    Animated.timing(slideAnim, { toValue: FILTER_W, useNativeDriver: true, duration: 200 }).start(() =>
      setFilterOpen(false)
    );
  };

  // ── Fetch ────────────────────────────────────────────────────────────────────
  const fetchCases = useCallback(async () => {
    setLoading(true);
    setAllEntries([]);
    setCurrentPage(1);
    setTotalFromApi(0);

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
          const meRes = await fetch(`${BASE_URL}/api/${API_VER}/Corporate/me/employee-details`, { headers });
          if (meRes.ok) {
            const meData = await meRes.json();
            orgFhirId = extractOrgFhirId(meData);
          }
        } catch { /* silent */ }
      }

      if (!orgFhirId) {
        Alert.alert("Error", "Could not determine your organization. Please log out and log in again.");
        setLoading(false);
        return;
      }

      const isGop = activeTab === "GOPs";
      const allRows: CaseEntry[] = [];
      let page = 1;
      const fetchPageSize = 100;
      let hasMore = true;

      while (hasMore) {
        const url = `${BASE_URL}/api/${API_VER}/InsuranceCase/corporate/${orgFhirId}/invoices/Panel` +
          `?IsGop=${isGop}&Page=${page}&PageSize=${fetchPageSize}`;

        const res = await fetch(url, { headers });
        if (!res.ok) {
          if (page === 1) {
            const url2 = `${BASE_URL}/api/${API_VER}/InsuranceCase/corporate/${orgFhirId}/invoices/Panel` +
              `?Page=${page}&PageSize=${fetchPageSize}`;
            const res2 = await fetch(url2, { headers });
            if (res2.ok) {
              const data2 = await res2.json();
              const rows2 = extractPanelRows(data2);
              allRows.push(...rows2.map(mapPanelRow));
              setTotalFromApi(extractTotal(data2));
            }
          }
          break;
        }

        const data = await res.json();
        const rows = extractPanelRows(data);
        allRows.push(...rows.map(mapPanelRow));

        const total = extractTotal(data);
        if (page === 1) setTotalFromApi(total);

        if (rows.length < fetchPageSize || allRows.length >= 500) {
          hasMore = false;
        } else {
          page++;
        }
      }

      setAllEntries(allRows);
    } catch (err: any) {
      Alert.alert("Error", `Could not load cases.\n${err?.message ?? err}`);
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => { fetchCases(); }, [fetchCases]);

  // ── Unassign ──────────────────────────────────────────────────────────────
  // Accepts the target case directly instead of relying on `selectedCase` state,
  // because state reads inside a setTimeout-deferred closure were stale (the
  // card's tap handler would fire this with the PREVIOUS selectedCase, not the
  // one just tapped — silently unassigning the wrong case or doing nothing).
  const handleUnassign = async (caseToUnassign?: CaseEntry) => {
    const target = caseToUnassign ?? selectedCase;
    if (!target) return;
    Alert.alert("Unassign Case", `Unassign case ${target.caseId}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Unassign", style: "destructive",
        onPress: async () => {
          setUnassigning(true);
          try {
            const token = await AsyncStorage.getItem("fdh_access_token");
            const res = await fetch(
              `${BASE_URL}/api/${API_VER}/Corporate/cases/${target.caseId}/assign`,
              { method: "DELETE", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }
            );
            if (res.ok) {
              Alert.alert("Success", "Case unassigned.");
              setDetailVisible(false);
              fetchCases();
            } else {
              Alert.alert("Error", "Failed to unassign case.");
            }
          } catch { Alert.alert("Error", "Network error."); }
          finally { setUnassigning(false); }
        },
      },
    ]);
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
        case "Company":   return e.company.toLowerCase().includes(fv);
        case "Corporate": return e.corporate.toLowerCase().includes(fv);
        case "Status":    return e.status.toLowerCase().includes(fv);
        case "Hospital":  return e.hospital.toLowerCase().includes(fv);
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

  const s = makeStyles(colors);

  // ── Card Row ──────────────────────────────────────────────────────────────
  const renderCard = ({ item }: { item: CaseEntry }) => {
    const { initials, bg } = getAvatar(item.patientName);
    const sc = statusColor(item.status);

    // Build admin chips: assigned user + GOP no (if present)
    const adminChips = [item.assignedTo].filter(v => v && v !== "—");
    const branchVal  = item.hospital !== "—" ? item.hospital : item.folioNo;

    return (
      <TouchableOpacity
        style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
        onPress={() => { setSelectedCase(item); setDetailVisible(true); }}
        activeOpacity={0.75}
      >
        {/* ── Top row: avatar + name/date + edit/delete ── */}
        <View style={s.cardTop}>
          <View style={[s.avatar, { backgroundColor: bg }]}>
            <Text style={s.avatarText}>{initials}</Text>
          </View>

          <View style={s.cardTitleWrap}>
            <Text style={[s.cardName, { color: colors.text }]} numberOfLines={1}>
              {item.patientName}
            </Text>
            <Text style={[s.cardSub, { color: colors.textMuted }]} numberOfLines={1}>
              Created: {item.createdDate}
            </Text>
          </View>

          <View style={s.cardActions}>
            {/* Edit */}
            <TouchableOpacity
              style={[s.actionBtn, { backgroundColor: colors.primary }]}
              onPress={() => { setSelectedCase(item); setDetailVisible(true); }}
            >
              <Ionicons name="pencil" size={15} color="#fff" />
            </TouchableOpacity>
            {/* Delete / Unassign — pass `item` directly, no stale state round-trip */}
            <TouchableOpacity
              style={[s.actionBtn, { backgroundColor: "#EF4444" }]}
              onPress={() => handleUnassign(item)}
            >
              <Ionicons name="trash" size={15} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={[s.cardDivider, { backgroundColor: colors.border }]} />

        {/* ── Admins row ── */}
        <View style={s.cardMeta}>
          <Ionicons name="person-outline" size={14} color={colors.textMuted} style={s.metaIcon} />
          <Text style={[s.metaLabel, { color: colors.textMuted }]}>Admins</Text>
          <View style={s.chipRow}>
            {adminChips.length > 0
              ? adminChips.map((chip, i) => (
                  <View key={i} style={[s.chip, { backgroundColor: colors.primaryLight ?? "#EFF6FF" }]}>
                    <Text style={[s.chipText, { color: colors.primary }]} numberOfLines={1}>{chip}</Text>
                  </View>
                ))
              : <Text style={[s.metaValue, { color: colors.textMuted }]}>—</Text>
            }
          </View>
        </View>

        <View style={[s.cardDivider, { backgroundColor: colors.border }]} />

        {/* ── Hospital row ── */}
        <View style={s.cardMeta}>
          <Ionicons name="business-outline" size={14} color={colors.textMuted} style={s.metaIcon} />
          <Text style={[s.metaLabel, { color: colors.textMuted }]}>Hospital</Text>
          <Text style={[s.metaValue, { color: colors.textMuted }]} numberOfLines={1}>
            {branchVal !== "—" ? branchVal : "—"}
          </Text>
        </View>

        <View style={[s.cardDivider, { backgroundColor: colors.border }]} />

        {/* ── Status row ── */}
        <View style={[s.cardMeta, { paddingVertical: 10 }]}>
          <Ionicons name="ellipse-outline" size={14} color={colors.textMuted} style={s.metaIcon} />
          <Text style={[s.metaLabel, { color: colors.textMuted }]}>Status</Text>
          <View style={[s.cardStatusBadge, { backgroundColor: sc + "18", borderColor: sc + "40" }]}>
            <Text style={[s.cardStatusText, { color: sc }]}>{statusLabel(item.status)}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const DetailRow = ({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) => (
    <View style={s.detailRow}>
      <Text style={s.detailLabel}>{label}</Text>
      <Text style={[s.detailValue, valueColor ? { color: valueColor } : {}]}>{value}</Text>
    </View>
  );
  const SectionTitle = ({ title }: { title: string }) => <Text style={s.sectionTitle}>{title}</Text>;
  const HDivider = () => <View style={[s.hdivider, { backgroundColor: colors.border }]} />;

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={s.container}>

      {/* ── Header (no refresh button) ── */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
        </TouchableOpacity>
        <View style={s.headerText}>
          <Text style={s.headerTitle}>Panel</Text>
          <Text style={s.headerSubtitle} numberOfLines={1}>
            Manage and track all GOPs and Settlements
          </Text>
        </View>
      </View>

      {/* ── Tabs ── */}
      <View style={s.tabRow}>
        {(["GOPs", "Settlements"] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[s.tab, activeTab === tab && { ...s.activeTab, backgroundColor: colors.primary, borderColor: colors.primary }]}
            onPress={() => { setActiveTab(tab); setCurrentPage(1); }}
          >
            <Text style={[s.tabText, { color: activeTab === tab ? "#fff" : colors.textMuted }]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Search + Filter ── */}
      <View style={s.searchRow}>
        <View style={[s.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="search-outline" size={14} color={colors.textMuted} />
          <TextInput
            style={[s.searchInput, { color: colors.text }]}
            placeholder="Search groups"
            placeholderTextColor={colors.placeholder}
            value={searchText}
            onChangeText={(t) => { setSearchText(t); setCurrentPage(1); }}
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={() => setSearchText("")}>
              <Ionicons name="close-circle" size={13} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
        {/* Icon-only filter button */}
        <TouchableOpacity
          style={[s.filterToggleBtn, { borderColor: colors.primary, backgroundColor: colors.primaryLight ?? colors.surface }]}
          onPress={openFilter}
        >
          <Ionicons name="options-outline" size={18} color={colors.primary} />
          {Object.values(filterValues).some(Boolean) && (
            <View style={[s.filterBadge, { backgroundColor: colors.primary }]}>
              <Text style={s.filterBadgeText}>{Object.values(filterValues).filter(Boolean).length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* ── Content ── */}
      {loading ? (
        <View style={s.loadingBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[s.loadingText, { color: colors.textMuted }]}>Loading cases…</Text>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          {pageData.length === 0 ? (
            <View style={s.emptyState}>
              <Ionicons name="document-text-outline" size={48} color={colors.border} />
              <Text style={[s.emptyText, { color: colors.textMuted }]}>No cases found</Text>
              <Text style={[s.emptySubText, { color: colors.placeholder }]}>
                {allEntries.length === 0
                  ? "Tap refresh or check your connection"
                  : "Try adjusting your search or filters"}
              </Text>
            </View>
          ) : (
            <FlatList
              data={pageData}
              keyExtractor={(item) => item.id}
              renderItem={renderCard}
              contentContainerStyle={s.listContent}
              showsVerticalScrollIndicator={false}
            />
          )}

          {/* ── Pagination ── */}
          {filtered.length > 0 && (
            <View style={[s.paginationBar, { borderTopColor: colors.border, backgroundColor: colors.surface }]}>
              <View style={s.paginationLeft}>
                <Text style={[s.paginationInfo, { color: colors.textMuted }]}>
                  {pageStart + 1}–{Math.min(pageStart + pageSize, filtered.length)} of {filtered.length}
                  {totalFromApi > filtered.length ? ` (${totalFromApi} total)` : ""}
                </Text>
                <View style={s.perPageRow}>
                  {PAGE_SIZE_OPTIONS.map((sz) => (
                    <TouchableOpacity
                      key={sz}
                      style={[s.perPageBtn, { borderColor: colors.border, backgroundColor: colors.surface },
                        pageSize === sz && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                      onPress={() => { setPageSize(sz); setCurrentPage(1); }}
                    >
                      <Text style={[s.perPageText, { color: colors.textMuted }, pageSize === sz && { color: "#fff", fontWeight: "700" }]}>{sz}</Text>
                    </TouchableOpacity>
                  ))}
                  <Text style={[s.perPageLabel, { color: colors.textMuted }]}> / page</Text>
                </View>
              </View>
              <View style={s.pageButtons}>
                <TouchableOpacity style={[s.pageBtn, { borderColor: colors.border, backgroundColor: colors.surface }, safePage === 1 && s.pageBtnDisabled]} onPress={() => goTo(1)} disabled={safePage === 1}>
                  <Text style={[s.pageBtnText, { color: colors.text }]}>«</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.pageBtn, { borderColor: colors.border, backgroundColor: colors.surface }, safePage === 1 && s.pageBtnDisabled]} onPress={() => goTo(safePage - 1)} disabled={safePage === 1}>
                  <Text style={[s.pageBtnText, { color: colors.text }]}>‹</Text>
                </TouchableOpacity>
                {pageButtons().map((p) => (
                  <TouchableOpacity
                    key={p}
                    style={[s.pageBtn, { borderColor: colors.border, backgroundColor: colors.surface },
                      p === safePage && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                    onPress={() => goTo(p)}
                  >
                    <Text style={[s.pageBtnText, { color: p === safePage ? "#fff" : colors.text }, p === safePage && { fontWeight: "700" }]}>{p}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity style={[s.pageBtn, { borderColor: colors.border, backgroundColor: colors.surface }, safePage === totalPages && s.pageBtnDisabled]} onPress={() => goTo(safePage + 1)} disabled={safePage === totalPages}>
                  <Text style={[s.pageBtnText, { color: colors.text }]}>›</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.pageBtn, { borderColor: colors.border, backgroundColor: colors.surface }, safePage === totalPages && s.pageBtnDisabled]} onPress={() => goTo(totalPages)} disabled={safePage === totalPages}>
                  <Text style={[s.pageBtnText, { color: colors.text }]}>»</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      )}

      {/* ── Filter Sidebar ── */}
      {filterOpen && (
        <TouchableOpacity style={s.filterOverlay} activeOpacity={1} onPress={closeFilter} />
      )}
      {filterOpen && (
        <Animated.View style={[s.filterSidebar, { backgroundColor: colors.card ?? colors.surface, transform: [{ translateX: slideAnim }] }]}>
          <View style={s.filterHeader}>
            <Text style={[s.filterTitle, { color: colors.text }]}>Filters</Text>
            <TouchableOpacity onPress={() => setFilterValues({})}>
              <Text style={[s.filterClearText, { color: colors.primary }]}>Clear all</Text>
            </TouchableOpacity>
          </View>
          <View style={[s.filterDivider, { backgroundColor: colors.border }]} />
          <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
            {FILTER_FIELDS.map((field) => (
              <View key={field} style={s.filterFieldGroup}>
                <Text style={[s.filterFieldLabel, { color: colors.textMuted }]}>{field}</Text>
                <TextInput
                  style={[s.filterFieldInput, {
                    backgroundColor: colors.inputBg ?? colors.surface,
                    color: colors.text,
                    borderColor: filterValues[field] ? colors.primary : colors.border,
                  }]}
                  placeholder={`Filter by ${field}…`}
                  placeholderTextColor={colors.placeholder}
                  value={filterValues[field] ?? ""}
                  onChangeText={(t) => setFilterValues((prev) => ({ ...prev, [field]: t }))}
                />
              </View>
            ))}
          </ScrollView>
          <TouchableOpacity style={[s.filterApplyBtn, { backgroundColor: colors.primary }]} onPress={closeFilter}>
            <Text style={s.filterApplyText}>Apply Filters</Text>
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* ── Detail Modal ── */}
      <Modal visible={detailVisible} animationType="slide" transparent onRequestClose={() => setDetailVisible(false)}>
        <View style={s.modalOverlay}>
          <View style={[s.modalCard, { backgroundColor: colors.modalBg ?? colors.card }]}>
            <View style={[s.modalHandle, { backgroundColor: colors.border }]} />
            <TouchableOpacity style={s.modalCloseBtn} onPress={() => setDetailVisible(false)}>
              <Ionicons name="close" size={22} color={colors.text} />
            </TouchableOpacity>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
              {selectedCase && (
                <>
                  <SectionTitle title="Case Information" />
                  <HDivider />
                  <DetailRow label="Case ID"    value={selectedCase.caseId} />
                  <DetailRow label="Invoice ID" value={selectedCase.invoiceId} />
                  <View style={s.detailRow}>
                    <Text style={s.detailLabel}>Status</Text>
                    <View style={[s.statusBadge, {
                      backgroundColor: statusColor(selectedCase.status) + "18",
                      borderColor:     statusColor(selectedCase.status) + "40",
                      borderWidth: 1,
                    }]}>
                      <Text style={[s.statusText, { color: statusColor(selectedCase.status) }]}>
                        {statusLabel(selectedCase.status)}
                      </Text>
                    </View>
                  </View>

                  <SectionTitle title="Assignment" />
                  <HDivider />
                  <DetailRow label="Assigned To" value={selectedCase.assignedTo} valueColor={colors.primary} />
                  <DetailRow label="FDH ID"      value={selectedCase.fdhId} />
                  <DetailRow label="GOP No"      value={selectedCase.gopNo} />

                  <SectionTitle title="Patient Details" />
                  <HDivider />
                  <DetailRow label="Patient Name" value={selectedCase.patientName} />
                  <DetailRow label="Employee"     value={selectedCase.employee} />
                  <DetailRow label="Relation"     value={selectedCase.relation} />
                  <DetailRow label="Corporate"    value={selectedCase.corporate} />
                  <DetailRow label="Company"      value={selectedCase.company} />
                  <DetailRow label="Hospital"     value={selectedCase.hospital} />
                  <DetailRow label="Folio No"     value={selectedCase.folioNo} />
                  <DetailRow label="Policy No"    value={selectedCase.policyNo} />

                  <SectionTitle title="Case Details" />
                  <HDivider />
                  <DetailRow label="Type"      value={selectedCase.caseType} />
                  <DetailRow label="Sub-Type"  value={selectedCase.caseSubType} />
                  <DetailRow label="Diagnosis" value={selectedCase.diagnosis} />
                  <DetailRow label="Treatment" value={selectedCase.treatmentType} />

                  <SectionTitle title="Financial Details" />
                  <HDivider />
                  <DetailRow label="Estimated Amount" value={selectedCase.estimatedAmount} valueColor={colors.primary} />
                  <DetailRow label="Requested Amount" value={selectedCase.requestedAmount} valueColor={colors.primary} />
                  <DetailRow label="Approved Amount"  value={selectedCase.approvedAmount}  valueColor="#16A34A" />

                  <SectionTitle title="Timeline" />
                  <HDivider />
                  <DetailRow label="Date"         value={selectedCase.date} />
                  <DetailRow label="Created Date" value={selectedCase.createdDate} />

                  {/* Calling with no args falls back to `selectedCase` via the ?? in handleUnassign */}
                  <TouchableOpacity
                    style={[s.unassignBtn, unassigning && { opacity: 0.6 }]}
                    onPress={() => handleUnassign()}
                    disabled={unassigning}
                  >
                    {unassigning
                      ? <ActivityIndicator color="#fff" />
                      : <Text style={s.unassignBtnText}>Unassign Case</Text>
                    }
                  </TouchableOpacity>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ── Response extractors ────────────────────────────────────────────────────────
function extractPanelRows(data: any): any[] {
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

// ── Styles ─────────────────────────────────────────────────────────────────────
function makeStyles(colors: Colors) {
  return StyleSheet.create({
    container:    { flex: 1, backgroundColor: colors.background },

    // Header
    header: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16, paddingVertical: 12,
      backgroundColor: colors.topBar ?? colors.surface,
      borderBottomWidth: 1, borderBottomColor: colors.border, gap: 10,
    },
    backBtn: {
      width: 36, height: 36, borderRadius: 10,
      borderWidth: 0.1, borderColor: colors.border,
      backgroundColor: colors.primaryLight ?? colors.surface,
      alignItems: "center", justifyContent: "center",
    },
    headerText:    { flex: 1 },
    headerTitle:   { fontSize: 17, fontWeight: "700", color: colors.text },
    headerSubtitle:{ fontSize: 11, color: colors.textMuted, marginTop: 1 },
    // Tabs
    tabRow: { flexDirection: "row", paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4, gap: 8 },
    tab: {
      paddingHorizontal: 24, paddingVertical: 8, borderRadius: 6,
      backgroundColor: colors.surface ?? colors.primaryLight,
      borderWidth: 1, borderColor: colors.border,
    },
    activeTab:     {},
    tabText:       { fontSize: 13, fontWeight: "600" },

    // Search
    searchRow: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16, paddingVertical: 7, gap: 8,
      borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    searchBox: {
      flex: 1, flexDirection: "row", alignItems: "center",
      borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6,
      borderWidth: 0.2, gap: 5,
    },
    searchInput:       { flex: 1, fontSize: 13, paddingVertical: 0 },
    filterToggleBtn:   {
      width: 34, height: 34, borderRadius: 8,
      borderWidth: 1, alignItems: "center", justifyContent: "center",
    },
    filterBadge: {
      position: "absolute", top: -4, right: -4,
      borderRadius: 8, width: 15, height: 15,
      alignItems: "center", justifyContent: "center",
    },
    filterBadgeText:   { fontSize: 8, color: "#fff", fontWeight: "700" },

    // Cards
    listContent: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, gap: 12 },
    card: {
      borderRadius: 16, borderWidth: 1,
      paddingTop: 14, paddingHorizontal: 14, paddingBottom: 0,
    },
    cardTop:      { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12 },
    avatar:       { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
    avatarText:   { fontSize: 16, fontWeight: "800", color: "#fff" },
    cardTitleWrap:{ flex: 1, minWidth: 0 },
    cardName:     { fontSize: 15, fontWeight: "700", marginBottom: 2 },
    cardSub:      { fontSize: 11 },
    cardActions:  { flexDirection: "row", gap: 8 },
    actionBtn:    { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },

    cardDivider:  { height: StyleSheet.hairlineWidth, marginHorizontal: -14 },
    cardMeta:     { flexDirection: "row", alignItems: "center", paddingVertical: 11, gap: 8 },
    metaIcon:     { width: 18 },
    metaLabel:    { fontSize: 13, width: 60 },
    metaValue:    { fontSize: 13, flex: 1 },
    chipRow:      { flex: 1, flexDirection: "row", flexWrap: "wrap", gap: 6 },
    chip:         { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 },
    chipText:     { fontSize: 12, fontWeight: "600" },

    cardStatusBadge: {
      borderRadius: 6, borderWidth: 1,
      paddingHorizontal: 8, paddingVertical: 3,
      alignSelf: "flex-start",
    },
    cardStatusText:  { fontSize: 10, fontWeight: "700" },

    // Loading / empty
    loadingBox:    { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 60 },
    loadingText:   { marginTop: 12, fontSize: 14 },
    emptyState:    { alignItems: "center", paddingVertical: 60 },
    emptyText:     { fontSize: 15, fontWeight: "600", marginTop: 12 },
    emptySubText:  { fontSize: 12, marginTop: 4, textAlign: "center" },

    // Pagination
    paginationBar: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 16, paddingVertical: 10,
      borderTopWidth: 1, flexWrap: "wrap", gap: 6,
    },
    paginationLeft:    { flexDirection: "column", gap: 4 },
    paginationInfo:    { fontSize: 11 },
    perPageRow:        { flexDirection: "row", alignItems: "center", gap: 3 },
    perPageBtn:        { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 4, borderWidth: 1 },
    perPageText:       { fontSize: 11 },
    perPageLabel:      { fontSize: 11 },
    pageButtons:       { flexDirection: "row", gap: 3 },
    pageBtn:           { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 6, borderWidth: 1 },
    pageBtnDisabled:   { opacity: 0.35 },
    pageBtnText:       { fontSize: 13, fontWeight: "500" },

    // Filter sidebar
    filterOverlay: {
      position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: "rgba(0,0,0,0.35)", zIndex: 10,
    },
    filterSidebar: {
      position: "absolute", top: 0, right: 0, bottom: 0, width: FILTER_W, zIndex: 11,
      paddingTop: Platform.OS === "android" ? 32 : 54,
      paddingHorizontal: 16, paddingBottom: 24,
      shadowColor: "#000", shadowOffset: { width: -4, height: 0 },
      shadowOpacity: 0.15, shadowRadius: 12, elevation: 16,
    },
    filterHeader:    { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
    filterTitle:     { fontSize: 16, fontWeight: "700" },
    filterClearText: { fontSize: 13, fontWeight: "600" },
    filterDivider:   { height: 1, marginBottom: 14 },
    filterFieldGroup:{ marginBottom: 14 },
    filterFieldLabel:{ fontSize: 11, fontWeight: "600", marginBottom: 5, letterSpacing: 0.3 },
    filterFieldInput:{ borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13 },
    filterApplyBtn:  { borderRadius: 10, paddingVertical: 13, alignItems: "center", marginTop: 12 },
    filterApplyText: { color: "#fff", fontWeight: "700", fontSize: 14 },

    // Detail modal
    modalOverlay:    { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
    modalCard:       { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: "90%" },
    modalHandle:     { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
    modalCloseBtn:   { alignSelf: "flex-end", marginBottom: 4 },
    sectionTitle:    { fontSize: 13, fontWeight: "800", color: colors.text, marginTop: 18, marginBottom: 6, letterSpacing: 0.2 },
    hdivider:        { height: StyleSheet.hairlineWidth, marginBottom: 8 },
    detailRow:       { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 7 },
    detailLabel:     { fontSize: 13, color: colors.textMuted ?? colors.textSecondary, flex: 1 },
    detailValue:     { fontSize: 13, fontWeight: "600", color: colors.text, flex: 1, textAlign: "right" },
    statusBadge:     { borderRadius: 5, paddingHorizontal: 7, paddingVertical: 3 },
    statusText:      { fontSize: 10, fontWeight: "700" },
    unassignBtn:     { backgroundColor: "#EF4444", borderRadius: 10, paddingVertical: 14, alignItems: "center", marginTop: 24, marginBottom: 8 },
    unassignBtnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  });
}