// app/system-admin/medical-cases.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "react-native-vector-icons/Ionicons";
import { useLang } from "../../context/LangContext";
import type { RootStackParamList } from "../../navigation/types";

const API_BASE = "http://68.178.167.169/fdh";
const API_VER  = "1";
const FILTER_SIDEBAR_WIDTH = 260;

// ── Auth helpers ──────────────────────────────────────────────────────────────
const getToken = async () => {
  try { return await AsyncStorage.getItem("fdh_access_token"); } catch { return null; }
};
const getApplicationId = async (): Promise<string> => {
  try { return (await AsyncStorage.getItem("fdh_application_id")) ?? "1"; } catch { return "1"; }
};
const authHeaders = async () => {
  const [t, appId] = await Promise.all([getToken(), getApplicationId()]);
  return {
    "Content-Type": "application/json",
    "ApplicationId": appId,
    ...(t ? { Authorization: `Bearer ${t}` } : {}),
  };
};

// ── List / total extraction helpers ──────────────────────────────────────────
const extractList = (json: any): any[] => {
  if (Array.isArray(json?.data?.items))   return json.data.items;
  if (Array.isArray(json?.data?.cases))   return json.data.cases;
  if (Array.isArray(json?.data?.records)) return json.data.records;
  if (Array.isArray(json?.data?.data))    return json.data.data;
  if (Array.isArray(json?.data))          return json.data;
  if (Array.isArray(json?.items))         return json.items;
  if (Array.isArray(json?.cases))         return json.cases;
  if (Array.isArray(json?.records))       return json.records;
  if (Array.isArray(json?.result?.items)) return json.result.items;
  if (Array.isArray(json?.result))        return json.result;
  if (Array.isArray(json?.value))         return json.value;
  if (Array.isArray(json))                return json;
  if (json && typeof json === "object") {
    for (const k of Object.keys(json)) {
      if (Array.isArray((json as any)[k]) && (json as any)[k].length > 0) return (json as any)[k];
    }
    for (const k of Object.keys(json)) {
      if (Array.isArray((json as any)[k])) return (json as any)[k];
    }
  }
  return [];
};

const extractTotal = (json: any, fallback: number): number =>
  json?.data?.totalCount ?? json?.data?.TotalCount ??
  json?.data?.total      ?? json?.data?.Total      ??
  json?.totalCount       ?? json?.TotalCount       ??
  json?.total            ?? json?.Total            ??
  json?.result?.totalCount ?? json?.count          ?? fallback;

// ── Types ─────────────────────────────────────────────────────────────────────
type CaseType = "OPD" | "IPD" | string;

interface MedCase {
  id:              string;
  caseId:          string;
  patient:         string;
  fdhId:           string;
  hospital:        string;
  type:            CaseType;
  status:          string;
  requestedAmount: string;
  approvedAmount:  string;
  date:            string;
  stageReason:     string;
  expired?:        boolean;
  raw:             any;
}

const STATUS_COLORS: Record<string, string> = {
  "GOP ISSUED":           "#2563EB",
  "GOP REQUESTED":        "#D97706",
  "SETTLED":              "#16A34A",
  "READY FOR SETTLEMENT": "#8B5CF6",
  "GOP REJECTED":         "#DC2626",
  "INVOICE DRAFT":        "#64748B",
  "PENDING":              "#D97706",
  "APPROVED":             "#16A34A",
  "REJECTED":             "#DC2626",
};

const FILTER_OPTIONS = [
  "All Cases",
  "GOP ISSUED",
  "GOP REQUESTED",
  "SETTLED",
  "READY FOR SETTLEMENT",
  "GOP REJECTED",
  "INVOICE DRAFT",
];

const TYPE_OPTIONS = ["All Types", "OPD", "IPD"];
const PER_PAGE_OPTIONS = [10, 20, 50];

type NavProp = NativeStackNavigationProp<RootStackParamList>;

// ── Map raw API → MedCase ─────────────────────────────────────────────────────
const formatAmount = (raw: any): string => {
  if (!raw || raw === "N/A" || raw === null || raw === undefined) return "N/A";
  const n = parseFloat(String(raw).replace(/[^0-9.]/g, ""));
  if (isNaN(n)) return String(raw);
  return `Rs. ${n.toLocaleString()}`;
};

