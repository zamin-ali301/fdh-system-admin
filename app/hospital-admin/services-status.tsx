// app/hospital-admin/services-status.tsx
import Ionicons from "react-native-vector-icons/Ionicons";

import AsyncStorage from "@react-native-async-storage/async-storage";

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useLang } from "../../context/LangContext";
import type { RootStackParamList } from "../../navigation/types";

const API_BASE = "http://68.178.167.169/fdh";

// ── Types ─────────────────────────────────────────────────────────────────
interface ApprovalRow {
  id: string;
  srNo: number;
  serviceName: string;
  requestType: string;
  status: string;
  requestedBy?: string;
  requestedAt?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────
const getToken = async () => { try { return await AsyncStorage.getItem("fdh_access_token"); } catch { return null; } };
const authHeaders = async (extra: Record<string, string> = {}) => {
  const t = await getToken();
  return { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}), ...extra };
};
const readErrorBody = async (res: Response): Promise<string> => {
  try {
    const text = await res.text();
    try {
      const json = JSON.parse(text);
      return json?.message ?? json?.Message ?? json?.error ?? json?.title ?? JSON.stringify(json);
    } catch { return text || `HTTP ${res.status}`; }
  } catch { return `HTTP ${res.status}`; }
};
const formatDateTime = (iso?: string) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const date = `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
  return `${date}, ${time}`;
};

const statusColor = (status?: string) => {
  const s = (status ?? "").toLowerCase();
  if (s.includes("approv")) return { bg: "#DCFCE7", fg: "#15803D" };
  if (s.includes("reject") || s.includes("declin")) return { bg: "#FEE2E2", fg: "#B91C1C" };
  if (s.includes("pend")) return { bg: "#FEF3C7", fg: "#B45309" };
  return { bg: "#E0E7FF", fg: "#3730A3" };
};

const PAGE_SIZE = 10;

// ── Approval Card (sub-component, defined outside main component) ─────────
function ApprovalCard({ item, colors, isDark }: { item: ApprovalRow; colors: any; isDark: boolean }) {
  const s = styles(colors, isDark);
  const sc = statusColor(item.status);
  return (
    <View style={s.card}>
      <View style={s.cardHeaderRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.cardSr}>SR #{item.srNo}</Text>
          <Text style={s.cardService} numberOfLines={2}>{item.serviceName}</Text>
        </View>
        <View style={[s.statusPill, { backgroundColor: sc.bg }]}>
          <Text style={[s.statusPillTxt, { color: sc.fg }]}>{item.status}</Text>
        </View>
      </View>

      <View style={s.cardDivider} />

      <View style={s.cardRow}>
        <Ionicons name="pricetag-outline" size={13} color={colors.textMuted ?? "#6B7280"} />
        <Text style={s.cardLabel}>Request Type</Text>
        <Text style={s.cardValue} numberOfLines={1}>{item.requestType}</Text>
      </View>

      <View style={s.cardRow}>
        <Ionicons name="person-outline" size={13} color={colors.textMuted ?? "#6B7280"} />
        <Text style={s.cardLabel}>Requested By</Text>
        <Text style={s.cardValue} numberOfLines={1}>{item.requestedBy}</Text>
      </View>

      <View style={s.cardRow}>
        <Ionicons name="time-outline" size={13} color={colors.textMuted ?? "#6B7280"} />
        <Text style={s.cardLabel}>Requested At</Text>
        <Text style={s.cardValue} numberOfLines={1}>{formatDateTime(item.requestedAt)}</Text>
      </View>

      <View style={s.cardRow}>
        <Ionicons name="person-circle-outline" size={13} color={colors.textMuted ?? "#6B7280"} />
        <Text style={s.cardLabel}>Reviewed By</Text>
        <Text style={s.cardValue} numberOfLines={1}>{item.reviewedBy ?? "—"}</Text>
      </View>

      <View style={s.cardRow}>
        <Ionicons name="checkmark-done-outline" size={13} color={colors.textMuted ?? "#6B7280"} />
        <Text style={s.cardLabel}>Reviewed At</Text>
        <Text style={s.cardValue} numberOfLines={1}>{formatDateTime(item.reviewedAt)}</Text>
      </View>
    </View>
  );
}

// ── Stats Screen (page 1) ───────────────────────────────────────────────
function StatsPage({
  rows, total, pendingCount, approvedCount, rejectedCount, search, setSearch, colors, isDark, s, onViewRequests,
}: any) {
  return (
    <>
      <View style={s.statsRow}>
        <View style={s.statCard}>
          <Text style={s.statLabel}>VISIBLE REQUESTS</Text>
          <Text style={s.statValue}>{rows.length}</Text>
        </View>
        <View style={s.statCard}>
          <Text style={s.statLabel}>PENDING</Text>
          <Text style={s.statValue}>{pendingCount}</Text>
        </View>
        <View style={s.statCard}>
          <Text style={s.statLabel}>APPROVED</Text>
          <Text style={s.statValue}>{approvedCount}</Text>
        </View>
        <View style={s.statCard}>
          <Text style={s.statLabel}>REJECTED</Text>
          <Text style={s.statValue}>{rejectedCount}</Text>
        </View>
      </View>

      <TouchableOpacity style={[s.viewRequestsBtn, { backgroundColor: colors.primary }]} onPress={onViewRequests}>
        <Ionicons name="list-outline" size={16} color="#fff" />
        <Text style={s.viewRequestsTxt}>View Request Timeline ({total})</Text>
        <Ionicons name="chevron-forward" size={16} color="#fff" />
      </TouchableOpacity>
    </>
  );
}

export default function ServicesStatusScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";
  const s = styles(colors, isDark);

  const [view, setView] = useState<"stats" | "list">("stats");

  const [rows, setRows] = useState<ApprovalRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [pendingCount, setPendingCount] = useState(0);
  const [approvedCount, setApprovedCount] = useState(0);
  const [rejectedCount, setRejectedCount] = useState(0);

  const fetchData = useCallback(async (pageNum: number, searchTerm: string) => {
    try {
      setLoading(true); setError(null);
      const params = new URLSearchParams();
      params.append("page", String(pageNum));
      params.append("pageSize", String(PAGE_SIZE));

      const res = await fetch(
        `${API_BASE}/api/v1/serviceapprovals/my-requests?${params.toString()}`,
        { headers: await authHeaders() }
      );
      if (!res.ok) throw new Error(`Failed to load: ${await readErrorBody(res)}`);
      const json = await res.json();

      const rawItems: any[] =
        Array.isArray(json?.items) ? json.items :
        Array.isArray(json?.data) ? json.data :
        Array.isArray(json) ? json : [];

      let mapped: ApprovalRow[] = rawItems.map((r: any, idx: number) => ({
        id: String(r.id ?? r.approvalRequestId ?? idx),
        srNo: (pageNum - 1) * PAGE_SIZE + idx + 1,
        serviceName: r.serviceName ?? r.name ?? "—",
        requestType: r.requestType ?? r.type ?? "—",
        status: r.status ?? "Pending",
        requestedBy: r.requestedByName ?? r.requestedBy ?? "—",
        requestedAt: r.requestedAt ?? r.createdAt ?? r.submittedDate,
        reviewedBy: r.reviewedByName ?? r.reviewedBy,
        reviewedAt: r.reviewedAt ?? r.decisionDate,
      }));

      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        mapped = mapped.filter(r => r.serviceName.toLowerCase().includes(q));
      }

      setRows(mapped);
      const totalCount = json?.total ?? json?.totalCount ?? mapped.length;
      setTotal(totalCount);

      const pending = mapped.filter(r => (r.status ?? "").toLowerCase().includes("pend")).length;
      const approved = mapped.filter(r => (r.status ?? "").toLowerCase().includes("approv")).length;
      const rejected = mapped.filter(r => (r.status ?? "").toLowerCase().includes("reject")).length;
      setPendingCount(pending);
      setApprovedCount(approved);
      setRejectedCount(rejected);
    } catch (e: any) {
      setError(e?.message ?? "Failed to load services status");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(page, search); }, [page, fetchData]);

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      fetchData(1, search);
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const renderCard = ({ item }: { item: ApprovalRow }) => (
    <ApprovalCard item={item} colors={colors} isDark={isDark} />
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safeArea}>

        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity
            style={s.backBox}
            onPress={() => (view === "list" ? setView("stats") : navigation.goBack())}
          >
            <Ionicons name="arrow-back" size={18} color={colors.primary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>{view === "stats" ? "Services Status" : "Request Timeline"}</Text>
            <Text style={s.headerSub}>
              {view === "stats" ? "Track approval progress for service requests" : "Review the latest approval updates for your services"}
            </Text>
          </View>
        </View>

        {view === "stats" ? (
          <StatsPage
            rows={rows}
            total={total}
            pendingCount={pendingCount}
            approvedCount={approvedCount}
            rejectedCount={rejectedCount}
            search={search}
            setSearch={setSearch}
            colors={colors}
            isDark={isDark}
            s={s}
            onViewRequests={() => setView("list")}
          />
        ) : (
          <>
            {/* Toolbar — search + count */}
            <View style={s.toolbarRow}>
              <View style={s.searchWrap}>
                <Ionicons name="search-outline" size={15} color={isDark ? "#64748B" : "#9CA3AF"} />
                <TextInput
                  style={s.searchInput}
                  placeholder="Search by Service Name…"
                  placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                  value={search}
                  onChangeText={setSearch}
                />
                {search.length > 0 && (
                  <TouchableOpacity onPress={() => setSearch("")}>
                    <Ionicons name="close-circle" size={15} color={isDark ? "#64748B" : "#9CA3AF"} />
                  </TouchableOpacity>
                )}
              </View>
              <View style={[s.countPill, { backgroundColor: colors.primary }]}>
                <Text style={s.countPillTxt}>{total} Requests</Text>
              </View>
            </View>

            {/* Cards list */}
            <View style={s.listCard}>
              {loading ? (
                <View style={s.centerState}>
                  <ActivityIndicator size="large" color={colors.primary} />
                  <Text style={s.centerText}>Loading…</Text>
                </View>
              ) : error ? (
                <View style={s.centerState}>
                  <Ionicons name="cloud-offline-outline" size={40} color="#EF4444" />
                  <Text style={[s.centerText, { color: "#EF4444" }]}>{error}</Text>
                  <TouchableOpacity style={[s.retryBtn, { backgroundColor: colors.primary }]} onPress={() => fetchData(page, search)}>
                    <Text style={s.retryTxt}>Retry</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <>
                  <FlatList
                    data={rows}
                    keyExtractor={(r) => r.id}
                    renderItem={renderCard}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ paddingBottom: 8 }}
                    ListEmptyComponent={
                      <View style={s.centerState}>
                        <Ionicons name="document-text-outline" size={40} color={isDark ? "#334155" : "#CBD5E1"} />
                        <Text style={s.centerText}>No records found</Text>
                      </View>
                    }
                  />

                  {/* Pagination */}
                  <View style={s.paginationRow}>
                    <Text style={s.paginationInfo}>
                      Showing {rows.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total} requests
                    </Text>
                    <View style={s.pageBtns}>
                      <TouchableOpacity
                        style={[s.pageBtn, page === 1 && s.pageBtnDisabled]}
                        disabled={page === 1}
                        onPress={() => setPage(1)}
                      >
                        <Text style={s.pageBtnTxt}>First</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[s.pageBtn, page === 1 && s.pageBtnDisabled]}
                        disabled={page === 1}
                        onPress={() => setPage(p => Math.max(1, p - 1))}
                      >
                        <Text style={s.pageBtnTxt}>Previous</Text>
                      </TouchableOpacity>
                      {Array.from({ length: Math.min(5, totalPages) }, (_, i) => i + 1).map((p) => (
                        <TouchableOpacity
                          key={p}
                          style={[s.pageBtn, p === page && s.pageBtnActive]}
                          onPress={() => setPage(p)}
                        >
                          <Text style={[s.pageBtnTxt, p === page && s.pageBtnActiveTxt]}>{p}</Text>
                        </TouchableOpacity>
                      ))}
                      <TouchableOpacity
                        style={[s.pageBtn, page === totalPages && s.pageBtnDisabled]}
                        disabled={page === totalPages}
                        onPress={() => setPage(p => Math.min(totalPages, p + 1))}
                      >
                        <Text style={s.pageBtnTxt}>Next</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[s.pageBtn, page === totalPages && s.pageBtnDisabled]}
                        disabled={page === totalPages}
                        onPress={() => setPage(totalPages)}
                      >
                        <Text style={s.pageBtnTxt}>Last</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </>
              )}
            </View>
          </>
        )}

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────
function styles(colors: any, isDark: boolean) {
  const PRIMARY  = colors.primary    ?? "#2563EB";
  const TEXT     = colors.text       ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED    = colors.textMuted  ?? (isDark ? "#64748B" : "#6B7280");
  const BG       = colors.background ?? (isDark ? "#0D1117" : "#F1F5F9");
  const SURFACE  = isDark ? "#1E293B" : "#FFFFFF";
  const BORDER   = isDark ? "#273449" : "#E5E7EB";
  const INPUT_BG = isDark ? "#0F172A" : "#F8FAFC";

  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: BG },

    // Header
    header: {
      flexDirection: "row", alignItems: "center", gap: 10,
      paddingHorizontal: 14, paddingVertical: 12,
      backgroundColor: SURFACE, borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    backBox: {
      width: 34, height: 34, borderRadius: 8,
      backgroundColor: PRIMARY + "18", alignItems: "center", justifyContent: "center",
    },
    headerTitle: { fontSize: 15, fontWeight: "700", color: TEXT },
    headerSub: { fontSize: 11, color: MUTED, marginTop: 1 },

    // Stat cards
    statsRow: {
      flexDirection: "row", flexWrap: "wrap", gap: 10,
      paddingHorizontal: 12, paddingTop: 12,
    },
    statCard: {
      flexGrow: 1, flexBasis: "45%", minWidth: 140,
      backgroundColor: isDark ? "#1E293B" : "#EEF2FF",
      borderRadius: 10, padding: 14,
      borderWidth: 1, borderColor: BORDER,
    },
    statLabel: { fontSize: 10, fontWeight: "700", color: MUTED, letterSpacing: 0.4, marginBottom: 6 },
    statValue: { fontSize: 22, fontWeight: "800", color: TEXT },

    // View requests button (navigates to card list page)
    viewRequestsBtn: {
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
      marginHorizontal: 12, marginTop: 16,
      paddingVertical: 14, borderRadius: 12,
    },
    viewRequestsTxt: { color: "#fff", fontWeight: "700", fontSize: 13 },

    // Toolbar
    toolbarRow: {
      flexDirection: "row", alignItems: "center", gap: 8,
      paddingHorizontal: 12, paddingVertical: 12,
    },
    searchWrap: {
      flex: 1, flexDirection: "row", alignItems: "center", gap: 8,
      paddingHorizontal: 12, paddingVertical: 9,
      backgroundColor: INPUT_BG, borderRadius: 8, borderWidth: 1, borderColor: BORDER,
    },
    searchInput: { flex: 1, fontSize: 13, color: TEXT, padding: 0 },
    countPill: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, flexShrink: 0 },
    countPillTxt: { color: "#fff", fontSize: 12, fontWeight: "700" },

    // List card wrapper (holds cards + pagination)
    listCard: {
      flex: 1,
      marginHorizontal: 12,
      marginBottom: 12,
    },

    // Individual approval card
    card: {
      backgroundColor: SURFACE,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: BORDER,
      padding: 14,
      marginBottom: 10,
    },
    cardHeaderRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: 10,
    },
    cardSr: { fontSize: 10, fontWeight: "700", color: MUTED, marginBottom: 2 },
    cardService: { fontSize: 14, fontWeight: "700", color: TEXT },
    cardDivider: { height: 1, backgroundColor: BORDER, marginVertical: 10 },
    cardRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 4,
    },
    cardLabel: { fontSize: 11, color: MUTED, width: 90 },
    cardValue: { fontSize: 12, color: TEXT, fontWeight: "600", flex: 1 },

    statusPill: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, alignSelf: "flex-start" },
    statusPillTxt: { fontSize: 10, fontWeight: "700" },

    // Pagination
    paginationRow: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingTop: 10, marginTop: 6,
      borderTopWidth: 1, borderTopColor: BORDER,
      gap: 8, flexWrap: "wrap",
    },
    paginationInfo: { fontSize: 11, color: MUTED },
    pageBtns: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
    pageBtn: {
      minWidth: 32, height: 32, borderRadius: 6,
      alignItems: "center", justifyContent: "center",
      paddingHorizontal: 10,
      backgroundColor: INPUT_BG, borderWidth: 1, borderColor: BORDER,
    },
    pageBtnTxt: { fontSize: 11, color: TEXT, fontWeight: "600" },
    pageBtnDisabled: { opacity: 0.4 },
    pageBtnActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
    pageBtnActiveTxt: { color: "#fff" },

    // Empty / error states
    centerState: { alignItems: "center", justifyContent: "center", gap: 8, padding: 40, minHeight: 160 },
    centerText: { fontSize: 13, color: MUTED, textAlign: "center" },
    retryBtn: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 8, marginTop: 4 },
    retryTxt: { color: "#fff", fontWeight: "600", fontSize: 13 },
  });
}