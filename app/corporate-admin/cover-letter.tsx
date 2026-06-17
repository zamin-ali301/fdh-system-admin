import Ionicons from "react-native-vector-icons/Ionicons";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  FlatList,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors, useLang } from "../../context/LangContext";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";
import AsyncStorage from "@react-native-async-storage/async-storage";

const BASE_URL   = "http://68.178.167.169/fdh";
const API_VER    = "v1";
const { width: SCREEN_W } = Dimensions.get("window");
const PANEL_W    = Math.min(SCREEN_W * 0.82, 340);

// ── Types ─────────────────────────────────────────────────────────────────────
type GopEntry = {
  id: string;
  gopId: string;
  caseId: string;
  patientName: string;
  caseType: string;
  requested: string;
  approved: string;
  utilized: string;
  remaining: string;
  status: string;
  expires: string;
  validityDays: string;
  rawRequested: number;
  rawApproved: number;
  rawUtilized: number;
  rawRemaining: number;
};

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtMoney(val: any): string {
  if (val === null || val === undefined || val === "") return "Rs. 0.00";
  const n = Number(val);
  if (!isNaN(n)) return `Rs. ${n.toLocaleString("en-PK", { minimumFractionDigits: 2 })}`;
  return String(val);
}

function fmtDate(val: any): string {
  if (!val) return "—";
  try {
    const d = new Date(val);
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yy = d.getFullYear();
    return `${dd}/${mm}/${yy}`;
  } catch { return String(val); }
}

function str(val: any, fb = "—"): string {
  if (val === null || val === undefined || val === "") return fb;
  return String(val);
}

function toNum(val: any): number {
  const n = Number(val);
  return isNaN(n) ? 0 : n;
}

function mapGop(raw: any): GopEntry {
  const g = raw?.gopData ?? raw?.gop ?? raw ?? {};
  const f = g?.financialDetails ?? g?.financial ?? g ?? {};

  const req  = toNum(f?.requestedAmount ?? g?.requestedAmount ?? raw?.requestedAmount);
  const appr = toNum(f?.approvedAmount  ?? g?.approvedAmount  ?? raw?.approvedAmount);
  const util = toNum(f?.utilizedAmount  ?? g?.utilizedAmount  ?? raw?.utilizedAmount);
  const rem  = toNum(f?.remainingAmount ?? g?.remainingAmount ?? raw?.remainingAmount ?? (appr - util));

  return {
    id:           str(g?.id   ?? g?.gopId  ?? raw?.id, String(Math.random())),
    gopId:        str(g?.gopId ?? g?.gopNumber ?? raw?.gopId ?? raw?.gopNumber),
    caseId:       str(g?.caseId ?? raw?.caseId),
    patientName:  str(g?.patientName ?? raw?.patientName),
    caseType:     str(g?.caseType    ?? raw?.caseType),
    requested:    fmtMoney(req),
    approved:     fmtMoney(appr),
    utilized:     fmtMoney(util),
    remaining:    fmtMoney(rem),
    status:       str(g?.status      ?? raw?.status),
    expires:      fmtDate(g?.expiryDate ?? g?.expiresOn ?? g?.expireDate ?? raw?.expiryDate ?? raw?.expiresOn),
    validityDays: str(g?.validityDays ?? raw?.validityDays),
    rawRequested: req,
    rawApproved:  appr,
    rawUtilized:  util,
    rawRemaining: rem,
  };
}

function extractList(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (typeof data !== "object" || data === null) return [];
  const keys = ["gops", "coverLetters", "cases", "items", "data", "result", "results", "records"];
  for (const key of keys) {
    if (Array.isArray(data[key])) return data[key];
    if (typeof data[key] === "object" && data[key] !== null) {
      const inner = extractList(data[key]);
      if (inner.length > 0) return inner;
    }
  }
  return [];
}

