import Ionicons from "react-native-vector-icons/Ionicons";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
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
import RNFS from "react-native-fs";
import Share from "react-native-share";
import { Colors, useThemeLanguage } from "../context/LangContext";
import type { RootStackParamList } from "../navigation/types";

const BASE_URL  = "http://68.178.167.169/fdh";
const API_VER   = "v1";
const FILTER_W  = 260;
const { width: SCREEN_W } = Dimensions.get("window");
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

// ── Types ──────────────────────────────────────────────────────────────────
interface Summary {
  totalAmount: number;
  totalSettled: number;
  dailySpend: number;
  monthlyTotal: number;
  yearlyEst: number;
  outstanding: number;
}

interface GopRow {
  id: string;
  corporate: string;
  company: string;
  policyNumber: string;
  employeeName: string;
  gopNumber: string;
  issuedDate: string;
  expiryDate: string;
  serviceName: string;
  gopAmount: number;
  status: string;
  settledAmt: number;
  totalUtil: number;
}

interface CompanySpend { name: string; total: number }
interface CorporateSummary { corporateName: string; total: number; companies: CompanySpend[] }

// ── Helpers ────────────────────────────────────────────────────────────────
function fmtPKR(n: number | undefined | null): string {
  const v = Number(n ?? 0);
  if (Math.abs(v) >= 1_000_000) return `PKR ${(v / 1_000_000).toFixed(1)}M`;
  if (Math.abs(v) >= 1_000) return `PKR ${(v / 1_000).toFixed(0)}K`;
  return `PKR ${v.toLocaleString("en-PK")}`;
}
function str(v: any, fb = "—"): string {
  return v === null || v === undefined || v === "" || v === "null" ? fb : String(v);
}
function num(v: any): number {
  const n = Number(v);
  return isNaN(n) ? 0 : n;
}
function fmtShortDate(v: any): string {
  if (!v) return "—";
  try {
    return new Date(v).toLocaleDateString("en-US", { month: "numeric", day: "numeric", year: "numeric" });
  } catch { return String(v); }
}
function extractList(json: any): any[] {
  if (Array.isArray(json)) return json;
  if (Array.isArray(json?.data)) return json.data;
  if (Array.isArray(json?.data?.items)) return json.data.items;
  if (Array.isArray(json?.items)) return json.items;
  if (Array.isArray(json?.records)) return json.records;
  return [];
}
function statusColor(status: string): string {
  const s = (status ?? "").toLowerCase();
  if (s.includes("settled") || s.includes("approved")) return "#16A34A";
  if (s.includes("rejected")) return "#DC2626";
  if (s.includes("pending")) return "#D97706";
  return "#6B7280";
}

// Converts an array of GopRow objects into CSV text.
function rowsToCsv(data: GopRow[]): string {
  const headers = [
    "Corporate", "Company", "Policy Number", "Employee Name", "GOP Number",
    "Issued Date", "Expiry Date", "Service", "GOP Amount", "Status", "Settled Amount", "Total Utilization",
  ];
  const escape = (val: any) => {
    const s = String(val ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.join(",")];
  data.forEach((r) => {
    lines.push([
      r.corporate, r.company, r.policyNumber, r.employeeName, r.gopNumber,
      r.issuedDate, r.expiryDate, r.serviceName, r.gopAmount, r.status, r.settledAmt, r.totalUtil,
    ].map(escape).join(","));
  });
  return lines.join("\n");
}

const FILTER_FIELDS = ["Company", "Policy/Folio No", "Hospital", "GOP Number"];

// ── Header ─────────────────────────────────────────────────────────────────
function ScreenHeader({ title, subtitle, onBack, colors }: {
  title: string; subtitle: string; onBack: () => void; colors: Colors;
}) {
  return (
    <View style={[hdr.header, { backgroundColor: colors.topBar, borderBottomColor: colors.border }]}>
      <TouchableOpacity
        style={[hdr.backBtn, { borderColor: colors.border, backgroundColor: colors.primaryLight ?? colors.card }]}
        onPress={onBack}
      >
        <Ionicons name="arrow-back" size={20} color={colors.primary} />
      </TouchableOpacity>
      <View style={hdr.headerText}>
        <Text style={[hdr.headerTitle, { color: colors.text }]}>{title}</Text>
        <Text style={[hdr.headerSubtitle, { color: colors.textMuted }]} numberOfLines={1}>{subtitle}</Text>
      </View>
    </View>
  );
}
const hdr = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, gap: 10 },
  backBtn: { width: 36, height: 36, borderRadius: 10, borderWidth: 0.1, alignItems: "center", justifyContent: "center" },
  headerText: { flex: 1 },
  headerTitle: { fontSize: 17, fontWeight: "700" },
  headerSubtitle: { fontSize: 11, marginTop: 1 },
});