const mapCase = (u: any): MedCase => {
  const rawStatus =
    u.status ?? u.Status ?? u.caseStatus ?? u.CaseStatus ??
    u.gopStatus ?? u.GopStatus ?? u.stageStatus ?? u.StageStatus ?? "PENDING";

  const patient =
    u.patientName ?? u.PatientName ?? u.patient ?? u.Patient ??
    u.memberName  ?? u.MemberName  ?? u.name    ?? u.Name    ?? "—";

  const fdhId =
    u.fdhId ?? u.FdhId ?? u.fdhID ?? u.FDHID ??
    u.memberId ?? u.MemberId ?? u.insuranceId ?? u.InsuranceId ?? "—";

  const hospital =
    u.hospitalName ?? u.HospitalName ?? u.hospital ??
    u.Hospital     ?? u.providerName ?? u.ProviderName ?? "—";

  const caseType =
    u.caseType ?? u.CaseType ?? u.type ?? u.Type ??
    u.admissionType ?? u.AdmissionType ?? "—";

  const caseId =
    u.caseId ?? u.CaseId ?? u.id ?? u.Id ??
    u.claimId ?? u.ClaimId ?? u.referenceId ?? u.ReferenceId ?? "—";

  return {
    id:              String(u.id ?? u.Id ?? u.caseId ?? u.CaseId ?? Math.random()),
    caseId:          String(caseId),
    patient,
    fdhId:           String(fdhId),
    hospital,
    type:            String(caseType).toUpperCase(),
    status:          String(rawStatus).toUpperCase(),
    requestedAmount: formatAmount(u.requestedAmount ?? u.RequestedAmount ?? u.amount ?? u.Amount),
    approvedAmount:  formatAmount(u.approvedAmount ?? u.ApprovedAmount ?? u.approvedAmt ?? u.ApprovedAmt),
    date:            u.createdAt ?? u.CreatedAt ?? u.date ?? u.Date ?? u.requestDate ?? u.RequestDate ?? "—",
    stageReason:     u.stageReason ?? u.StageReason ?? u.reason ?? u.Reason ?? u.remarks ?? u.Remarks ?? "—",
    expired:         u.expired ?? u.Expired ?? u.gopExpired ?? false,
    raw:             u,
  };
};

const statusColor = (st: string) => STATUS_COLORS[st] ?? "#64748B";

