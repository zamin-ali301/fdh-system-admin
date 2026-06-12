import Ionicons from "react-native-vector-icons/Ionicons";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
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

const BASE_URL = "http://68.178.167.169/fdh";
const API_VER  = "v1";

// ── Types ─────────────────────────────────────────────────────────────────────
type CaseEntry = {
  id: string;
  caseId: string;
  invoiceId: string;
  patientName: string;
  employee: string;
  relation: string;
  folioNo: string;
  policyNo: string;
  caseHospital: string;
  caseType: string;
  company: string;
  gop: string;
  assignedTo: string;
  fdhId: string;
  status: string;
  date: string;
  diagnosis: string;
  treatmentType: string;
  estimatedAmount: string;
  requestedAmount: string;
  approvedAmount: string;
  createdDate: string;
};

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtMoney(val: any): string {
  if (val === null || val === undefined || val === "") return "N/A";
  const n = Number(val);
  if (!isNaN(n)) return `Rs. ${n.toLocaleString("en-PK")}.00`;
  return String(val);
}

function fmtDate(val: any): string {
  if (!val) return "N/A";
  try {
    return new Date(val).toLocaleString("en-US", {
      month: "numeric", day: "numeric", year: "numeric",
      hour: "numeric", minute: "2-digit",
    });
  } catch { return String(val); }
}

function str(val: any, fb = "—"): string {
  if (val === null || val === undefined || val === "") return fb;
  return String(val);
}

/** Flatten a raw API case object into our CaseEntry shape.
 *  The API may return various nesting levels so we try everything. */
function mapCase(raw: any): CaseEntry {
  // Some endpoints wrap in { caseData: {...}, assignment: {...} }
  // Others return flat objects
  const c  = raw?.caseData   ?? raw?.case      ?? raw ?? {};
  const a  = raw?.assignment ?? {};
  const f  = c?.financialDetails ?? c?.financial ?? c ?? {};
  const p  = c?.patientDetails   ?? c?.patient   ?? c ?? {};

  return {
    id:              str(c?.id ?? c?.caseId ?? raw?.id, String(Math.random())),
    caseId:          str(c?.caseId       ?? c?.id       ?? raw?.caseId),
    invoiceId:       str(c?.invoiceId    ?? raw?.invoiceId, "N/A"),
    patientName:     str(p?.patientName  ?? c?.patientName  ?? raw?.patientName),
    employee:        str(c?.employeeName ?? c?.employee      ?? raw?.employee),
    relation:        str(c?.relation     ?? p?.relation       ?? raw?.relation),
    folioNo:         str(c?.folioNo      ?? raw?.folioNo),
    policyNo:        str(c?.policyNo     ?? raw?.policyNo),
    caseHospital:    str(c?.caseHospital ?? c?.hospital      ?? raw?.caseHospital),
    caseType:        str(c?.caseType     ?? raw?.caseType),
    company:         str(c?.company      ?? raw?.company),
    gop:             str(c?.gop          ?? raw?.gop, "N/A"),
    assignedTo:      str(a?.assignedTo   ?? c?.assignedTo    ?? raw?.assignedTo),
    fdhId:           str(a?.fdhId        ?? c?.fdhId         ?? raw?.fdhId),
    status:          str(c?.status       ?? raw?.status),
    date:            fmtDate(c?.date     ?? raw?.date         ?? raw?.createdAt),
    diagnosis:       str(f?.diagnosis    ?? c?.diagnosis      ?? raw?.diagnosis),
    treatmentType:   str(f?.treatmentType ?? c?.treatmentType ?? raw?.treatmentType),
    estimatedAmount: fmtMoney(f?.estimatedAmount ?? c?.estimatedAmount),
    requestedAmount: fmtMoney(f?.requestedAmount ?? c?.requestedAmount),
    approvedAmount:  fmtMoney(f?.approvedAmount  ?? c?.approvedAmount),
    createdDate:     fmtDate(c?.createdDate ?? raw?.createdAt ?? raw?.createdDate),
  };
}

/** Recursively find the first array inside an API response object */
function extractList(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (typeof data !== "object" || data === null) return [];
  // Common wrapper keys, in priority order
  const keys = ["cases", "gops", "settlements", "items", "data", "result", "results", "records"];
  for (const key of keys) {
    if (Array.isArray(data[key])) return data[key];
    if (typeof data[key] === "object" && data[key] !== null) {
      const inner = extractList(data[key]);
      if (inner.length > 0) return inner;
    }
  }
  return [];
}