// ── Metric card ──────────────────────────────────────────────────────────
// Rendered OUTSIDE any flex/scroll parent that could compress it — each card
// declares its own fixed width/height with flexShrink/flexGrow locked to 0,
// and the parent ScrollView's contentContainer uses flexDirection: row with
// alignItems: flex-start so RN never tries to redistribute space.
function MetricCard({ label, value, color, colors }: { label: string; value: string; color: string; colors: Colors }) {
  return (
    <View style={[mc.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[mc.label, { color: colors.textMuted }]} numberOfLines={1}>{label}</Text>
      <Text style={[mc.value, { color }]} numberOfLines={1} adjustsFontSizeToFit={false}>{value}</Text>
    </View>
  );
}
const mc = StyleSheet.create({
  card: {
    width: 168,
    height: 78,
    flexBasis: 168,
    flexShrink: 0,
    flexGrow: 0,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginRight: 10,
    justifyContent: "center",
    overflow: "hidden",
  },
  label: { fontSize: 10, fontWeight: "700", letterSpacing: 0.4 },
  value: { fontSize: 17, fontWeight: "800", marginTop: 6 },
});

// ── GOP Card ─────────────────────────────────────────────────────────────
function GopCard({ item, colors, onPress }: { item: GopRow; colors: Colors; onPress: () => void }) {
  const sc = statusColor(item.status);
  return (
    <TouchableOpacity activeOpacity={0.7} onPress={onPress} style={[card.wrapper, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={card.topRow}>
        <Text style={[card.name, { color: colors.text }]} numberOfLines={1}>{item.employeeName}</Text>
        <View style={[card.statusBadge, { backgroundColor: sc + "18", borderColor: sc + "40" }]}>
          <Text style={[card.statusText, { color: sc }]}>{item.status}</Text>
        </View>
      </View>

      <View style={[card.divider, { backgroundColor: colors.border }]} />

      <Text style={[card.gopLabel, { color: colors.textMuted }]}>GOP NUMBER</Text>
      <Text style={[card.gopValue, { color: colors.text }]} numberOfLines={1}>{item.gopNumber}</Text>
    </TouchableOpacity>
  );
}
const card = StyleSheet.create({
  wrapper: { borderRadius: 14, borderWidth: 1, marginBottom: 12, padding: 14 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  name: { flex: 1, fontSize: 14, fontWeight: "700" },
  statusBadge: { borderRadius: 6, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 4 },
  statusText: { fontSize: 10, fontWeight: "700" },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 10 },
  gopLabel: { fontSize: 10, fontWeight: "700", letterSpacing: 0.4 },
  gopValue: { fontSize: 13, fontWeight: "600", marginTop: 3 },
});

// ── Detail Modal ─────────────────────────────────────────────────────────
function GopDetailModal({ item, visible, onClose, colors }: {
  item: GopRow | null; visible: boolean; onClose: () => void; colors: Colors;
}) {
  if (!item) return null;
  const sc = statusColor(item.status);
  const Row = ({ label, value }: { label: string; value: string }) => (
    <View style={detail.row}>
      <Text style={[detail.rowLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[detail.rowValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={detail.overlay}>
        <View style={[detail.sheet, { backgroundColor: colors.card }]}>
          <View style={detail.handleBar} />
          <View style={detail.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={[detail.title, { color: colors.text }]} numberOfLines={1}>{item.employeeName}</Text>
              <Text style={[detail.subtitle, { color: colors.textMuted }]} numberOfLines={1}>{item.company}</Text>
            </View>
            <View style={[detail.statusBadge, { backgroundColor: sc + "18", borderColor: sc + "40" }]}>
              <Text style={[detail.statusText, { color: sc }]}>{item.status}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={detail.closeBtn}>
              <Ionicons name="close" size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
            <View style={[detail.divider, { backgroundColor: colors.border }]} />
            <Row label="Corporate" value={item.corporate} />
            <Row label="Company" value={item.company} />
            <Row label="Policy Number" value={item.policyNumber} />
            <Row label="GOP Number" value={item.gopNumber} />
            <Row label="Issued Date" value={item.issuedDate} />
            <Row label="Expiry Date" value={item.expiryDate} />
            <Row label="Service" value={item.serviceName} />
            <View style={[detail.divider, { backgroundColor: colors.border }]} />

            <View style={detail.pillRow}>
              <View style={[detail.pill, { backgroundColor: "#EEF2FF" }]}>
                <Text style={[detail.pillLabel, { color: "#4F46E5" }]}>GOP Amount</Text>
                <Text style={[detail.pillValue, { color: "#4F46E5" }]}>{fmtPKR(item.gopAmount)}</Text>
              </View>
              <View style={[detail.pill, { backgroundColor: "#ECFDF5" }]}>
                <Text style={[detail.pillLabel, { color: "#059669" }]}>Settled</Text>
                <Text style={[detail.pillValue, { color: "#059669" }]}>{fmtPKR(item.settledAmt)}</Text>
              </View>
              <View style={[detail.pill, { backgroundColor: "#FEF2F2" }]}>
                <Text style={[detail.pillLabel, { color: "#DC2626" }]}>Total Util.</Text>
                <Text style={[detail.pillValue, { color: "#DC2626" }]}>{fmtPKR(item.totalUtil)}</Text>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
const detail = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, paddingBottom: 28 },
  handleBar: { width: 40, height: 4, borderRadius: 2, backgroundColor: "#D1D5DB", alignSelf: "center", marginBottom: 12 },
  headerRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, marginBottom: 4 },
  title: { fontSize: 17, fontWeight: "800" },
  subtitle: { fontSize: 12, marginTop: 2 },
  statusBadge: { borderRadius: 6, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 4, marginTop: 2 },
  statusText: { fontSize: 10, fontWeight: "700" },
  closeBtn: { padding: 4, marginLeft: 4 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 12 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 7 },
  rowLabel: { fontSize: 12, fontWeight: "600" },
  rowValue: { fontSize: 13, fontWeight: "700", maxWidth: "60%", textAlign: "right" },
  pillRow: { flexDirection: "row", gap: 8, marginBottom: 4 },
  pill: { flex: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 8, alignItems: "center" },
  pillLabel: { fontSize: 9, fontWeight: "700" },
  pillValue: { fontSize: 13, fontWeight: "800", marginTop: 3 },
});

// ── Pagination bar ──────────────────────────────────────────────────────
// Fixes: dropdown opens UPWARD (above the button) with a bounded height and
// its own scroll so it's never clipped by the screen bottom or a parent
// overflow:hidden; Next/Last are computed from a page-number window that
// always includes at least page+1 while more data might exist, so the
// button reliably shows instead of disappearing after page 2.
function PaginationBar({
  page, totalPages, pageSize, totalRecords, hasMore, onPageChange, onPageSizeChange, colors,
}: {
  page: number; totalPages: number; pageSize: number; totalRecords: number; hasMore: boolean;
  onPageChange: (p: number) => void; onPageSizeChange: (s: number) => void; colors: Colors;
}) {
  const [sizeDropdownOpen, setSizeDropdownOpen] = useState(false);
  const startIdx = totalRecords === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIdx = Math.min(page * pageSize, totalRecords);

  const pageNumbers = useMemo(() => {
    const windowSize = 5;
    const upperBound = Math.max(totalPages, page + (hasMore ? 1 : 0));
    let start = Math.max(1, page - Math.floor(windowSize / 2));
    let end = Math.min(upperBound, start + windowSize - 1);
    start = Math.max(1, end - windowSize + 1);
    const arr = [];
    for (let i = start; i <= end; i++) arr.push(i);
    return arr;
  }, [page, totalPages, hasMore]);

  const nextDisabled = page >= totalPages && !hasMore;
  const lastDisabled = nextDisabled;

  return (
    <View style={[pag.wrap, { borderTopColor: colors.border, backgroundColor: colors.card }]}>
      <Text style={[pag.infoText, { color: colors.textMuted }]}>
        Showing {startIdx}-{endIdx}{totalRecords ? ` of ${totalRecords} records` : ""}
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={true}
        persistentScrollbar={true}
        contentContainerStyle={pag.controlsRow}
        style={pag.controlsScroll}
      >
        {/* Page size dropdown — opens upward, bounded height, own scroll */}
        <View style={pag.dropdownWrap}>
          {sizeDropdownOpen && (
            <View style={[pag.dropdownList, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled showsVerticalScrollIndicator={false}>
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <TouchableOpacity
                    key={size}
                    style={[pag.dropdownItem, pageSize === size && { backgroundColor: colors.primary }]}
                    onPress={() => { onPageSizeChange(size); setSizeDropdownOpen(false); }}
                  >
                    <Text style={[pag.dropdownItemText, { color: colors.text }, pageSize === size && { color: "#fff", fontWeight: "700" }]}>
                      {size} per page
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          )}
          <TouchableOpacity
            style={[pag.dropdownBtn, { borderColor: colors.border }]}
            onPress={() => setSizeDropdownOpen((v) => !v)}
          >
            <Text style={[pag.dropdownText, { color: colors.text }]}>{pageSize} per page</Text>
            <Ionicons name={sizeDropdownOpen ? "chevron-down" : "chevron-up"} size={14} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          disabled={page <= 1}
          onPress={() => onPageChange(1)}
          style={[pag.navBtn, { borderColor: colors.border }, page <= 1 && pag.navBtnDisabled]}
        >
          <Text style={[pag.navText, { color: colors.text }]}>First</Text>
        </TouchableOpacity>
        <TouchableOpacity
          disabled={page <= 1}
          onPress={() => onPageChange(page - 1)}
          style={[pag.navBtn, { borderColor: colors.border }, page <= 1 && pag.navBtnDisabled]}
        >
          <Text style={[pag.navText, { color: colors.text }]}>Previous</Text>
        </TouchableOpacity>

        {pageNumbers.map((p) => (
          <TouchableOpacity
            key={p}
            onPress={() => onPageChange(p)}
            style={[
              pag.pageNumBtn,
              { borderColor: colors.border },
              p === page && { backgroundColor: colors.primary, borderColor: colors.primary },
            ]}
          >
            <Text style={[pag.pageNumText, { color: colors.text }, p === page && { color: "#fff" }]}>{p}</Text>
          </TouchableOpacity>
        ))}

        <TouchableOpacity
          disabled={nextDisabled}
          onPress={() => onPageChange(page + 1)}
          style={[pag.navBtn, { borderColor: colors.border }, nextDisabled && pag.navBtnDisabled]}
        >
          <Text style={[pag.navText, { color: colors.text }]}>Next</Text>
        </TouchableOpacity>
        <TouchableOpacity
          disabled={lastDisabled}
          onPress={() => onPageChange(totalPages)}
          style={[pag.navBtn, { borderColor: colors.border }, lastDisabled && pag.navBtnDisabled]}
        >
          <Text style={[pag.navText, { color: colors.text }]}>Last</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}
const pag = StyleSheet.create({
  wrap: { borderTopWidth: 1, paddingHorizontal: 12, paddingVertical: 10, gap: 10 },
  infoText: { fontSize: 12, fontWeight: "600" },
  controlsScroll: { flexGrow: 0 },
  controlsRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingRight: 16, paddingBottom: 4 },

  dropdownWrap: { position: "relative", flexShrink: 0 },
  dropdownBtn: {
    flexDirection: "row", alignItems: "center", gap: 6,
    borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7,
  },
  dropdownText: { fontSize: 12, fontWeight: "600" },
  // Positioned ABOVE the button (bottom: 40 instead of top), so it's always
  // visible even when the pagination bar sits near the bottom of the screen.
  dropdownList: {
    position: "absolute", bottom: 40, left: 0, minWidth: 130, maxHeight: 164,
    borderWidth: 1, borderRadius: 8, overflow: "hidden", zIndex: 50, elevation: 12,
    shadowColor: "#000", shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.2, shadowRadius: 8,
  },
  dropdownItem: { paddingHorizontal: 12, paddingVertical: 10 },
  dropdownItemText: { fontSize: 12, fontWeight: "600" },

  navBtn: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7, flexShrink: 0 },
  navBtnDisabled: { opacity: 0.35 },
  navText: { fontSize: 12, fontWeight: "700" },
  pageNumBtn: { borderWidth: 1, borderRadius: 6, width: 32, height: 30, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  pageNumText: { fontSize: 12, fontWeight: "700" },
});

// ── Main Screen ──────────────────────────────────────────────────────────
export default function ReportsScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors } = useThemeLanguage();
  const styles = createStyles(colors);

  const scrollRef = useRef<ScrollView>(null);
  const [pageIndex, setPageIndex] = useState(0);

  const [summary, setSummary]     = useState<Summary | null>(null);
  const [rows, setRows]           = useState<GopRow[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [hasMore, setHasMore]     = useState(false); // true if server didn't give a total but a full page came back
  const [corpSummaries, setCorpSummaries] = useState<CorporateSummary[]>([]);
  const [loading, setLoading]     = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [error, setError]         = useState("");
  const [search, setSearch]       = useState("");
  const [exporting, setExporting] = useState(false);

  const [page, setPage]         = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const totalPages = totalRecords > 0 ? Math.max(1, Math.ceil(totalRecords / pageSize)) : page;

  const [selectedRow, setSelectedRow] = useState<GopRow | null>(null);
  const [detailVisible, setDetailVisible] = useState(false);

  const [filterOpen, setFilterOpen]     = useState(false);
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const slideAnim = useRef(new Animated.Value(FILTER_W)).current;

  const openFilter = () => {
    setFilterOpen(true);
    Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true, friction: 8 }).start();
  };
  const closeFilter = () => {
    Animated.timing(slideAnim, { toValue: FILTER_W, useNativeDriver: true, duration: 200 }).start(() => setFilterOpen(false));
  };

  const openDetail = (row: GopRow) => {
    setSelectedRow(row);
    setDetailVisible(true);
  };
  const closeDetail = () => setDetailVisible(false);

  const authHeaders = useCallback(async () => {
    const token = await AsyncStorage.getItem("fdh_access_token");
    return { Authorization: `Bearer ${token}`, Accept: "application/json" };
  }, []);

  const buildParams = useCallback((pageOverride?: number, pageSizeOverride?: number) => {
    const params = new URLSearchParams();
    if (filterValues["Company"]) params.set("company", filterValues["Company"]);
    if (filterValues["Policy/Folio No"]) params.set("policyFolioNo", filterValues["Policy/Folio No"]);
    if (filterValues["Hospital"]) params.set("hospital", filterValues["Hospital"]);
    if (filterValues["GOP Number"]) params.set("gopNumber", filterValues["GOP Number"]);
    if (search.trim()) params.set("search", search.trim());
    params.set("page", String(pageOverride ?? page));
    params.set("pageSize", String(pageSizeOverride ?? pageSize));
    return params;
  }, [filterValues, search, page, pageSize]);

  const fetchSummary = useCallback(async () => {
    try {
      setSummaryLoading(true);
      const headers = await authHeaders();
      const res = await fetch(`${BASE_URL}/api/${API_VER}/financial-dashboard/summary`, { headers });
      if (res.ok) {
        const json = await res.json();
        const d = json?.data ?? json ?? {};
        setSummary({
          totalAmount: num(d?.totalAmount),
          totalSettled: num(d?.totalSettled ?? d?.settled),
          dailySpend: num(d?.dailySpend),
          monthlyTotal: num(d?.monthlyTotal),
          yearlyEst: num(d?.yearlyEst ?? d?.yearly),
          outstanding: num(d?.outstanding),
        });
      }
    } catch {
      // non-fatal
    } finally {
      setSummaryLoading(false);
    }
  }, [authHeaders]);

  const fetchTable = useCallback(async (pageOverride?: number, pageSizeOverride?: number) => {
    const effectivePage = pageOverride ?? page;
    const effectiveSize = pageSizeOverride ?? pageSize;
    try {
      setLoading(true);
      setError("");
      const headers = await authHeaders();
      const params = buildParams(effectivePage, effectiveSize);
      const res = await fetch(`${BASE_URL}/api/${API_VER}/financial-dashboard/gop-table?${params.toString()}`, { headers });
      if (res.ok) {
        const json = await res.json();
        const list = extractList(json);

        const rawTotal = json?.data?.total ?? json?.total ?? json?.totalRecords ?? json?.count ?? json?.data?.totalCount ?? json?.totalCount;
        if (rawTotal !== undefined && rawTotal !== null) {
          setTotalRecords(num(rawTotal));
          setHasMore(false);
        } else {
          // No total from server: track "more data likely exists" via hasMore
          // instead of faking totalRecords, so totalPages stays accurate to
          // what we've actually confirmed and Next/Last compute off hasMore.
          setTotalRecords(effectiveSize * (effectivePage - 1) + list.length);
          setHasMore(list.length === effectiveSize);
        }

        setRows(
          list.map((raw: any): GopRow => ({
            id: str(raw?.id ?? raw?.gopId ?? raw?.gopNumber, String(Math.random())),
            corporate: str(raw?.corporateName ?? raw?.corporate),
            company: str(raw?.companyName ?? raw?.company),
            policyNumber: str(raw?.policyNumber ?? raw?.policyNo ?? raw?.folioNo),
            employeeName: str(raw?.employeeName ?? raw?.employee ?? raw?.patientName),
            gopNumber: str(raw?.gopNumber ?? raw?.gopNo),
            issuedDate: fmtShortDate(raw?.issuedDate),
            expiryDate: fmtShortDate(raw?.expiryDate),
            serviceName: str(raw?.serviceName, "Default 1 Service"),
            gopAmount: num(raw?.gopAmount),
            status: str(raw?.status, "Pending"),
            settledAmt: num(raw?.settledAmount ?? raw?.settledAmt),
            totalUtil: num(raw?.totalUtilization ?? raw?.totalUtil),
          }))
        );
      } else {
        const j = await res.json().catch(() => ({}));
        setError(j?.message ?? j?.title ?? "Failed to load reports.");
      }
    } catch (e: any) {
      setError(e?.message ?? "Network error.");
    } finally {
      setLoading(false);
    }
  }, [authHeaders, buildParams, page, pageSize]);

  const fetchCorporateSummaries = useCallback(async () => {
    try {
      setSummaryLoading(true);
      const headers = await authHeaders();
      const res = await fetch(`${BASE_URL}/api/${API_VER}/financial-dashboard/corporate-summaries`, { headers });
      if (res.ok) {
        const json = await res.json();
        const list = extractList(json);
        setCorpSummaries(
          list.map((g: any): CorporateSummary => ({
            corporateName: str(g?.corporateName ?? g?.name),
            total: num(g?.total ?? g?.totalAmount),
            companies: (g?.companies ?? g?.subsidiaries ?? []).map((c: any) => ({
              name: str(c?.name ?? c?.companyName),
              total: num(c?.total ?? c?.totalAmount),
            })),
          }))
        );
      }
    } catch {
      // secondary page, fail silently
    } finally {
      setSummaryLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    fetchSummary();
    fetchCorporateSummaries();
    fetchTable(1, pageSize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePageChange = (p: number) => {
    if (p < 1 || p === page) return;
    setPage(p);
    fetchTable(p, pageSize);
  };

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setPage(1);
    fetchTable(1, size);
  };

  const handleSearchOrFilterApply = () => {
    setPage(1);
    fetchTable(1, pageSize);
  };

  // Export → fetch CSV from server if it provides one, else build CSV
  // locally from the currently loaded rows, then write it to the device's
  // file system and open the native share/save sheet so it actually lands
  // on the device instead of just opening a URL in a browser tab.
  const handleExport = useCallback(async () => {
    try {
      setExporting(true);
      const headers = await authHeaders();
      const params = buildParams();

      let csvText: string | null = null;

      try {
        const res = await fetch(`${BASE_URL}/api/${API_VER}/financial-dashboard/export?${params.toString()}`, { headers });
        if (res.ok) {
          const contentType = res.headers.get("content-type") ?? "";
          if (contentType.includes("csv") || contentType.includes("text/plain")) {
            csvText = await res.text();
          } else {
            const json = await res.json().catch(() => null);
            const downloadUrl = json?.data?.url ?? json?.url ?? json?.downloadUrl;
            if (downloadUrl) {
              const fetchRes = await fetch(downloadUrl, { headers });
              csvText = await fetchRes.text();
            }
          }
        }
      } catch {
        // fall through to local CSV build below
      }

      if (!csvText) {
        csvText = rowsToCsv(rows);
      }

      const fileName = `financial_report_${Date.now()}.csv`;
      const filePath = `${RNFS.DocumentDirectoryPath}/${fileName}`;
      await RNFS.writeFile(filePath, csvText, "utf8");

      await Share.open({
        title: "Save or share report",
        url: Platform.OS === "android" ? `file://${filePath}` : filePath,
        type: "text/csv",
        filename: fileName,
        failOnCancel: false,
      });
    } catch (e: any) {
      Alert.alert("Export failed", e?.message ?? "Could not export the report.");
    } finally {
      setExporting(false);
    }
  }, [authHeaders, buildParams, rows]);

  const onMomentumScrollEnd = (e: any) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
    setPageIndex(idx);
  };

  const goToPage = (idx: number) => {
    scrollRef.current?.scrollTo({ x: idx * SCREEN_W, animated: true });
    setPageIndex(idx);
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScreenHeader
        title="Financial Dashboard"
        subtitle="Financial Records"
        onBack={() => navigation.goBack()}
        colors={colors}
      />

      <View style={styles.pageTabRow}>
        <TouchableOpacity style={[styles.pageTab, pageIndex === 0 && styles.pageTabActive]} onPress={() => goToPage(0)}>
          <Text style={[styles.pageTabText, pageIndex === 0 && styles.pageTabTextActive]}>Dashboard</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.pageTab, pageIndex === 1 && styles.pageTabActive]} onPress={() => goToPage(1)}>
          <Text style={[styles.pageTabText, pageIndex === 1 && styles.pageTabTextActive]}>Subsidiary Summary</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumScrollEnd}
        style={{ flex: 1 }}
        directionalLockEnabled
      >
        {/* ── Page 1: Totals + Table ── */}
        <View style={{ width: SCREEN_W, flex: 1 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.metricsScroll}
            contentContainerStyle={styles.metricsContent}
            directionalLockEnabled
            nestedScrollEnabled
          >
            {summaryLoading && !summary ? (
              <ActivityIndicator color={colors.primary} style={{ marginLeft: 16 }} />
            ) : (
              <>
                <MetricCard label="TOTAL AMOUNT" value={fmtPKR(summary?.totalAmount)} color={colors.text} colors={colors} />
                <MetricCard label="TOTAL SETTLED" value={fmtPKR(summary?.totalSettled)} color="#16A34A" colors={colors} />
                <MetricCard label="DAILY SPEND" value={fmtPKR(summary?.dailySpend)} color="#D97706" colors={colors} />
                <MetricCard label="MONTHLY TOTAL" value={fmtPKR(summary?.monthlyTotal)} color="#7C3AED" colors={colors} />
                <MetricCard label="YEARLY EST." value={fmtPKR(summary?.yearlyEst)} color={colors.primary} colors={colors} />
                <MetricCard label="OUTSTANDING" value={fmtPKR(summary?.outstanding)} color="#DC2626" colors={colors} />
              </>
            )}
          </ScrollView>

          <View style={styles.searchRow}>
            <View style={styles.searchBox}>
              <Ionicons name="search-outline" size={16} color={colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search GOPs, employee, policy..."
                placeholderTextColor={colors.placeholder}
                value={search}
                onChangeText={setSearch}
                onSubmitEditing={handleSearchOrFilterApply}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => { setSearch(""); setPage(1); fetchTable(1, pageSize); }}>
                  <Ionicons name="close-circle" size={13} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>
            <TouchableOpacity style={styles.filterToggleBtn} onPress={openFilter}>
              <Ionicons name="options-outline" size={18} color={colors.primary} />
              {Object.values(filterValues).some(Boolean) && (
                <View style={styles.filterBadge}>
                  <Text style={styles.filterBadgeText}>{Object.values(filterValues).filter(Boolean).length}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {loading ? (
            <ActivityIndicator color={colors.primary} size="large" style={styles.loader} />
          ) : error ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle-outline" size={40} color="#EF4444" />
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity style={styles.retryBtn} onPress={() => fetchTable(page, pageSize)}>
                <Text style={styles.retryTxt}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : rows.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="folder-open-outline" size={48} color={colors.emptyIcon} />
              <Text style={styles.emptyText}>No records found.</Text>
            </View>
          ) : (
            <>
              <FlatList
                data={rows}
                keyExtractor={(item, index) => `${item.id}-${index}`}
                contentContainerStyle={styles.list}
                renderItem={({ item }) => (
                  <GopCard item={item} colors={colors} onPress={() => openDetail(item)} />
                )}
              />
              <PaginationBar
                page={page}
                totalPages={totalPages}
                pageSize={pageSize}
                totalRecords={totalRecords}
                hasMore={hasMore}
                onPageChange={handlePageChange}
                onPageSizeChange={handlePageSizeChange}
                colors={colors}
              />
            </>
          )}

          <View style={styles.exportBar}>
            <TouchableOpacity style={[styles.exportBtn, exporting && { opacity: 0.6 }]} onPress={handleExport} disabled={exporting}>
              {exporting ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Ionicons name="download-outline" size={16} color="#fff" />
                  <Text style={styles.exportBtnText}>Export Report</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Page 2: Corporate & Subsidiary Summary ── */}
        <View style={{ width: SCREEN_W, flex: 1 }}>
          {summaryLoading && corpSummaries.length === 0 ? (
            <ActivityIndicator color={colors.primary} size="large" style={styles.loader} />
          ) : corpSummaries.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="business-outline" size={48} color={colors.emptyIcon} />
              <Text style={styles.emptyText}>No summary data found.</Text>
            </View>
          ) : (
            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
              {corpSummaries.map((g, i) => (
                <View key={i} style={styles.summaryGroupCard}>
                  <View style={styles.summaryGroupHeader}>
                    <Text style={styles.summaryGroupName} numberOfLines={1}>{g.corporateName}</Text>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text style={styles.summaryGroupTotalLabel}>TOTAL</Text>
                      <Text style={styles.summaryGroupTotalValue}>{fmtPKR(g.total)}</Text>
                    </View>
                  </View>
                  {g.companies.map((c, j) => (
                    <View key={j} style={styles.summarySubRow}>
                      <Text style={styles.summarySubName} numberOfLines={1}>{c.name}</Text>
                      <Text style={styles.summarySubValue}>{fmtPKR(c.total)}</Text>
                    </View>
                  ))}
                </View>
              ))}
            </ScrollView>
          )}
        </View>
      </ScrollView>

      {filterOpen && <TouchableOpacity style={styles.filterOverlay} activeOpacity={1} onPress={closeFilter} />}
      {filterOpen && (
        <Animated.View style={[styles.filterSidebar, { transform: [{ translateX: slideAnim }] }]}>
          <View style={styles.filterHeader}>
            <Text style={styles.filterTitle}>Filters</Text>
            <TouchableOpacity onPress={() => setFilterValues({})}>
              <Text style={styles.filterClearText}>Clear all</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.filterDivider} />
          <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
            {FILTER_FIELDS.map((field) => (
              <View key={field} style={styles.filterFieldGroup}>
                <Text style={styles.filterFieldLabel}>{field}</Text>
                <TextInput
                  style={[styles.filterFieldInput, filterValues[field] ? { borderColor: colors.primary } : null]}
                  placeholder={`Filter by ${field}…`}
                  placeholderTextColor={colors.placeholder}
                  value={filterValues[field] ?? ""}
                  onChangeText={(val) => setFilterValues((prev) => ({ ...prev, [field]: val }))}
                />
              </View>
            ))}
          </ScrollView>
          <TouchableOpacity
            style={styles.filterApplyBtn}
            onPress={() => { closeFilter(); handleSearchOrFilterApply(); }}
          >
            <Text style={styles.filterApplyText}>Apply Filters</Text>
          </TouchableOpacity>
        </Animated.View>
      )}

      <GopDetailModal item={selectedRow} visible={detailVisible} onClose={closeDetail} colors={colors} />
    </SafeAreaView>
  );
}

function createStyles(colors: Colors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },

    pageTabRow: {
      flexDirection: "row", paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4, gap: 8,
      borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    pageTab: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: "center", backgroundColor: colors.tabInactive },
    pageTabActive: { backgroundColor: colors.primary },
    pageTabText: { fontSize: 13, fontWeight: "700", color: colors.tabInactiveText },
    pageTabTextActive: { color: "#fff" },

    metricsScroll: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, flexGrow: 0 },
    metricsContent: { flexDirection: "row", alignItems: "flex-start", paddingRight: 6 },

    searchRow: {
      flexDirection: "row", alignItems: "center", gap: 8,
      paddingHorizontal: 16, paddingVertical: 10,
      borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    searchBox: {
      flex: 1, flexDirection: "row", alignItems: "center",
      backgroundColor: colors.searchBg, borderRadius: 8,
      paddingHorizontal: 12, paddingVertical: 8,
      borderWidth: 1, borderColor: colors.border, gap: 8,
    },
    searchInput: { flex: 1, fontSize: 13, color: colors.inputText },
    filterToggleBtn: {
      width: 36, height: 36, borderRadius: 8, borderWidth: 1, borderColor: colors.primary,
      backgroundColor: colors.primaryLight ?? colors.card, alignItems: "center", justifyContent: "center",
    },
    filterBadge: {
      position: "absolute", top: -4, right: -4, backgroundColor: colors.primary,
      borderRadius: 8, width: 15, height: 15, alignItems: "center", justifyContent: "center",
    },
    filterBadgeText: { fontSize: 8, color: "#fff", fontWeight: "700" },

    loader: { flex: 1, justifyContent: "center" },
    list: { padding: 16, paddingTop: 10, paddingBottom: 8 },
    errorBox: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
    errorText: { fontSize: 14, textAlign: "center", paddingHorizontal: 32, color: colors.text },
    retryBtn: { borderRadius: 10, paddingHorizontal: 28, paddingVertical: 12, backgroundColor: colors.primary },
    retryTxt: { color: "#fff", fontWeight: "700" },
    emptyBox: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
    emptyText: { fontSize: 14, textAlign: "center", paddingHorizontal: 32, color: colors.textMuted },

    exportBar: { padding: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card },
    exportBtn: {
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
      backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14,
    },
    exportBtnText: { color: "#fff", fontWeight: "700", fontSize: 14 },

    summaryGroupCard: { backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 14, marginBottom: 40 },
    summaryGroupHeader: {
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      paddingBottom: 10, marginBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
    },
    summaryGroupName: { fontSize: 15, fontWeight: "800", color: colors.primary, flex: 1, marginRight: 8 },
    summaryGroupTotalLabel: { fontSize: 9, fontWeight: "700", color: colors.textMuted, letterSpacing: 0.4 },
    summaryGroupTotalValue: { fontSize: 14, fontWeight: "800", color: colors.text, marginTop: 2, marginBottom: 40 },
    summarySubRow: {
      flexDirection: "row", justifyContent: "space-between", paddingVertical: 8,
      borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
    },
    summarySubName: { fontSize: 13, fontWeight: "600", color: colors.text, flex: 1, marginRight: 8 },
    summarySubValue: { fontSize: 13, fontWeight: "700", color: colors.textMuted },

    filterOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.35)", zIndex: 10 },
    filterSidebar: {
      position: "absolute", top: 0, right: 0, bottom: 0, width: FILTER_W, zIndex: 11,
      backgroundColor: colors.modalBg ?? colors.card,
      paddingTop: Platform.OS === "android" ? 32 : 54,
      paddingHorizontal: 16, paddingBottom: 24,
      shadowColor: "#000", shadowOffset: { width: -4, height: 0 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 16,
    },
    filterHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 },
    filterTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
    filterClearText: { fontSize: 13, fontWeight: "600", color: colors.primary },
    filterDivider: { height: 1, backgroundColor: colors.border, marginBottom: 14 },
    filterFieldGroup: { marginBottom: 14 },
    filterFieldLabel: { fontSize: 11, fontWeight: "600", color: colors.textMuted, marginBottom: 5, letterSpacing: 0.3 },
    filterFieldInput: {
      borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8,
      fontSize: 13, color: colors.inputText, backgroundColor: colors.inputBg,
    },
    filterApplyBtn: { backgroundColor: colors.primary, borderRadius: 10, paddingVertical: 13, alignItems: "center", marginTop: 12 },
    filterApplyText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  });
}