// ── Component ─────────────────────────────────────────────────────────────────
export default function MedicalCasesScreen() {
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";

  const PRIMARY  = colors.primary    ?? "#2563EB";
  const TEXT     = colors.text       ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED    = isDark ? "#64748B" : "#6B7280";
  const BG       = colors.background ?? (isDark ? "#0D1117" : "#F1F5F9");
  const SURFACE  = isDark ? "#1E293B" : "#FFFFFF";
  const BORDER   = isDark ? "#273449" : "#E5E7EB";
  const INPUT_BG = isDark ? "#0F172A" : "#F8FAFC";

  // ── Data state ────────────────────────────────────────────────────────────
  const [records,      setRecords]      = useState<MedCase[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState<string | null>(null);
  const [totalCount,   setTotalCount]   = useState(0);
  const [page,         setPage]         = useState(1);
  const [perPage,      setPerPage]      = useState(20);
  const [showPPicker,  setShowPPicker]  = useState(false);
  const [clientPaging, setClientPaging] = useState(false);
  const allRef = useRef<MedCase[]>([]);
  const listRef = useRef<FlatList>(null);

  // ── Filters ───────────────────────────────────────────────────────────────
  const [search,       setSearch]       = useState("");
  const [statusFilter, setStatusFilter] = useState("All Cases");
  const [typeFilter,   setTypeFilter]   = useState("All Types");
  const [filterOpen,   setFilterOpen]   = useState(false);
  // Draft values live-edited inside the drawer; committed on "Apply Filters"
  const [draftStatus,  setDraftStatus]  = useState("All Cases");
  const [draftType,    setDraftType]    = useState("All Types");

  // ── Detail modal ──────────────────────────────────────────────────────────
  const [selected,   setSelected]   = useState<MedCase | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const s = styles(colors, isDark);

  // ── Fetch cases ───────────────────────────────────────────────────────────
  // Primary: GET /api/v1/InsuranceCase/list?page=N&pageSize=N
  const fetchData = useCallback(async () => {
    try {
      setLoading(true); setError(null);
      const hdrs = await authHeaders();

      // Primary endpoint first, then fallbacks
      const endpoints = [
        { method: "GET", url: `${API_BASE}/api/v${API_VER}/InsuranceCase/list?page=${page}&pageSize=${perPage}` },
        { method: "GET", url: `${API_BASE}/api/v${API_VER}/InsuranceCase/list?PageNumber=${page}&PageSize=${perPage}` },
        { method: "GET", url: `${API_BASE}/api/v${API_VER}/SystemAdmin/medical-cases?page=${page}&pageSize=${perPage}` },
        { method: "GET", url: `${API_BASE}/api/v${API_VER}/SystemAdmin/cases?page=${page}&pageSize=${perPage}` },
        { method: "GET", url: `${API_BASE}/api/v${API_VER}/MedicalCase/GetAll?page=${page}&pageSize=${perPage}` },
        { method: "GET", url: `${API_BASE}/api/v${API_VER}/Case/GetCases?page=${page}&pageSize=${perPage}` },
      ];

      let json: any = null;
      for (const ep of endpoints) {
        try {
          const res = await fetch(ep.url, { method: ep.method, headers: hdrs });
          if (res.ok) { json = await res.json(); break; }
        } catch { /* try next */ }
      }

      if (!json) throw new Error("Could not reach medical cases API");

      if (__DEV__) console.log("[MedCases] raw:", JSON.stringify(json).slice(0, 600));

      const raw    = extractList(json);
      const total  = extractTotal(json, raw.length);
      const mapped = raw.map(mapCase);

      if (mapped.length > perPage || (total > 0 && mapped.length === total && total > perPage)) {
        setClientPaging(true);
        allRef.current = mapped;
        setTotalCount(mapped.length);
        const start = (page - 1) * perPage;
        setRecords(mapped.slice(start, start + perPage));
      } else {
        setClientPaging(false);
        allRef.current = mapped;
        setTotalCount(total || mapped.length);
        setRecords(mapped);
      }
    } catch (e: any) {
      setError(e?.message ?? "Failed to load medical cases");
    } finally { setLoading(false); }
  }, [page, perPage]);

  const handlePageChange = useCallback((newPage: number) => {
    setPage(newPage);
    if (clientPaging) {
      const start = (newPage - 1) * perPage;
      setRecords(allRef.current.slice(start, start + perPage));
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    }
  }, [clientPaging, perPage]);

  useEffect(() => { setPage(1); allRef.current = []; setClientPaging(false); }, [perPage]);
  useEffect(() => { if (clientPaging && allRef.current.length > 0) return; fetchData(); }, [fetchData]);

  // ── Filtered view ─────────────────────────────────────────────────────────
  const filtered = records.filter(c => {
    const q = search.toLowerCase();
    const matchSearch = !q ||
      c.patient.toLowerCase().includes(q) ||
      c.fdhId.toLowerCase().includes(q) ||
      c.caseId.toLowerCase().includes(q) ||
      c.hospital.toLowerCase().includes(q);
    const matchStatus = statusFilter === "All Cases" || c.status === statusFilter;
    const matchType   = typeFilter   === "All Types" || c.type   === typeFilter;
    return matchSearch && matchStatus && matchType;
  });

  const totalPages = Math.max(1, Math.ceil(totalCount / perPage));
  const pageNums = (cur: number, total: number) => {
    const nums: number[] = [];
    for (let i = Math.max(1, cur - 1); i <= Math.min(total, cur + 1); i++) nums.push(i);
    return nums;
  };

  // ── Filter drawer helpers ────────────────────────────────────────────────
  const activeFilterCount = [
    statusFilter !== "All Cases" && statusFilter,
    typeFilter   !== "All Types" && typeFilter,
  ].filter(Boolean).length;

  const openFilterDrawer = () => {
    setDraftStatus(statusFilter);
    setDraftType(typeFilter);
    setFilterOpen(true);
  };

  const clearFilters = () => {
    setDraftStatus("All Cases");
    setDraftType("All Types");
  };

  const applyFilters = () => {
    setStatusFilter(draftStatus);
    setTypeFilter(draftType);
    setPage(1);
    setFilterOpen(false);
  };

  const Radio = ({ active }: { active: boolean }) => (
    <View style={[s.radioOuter, active && { borderColor: PRIMARY }]}>
      {active && <View style={[s.radioInner, { backgroundColor: PRIMARY }]} />}
    </View>
  );

  // ── Card renderer ─────────────────────────────────────────────────────────
  const renderCard = ({ item: c, index: idx }: { item: MedCase; index: number }) => (
    <TouchableOpacity
      style={[s.card, { backgroundColor: SURFACE, borderColor: BORDER }]}
      onPress={() => { setSelected(c); setDetailOpen(true); }}
      activeOpacity={0.7}
    >
      {/* Top row: index + type badge + status badge */}
      <View style={s.cardTopRow}>
        <View style={[s.cardIndexBadge, { backgroundColor: PRIMARY + "18" }]}>
          <Text style={[s.cardIndexTxt, { color: PRIMARY }]}>{(page - 1) * perPage + idx + 1}</Text>
        </View>
        <View style={[s.typeBadge, {
          backgroundColor: c.type === "IPD" ? "#EFF6FF" : "#F0FDF4",
          borderColor:     c.type === "IPD" ? "#BFDBFE" : "#BBF7D0",
        }]}>
          <Text style={[s.typeBadgeTxt, { color: c.type === "IPD" ? "#1D4ED8" : "#15803D" }]}>{c.type}</Text>
        </View>
        <View style={{ flex: 1 }} />
        <View style={[s.statusPill, { backgroundColor: statusColor(c.status) + "18" }]}>
          <View style={[s.statusDot, { backgroundColor: statusColor(c.status) }]} />
          <Text style={[s.statusTxt, { color: statusColor(c.status) }]} numberOfLines={1}>{c.status}</Text>
        </View>
      </View>

      {/* Patient name + FDH ID */}
      <View style={s.cardMidRow}>
        <View style={s.cardPatientBlock}>
          <Ionicons name="person-outline" size={12} color={MUTED} style={{ marginTop: 1 }} />
          <View style={{ flex: 1 }}>
            <Text style={[s.cardPatientName, { color: TEXT }]} numberOfLines={1}>{c.patient}</Text>
            <Text style={[s.cardFdhId, { color: MUTED }]} numberOfLines={1}>{c.fdhId}</Text>
          </View>
        </View>
        <Text style={[s.cardAmount, { color: PRIMARY }]}>{c.requestedAmount}</Text>
      </View>

      {/* Hospital */}
      <View style={[s.cardHospRow]}>
        <Ionicons name="business-outline" size={11} color={MUTED} />
        <Text style={[s.cardHospTxt, { color: MUTED }]} numberOfLines={1}>{c.hospital}</Text>
      </View>

      {/* Bottom row: date + expired tag */}
      <View style={[s.cardBottomRow, { borderTopColor: BORDER }]}>
        <View style={s.cardDateBlock}>
          <Ionicons name="calendar-outline" size={11} color={MUTED} />
          <Text style={[s.cardDateTxt, { color: MUTED }]}>{c.date}</Text>
        </View>
        {c.expired && (
          <View style={[s.expiredBadge]}>
            <Text style={s.expiredTxt}>GOP EXPIRED</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  // ── Detail Modal ──────────────────────────────────────────────────────────
  const DetailModal = () => {
    if (!selected) return null;
    const sc = statusColor(selected.status);

    const rows: [string, string][] = [
      ["CASE ID",          selected.caseId],
      ["PATIENT",          selected.patient],
      ["FDH ID",           selected.fdhId],
      ["HOSPITAL",         selected.hospital],
      ["CASE TYPE",        selected.type],
      ["STATUS",           selected.status],
      ["REQUESTED AMOUNT", selected.requestedAmount],
      ["APPROVED AMOUNT",  selected.approvedAmount],
      ["CREATED",          selected.date],
      ["STAGE REASON",     selected.stageReason],
    ];

    return (
      <Modal visible={detailOpen} transparent animationType="slide" onRequestClose={() => setDetailOpen(false)}>
        <View style={s.overlay}>
          <View style={[s.detailSheet, { backgroundColor: SURFACE }]}>
            <View style={[s.detailSheetHeader, { borderBottomColor: BORDER }]}>
              <Text style={[s.detailSheetTitle, { color: PRIMARY }]}>Case Details</Text>
              <TouchableOpacity onPress={() => setDetailOpen(false)} style={[s.detailCloseBtn, { backgroundColor: "#fca5a5"}]}>
                <Ionicons name="close" size={16} color= "#b91c1c" />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30 }}>
              {rows.map(([label, val]) => (
                <View key={label} style={[s.detailRow, { borderBottomColor: BORDER }]}>
                  <Text style={[s.detailLabel, { color: MUTED }]}>{label}</Text>
                  {label === "STATUS" ? (
                    <View style={[s.detailStatusPill, { backgroundColor: sc + "18", borderColor: sc + "40" }]}>
                      <Text style={[s.detailStatusTxt, { color: sc }]}>{val}</Text>
                    </View>
                  ) : (
                    <Text style={[s.detailVal, { color: TEXT }]}>{val}</Text>
                  )}
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    );
  };

  // ── Main render ───────────────────────────────────────────────────────────
  return (
    <SafeAreaProvider>
      <SafeAreaView style={[s.safeArea, { backgroundColor: BG }]}>

        {/* ── Header ── */}
        <View style={[s.header, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
          <TouchableOpacity style={[s.backBox, { backgroundColor: PRIMARY + "18" }]} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={18} color={PRIMARY} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[s.headerTitle, { color: TEXT }]}>Medical Cases</Text>
            <Text style={[s.headerSub, { color: MUTED }]}>View and manage GOP requests and case settlements</Text>
          </View>
        </View>

        {/* ── Search + filter icon (activity-log style) ── */}
        <View style={[s.searchRow, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
          <View style={[s.searchBar, { borderColor: BORDER, backgroundColor: INPUT_BG }]}>
            <Ionicons name="search-outline" size={16} color={MUTED} />
            <TextInput
              style={[s.searchInput, { color: TEXT }]}
              placeholder="Search cases"
              placeholderTextColor={MUTED}
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch("")}>
                <Ionicons name="close-circle" size={16} color={MUTED} />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity onPress={openFilterDrawer} style={[s.filterIconBtn, { borderColor: BORDER, backgroundColor: INPUT_BG }]}>
            <Ionicons name="options-outline" size={20} color={PRIMARY} />
            {activeFilterCount > 0 && (
              <View style={[s.filterBadge, { backgroundColor: PRIMARY }]}>
                <Text style={s.filterBadgeText}>{activeFilterCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* ── Active filter chips ── */}
        {(statusFilter !== "All Cases" || typeFilter !== "All Types") && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={s.chipRow}
            contentContainerStyle={{ paddingHorizontal: 14, gap: 8, paddingVertical: 6 }}
          >
            {statusFilter !== "All Cases" && (
              <TouchableOpacity
                style={[s.chip, { backgroundColor: PRIMARY + "15", borderColor: PRIMARY + "30" }]}
                onPress={() => setStatusFilter("All Cases")}
              >
                <Text style={[s.chipText, { color: PRIMARY }]}>{statusFilter}</Text>
                <Ionicons name="close" size={12} color={PRIMARY} />
              </TouchableOpacity>
            )}
            {typeFilter !== "All Types" && (
              <TouchableOpacity
                style={[s.chip, { backgroundColor: PRIMARY + "15", borderColor: PRIMARY + "30" }]}
                onPress={() => setTypeFilter("All Types")}
              >
                <Text style={[s.chipText, { color: PRIMARY }]}>{typeFilter}</Text>
                <Ionicons name="close" size={12} color={PRIMARY} />
              </TouchableOpacity>
            )}
          </ScrollView>
        )}

        {/* ── Content ── */}
        {loading ? (
          <View style={s.center}>
            <ActivityIndicator size="large" color={PRIMARY} />
            <Text style={[s.centerTxt, { color: MUTED }]}>Loading medical cases…</Text>
          </View>
        ) : error ? (
          <View style={s.center}>
            <Ionicons name="cloud-offline-outline" size={44} color="#EF4444" />
            <Text style={[s.centerTxt, { color: "#EF4444", textAlign: "center" }]}>{error}</Text>
            <TouchableOpacity
              style={[s.retryBtn, { backgroundColor: PRIMARY }]}
              onPress={() => { allRef.current = []; setClientPaging(false); fetchData(); }}
            >
              <Text style={s.retryTxt}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={filtered}
            keyExtractor={c => c.id}
            renderItem={renderCard}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.cardList}
            ListEmptyComponent={
              <View style={s.center}>
                <Ionicons name="medkit-outline" size={44} color={isDark ? "#334155" : "#CBD5E1"} />
                <Text style={[s.centerTxt, { color: MUTED }]}>No medical cases found</Text>
              </View>
            }
            ListFooterComponent={
              totalCount > 0 ? (
                <View style={[s.footer, { backgroundColor: SURFACE, borderTopColor: BORDER }]}>
                  <Text style={[s.footerCount, { color: MUTED }]}>
                    Showing {Math.min((page - 1) * perPage + 1, totalCount)}–{Math.min(page * perPage, totalCount)} of {totalCount} cases
                  </Text>
                  <View style={s.pageRow}>
                    <View>
                      <TouchableOpacity
                        style={[s.ppBtn, { borderColor: BORDER, backgroundColor: SURFACE }]}
                        onPress={() => setShowPPicker(v => !v)}
                      >
                        <Text style={[s.ppTxt, { color: TEXT }]}>{perPage}/pg</Text>
                        <Ionicons name={showPPicker ? "chevron-up" : "chevron-down"} size={10} color={MUTED} />
                      </TouchableOpacity>
                      {showPPicker && (
                        <View style={[s.ppDrop, { backgroundColor: SURFACE, borderColor: BORDER }]}>
                          {PER_PAGE_OPTIONS.map(opt => (
                            <TouchableOpacity
                              key={opt}
                              style={[s.ppOpt, { borderBottomColor: BORDER }, perPage === opt && { backgroundColor: PRIMARY + "15" }]}
                              onPress={() => { setPerPage(opt); setPage(1); setShowPPicker(false); }}
                            >
                              <Text style={[s.ppOptTxt, { color: TEXT }, perPage === opt && { color: PRIMARY, fontWeight: "700" }]}>
                                {opt}/page
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      )}
                    </View>
                    <TouchableOpacity style={[s.navBtn, { borderColor: BORDER, backgroundColor: SURFACE }, page === 1 && s.navDis]} disabled={page === 1} onPress={() => handlePageChange(1)}>
                      <Text style={[s.navTxt, { color: TEXT }]}>First</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[s.pageBtn, { borderColor: BORDER, backgroundColor: SURFACE }, page === 1 && s.navDis]} disabled={page === 1} onPress={() => handlePageChange(page - 1)}>
                      <Ionicons name="chevron-back" size={14} color={MUTED} />
                    </TouchableOpacity>
                    {pageNums(page, totalPages).map(pg => (
                      <TouchableOpacity key={pg} style={[s.pageBtn, { borderColor: BORDER, backgroundColor: SURFACE }, pg === page && { backgroundColor: PRIMARY, borderColor: PRIMARY }]} onPress={() => handlePageChange(pg)}>
                        <Text style={[s.pageTxt, { color: TEXT }, pg === page && { color: "#fff", fontWeight: "700" }]}>{pg}</Text>
                      </TouchableOpacity>
                    ))}
                    <TouchableOpacity style={[s.pageBtn, { borderColor: BORDER, backgroundColor: SURFACE }, page === totalPages && s.navDis]} disabled={page === totalPages} onPress={() => handlePageChange(page + 1)}>
                      <Ionicons name="chevron-forward" size={14} color={MUTED} />
                    </TouchableOpacity>
                    <TouchableOpacity style={[s.navBtn, { borderColor: BORDER, backgroundColor: SURFACE }, page === totalPages && s.navDis]} disabled={page === totalPages} onPress={() => handlePageChange(totalPages)}>
                      <Text style={[s.navTxt, { color: TEXT }]}>Last</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null
            }
          />
        )}

        {/* ── Detail modal ── */}
        <DetailModal />

        {/* ── Right filter drawer (activity-log style) ── */}
        <Modal visible={filterOpen} transparent animationType="fade" onRequestClose={() => setFilterOpen(false)}>
          <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={() => setFilterOpen(false)} />
          <View style={[s.filterDrawer, { backgroundColor: SURFACE }]}>
            <View style={[s.drawerHeader, { borderBottomColor: BORDER }]}>
              <Text style={[s.drawerTitle, { color: TEXT }]}>Filters</Text>
              <TouchableOpacity onPress={clearFilters}>
                <Text style={[s.clearAllText, { color: PRIMARY }]}>Clear all</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setFilterOpen(false)} style={{ marginLeft: 12 }}>
                <Ionicons name="close" size={22} color={TEXT} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
              <View style={s.filterSection}>
                <Text style={[s.filterSectionTitle, { color: MUTED }]}>STATUS</Text>
                {FILTER_OPTIONS.map(opt => (
                  <TouchableOpacity key={opt} style={s.filterOption} onPress={() => setDraftStatus(opt)}>
                    <Radio active={draftStatus === opt} />
                    <Text style={[s.filterOptionText, { color: TEXT }]}>{opt}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={[s.filterDivider, { backgroundColor: BORDER }]} />

              <View style={s.filterSection}>
                <Text style={[s.filterSectionTitle, { color: MUTED }]}>TYPE</Text>
                {TYPE_OPTIONS.map(opt => (
                  <TouchableOpacity key={opt} style={s.filterOption} onPress={() => setDraftType(opt)}>
                    <Radio active={draftType === opt} />
                    <Text style={[s.filterOptionText, { color: TEXT }]}>{opt}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={{ height: 24 }} />
            </ScrollView>

            <View style={[s.drawerFooter, { borderTopColor: BORDER }]}>
              <TouchableOpacity style={[s.applyBtn, { backgroundColor: PRIMARY }]} onPress={applyFilters}>
                <Text style={s.applyBtnText}>Apply Filters</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
function styles(colors: any, isDark: boolean) {
  const PRIMARY  = colors.primary    ?? "#2563EB";
  const TEXT     = colors.text       ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED    = isDark ? "#64748B" : "#6B7280";
  const SURFACE  = isDark ? "#1E293B" : "#FFFFFF";
  const BORDER   = isDark ? "#273449" : "#E5E7EB";
  const INPUT_BG = isDark ? "#0F172A" : "#F8FAFC";
  const BG       = colors.background ?? (isDark ? "#0D1117" : "#F1F5F9");

  return StyleSheet.create({
    safeArea: { flex: 1 },
    header:      { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1 },
    backBox:     { width: 34, height: 34, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    headerTitle: { fontSize: 15, fontWeight: "700" },
    headerSub:   { fontSize: 11, marginTop: 1 },

    // Search row + filter icon (matches activity-log)
    searchRow: {
      flexDirection: "row", alignItems: "center", gap: 8,
      paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1,
    },
    searchBar: {
      flex: 1, flexDirection: "row", alignItems: "center", gap: 8,
      borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 9,
    },
    searchInput: { flex: 1, fontSize: 14, padding: 0 },
    filterIconBtn: {
      width: 38, height: 38, borderRadius: 10, borderWidth: 1,
      alignItems: "center", justifyContent: "center",
    },
    filterBadge: {
      position: "absolute", top: -2, right: -2, width: 16, height: 16,
      borderRadius: 8, alignItems: "center", justifyContent: "center",
    },
    filterBadgeText: { fontSize: 9, color: "#fff", fontWeight: "700" },

    // Active filter chips
    chipRow: { flexGrow: 0 },
    chip: {
      flexDirection: "row", alignItems: "center", gap: 4,
      borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1,
    },
    chipText: { fontSize: 12, fontWeight: "600" },

    cardList: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 10, gap: 10 },
    card: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 0, overflow: "hidden" },
    cardTopRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
    cardIndexBadge: { width: 22, height: 22, borderRadius: 6, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    cardIndexTxt:   { fontSize: 10, fontWeight: "800" },
    typeBadge:      { borderRadius: 6, borderWidth: 1, paddingHorizontal: 7, paddingVertical: 3 },
    typeBadgeTxt:   { fontSize: 10, fontWeight: "800" },
    statusPill:     { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 20, paddingHorizontal: 9, paddingVertical: 4 },
    statusDot:      { width: 5, height: 5, borderRadius: 3 },
    statusTxt:      { fontSize: 9, fontWeight: "800" },
    cardMidRow:      { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 8, gap: 8 },
    cardPatientBlock:{ flexDirection: "row", alignItems: "flex-start", gap: 6, flex: 1 },
    cardPatientName: { fontSize: 13, fontWeight: "700" },
    cardFdhId:       { fontSize: 10, marginTop: 2 },
    cardAmount:      { fontSize: 15, fontWeight: "800", flexShrink: 0 },
    cardHospRow: { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 10 },
    cardHospTxt: { fontSize: 11, flex: 1 },
    cardBottomRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: 1, paddingVertical: 9, marginTop: 2, gap: 8 },
    cardDateBlock:  { flexDirection: "row", alignItems: "center", gap: 4 },
    cardDateTxt:    { fontSize: 11 },
    expiredBadge:   { borderRadius: 5, paddingHorizontal: 7, paddingVertical: 3, backgroundColor: "#FEE2E2" },
    expiredTxt:     { fontSize: 9, fontWeight: "800", color: "#DC2626" },
    footer:      { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 12, borderTopWidth: 1, flexWrap: "wrap", gap: 8 },
    footerCount: { fontSize: 11 },
    pageRow:     { flexDirection: "row", alignItems: "center", gap: 4, flexWrap: "wrap" },
    ppBtn:       { flexDirection: "row", alignItems: "center", gap: 3, borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 6 },
    ppTxt:       { fontSize: 11 },
    ppDrop:      { position: "absolute", bottom: 38, left: 0, zIndex: 999, borderWidth: 1, borderRadius: 8, minWidth: 100, overflow: "hidden" },
    ppOpt:       { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1 },
    ppOptTxt:    { fontSize: 12 },
    navBtn:      { borderRadius: 6, borderWidth: 1, paddingHorizontal: 10, height: 32, alignItems: "center", justifyContent: "center" },
    navTxt:      { fontSize: 11 },
    pageBtn:     { width: 32, height: 32, borderRadius: 6, borderWidth: 1, alignItems: "center", justifyContent: "center" },
    pageTxt:     { fontSize: 12 },
    navDis:      { opacity: 0.3 },
    center:    { alignItems: "center", justifyContent: "center", gap: 10, padding: 40, minHeight: 220 },
    centerTxt: { fontSize: 13, textAlign: "center" },
    retryBtn:  { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 8, marginTop: 4 },
    retryTxt:  { color: "#fff", fontWeight: "600", fontSize: 13 },
    overlay:     { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
    detailSheet: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 0, maxHeight: "85%" },
    detailSheetHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingBottom: 16, borderBottomWidth: 1, marginBottom: 4 },
    detailSheetTitle: { fontSize: 18, fontWeight: "800" },
    detailCloseBtn:   { width: 28, height: 28, borderRadius: 16, alignItems: "center", justifyContent: "center" },
    detailRow: { paddingVertical: 13, borderBottomWidth: 0.5 },
    detailLabel: { fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 5 },
    detailVal: { fontSize: 14, fontWeight: "500" },
    detailStatusPill: { alignSelf: "flex-start", borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4 },
    detailStatusTxt: { fontSize: 12, fontWeight: "700" },

    // Right filter drawer (activity-log style)
    backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.45)" },
    filterDrawer: {
      position: "absolute", top: 0, right: 0, bottom: 0,
      width: FILTER_SIDEBAR_WIDTH,
      paddingTop: Platform.OS === "android" ? 40 : 54,
      shadowColor: "#000", shadowOffset: { width: 4, height: 0 },
      shadowOpacity: 0.18, shadowRadius: 16, elevation: 24,
    },
    drawerHeader: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16, paddingBottom: 14,
      borderBottomWidth: 1, marginBottom: 4, gap: 8,
    },
    drawerTitle:  { fontSize: 16, fontWeight: "800", flex: 1 },
    clearAllText: { fontSize: 13, fontWeight: "600" },
    drawerFooter: { padding: 14, borderTopWidth: 1 },
    applyBtn:     { borderRadius: 10, paddingVertical: 13, alignItems: "center" },
    applyBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },

    filterSection:      { paddingHorizontal: 16, paddingVertical: 12 },
    filterSectionTitle: { fontSize: 10, fontWeight: "800", letterSpacing: 0.8, marginBottom: 10 },
    filterOption:        { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 7 },
    filterOptionText:    { fontSize: 14 },
    radioOuter: {
      width: 18, height: 18, borderRadius: 9, borderWidth: 2,
      borderColor: isDark ? "#334155" : "#D1D5DB",
      alignItems: "center", justifyContent: "center",
    },
    radioInner: { width: 8, height: 8, borderRadius: 4 },
    filterDivider: { height: 1 },
  });
}