function statusColor(status: string): { bg: string; text: string } {
  const s = (status ?? "").toLowerCase().replace(/\s/g, "");
  if (s.includes("issued")  || s === "gopissued")       return { bg: "#D1FAE5", text: "#065F46" };
  if (s.includes("settled"))                            return { bg: "#DBEAFE", text: "#1E40AF" };
  if (s.includes("readyforsettlement") || s.includes("ready")) return { bg: "#FEF9C3", text: "#854D0E" };
  if (s.includes("rejected"))                          return { bg: "#FEE2E2", text: "#991B1B" };
  if (s.includes("pending"))                           return { bg: "#EDE9FE", text: "#5B21B6" };
  return { bg: "#F3F4F6", text: "#374151" };
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function CoverLetterScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors } = useLang();

  const [activeFilter, setActiveFilter] = useState<"All" | "Active" | "Settled">("All");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [typeFilter, setTypeFilter]     = useState("All Types");
  const [searchText, setSearchText]     = useState("");

  const [entries, setEntries]   = useState<GopEntry[]>([]);
  const [loading, setLoading]   = useState(false);
  const [selected, setSelected] = useState<GopEntry | null>(null);

  // slide panel animation
  const panelAnim = useRef(new Animated.Value(PANEL_W)).current;
  const [panelOpen, setPanelOpen] = useState(false);

  const openPanel = (item: GopEntry) => {
    setSelected(item);
    setPanelOpen(true);
    Animated.spring(panelAnim, { toValue: 0, useNativeDriver: true, tension: 60, friction: 10 }).start();
  };

  const closePanel = () => {
    Animated.timing(panelAnim, { toValue: PANEL_W, duration: 220, useNativeDriver: true }).start(() => {
      setPanelOpen(false);
      setSelected(null);
    });
  };

  // ── Fetch ─────────────────────────────────────────────────────────────────
  const fetchGops = useCallback(async () => {
    setLoading(true);
    setEntries([]);
    try {
      const [token, raw] = await Promise.all([
        AsyncStorage.getItem("fdh_access_token"),
        AsyncStorage.getItem("fdh_user"),
      ]);
      if (!token) { setLoading(false); return; }

      const user       = raw ? JSON.parse(raw) : {};
      const orgFhirId  =
        user?.organizationFhirId ??
        user?.orgFhirId          ??
        user?.corporateFhirId    ??
        user?.fhirId             ??
        null;

      const headers = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      };

      const endpoints: string[] = [];
      if (orgFhirId) {
        endpoints.push(`${BASE_URL}/api/${API_VER}/Corporate/${orgFhirId}/cover-letters`);
        endpoints.push(`${BASE_URL}/api/${API_VER}/Corporate/${orgFhirId}/gops`);
        endpoints.push(`${BASE_URL}/api/${API_VER}/Corporate/${orgFhirId}/dashboard`);
      }
      endpoints.push(`${BASE_URL}/api/${API_VER}/Corporate/cover-letters`);
      endpoints.push(`${BASE_URL}/api/${API_VER}/Corporate/gops`);

      let list: any[] = [];
      for (const url of endpoints) {
        try {
          const res  = await fetch(url, { headers });
          const text = await res.text();
          if (!res.ok) continue;
          const data  = JSON.parse(text);
          const found = extractList(data);
          if (found.length > 0) { list = found; break; }
        } catch { /* try next */ }
      }

      setEntries(list.map(mapGop));
    } catch (err) {
      console.warn("fetchGops:", err);
      Alert.alert("Error", "Could not load cover letters.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchGops(); }, [fetchGops]);

  // ── Filtering ─────────────────────────────────────────────────────────────
  const filtered = entries.filter((e) => {
    const search = searchText.toLowerCase();
    const matchSearch =
      !search ||
      e.gopId.toLowerCase().includes(search) ||
      e.patientName.toLowerCase().includes(search) ||
      e.caseId.toLowerCase().includes(search);

    const matchTop =
      activeFilter === "All"    ||
      (activeFilter === "Active"  && !e.status.toLowerCase().includes("settled")) ||
      (activeFilter === "Settled" && e.status.toLowerCase().includes("settled"));

    const matchStatus =
      statusFilter === "All Status" ||
      e.status.toLowerCase().includes(statusFilter.toLowerCase());

    const matchType =
      typeFilter === "All Types" ||
      e.caseType.toLowerCase() === typeFilter.toLowerCase();

    return matchSearch && matchTop && matchStatus && matchType;
  });

  const s = makeStyles(colors);

  const STATUS_OPTIONS = ["All Status", "GopIssued", "Settled", "ReadyForSettlement", "Rejected"];
  const TYPE_OPTIONS   = ["All Types", "IPD", "OPD"];

  // ── Simple dropdown (inline picker) ────────────────────────────────────────
  const [statusOpen, setStatusOpen] = useState(false);
  const [typeOpen,   setTypeOpen]   = useState(false);

  const HEADERS = [
    { label: "GOP ID",        flex: 2.2 },
    { label: "PATIENT NAME",  flex: 1.6 },
    { label: "CASE TYPE",     flex: 1   },
    { label: "REQUESTED",     flex: 1.4 },
    { label: "APPROVED",      flex: 1.4 },
    { label: "UTILIZED",      flex: 1.2 },
    { label: "STATUS",        flex: 1.6 },
    { label: "EXPIRES",       flex: 1.2 },
  ];

  const renderRow = ({ item, index }: { item: GopEntry; index: number }) => {
    const sc  = statusColor(item.status);
    const isSelected = selected?.id === item.id;
    return (
      <TouchableOpacity
        style={[s.tableRow, isSelected && s.tableRowSelected, index % 2 === 1 && s.tableRowAlt]}
        onPress={() => openPanel(item)}
        activeOpacity={0.75}
      >
        <Text style={[s.cell, { flex: 2.2 }]} numberOfLines={1}>{item.gopId}</Text>
        <Text style={[s.cell, { flex: 1.6 }]} numberOfLines={1}>{item.patientName}</Text>
        <Text style={[s.cell, { flex: 1   }]} numberOfLines={1}>{item.caseType}</Text>
        <Text style={[s.cell, { flex: 1.4 }]} numberOfLines={1}>{item.requested}</Text>
        <Text style={[s.cell, { flex: 1.4 }]} numberOfLines={1}>{item.approved}</Text>
        <Text style={[s.cell, { flex: 1.2 }]} numberOfLines={1}>{item.utilized}</Text>
        <View style={{ flex: 1.6, paddingRight: 6 }}>
          <View style={[s.statusPill, { backgroundColor: sc.bg }]}>
            <Text style={[s.statusPillText, { color: sc.text }]} numberOfLines={1}>{item.status}</Text>
          </View>
        </View>
        <Text style={[s.cell, { flex: 1.2 }]} numberOfLines={1}>{item.expires}</Text>
      </TouchableOpacity>
    );
  };

  // ── Detail panel section ──────────────────────────────────────────────────
  const PRow = ({ label, value, bold }: { label: string; value: string; bold?: boolean }) => (
    <View style={s.pRow}>
      <Text style={s.pLabel}>{label}</Text>
      <Text style={[s.pValue, bold && { fontWeight: "700", color: colors.primary }]}>{value}</Text>
    </View>
  );

  const PSectionTitle = ({ title }: { title: string }) => (
    <Text style={s.pSectionTitle}>{title}</Text>
  );

  const PDivider = () => <View style={[s.pDivider, { backgroundColor: colors.border }]} />;

  return (
    <SafeAreaView style={s.container}>

      {/* ── Top Bar ── */}
      <View style={s.topBar}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
        </TouchableOpacity>
        <Text style={s.topBarTitle}>Cover Letter</Text>
        <View style={{ flex: 1 }} />

        {/* All / Active / Settled toggle */}
        <View style={[s.topFilterGroup, { borderColor: colors.border }]}>
          {(["All", "Active", "Settled"] as const).map((f, i) => (
            <TouchableOpacity
              key={f}
              style={[
                s.topFilterBtn,
                i === 0 && s.topFilterBtnFirst,
                i === 2 && s.topFilterBtnLast,
                activeFilter === f && { backgroundColor: colors.primary },
                { borderColor: colors.border },
              ]}
              onPress={() => setActiveFilter(f)}
            >
              <Text style={[s.topFilterText, activeFilter === f && { color: "#fff" }]}>{f}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity style={s.refreshBtn} onPress={fetchGops}>
          <Ionicons name="refresh-outline" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* ── Filter Row ── */}
      <View style={s.filterRow}>
        {/* Refresh icon */}
        <TouchableOpacity style={s.filterRefresh} onPress={fetchGops}>
          <Ionicons name="sync-outline" size={16} color={colors.textMuted} />
        </TouchableOpacity>

        {/* GOP label */}
        <View style={[s.filterChip, { borderColor: colors.border }]}>
          <Text style={[s.filterChipText, { color: colors.text }]}>GOP</Text>
          <Ionicons name="chevron-down" size={14} color={colors.textMuted} />
        </View>

        {/* Search */}
        <View style={[s.filterSearch, { borderColor: colors.border, backgroundColor: colors.searchBg }]}>
          <Ionicons name="search-outline" size={14} color={colors.textMuted} />
          <TextInput
            style={[s.filterSearchInput, { color: colors.inputText }]}
            placeholder="Search…"
            placeholderTextColor={colors.placeholder}
            value={searchText}
            onChangeText={setSearchText}
          />
        </View>

        {/* Status dropdown */}
        <View style={{ position: "relative" }}>
          <TouchableOpacity
            style={[s.filterChip, { borderColor: colors.border }]}
            onPress={() => { setStatusOpen(!statusOpen); setTypeOpen(false); }}
          >
            <Text style={[s.filterChipText, { color: colors.text }]}>{statusFilter}</Text>
            <Ionicons name="chevron-down" size={14} color={colors.textMuted} />
          </TouchableOpacity>
          {statusOpen && (
            <View style={[s.dropdownMenu, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {STATUS_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt}
                  style={[s.dropdownItem, statusFilter === opt && { backgroundColor: colors.primaryLight }]}
                  onPress={() => { setStatusFilter(opt); setStatusOpen(false); }}
                >
                  <Text style={[s.dropdownItemText, { color: colors.text }, statusFilter === opt && { color: colors.primary }]}>{opt}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Type dropdown */}
        <View style={{ position: "relative" }}>
          <TouchableOpacity
            style={[s.filterChip, { borderColor: colors.border }]}
            onPress={() => { setTypeOpen(!typeOpen); setStatusOpen(false); }}
          >
            <Text style={[s.filterChipText, { color: colors.text }]}>{typeFilter}</Text>
            <Ionicons name="chevron-down" size={14} color={colors.textMuted} />
          </TouchableOpacity>
          {typeOpen && (
            <View style={[s.dropdownMenu, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {TYPE_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt}
                  style={[s.dropdownItem, typeFilter === opt && { backgroundColor: colors.primaryLight }]}
                  onPress={() => { setTypeFilter(opt); setTypeOpen(false); }}
                >
                  <Text style={[s.dropdownItemText, { color: colors.text }, typeFilter === opt && { color: colors.primary }]}>{opt}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </View>

      {/* ── Table ── */}
      <View style={{ flex: 1 }}>
        {/* Column headers */}
        <View style={[s.tableHeaderRow, { backgroundColor: colors.surfaceSecondary, borderBottomColor: colors.border }]}>
          {HEADERS.map((h) => (
            <Text key={h.label} style={[s.headerCell, { flex: h.flex }]}>{h.label}</Text>
          ))}
        </View>

        {loading ? (
          <View style={s.loadingBox}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[s.loadingText, { color: colors.textMuted }]}>Loading GOPs…</Text>
          </View>
        ) : filtered.length === 0 ? (
          <View style={s.emptyBox}>
            <Ionicons name="document-text-outline" size={48} color={colors.border} />
            <Text style={[s.emptyText, { color: colors.textMuted }]}>No GOPs found</Text>
            <Text style={[s.emptySubText, { color: colors.placeholder }]}>Tap refresh or adjust filters</Text>
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.id}
            renderItem={renderRow}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 24 }}
          />
        )}

        {/* Count */}
        {!loading && filtered.length > 0 && (
          <View style={[s.countBar, { borderTopColor: colors.border }]}>
            <Text style={[s.countText, { color: colors.textMuted }]}>
              Showing {filtered.length} of {entries.length} GOPs
            </Text>
          </View>
        )}
      </View>

      {/* ── Slide-in Detail Panel ── */}
      {panelOpen && (
        <>
          {/* Dim backdrop */}
          <TouchableOpacity
            style={s.panelBackdrop}
            activeOpacity={1}
            onPress={closePanel}
          />

          <Animated.View
            style={[
              s.detailPanel,
              {
                backgroundColor: colors.card,
                borderLeftColor: colors.border,
                transform: [{ translateX: panelAnim }],
                width: PANEL_W,
              },
            ]}
          >
            {/* Panel header */}
            <View style={[s.panelHeader, { borderBottomColor: colors.border }]}>
              <Text style={[s.panelHeaderTitle, { color: colors.text }]}>GOP Details</Text>
              <TouchableOpacity onPress={closePanel}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 30, paddingHorizontal: 18 }}>
              {selected && (
                <>
                  {/* ── GOP Details ── */}
                  <PSectionTitle title="GOP Details" />
                  <PDivider />
                  <PRow label="GOP ID"    value={selected.gopId} />
                  <PRow label="Case ID"   value={selected.caseId} />
                  <PRow label="Case Type" value={selected.caseType} />

                  {/* ── Amount Details ── */}
                  <PSectionTitle title="Amount Details" />
                  <PDivider />
                  <PRow label="Requested" value={selected.requested} />
                  <PRow label="Approved"  value={selected.approved}  />
                  <PRow label="Utilized"  value={selected.utilized}  />
                  <PRow label="Remaining" value={selected.remaining} bold />

                  {/* ── Validity & Status ── */}
                  <PSectionTitle title="Validity & Status" />
                  <PDivider />
                  <PRow label="Validity Days" value={selected.validityDays} />
                  <PRow label="Expires On"    value={selected.expires} />
                  <View style={s.pRow}>
                    <Text style={s.pLabel}>Status</Text>
                    <View style={[s.statusPill, { backgroundColor: statusColor(selected.status).bg }]}>
                      <Text style={[s.statusPillText, { color: statusColor(selected.status).text }]}>
                        {selected.status}
                      </Text>
                    </View>
                  </View>

                  {/* ── Download GOP ── */}
                  <TouchableOpacity
                    style={[s.downloadBtn, { backgroundColor: colors.primary }]}
                    onPress={() => Alert.alert("Download GOP", `Downloading ${selected.gopId}…`)}
                  >
                    <Ionicons name="download-outline" size={16} color="#fff" />
                    <Text style={s.downloadBtnText}>Download GOP</Text>
                  </TouchableOpacity>
                </>
              )}
            </ScrollView>
          </Animated.View>
        </>
      )}
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
function makeStyles(colors: Colors) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },

    // Top bar
    topBar: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 12, paddingVertical: 12,
      backgroundColor: colors.topBar,
      borderBottomWidth: 1, borderBottomColor: colors.border, gap: 8,
    },
    backBtn: {
      width: 34, height: 34, borderRadius: 8,
      backgroundColor: colors.primaryLight,
      alignItems: "center", justifyContent: "center",
    },
    topBarTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
    refreshBtn:  {
      width: 34, height: 34, borderRadius: 8,
      backgroundColor: colors.primaryLight,
      alignItems: "center", justifyContent: "center",
    },

    // All / Active / Settled
    topFilterGroup: {
      flexDirection: "row", borderWidth: 1, borderRadius: 8, overflow: "hidden",
    },
    topFilterBtn: {
      paddingHorizontal: 12, paddingVertical: 6, borderRightWidth: StyleSheet.hairlineWidth,
    },
    topFilterBtnFirst: { borderTopLeftRadius: 7, borderBottomLeftRadius: 7 },
    topFilterBtnLast:  { borderTopRightRadius: 7, borderBottomRightRadius: 7, borderRightWidth: 0 },
    topFilterText: { fontSize: 12, fontWeight: "600", color: colors.textMuted },

    // Filter row
    filterRow: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 10, paddingVertical: 8, gap: 6,
      flexWrap: "wrap",
    },
    filterRefresh: { padding: 4 },
    filterChip: {
      flexDirection: "row", alignItems: "center", gap: 4,
      borderWidth: 1, borderRadius: 6,
      paddingHorizontal: 10, paddingVertical: 6,
      backgroundColor: colors.surface,
    },
    filterChipText: { fontSize: 12, fontWeight: "500" },
    filterSearch: {
      flex: 1, minWidth: 80,
      flexDirection: "row", alignItems: "center", gap: 5,
      borderWidth: 1, borderRadius: 6,
      paddingHorizontal: 8, paddingVertical: 6,
    },
    filterSearchInput: { flex: 1, fontSize: 12, padding: 0 },

    // Dropdown
    dropdownMenu: {
      position: "absolute", top: 36, left: 0, zIndex: 999,
      borderWidth: 1, borderRadius: 8, minWidth: 160,
      shadowColor: "#000", shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.12, shadowRadius: 8, elevation: 10,
    },
    dropdownItem: { paddingHorizontal: 14, paddingVertical: 10 },
    dropdownItemText: { fontSize: 13 },

    // Table
    tableHeaderRow: {
      flexDirection: "row", paddingVertical: 10, paddingHorizontal: 10,
      borderBottomWidth: 2,
    },
    headerCell: { fontSize: 10, fontWeight: "800", color: colors.textMuted, paddingRight: 6 },
    tableRow: {
      flexDirection: "row", paddingVertical: 11, paddingHorizontal: 10,
      borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderLight,
      backgroundColor: colors.surface, alignItems: "center",
    },
    tableRowAlt:      { backgroundColor: colors.background },
    tableRowSelected: { backgroundColor: colors.primaryLight ?? "#EEF2FF" },
    cell: { fontSize: 12, color: colors.text, paddingRight: 6 },

    statusPill: {
      borderRadius: 5, paddingHorizontal: 6, paddingVertical: 3,
      alignSelf: "flex-start",
    },
    statusPillText: { fontSize: 10, fontWeight: "700" },

    loadingBox: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 60 },
    loadingText: { marginTop: 12, fontSize: 14 },
    emptyBox: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 60 },
    emptyText: { fontSize: 15, fontWeight: "600", marginTop: 12 },
    emptySubText: { fontSize: 12, marginTop: 4 },

    countBar: {
      paddingHorizontal: 14, paddingVertical: 8,
      borderTopWidth: StyleSheet.hairlineWidth,
    },
    countText: { fontSize: 12 },

    // Slide panel
    panelBackdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: "rgba(0,0,0,0.30)",
      zIndex: 10,
    },
    detailPanel: {
      position: "absolute", top: 0, right: 0, bottom: 0,
      borderLeftWidth: 1, zIndex: 11,
      shadowColor: "#000", shadowOffset: { width: -4, height: 0 },
      shadowOpacity: 0.18, shadowRadius: 12, elevation: 20,
    },
    panelHeader: {
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      paddingHorizontal: 18, paddingVertical: 14,
      borderBottomWidth: 1,
    },
    panelHeaderTitle: { fontSize: 15, fontWeight: "800" },

    // Panel rows
    pSectionTitle: {
      fontSize: 13, fontWeight: "800",
      color: colors.text ?? "#111",
      marginTop: 18, marginBottom: 4,
    },
    pDivider: { height: StyleSheet.hairlineWidth, marginBottom: 10 },
    pRow: {
      flexDirection: "row", justifyContent: "space-between",
      alignItems: "center", paddingVertical: 6,
    },
    pLabel: { fontSize: 13, color: colors.textMuted ?? "#6B7280", flex: 1 },
    pValue: { fontSize: 13, fontWeight: "500", color: colors.text, flex: 1, textAlign: "right" },

    downloadBtn: {
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
      borderRadius: 10, paddingVertical: 13, marginTop: 24,
    },
    downloadBtnText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  });
}