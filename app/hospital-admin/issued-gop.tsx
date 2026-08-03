// app/system-admin/issued-gops.tsx
import Ionicons from "react-native-vector-icons/Ionicons";

import AsyncStorage from "@react-native-async-storage/async-storage";

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useLang } from "../../context/LangContext";
import type { RootStackParamList } from "../../navigation/types";

const API_BASE = "http://68.178.167.169/fdh";
const API_VER  = "1";

// ── Types ─────────────────────────────────────────────────────────────────
interface GopListItem {
  gopId: string;
  gopNo: string;
  caseId: string;
  caseType: string;
  status: string;
  patientName: string;
  patientFhirId?: string;
  employeeName?: string;
  employeeFhirId?: string;
  relation?: string;
  corporateName?: string;
  companyName?: string;
  folioNo?: string;
  policyNo?: string;
  requestedAmount: number;
  approvedAmount?: number;
  utilizedAmount?: number;
  remainingAmount?: number;
  requestedOn?: string;
  approvedOn?: string;
  validityDays?: number;
  expiresOn?: string;
  corporateOrgFhirId?: number;
  hospitalOrgFhirId?: number;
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
      if (json?.errors && typeof json.errors === "object") {
        const msgs = Object.values(json.errors).flat().join(", ");
        if (msgs) return msgs;
      }
      return json?.message ?? json?.Message ?? json?.error ?? json?.title ?? JSON.stringify(json);
    } catch { return text || `HTTP ${res.status}`; }
  } catch { return `HTTP ${res.status}`; }
};
const fmtDate = (d?: string) => {
  if (!d) return "-";
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return "-";
  return `${String(dt.getDate()).padStart(2, "0")}/${String(dt.getMonth() + 1).padStart(2, "0")}/${dt.getFullYear()}`;
};
const fmtMoney = (n?: number) => (n === undefined || n === null ? "0.00" : n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

const statusColor = (status: string) => {
  const s = (status ?? "").toLowerCase();
  if (s.includes("issued")) return { bg: "#DCFCE7", fg: "#16A34A" };
  if (s.includes("settl")) return { bg: "#DBEAFE", fg: "#2563EB" };
  if (s.includes("ready")) return { bg: "#FEF9C3", fg: "#CA8A04" };
  if (s.includes("reject") || s.includes("revok")) return { bg: "#FEE2E2", fg: "#DC2626" };
  return { bg: "#E5E7EB", fg: "#374151" };
};

// normalize the loose backend shape into GopListItem
const normalizeGop = (x: any): GopListItem => ({
  gopId: String(x.gopId ?? x.gop_id ?? x.id ?? ""),
  gopNo: x.gopNo ?? x.gop_no ?? x.gopNumber ?? "-",
  caseId: String(x.caseId ?? x.case_id ?? ""),
  caseType: x.caseType ?? x.case_type ?? "-",
  status: x.status ?? x.gopStatus ?? "-",
  patientName: x.patientName ?? x.patient_name ?? "-",
  patientFhirId: x.patientFhirId ?? x.patient_fhir_id,
  employeeName: x.employeeName ?? x.employee_name,
  employeeFhirId: x.employeeFhirId ?? x.employee_fhir_id,
  relation: x.relation ?? "Self",
  corporateName: x.corporateName ?? x.corporate_name,
  companyName: x.companyName ?? x.company_name,
  folioNo: x.folioNo ?? x.folio_no,
  policyNo: x.policyNo ?? x.policy_no,
  requestedAmount: Number(x.requestedAmount ?? x.requested_amount ?? 0),
  approvedAmount: x.approvedAmount ?? x.approved_amount,
  utilizedAmount: x.utilizedAmount ?? x.utilized_amount,
  remainingAmount: x.remainingAmount ?? x.remaining_amount,
  requestedOn: x.requestedOn ?? x.requested_on ?? x.requestedDate,
  approvedOn: x.approvedOn ?? x.approved_on ?? x.approvedDate,
  validityDays: x.validityDays ?? x.validity_days,
  expiresOn: x.expiresOn ?? x.expires_on ?? x.expiryDate,
  corporateOrgFhirId: x.corporateOrgFhirId,
  hospitalOrgFhirId: x.hospitalOrgFhirId,
});

// ── Detail popup ────────────────────────────────────────────────────────
interface DetailPopupProps {
  gop: GopListItem;
  onClose: () => void;
  onDownload: (gop: GopListItem) => void;
  onRenew: (gop: GopListItem) => void;
  onSuspend: (gop: GopListItem) => void;
  busy: string | null;
  colors: any;
  isDark: boolean;
  s: any;
}
const DetailPopup = ({ gop, onClose, onDownload, onRenew, onSuspend, busy, colors, isDark, s }: DetailPopupProps) => {
  const sc = statusColor(gop.status);
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={s.modalOverlay}>
        <View style={s.modalCard}>
          <View style={s.modalHeader}>
            <Text style={s.modalHeaderTxt} numberOfLines={1}>GOP · {gop.gopNo}</Text>
            <TouchableOpacity onPress={onClose} style={s.modalCloseBtn}>
              <Ionicons name="close" size={16} color="#fff" />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 480 }} showsVerticalScrollIndicator={false}>
            <View style={s.modalSection}>
              <Text style={s.modalSectionTitle}>GOP Details</Text>
              <View style={s.modalRow}><Text style={s.modalLabel}>GOP No</Text><Text style={s.modalValue}>{gop.gopNo}</Text></View>
              <View style={s.modalRow}><Text style={s.modalLabel}>Case ID</Text><Text style={s.modalValue} numberOfLines={1}>{gop.caseId}</Text></View>
              <View style={s.modalRow}><Text style={s.modalLabel}>Case Type</Text><Text style={s.modalValue}>{gop.caseType}</Text></View>
            </View>

            <View style={s.modalSection}>
              <Text style={s.modalSectionTitle}>Patient & Employee</Text>
              <View style={s.modalRow}><Text style={s.modalLabel}>Patient Name</Text><Text style={s.modalValue}>{gop.patientName}</Text></View>
              {!!gop.patientFhirId && <View style={s.modalRow}><Text style={s.modalLabel}>Patient FDH ID</Text><Text style={s.modalValue}>{gop.patientFhirId}</Text></View>}
              {!!gop.employeeName && <View style={s.modalRow}><Text style={s.modalLabel}>Employee Name</Text><Text style={s.modalValue}>{gop.employeeName}</Text></View>}
              {!!gop.employeeFhirId && <View style={s.modalRow}><Text style={s.modalLabel}>Employee FDH ID</Text><Text style={s.modalValue}>{gop.employeeFhirId}</Text></View>}
              <View style={s.modalRow}><Text style={s.modalLabel}>Relation</Text><Text style={s.modalValue}>{gop.relation ?? "Self"}</Text></View>
            </View>

            <View style={s.modalSection}>
              <Text style={s.modalSectionTitle}>Amount Details</Text>
              <View style={s.modalRow}><Text style={s.modalLabel}>Requested</Text><Text style={s.modalValue}>{fmtMoney(gop.requestedAmount)}</Text></View>
              <View style={s.modalRow}><Text style={s.modalLabel}>Approved</Text><Text style={[s.modalValue, { color: "#16A34A" }]}>{fmtMoney(gop.approvedAmount)}</Text></View>
              <View style={s.modalRow}><Text style={s.modalLabel}>Utilized</Text><Text style={s.modalValue}>{fmtMoney(gop.utilizedAmount)}</Text></View>
              <View style={s.modalRow}><Text style={s.modalLabel}>Remaining</Text><Text style={[s.modalValue, { color: "#16A34A" }]}>{fmtMoney(gop.remainingAmount)}</Text></View>
            </View>

            <View style={s.modalSection}>
              <Text style={s.modalSectionTitle}>Dates & Status</Text>
              <View style={s.modalRow}><Text style={s.modalLabel}>Requested On</Text><Text style={s.modalValue}>{fmtDate(gop.requestedOn)}</Text></View>
              <View style={s.modalRow}><Text style={s.modalLabel}>Approved On</Text><Text style={s.modalValue}>{fmtDate(gop.approvedOn)}</Text></View>
              <View style={s.modalRow}><Text style={s.modalLabel}>Validity Days</Text><Text style={s.modalValue}>{gop.validityDays ?? "-"}</Text></View>
              <View style={s.modalRow}><Text style={s.modalLabel}>Expires On</Text><Text style={s.modalValue}>{fmtDate(gop.expiresOn)}</Text></View>
              <View style={s.modalRow}>
                <Text style={s.modalLabel}>Status</Text>
                <View style={[s.statusPill, { backgroundColor: sc.bg }]}>
                  <Text style={[s.statusPillTxt, { color: sc.fg }]}>{gop.status}</Text>
                </View>
              </View>
            </View>

            <View style={s.modalSection}>
              <Text style={s.modalSectionTitle}>Corporate & Company</Text>
              <View style={s.modalRow}><Text style={s.modalLabel}>Corporate</Text><Text style={s.modalValue}>{gop.corporateName ?? "-"}</Text></View>
              <View style={s.modalRow}><Text style={s.modalLabel}>Company</Text><Text style={s.modalValue}>{gop.companyName ?? "-"}</Text></View>
              {!!gop.corporateOrgFhirId && <View style={s.modalRow}><Text style={s.modalLabel}>Corporate FHIR ID</Text><Text style={s.modalValue}>{gop.corporateOrgFhirId}</Text></View>}
              {!!gop.patientFhirId && <View style={s.modalRow}><Text style={s.modalLabel}>Patient FHIR ID</Text><Text style={s.modalValue}>{gop.patientFhirId}</Text></View>}
            </View>

            <TouchableOpacity
              style={[s.modalActionBtn, { backgroundColor: colors.primary }]}
              disabled={busy === "download"}
              onPress={() => onDownload(gop)}
            >
              {busy === "download" ? <ActivityIndicator color="#fff" size="small" /> : (
                <>
                  <Ionicons name="download-outline" size={15} color="#fff" />
                  <Text style={s.modalActionTxt}>Download GOP</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.modalActionBtnOutline, { borderColor: colors.primary }]}
              disabled={busy === "renew"}
              onPress={() => onRenew(gop)}
            >
              {busy === "renew" ? <ActivityIndicator color={colors.primary} size="small" /> : (
                <Text style={[s.modalActionOutlineTxt, { color: colors.primary }]}>Renew GOP</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[s.modalActionBtnOutline, { borderColor: "#DC2626", marginBottom: 16 }]}
              disabled={busy === "suspend"}
              onPress={() => onSuspend(gop)}
            >
              {busy === "suspend" ? <ActivityIndicator color="#DC2626" size="small" /> : (
                <Text style={[s.modalActionOutlineTxt, { color: "#DC2626" }]}>Suspend GOP</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

// ── Screen ────────────────────────────────────────────────────────────────
export default function IssuedGopsScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";
  const s = styles(colors, isDark);

  const [gops, setGops] = useState<GopListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<GopListItem | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);

  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Fetch issued GOPs: GET /InsuranceCase/gops ──────────────────────────
  const fetchGops = useCallback(async (gopSearch?: string) => {
    try {
      setLoading(true); setError(null);
      const hospitalOrgFhirId = await AsyncStorage.getItem("fdh_org_fhir_id");
      const params = new URLSearchParams();
      if (hospitalOrgFhirId) params.set("hospitalOrgFhirId", hospitalOrgFhirId);
      if (gopSearch && gopSearch.trim()) params.set("gopSearch", gopSearch.trim());
      params.set("page", "1");
      params.set("pageSize", "100");

      const res = await fetch(
        `${API_BASE}/api/v${API_VER}/InsuranceCase/gops?${params.toString()}`,
        { headers: await authHeaders() }
      );
      if (!res.ok) throw new Error(`Server error ${res.status}: ${await readErrorBody(res)}`);
      const json = await res.json();
      const rawItems: any[] =
        Array.isArray(json?.items) ? json.items :
        Array.isArray(json?.data)  ? json.data  :
        Array.isArray(json)        ? json       : [];

      setGops(rawItems.map(normalizeGop).filter(g => g.gopId || g.gopNo !== "-"));
    } catch (e: any) {
      setError(e?.message ?? "Failed to load issued GOPs");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchGops(); }, [fetchGops]);

  // debounce server-side gopSearch, but also filter client-side for instant feel
  const onChangeSearch = (q: string) => {
    setSearch(q);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => fetchGops(q), 400);
  };

  const filtered = gops.filter(g => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      g.gopNo.toLowerCase().includes(q) ||
      g.patientName.toLowerCase().includes(q) ||
      (g.employeeName ?? "").toLowerCase().includes(q)
    );
  });

  // ── Download GOP: POST /InsuranceCase/{caseId}/gop/cover-letter ────────
  const handleDownload = async (gop: GopListItem) => {
    try {
      setActionBusy("download");
      const res = await fetch(
        `${API_BASE}/api/v${API_VER}/InsuranceCase/${gop.caseId}/gop/cover-letter`,
        {
          method: "POST",
          headers: await authHeaders(),
          body: JSON.stringify({ gopId: gop.gopId }),
        }
      );
      if (!res.ok) throw new Error(`Download failed: ${await readErrorBody(res)}`);
      Alert.alert("Success", "GOP cover letter generated.");
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Could not download GOP");
    } finally {
      setActionBusy(null);
    }
  };

  // ── Renew GOP: POST /InsuranceCase/{caseId}/gop/ReRequest ──────────────
  const handleRenew = (gop: GopListItem) => {
    Alert.alert("Renew GOP", `Re-request GOP ${gop.gopNo}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Renew", onPress: async () => {
          try {
            setActionBusy("renew");
            const res = await fetch(
              `${API_BASE}/api/v${API_VER}/InsuranceCase/${gop.caseId}/gop/ReRequest`,
              {
                method: "POST",
                headers: await authHeaders(),
                body: JSON.stringify({ reason: "Renewal requested from Issued GOPs screen" }),
              }
            );
            if (!res.ok) throw new Error(`Renew failed: ${await readErrorBody(res)}`);
            Alert.alert("Success", "GOP renewal requested.");
            setSelected(null);
            fetchGops(search);
          } catch (e: any) {
            Alert.alert("Error", e?.message ?? "Could not renew GOP");
          } finally {
            setActionBusy(null);
          }
        },
      },
    ]);
  };

  // ── Suspend GOP: POST /InsuranceCase/{caseId}/gop/revoke ───────────────
  const handleSuspend = (gop: GopListItem) => {
    Alert.alert("Suspend GOP", `Suspend/revoke GOP ${gop.gopNo}? This cannot be undone.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Suspend", style: "destructive", onPress: async () => {
          try {
            setActionBusy("suspend");
            const res = await fetch(
              `${API_BASE}/api/v${API_VER}/InsuranceCase/${gop.caseId}/gop/revoke`,
              {
                method: "POST",
                headers: await authHeaders(),
                body: JSON.stringify({ reason: "Suspended from Issued GOPs screen", gopId: gop.gopId }),
              }
            );
            if (!res.ok) throw new Error(`Suspend failed: ${await readErrorBody(res)}`);
            Alert.alert("Success", "GOP suspended.");
            setSelected(null);
            fetchGops(search);
          } catch (e: any) {
            Alert.alert("Error", e?.message ?? "Could not suspend GOP");
          } finally {
            setActionBusy(null);
          }
        },
      },
    ]);
  };

  // ── Card renderer ────────────────────────────────────────────────────────
  const renderGop = ({ item: gop, index }: { item: GopListItem; index: number }) => {
    const sc = statusColor(gop.status);
    return (
      <TouchableOpacity
        style={[s.card, index > 0 && { marginTop: 10 }]}
        activeOpacity={0.7}
        onPress={() => setSelected(gop)}
      >
        <View style={s.cardTopRow}>
          <Text style={s.gopNo} numberOfLines={1}>{gop.gopNo}</Text>
          <View style={[s.statusPill, { backgroundColor: sc.bg }]}>
            <Text style={[s.statusPillTxt, { color: sc.fg }]}>{gop.status}</Text>
          </View>
        </View>

        <Text style={s.patientName} numberOfLines={1}>{gop.patientName}</Text>
        {!!gop.employeeName && <Text style={s.subTxt} numberOfLines={1}>Employee: {gop.employeeName}</Text>}

        <View style={s.cardMetaRow}>
          <View style={s.metaChip}>
            <Ionicons name="pricetag-outline" size={11} color={isDark ? "#94A3B8" : "#6B7280"} />
            <Text style={s.metaChipTxt}>{gop.caseType}</Text>
          </View>
          {!!gop.corporateName && (
            <View style={s.metaChip}>
              <Ionicons name="business-outline" size={11} color={isDark ? "#94A3B8" : "#6B7280"} />
              <Text style={s.metaChipTxt} numberOfLines={1}>{gop.corporateName}</Text>
            </View>
          )}
        </View>

        <View style={s.cardBottomRow}>
          <Text style={s.amountLabel}>Requested</Text>
          <Text style={s.amountValue}>{fmtMoney(gop.requestedAmount)}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safeArea}>

        {/* Header — matches doctors.tsx */}
        <View style={s.header}>
          <TouchableOpacity style={s.backBox} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={18} color={colors.primary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>Issued GOPs</Text>
            <Text style={s.headerSub}>An overview of GOPs issued by your hospital</Text>
          </View>
        </View>

        {/* Toolbar — search + count */}
        <View style={s.toolbarRow}>
          <View style={s.searchWrap}>
            <Ionicons name="search-outline" size={15} color={isDark ? "#64748B" : "#9CA3AF"} />
            <TextInput
              style={s.searchInput}
              placeholder="Search by GOP ID, patient or employee…"
              placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
              value={search}
              onChangeText={onChangeSearch}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => onChangeSearch("")}>
                <Ionicons name="close-circle" size={15} color={isDark ? "#64748B" : "#9CA3AF"} />
              </TouchableOpacity>
            )}
          </View>
          <View style={[s.countPill, { backgroundColor: colors.primary }]}>
            <Text style={s.countPillTxt}>{filtered.length} GOPs</Text>
          </View>
        </View>

        {/* List */}
        {loading ? (
          <View style={s.centerState}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={s.centerText}>Loading…</Text>
          </View>
        ) : error ? (
          <View style={s.centerState}>
            <Ionicons name="cloud-offline-outline" size={40} color="#EF4444" />
            <Text style={[s.centerText, { color: "#EF4444" }]}>{error}</Text>
            <TouchableOpacity style={[s.retryBtn, { backgroundColor: colors.primary }]} onPress={() => fetchGops(search)}>
              <Text style={s.retryTxt}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={g => g.gopId || g.gopNo}
            renderItem={renderGop}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.listContent}
            ListEmptyComponent={
              <View style={s.centerState}>
                <Ionicons name="document-text-outline" size={40} color={isDark ? "#334155" : "#CBD5E1"} />
                <Text style={s.centerText}>No GOPs found</Text>
              </View>
            }
          />
        )}

        {selected && (
          <DetailPopup
            gop={selected}
            onClose={() => setSelected(null)}
            onDownload={handleDownload}
            onRenew={handleRenew}
            onSuspend={handleSuspend}
            busy={actionBusy}
            colors={colors}
            isDark={isDark}
            s={s}
          />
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

    // Header — identical pattern to doctors.tsx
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

    // Toolbar
    toolbarRow: {
      flexDirection: "row", alignItems: "center", gap: 8,
      paddingHorizontal: 12, paddingVertical: 10,
      backgroundColor: SURFACE, borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    searchWrap: {
      flex: 1, flexDirection: "row", alignItems: "center", gap: 8,
      paddingHorizontal: 12, paddingVertical: 9,
      backgroundColor: INPUT_BG, borderRadius: 8, borderWidth: 1, borderColor: BORDER,
    },
    searchInput: { flex: 1, fontSize: 13, color: TEXT, padding: 0 },
    countPill: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, flexShrink: 0 },
    countPillTxt: { color: "#fff", fontSize: 12, fontWeight: "700" },

    // List
    listContent: { paddingHorizontal: 12, paddingBottom: 20, paddingTop: 8 },

    // Card
    card: {
      backgroundColor: SURFACE, borderRadius: 12,
      borderWidth: 1, borderColor: BORDER, padding: 14,
    },
    cardTopRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    gopNo: { fontSize: 14, fontWeight: "700", color: TEXT, flex: 1 },
    patientName: { fontSize: 15, fontWeight: "700", color: TEXT, marginTop: 8 },
    subTxt: { fontSize: 12, color: MUTED, marginTop: 2 },

    cardMetaRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
    metaChip: {
      flexDirection: "row", alignItems: "center", gap: 4,
      backgroundColor: INPUT_BG, borderRadius: 12,
      paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1, borderColor: BORDER,
    },
    metaChipTxt: { fontSize: 11, color: MUTED, maxWidth: 160 },

    cardBottomRow: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: BORDER,
    },
    amountLabel: { fontSize: 12, color: MUTED },
    amountValue: { fontSize: 15, fontWeight: "700", color: PRIMARY },

    statusPill: { borderRadius: 12, paddingHorizontal: 9, paddingVertical: 4 },
    statusPillTxt: { fontSize: 10, fontWeight: "700" },

    // Empty / error states
    centerState: { alignItems: "center", justifyContent: "center", gap: 8, padding: 40, minHeight: 180 },
    centerText: { fontSize: 13, color: MUTED },
    retryBtn: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 8, marginTop: 4 },
    retryTxt: { color: "#fff", fontWeight: "600", fontSize: 13 },

    // Modal / popup
    modalOverlay: {
      flex: 1, backgroundColor: "rgba(0,0,0,0.5)",
      alignItems: "center", justifyContent: "center", padding: 20,
    },
    modalCard: {
      width: "100%", maxWidth: 380, backgroundColor: SURFACE,
      borderRadius: 14, overflow: "hidden",
    },
    modalHeader: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      backgroundColor: PRIMARY, paddingHorizontal: 16, paddingVertical: 14,
    },
    modalHeaderTxt: { color: "#fff", fontSize: 15, fontWeight: "700", flex: 1, marginRight: 10 },
    modalCloseBtn: {
      width: 26, height: 26, borderRadius: 6,
      backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center",
    },
    modalSection: {
      backgroundColor: INPUT_BG, borderRadius: 10, borderWidth: 1, borderColor: BORDER,
      padding: 12, marginHorizontal: 16, marginTop: 14,
    },
    modalSectionTitle: { fontSize: 12, fontWeight: "700", color: TEXT, marginBottom: 8 },
    modalRow: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingVertical: 4,
    },
    modalLabel: { fontSize: 12, color: MUTED },
    modalValue: { fontSize: 12, fontWeight: "600", color: TEXT, maxWidth: "60%", textAlign: "right" },

    modalActionBtn: {
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
      borderRadius: 10, paddingVertical: 12, marginHorizontal: 16, marginTop: 16,
    },
    modalActionTxt: { color: "#fff", fontSize: 13, fontWeight: "700" },
    modalActionBtnOutline: {
      alignItems: "center", justifyContent: "center",
      borderRadius: 10, paddingVertical: 12, marginHorizontal: 16, marginTop: 10,
      borderWidth: 1.5,
    },
    modalActionOutlineTxt: { fontSize: 13, fontWeight: "700" },
  });
}