function statusColor(status: string): string {
  const s = (status ?? "").toLowerCase();
  if (s.includes("issued"))   return "#16A34A";
  if (s.includes("rejected")) return "#DC2626";
  if (s.includes("revoked"))  return "#D97706";
  if (s.includes("pending"))  return "#2563EB";
  return "#6B7280";
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function PanelScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors } = useThemeLanguage();

  const [activeTab, setActiveTab]         = useState<"GOPs" | "Settlements">("GOPs");
  const [entries, setEntries]             = useState<CaseEntry[]>([]);
  const [loading, setLoading]             = useState(false);
  const [searchText, setSearchText]       = useState("");
  const [selectedCase, setSelectedCase]   = useState<CaseEntry | null>(null);
  const [detailVisible, setDetailVisible] = useState(false);
  const [unassigning, setUnassigning]     = useState(false);

  // ── Fetch — reads storage inline so no race between two useEffects ──
  const fetchCases = useCallback(async () => {
    setLoading(true);
    setEntries([]);
    try {
      const [token, raw] = await Promise.all([
        AsyncStorage.getItem("fdh_access_token"),
        AsyncStorage.getItem("fdh_user"),
      ]);

      if (!token) {
        Alert.alert("Session expired", "Please log in again.");
        setLoading(false);
        return;
      }

      const user = raw ? JSON.parse(raw) : {};

      const orgFhirId =
        user?.organizationFhirId ??
        user?.orgFhirId          ??
        user?.corporateFhirId    ??
        user?.fhirId             ??
        null;

      const headers: Record<string, string> = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      };

      // Build endpoint list — most specific first
      const endpoints: string[] = [];
      if (orgFhirId) {
        endpoints.push(`${BASE_URL}/api/${API_VER}/Corporate/${orgFhirId}/dashboard`);
      }
      endpoints.push(`${BASE_URL}/api/${API_VER}/Corporate/cases`);

      let list: any[] = [];
      for (const url of endpoints) {
        try {
          const res = await fetch(url, { headers });
          const text = await res.text();
          if (!res.ok) continue;
          const data = JSON.parse(text);
          const found = extractList(data);
          if (found.length > 0) { list = found; break; }
        } catch { /* try next */ }
      }

      setEntries(list.map(mapCase));
    } catch (err) {
      console.warn("fetchCases:", err);
      Alert.alert("Error", "Could not load cases. Check your connection.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchCases(); }, [fetchCases]);

  // ── Unassign ──────────────────────────────────────────────────────────
  const handleUnassign = async () => {
    if (!selectedCase) return;
    Alert.alert(
      "Unassign Case",
      `Unassign case ${selectedCase.caseId}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Unassign", style: "destructive",
          onPress: async () => {
            setUnassigning(true);
            try {
              const token = await AsyncStorage.getItem("fdh_access_token");
              const res = await fetch(
                `${BASE_URL}/api/${API_VER}/Corporate/cases/${selectedCase.caseId}/assign`,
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
      ]
    );
  };

  const filtered = entries.filter(
    (e) =>
      e.patientName.toLowerCase().includes(searchText.toLowerCase()) ||
      e.caseId.toLowerCase().includes(searchText.toLowerCase())      ||
      e.caseHospital.toLowerCase().includes(searchText.toLowerCase())
  );

  const s = makeStyles(colors);

  const HEADERS = [
    { label: "Case ID",     style: s.cellWide },
    { label: "Patient",     style: s.cellMed  },
    { label: "Employee",    style: s.cellMed  },
    { label: "Relation",    style: s.cellSm   },
    { label: "Folio No",    style: s.cellSm   },
    { label: "Policy No",   style: s.cellWide },
    { label: "Hospital",    style: s.cellMed  },
    { label: "Company",     style: s.cellMed  },
    { label: "GOP",         style: s.cellMed  },
    { label: "Assigned To", style: s.cellMed  },
    { label: "Status",      style: s.cellMed  },
    { label: "Date",        style: s.cellMed  },
  ];

  const renderRow = ({ item }: { item: CaseEntry }) => (
    <TouchableOpacity
      style={s.tableRow}
      onPress={() => { setSelectedCase(item); setDetailVisible(true); }}
      activeOpacity={0.7}
    >
      <Text style={[s.cell, s.cellWide]} numberOfLines={2}>{item.caseId}</Text>
      <Text style={[s.cell, s.cellMed]}  numberOfLines={1}>{item.patientName}</Text>
      <Text style={[s.cell, s.cellMed]}  numberOfLines={1}>{item.employee}</Text>
      <Text style={[s.cell, s.cellSm]}   numberOfLines={1}>{item.relation}</Text>
      <Text style={[s.cell, s.cellSm]}   numberOfLines={1}>{item.folioNo}</Text>
      <Text style={[s.cell, s.cellWide]} numberOfLines={1}>{item.policyNo}</Text>
      <Text style={[s.cell, s.cellMed]}  numberOfLines={2}>{item.caseHospital}</Text>
      <Text style={[s.cell, s.cellMed]}  numberOfLines={1}>{item.company}</Text>
      <Text style={[s.cell, s.cellMed]}  numberOfLines={1}>{item.gop}</Text>
      <Text style={[s.cell, s.cellMed]}  numberOfLines={1}>{item.assignedTo}</Text>
      <View style={[s.cell, s.cellMed]}>
        <View style={[s.statusBadge, { backgroundColor: statusColor(item.status) + "20" }]}>
          <Text style={[s.statusText, { color: statusColor(item.status) }]}>{item.status}</Text>
        </View>
      </View>
      <Text style={[s.cell, s.cellMed]}  numberOfLines={2}>{item.date}</Text>
    </TouchableOpacity>
  );

  // ── Detail Modal helpers ───────────────────────────────────────────
  const DetailRow = ({ label, value, valueColor }: { label: string; value: string; valueColor?: string }) => (
    <View style={s.detailRow}>
      <Text style={s.detailLabel}>{label}</Text>
      <Text style={[s.detailValue, valueColor ? { color: valueColor } : {}]}>{value}</Text>
    </View>
  );
  const SectionTitle = ({ title }: { title: string }) => (
    <Text style={s.sectionTitle}>{title}</Text>
  );
  const HDivider = () => <View style={[s.hdivider, { backgroundColor: colors.border }]} />;

  return (
    <SafeAreaView style={s.container}>

      {/* ── Top Bar ── */}
      <View style={s.topBar}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
        </TouchableOpacity>
        <Text style={s.topBarTitle}>Case Management Dashboard</Text>
        <TouchableOpacity style={s.refreshBtn} onPress={fetchCases}>
          <Ionicons name="refresh-outline" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* ── Tabs ── */}
      <View style={s.tabRow}>
        {(["GOPs", "Settlements"] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[s.tab, activeTab === tab && s.activeTab]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[s.tabText, activeTab === tab && s.activeTabText]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Search ── */}
      <View style={s.searchRow}>
        <View style={s.searchBox}>
          <Ionicons name="search-outline" size={16} color={colors.textMuted} />
          <TextInput
            style={s.searchInput}
            placeholder="Search by patient, case ID or hospital…"
            placeholderTextColor={colors.placeholder}
            value={searchText}
            onChangeText={setSearchText}
          />
        </View>
      </View>

      {/* ── Table ── */}
      {loading ? (
        <View style={s.loadingBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={s.loadingText}>Loading cases…</Text>
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View>
            <View style={s.tableHeader}>
              {HEADERS.map((h) => (
                <Text key={h.label} style={[s.headerCell, h.style]}>{h.label.toUpperCase()}</Text>
              ))}
            </View>
            {filtered.length === 0 ? (
              <View style={s.emptyState}>
                <Ionicons name="document-text-outline" size={48} color={colors.border} />
                <Text style={s.emptyText}>No cases found</Text>
                <Text style={s.emptySubText}>Tap refresh or check your connection</Text>
              </View>
            ) : (
              <FlatList
                data={filtered}
                keyExtractor={(item) => item.id}
                renderItem={renderRow}
                scrollEnabled={false}
              />
            )}
          </View>
        </ScrollView>
      )}

      {/* ── Case Detail Modal ── */}
      <Modal
        visible={detailVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setDetailVisible(false)}
      >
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
                  <DetailRow label="Invoice ID" value={selectedCase.invoiceId} />
                  <DetailRow label="Case ID"    value={selectedCase.caseId} />
                  <View style={s.detailRow}>
                    <Text style={s.detailLabel}>Status</Text>
                    <View style={[s.statusBadge, { backgroundColor: statusColor(selectedCase.status) + "20" }]}>
                      <Text style={[s.statusText, { color: statusColor(selectedCase.status) }]}>
                        {selectedCase.status}
                      </Text>
                    </View>
                  </View>

                  <SectionTitle title="Assignment Status" />
                  <HDivider />
                  <DetailRow label="Assigned To" value={selectedCase.assignedTo} valueColor={colors.primary} />
                  <DetailRow label="FDH ID"      value={selectedCase.fdhId} />

                  <SectionTitle title="Patient Details" />
                  <HDivider />
                  <DetailRow label="Patient Name" value={selectedCase.patientName} />

                  <SectionTitle title="Case Details" />
                  <HDivider />
                  <DetailRow label="Case Type" value={selectedCase.caseType} />

                  <SectionTitle title="Financial Details" />
                  <HDivider />
                  <DetailRow label="Diagnosis"        value={selectedCase.diagnosis} />
                  <DetailRow label="Treatment Type"   value={selectedCase.treatmentType} />
                  <DetailRow label="Estimated Amount" value={selectedCase.estimatedAmount} valueColor={colors.primary} />
                  <DetailRow label="Requested Amount" value={selectedCase.requestedAmount} valueColor={colors.primary} />
                  <DetailRow
                    label="Approved Amount"
                    value={selectedCase.approvedAmount}
                    valueColor={selectedCase.approvedAmount === "N/A" ? "#22C55E" : colors.primary}
                  />

                  <SectionTitle title="Timeline" />
                  <HDivider />
                  <DetailRow label="Created Date" value={selectedCase.createdDate} />

                  <TouchableOpacity
                    style={[s.unassignBtn, unassigning && { opacity: 0.6 }]}
                    onPress={handleUnassign}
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

function makeStyles(colors: Colors) {
  return StyleSheet.create({
    container:   { flex: 1, backgroundColor: colors.background },
    topBar: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16, paddingVertical: 14,
      backgroundColor: colors.topBar,
      borderBottomWidth: 1, borderBottomColor: colors.border, gap: 12,
    },
    backBtn: {
      width: 36, height: 36, borderRadius: 8,
      backgroundColor: colors.primaryLight,
      alignItems: "center", justifyContent: "center",
    },
    refreshBtn: {
      width: 36, height: 36, borderRadius: 8,
      backgroundColor: colors.primaryLight,
      alignItems: "center", justifyContent: "center",
    },
    topBarTitle:   { flex: 1, fontSize: 16, fontWeight: "700", color: colors.text },
    tabRow:        { flexDirection: "row", paddingHorizontal: 16, paddingTop: 12, gap: 10 },
    tab:           { paddingHorizontal: 20, paddingVertical: 8, borderRadius: 6, backgroundColor: colors.primaryLight },
    activeTab:     { backgroundColor: colors.primary },
    tabText:       { fontSize: 13, fontWeight: "600", color: colors.primary },
    activeTabText: { color: "#fff" },
    searchRow:     { paddingHorizontal: 16, paddingVertical: 10 },
    searchBox: {
      flexDirection: "row", alignItems: "center",
      backgroundColor: colors.searchBg, borderRadius: 8,
      paddingHorizontal: 12, paddingVertical: 8,
      borderWidth: 1, borderColor: colors.border, gap: 8,
    },
    searchInput: { flex: 1, fontSize: 13, color: colors.inputText },
    loadingBox:  { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 60 },
    loadingText: { marginTop: 12, fontSize: 14, color: colors.textMuted },
    tableHeader: {
      flexDirection: "row", backgroundColor: colors.surfaceSecondary,
      borderBottomWidth: 2, borderBottomColor: colors.border,
      paddingVertical: 10, paddingHorizontal: 8,
    },
    headerCell: { fontSize: 10, fontWeight: "700", color: colors.textMuted, textTransform: "uppercase" },
    tableRow: {
      flexDirection: "row", borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderLight,
      paddingVertical: 12, paddingHorizontal: 8, backgroundColor: colors.surface,
    },
    cell:     { fontSize: 12, color: colors.text, paddingRight: 8 },
    cellWide: { width: 140 },
    cellMed:  { width: 110 },
    cellSm:   { width: 70 },
    statusBadge: { borderRadius: 4, paddingHorizontal: 8, paddingVertical: 3, alignSelf: "flex-start" },
    statusText:  { fontSize: 10, fontWeight: "700" },
    emptyState:   { alignItems: "center", paddingVertical: 60, paddingHorizontal: 40, minWidth: 400 },
    emptyText:    { fontSize: 15, fontWeight: "600", color: colors.textMuted, marginTop: 12 },
    emptySubText: { fontSize: 12, color: colors.placeholder, marginTop: 4, textAlign: "center" },

    // ── Detail Modal ────────────────────────────────────────────────────
    modalOverlay:  { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
    modalCard: {
      borderTopLeftRadius: 24, borderTopRightRadius: 24,
      padding: 20, maxHeight: "90%",
    },
    modalHandle: {
      width: 40, height: 4, borderRadius: 2,
      alignSelf: "center", marginBottom: 16,
    },
    modalCloseBtn: { alignSelf: "flex-end", marginBottom: 4 },
    sectionTitle: {
      fontSize: 14, fontWeight: "800",
      color: colors.text, marginTop: 18, marginBottom: 6,
    },
    hdivider:    { height: StyleSheet.hairlineWidth, marginBottom: 8 },
    detailRow: {
      flexDirection: "row", justifyContent: "space-between",
      alignItems: "center", paddingVertical: 7,
    },
    detailLabel: { fontSize: 13, color: colors.textMuted ?? colors.textSecondary, flex: 1 },
    detailValue: { fontSize: 13, fontWeight: "600", color: colors.text, flex: 1, textAlign: "right" },
    unassignBtn: {
      backgroundColor: "#EF4444", borderRadius: 10,
      paddingVertical: 14, alignItems: "center",
      marginTop: 24, marginBottom: 8,
    },
    unassignBtnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  });
}