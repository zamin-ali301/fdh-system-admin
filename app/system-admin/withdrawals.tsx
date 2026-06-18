// app/system-admin/withdrawals.tsx
import Ionicons from "react-native-vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Alert, Dimensions, FlatList, Modal,
  ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useLang } from "../../context/LangContext";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";

const API_BASE = "http://68.178.167.169/fdh";
const API_VER  = "1";
const { width: SW } = Dimensions.get("window");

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
const readErr = async (res: Response) => {
  try {
    const text = await res.text();
    try {
      const j = JSON.parse(text);
      if (j?.errors) return Object.values(j.errors).flat().join(", ");
      return j?.message ?? j?.Message ?? j?.error ?? j?.title ?? JSON.stringify(j);
    } catch { return text || `HTTP ${res.status}`; }
  } catch { return `HTTP ${res.status}`; }
};

// ── List extraction helpers ────────────────────────────────────────────────────
const extractList = (json: any): any[] => {
  if (Array.isArray(json?.data?.items))   return json.data.items;
  if (Array.isArray(json?.data?.withdrawals)) return json.data.withdrawals;
  if (Array.isArray(json?.data?.requests))    return json.data.requests;
  if (Array.isArray(json?.data?.records))     return json.data.records;
  if (Array.isArray(json?.data?.data))        return json.data.data;
  if (Array.isArray(json?.data))          return json.data;
  if (Array.isArray(json?.items))         return json.items;
  if (Array.isArray(json?.withdrawals))   return json.withdrawals;
  if (Array.isArray(json?.requests))      return json.requests;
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
type WStatus = "APPROVED" | "PENDING" | "REJECTED";

interface Withdrawal {
  id:          string;
  refId:       string;
  org:         string;
  amount:      string;
  amountRaw:   number;
  method:      string;
  status:      WStatus;
  date:        string;
  payee:       string;
  bankName:    string;
  chequeNo:    string;
  issueDate:   string;
  lastUploaded:string;
  raw:         any;
}

const STATUS_COLORS: Record<WStatus, string> = {
  APPROVED: "#16A34A",
  PENDING:  "#D97706",
  REJECTED: "#DC2626",
};
const STATUS_BG: Record<WStatus, string> = {
  APPROVED: "#F0FDF4",
  PENDING:  "#FFFBEB",
  REJECTED: "#FEF2F2",
};

const STATUS_OPTIONS = ["All Statuses", "APPROVED", "PENDING", "REJECTED"];
const METHOD_OPTIONS = ["All Methods", "CHEQUE", "IBFT", "Online Transfer", "courier"];
const PER_PAGE_OPTIONS = [10, 20, 50];

type NavProp = NativeStackNavigationProp<RootStackParamList>;

// ── Map raw API → Withdrawal ──────────────────────────────────────────────────
const normalizeStatus = (s: string): WStatus => {
  const u = (s ?? "").toUpperCase();
  if (u.includes("APPROV")) return "APPROVED";
  if (u.includes("REJECT")) return "REJECTED";
  return "PENDING";
};

const formatAmount = (raw: any): { display: string; num: number } => {
  const n = parseFloat(String(raw ?? 0).replace(/[^0-9.]/g, "")) || 0;
  return { display: `Rs. ${n.toLocaleString()}`, num: n };
};

const mapWithdrawal = (u: any): Withdrawal => {
  const amt = formatAmount(
    u.amount ?? u.Amount ?? u.withdrawalAmount ?? u.WithdrawalAmount ??
    u.requestedAmount ?? u.RequestedAmount ?? 0
  );
  const rawStatus = u.status ?? u.Status ?? u.withdrawalStatus ?? u.WithdrawalStatus ?? "PENDING";
  const org =
    u.organizationName ?? u.OrgName ?? u.payeeName ?? u.PayeeName ??
    u.hospitalName    ?? u.HospitalName ?? u.org ?? u.Org ??
    u.bankName ?? u.BankName ?? "—";

  return {
    id:          String(u.id ?? u.Id ?? u.withdrawalId ?? u.WithdrawalId ?? Math.random()),
    refId:       u.referenceId ?? u.ReferenceId ?? u.refId ?? u.RefId ?? u.ref ?? u.Ref ?? `REF-${u.id ?? ""}`,
    org,
    amount:      amt.display,
    amountRaw:   amt.num,
    method:      u.method ?? u.Method ?? u.paymentMethod ?? u.PaymentMethod ?? u.withdrawalMethod ?? "—",
    status:      normalizeStatus(rawStatus),
    date:        u.createdAt ?? u.CreatedAt ?? u.requestDate ?? u.RequestDate ?? u.date ?? u.Date ?? "—",
    payee:       org,
    bankName:    u.bankName ?? u.BankName ?? u.issuingBank ?? u.IssuingBank ?? "—",
    chequeNo:    u.chequeNumber ?? u.ChequeNumber ?? u.chequeNo ?? u.ChequeNo ?? "—",
    issueDate:   u.issueDate ?? u.IssueDate ?? u.chequeDate ?? u.ChequeDate ?? "—",
    lastUploaded:u.lastUploaded ?? u.LastUploaded ?? u.updatedAt ?? u.UpdatedAt ?? "—",
    raw:         u,
  };
};

// ── Component ─────────────────────────────────────────────────────────────────
export default function WithdrawalsScreen() {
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
  const [allData,       setAllData]       = useState<Withdrawal[]>([]);
  const [records,       setRecords]       = useState<Withdrawal[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState<string | null>(null);
  const [totalCount,    setTotalCount]    = useState(0);
  const [page,          setPage]          = useState(1);
  const [perPage,       setPerPage]       = useState(20);
  const [showPPicker,   setShowPPicker]   = useState(false);
  const [clientPaging,  setClientPaging]  = useState(false);
  const allRef = useRef<Withdrawal[]>([]);

  // ── Filters ───────────────────────────────────────────────────────────────
  const [searchQuery,      setSearchQuery]      = useState("");
  const [statusFilter,     setStatusFilter]     = useState("All Statuses");
  const [methodFilter,     setMethodFilter]     = useState("All Methods");
  const [showStatusPicker, setShowStatusPicker] = useState(false);
  const [showMethodPicker, setShowMethodPicker] = useState(false);
  const [syncLoading,      setSyncLoading]      = useState(false);

  // ── Detail / console view ─────────────────────────────────────────────────
  const [selected,       setSelected]       = useState<Withdrawal | null>(null);
  const [consoleOpen,    setConsoleOpen]    = useState(false);
  const [actionLoading,  setActionLoading]  = useState(false);

  const listRef = useRef<FlatList>(null);
  const s = styles(colors, isDark);

  // ── Fetch withdrawals ─────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    try {
      setLoading(true); setError(null);
      const appId = await getApplicationId();
      const hdrs  = await authHeaders();

      const endpoints = [
        { method: "GET",  url: `${API_BASE}/api/v${API_VER}/SystemAdmin/withdrawal-requests?applicationId=${appId}&page=${page}&pageSize=${perPage}` },
        { method: "GET",  url: `${API_BASE}/api/v${API_VER}/SystemAdmin/withdrawals?applicationId=${appId}&page=${page}&pageSize=${perPage}` },
        { method: "POST", url: `${API_BASE}/api/v${API_VER}/SystemAdmin/GetWithdrawals`,
          body: JSON.stringify({ page, pageNumber: page, pageSize: perPage, applicationId: Number(appId) }) },
        { method: "GET",  url: `${API_BASE}/api/v${API_VER}/Wallet/withdrawal-requests?applicationId=${appId}&page=${page}&pageSize=${perPage}` },
        { method: "GET",  url: `${API_BASE}/api/v${API_VER}/Wallet/withdrawals?applicationId=${appId}` },
      ];

      let json: any = null;
      for (const ep of endpoints) {
        try {
          const opts: RequestInit = { method: ep.method, headers: hdrs };
          if (ep.body) opts.body = ep.body;
          const res = await fetch(ep.url, opts);
          if (res.ok) { json = await res.json(); break; }
        } catch { /* try next */ }
      }

      if (!json) throw new Error("Could not reach withdrawal API");

      if (__DEV__) console.log("[Withdrawals] raw:", JSON.stringify(json).slice(0, 600));

      const raw    = extractList(json);
      const total  = extractTotal(json, raw.length);
      const mapped = raw.map(mapWithdrawal);

      if (mapped.length > perPage || (total > 0 && mapped.length === total && total > perPage)) {
        setClientPaging(true);
        allRef.current = mapped;
        setAllData(mapped);
        setTotalCount(mapped.length);
        const start = (page - 1) * perPage;
        setRecords(mapped.slice(start, start + perPage));
      } else {
        setClientPaging(false);
        allRef.current = mapped;
        setAllData(mapped);
        setTotalCount(total || mapped.length);
        setRecords(mapped);
      }
    } catch (e: any) {
      setError(e?.message ?? "Failed to load withdrawal requests");
    } finally { setLoading(false); }
  }, [page, perPage]);

  // ── Page change ───────────────────────────────────────────────────────────
  const handlePageChange = useCallback((newPage: number) => {
    setPage(newPage);
    if (clientPaging) {
      const start = (newPage - 1) * perPage;
      setRecords(allRef.current.slice(start, start + perPage));
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    }
  }, [clientPaging, perPage]);

  // ── Effects ───────────────────────────────────────────────────────────────
  useEffect(() => { setPage(1); allRef.current = []; setClientPaging(false); }, [perPage]);
  useEffect(() => { if (clientPaging && allRef.current.length > 0) return; fetchData(); }, [fetchData]);

  // ── Filtered view (client-side search + status + method filter) ───────────
  const filtered = records.filter(w => {
    const q  = searchQuery.trim().toLowerCase();
    const st = statusFilter === "All Statuses" || w.status === statusFilter;
    const mt = methodFilter === "All Methods"  || w.method.toUpperCase() === methodFilter.toUpperCase();
    const sq = !q || (
      w.refId.toLowerCase().includes(q)   ||
      w.org.toLowerCase().includes(q)     ||
      w.method.toLowerCase().includes(q)  ||
      w.amount.toLowerCase().includes(q)  ||
      w.bankName.toLowerCase().includes(q)||
      w.status.toLowerCase().includes(q)
    );
    return st && mt && sq;
  });

  const totalPages = Math.max(1, Math.ceil(totalCount / perPage));

  const pageNums = (cur: number, total: number) => {
    const nums: number[] = [];
    for (let i = Math.max(1, cur - 1); i <= Math.min(total, cur + 1); i++) nums.push(i);
    return nums;
  };

  // ── Approve / Reject actions ──────────────────────────────────────────────
  const handleAction = async (action: "approve" | "reject") => {
    if (!selected) return;
    try {
      setActionLoading(true);
      const hdrs = await authHeaders();
      const appId = await getApplicationId();

      const endpoints = [
        `${API_BASE}/api/v${API_VER}/SystemAdmin/withdrawal-${action}/${selected.id}`,
        `${API_BASE}/api/v${API_VER}/Wallet/withdrawal-${action}/${selected.id}`,
        `${API_BASE}/api/v${API_VER}/SystemAdmin/withdrawals/${selected.id}/${action}`,
      ];

      let ok = false;
      for (const url of endpoints) {
        try {
          const res = await fetch(url, {
            method: "PUT",
            headers: hdrs,
            body: JSON.stringify({ applicationId: Number(appId) }),
          });
          if (res.ok) { ok = true; break; }
        } catch { /* try next */ }
      }

      if (!ok) throw new Error(`Failed to ${action} withdrawal`);

      setConsoleOpen(false);
      setSelected(null);
      allRef.current = [];
      setClientPaging(false);
      fetchData();
    } catch (e: any) {
      Alert.alert("Error", e?.message);
    } finally { setActionLoading(false); }
  };

  // ── Card renderer ─────────────────────────────────────────────────────────
  const renderRow = ({ item: w, index: idx }: { item: Withdrawal; index: number }) => (
    <TouchableOpacity
      style={[s.card, { backgroundColor: SURFACE, borderColor: BORDER }]}
      onPress={() => { setSelected(w); setConsoleOpen(true); }}
      activeOpacity={0.7}
    >
      {/* Top row: index badge + ref ID + status badge */}
      <View style={s.cardTopRow}>
        <View style={[s.cardIndexBadge, { backgroundColor: PRIMARY + "18" }]}>
          <Text style={[s.cardIndexTxt, { color: PRIMARY }]}>{(page - 1) * perPage + idx + 1}</Text>
        </View>
        <Text style={[s.cardRefId, { color: isDark ? "#94A3B8" : "#475569" }]} numberOfLines={1}>
          {w.refId}
        </Text>
        <View style={[s.badge, { backgroundColor: STATUS_BG[w.status] }]}>
          <View style={[s.badgeDot, { backgroundColor: STATUS_COLORS[w.status] }]} />
          <Text style={[s.badgeTxt, { color: STATUS_COLORS[w.status] }]}>{w.status}</Text>
        </View>
      </View>

      {/* Organization + Amount row */}
      <View style={s.cardMidRow}>
        <View style={s.cardOrgBlock}>
          <Ionicons name="business-outline" size={12} color={MUTED} style={{ marginTop: 1 }} />
          <Text style={[s.cardOrgTxt, { color: TEXT }]} numberOfLines={1}>{w.org}</Text>
        </View>
        <Text style={[s.cardAmount, { color: PRIMARY }]}>{w.amount}</Text>
      </View>

      {/* Bottom row: method + date */}
      <View style={[s.cardBottomRow, { borderTopColor: BORDER }]}>
        <View style={[s.cardPill, { backgroundColor: INPUT_BG, borderColor: BORDER }]}>
          <Ionicons name="card-outline" size={11} color={MUTED} />
          <Text style={[s.cardPillTxt, { color: MUTED }]}>{w.method}</Text>
        </View>
        <View style={s.cardDateBlock}>
          <Ionicons name="time-outline" size={11} color={MUTED} />
          <Text style={[s.cardDateTxt, { color: MUTED }]} numberOfLines={1}>{w.date}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  // ── Filter picker modal ───────────────────────────────────────────────────
  const FilterPicker = ({
    visible, options, selected: sel, onSelect, onClose, title,
  }: {
    visible: boolean; options: string[]; selected: string;
    onSelect: (v: string) => void; onClose: () => void; title: string;
  }) => (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={[s.sheet, { backgroundColor: SURFACE }]}>
          <View style={[s.sheetHeader, { borderBottomColor: BORDER }]}>
            <Text style={[s.sheetTitle, { color: TEXT }]}>{title}</Text>
            <TouchableOpacity onPress={onClose} style={[s.closeBtn, { backgroundColor: INPUT_BG }]}>
              <Ionicons name="close" size={16} color={MUTED} />
            </TouchableOpacity>
          </View>
          {options.map(opt => (
            <TouchableOpacity
              key={opt}
              style={[s.sheetOpt, { borderBottomColor: BORDER }, sel === opt && { backgroundColor: PRIMARY + "12" }]}
              onPress={() => { onSelect(opt); onClose(); }}
            >
              <Text style={[s.sheetOptTxt, { color: sel === opt ? PRIMARY : TEXT }]}>{opt}</Text>
              {sel === opt && <Ionicons name="checkmark-circle" size={18} color={PRIMARY} />}
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </Modal>
  );

  // ── Console detail modal ──────────────────────────────────────────────────
  const ConsoleModal = () => {
    if (!selected) return null;
    const statusColor = STATUS_COLORS[selected.status];

    return (
      <Modal visible={consoleOpen} transparent animationType="slide" onRequestClose={() => setConsoleOpen(false)}>
        <View style={s.consoleOverlay}>
          <View style={[s.consoleCard, { backgroundColor: BG }]}>

            {/* ── Top header bar ── */}
            <View style={[s.consoleTopBar, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
              <TouchableOpacity
                style={[s.consoleBackBtn, { backgroundColor: PRIMARY + "18", borderColor: PRIMARY + "40" }]}
                onPress={() => setConsoleOpen(false)}
              >
                <Ionicons name="arrow-back" size={18} color={PRIMARY} />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={[s.consoleTitleMain, { color: TEXT }]}>Withdrawal Requests</Text>
                {selected.lastUploaded !== "—" && (
                  <Text style={[s.consoleSubDate, { color: MUTED }]}>Last Uploaded: {selected.lastUploaded}</Text>
                )}
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
              {/* ── ADMIN CONSOLE banner ── */}
              <View style={[s.consoleBanner, { backgroundColor: "#4F46E5" }]}>
                <Text style={s.consoleBannerTxt}>ADMIN CONSOLE</Text>
                <View style={[s.consoleBannerStatus, {
                  backgroundColor: "#fff",
                  borderColor: statusColor,
                  borderWidth: 1.5,
                }]}>
                  <View style={[s.bannerDot, { backgroundColor: statusColor }]} />
                  <Text style={[s.consoleBannerStatusTxt, { color: statusColor }]}>{selected.status}</Text>
                </View>
              </View>

              {/* ── Main content card ── */}
              <View style={[s.consoleBody, { backgroundColor: SURFACE, borderColor: BORDER }]}>

                {/* Awaiting label */}
                <Text style={[s.awaitingLabel, { color: MUTED }]}>AWAITING APPROVAL</Text>

                {/* Ref ID + Amount header row */}
                <View style={[s.refRow, { borderBottomColor: BORDER }]}>
                  <Text style={[s.refTxt, { color: TEXT }]} numberOfLines={2}>
                    {selected.refId}
                    {"  "}
                    <Text style={{ color: MUTED, fontWeight: "400" }}>| {selected.method.toUpperCase()}</Text>
                  </Text>
                  <Text style={[s.refAmount, { color: PRIMARY }]}>{selected.amount}</Text>
                </View>

                {/* Payee + Method row */}
                <View style={[s.twoColRow, { borderBottomColor: BORDER }]}>
                  <View style={s.twoColCell}>
                    <Text style={[s.fieldLabel, { color: MUTED }]}>PAYEE</Text>
                    <Text style={[s.fieldValue, { color: TEXT }]}>{selected.payee}</Text>
                  </View>
                  <View style={s.twoColCell}>
                    <Text style={[s.fieldLabel, { color: MUTED }]}>METHOD</Text>
                    <Text style={[s.fieldValue, { color: TEXT }]}>{selected.method}</Text>
                  </View>
                </View>

                {/* Bank Verification Data section */}
                <Text style={[s.sectionLabel, { color: TEXT }]}>BANK VERIFICATION DATA</Text>

                {/* Issuing Bank */}
                <View style={s.fieldBlock}>
                  <Text style={[s.fieldLabelSm, { color: MUTED }]}>ISSUING BANK NAME *</Text>
                  <View style={[s.inputBox, { borderColor: BORDER, backgroundColor: INPUT_BG }]}>
                    <Text style={[s.inputTxt, { color: selected.bankName === "—" ? MUTED : TEXT }]}>
                      {selected.bankName === "—" ? "Not provided" : selected.bankName}
                    </Text>
                  </View>
                </View>

                {/* Cheque # + Issue Date */}
                <View style={s.twoInputRow}>
                  <View style={[s.fieldBlock, { flex: 1 }]}>
                    <Text style={[s.fieldLabelSm, { color: MUTED }]}>CHEQUE # *</Text>
                    <View style={[s.inputBox, { borderColor: BORDER, backgroundColor: INPUT_BG }]}>
                      <Text style={[s.inputTxt, { color: selected.chequeNo === "—" ? MUTED : TEXT }]}>
                        {selected.chequeNo === "—" ? "Not provided" : selected.chequeNo}
                      </Text>
                    </View>
                  </View>
                  <View style={[s.fieldBlock, { flex: 1 }]}>
                    <Text style={[s.fieldLabelSm, { color: MUTED }]}>ISSUE DATE *</Text>
                    <View style={[s.inputBox, { borderColor: BORDER, backgroundColor: INPUT_BG }]}>
                      <Text style={[s.inputTxt, { color: selected.issueDate === "—" ? MUTED : TEXT }]}>
                        {selected.issueDate === "—" ? "Not provided" : selected.issueDate}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Evidence Upload (display only) */}
                <View style={s.fieldBlock}>
                  <Text style={[s.fieldLabelSm, { color: MUTED }]}>EVIDENCE UPLOAD (SIMULATED) *</Text>
                  <TouchableOpacity style={[s.uploadBtn, { borderColor: BORDER, backgroundColor: INPUT_BG }]}>
                    <Ionicons name="cloud-upload-outline" size={14} color={MUTED} />
                    <Text style={[s.uploadTxt, { color: MUTED }]}>Choose File</Text>
                    <Text style={[s.uploadNote, { color: MUTED }]}>no file selected</Text>
                  </TouchableOpacity>
                </View>

                {/* ── Action buttons for PENDING ── */}
                {selected.status === "PENDING" && (
                  <View style={s.actionRow}>
                    <TouchableOpacity
                      style={[s.actionBtn, { backgroundColor: "#16A34A", opacity: actionLoading ? 0.7 : 1 }]}
                      onPress={() => handleAction("approve")}
                      disabled={actionLoading}
                    >
                      {actionLoading
                        ? <ActivityIndicator color="#fff" size="small" />
                        : <>
                            <Ionicons name="checkmark-circle-outline" size={16} color="#fff" />
                            <Text style={s.actionBtnTxt}>Approve</Text>
                          </>
                      }
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[s.actionBtn, { backgroundColor: "#DC2626", opacity: actionLoading ? 0.7 : 1 }]}
                      onPress={() => handleAction("reject")}
                      disabled={actionLoading}
                    >
                      {actionLoading
                        ? <ActivityIndicator color="#fff" size="small" />
                        : <>
                            <Ionicons name="close-circle-outline" size={16} color="#fff" />
                            <Text style={s.actionBtnTxt}>Reject</Text>
                          </>
                      }
                    </TouchableOpacity>
                  </View>
                )}

                {/* Status info for non-pending */}
                {selected.status !== "PENDING" && (
                  <View style={[s.statusInfo, {
                    backgroundColor: STATUS_BG[selected.status],
                    borderColor: STATUS_COLORS[selected.status] + "40",
                  }]}>
                    <Ionicons
                      name={selected.status === "APPROVED" ? "checkmark-circle" : "close-circle"}
                      size={20}
                      color={STATUS_COLORS[selected.status]}
                    />
                    <Text style={[s.statusInfoTxt, { color: STATUS_COLORS[selected.status] }]}>
                      This withdrawal has been {selected.status.toLowerCase()}
                    </Text>
                  </View>
                )}
              </View>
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
            <Text style={[s.headerTitle, { color: TEXT }]}>Withdrawal Requests</Text>
            <Text style={[s.headerSub,   { color: MUTED }]}>Review all wallet withdrawal requests</Text>
          </View>
        </View>

        {/* ── Search bar ── */}
        <View style={[s.searchWrap, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
          <View style={[s.searchBar, { backgroundColor: INPUT_BG, borderColor: BORDER }]}>
            <Ionicons name="search-outline" size={16} color={MUTED} />
            <TextInput
              style={[s.searchInput, { color: TEXT }]}
              placeholder="Search by ref ID, organisation, mhethod"
              placeholderTextColor={MUTED}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery("")} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close-circle" size={16} color={MUTED} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* ── Filter row ── */}
        <View style={[s.filterRow, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
          <TouchableOpacity
            style={[s.filterChip, { borderColor: statusFilter !== "All Statuses" ? PRIMARY : BORDER, backgroundColor: INPUT_BG }]}
            onPress={() => setShowStatusPicker(true)}
          >
            {statusFilter !== "All Statuses" && (
              <View style={[s.filterDot, { backgroundColor: STATUS_COLORS[statusFilter as WStatus] ?? PRIMARY }]} />
            )}
            <Text style={[s.filterChipTxt, { color: statusFilter !== "All Statuses" ? PRIMARY : TEXT }]} numberOfLines={1}>
              {statusFilter}
            </Text>
            <Ionicons name="chevron-down" size={13} color={statusFilter !== "All Statuses" ? PRIMARY : MUTED} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.filterChip, { borderColor: methodFilter !== "All Methods" ? PRIMARY : BORDER, backgroundColor: INPUT_BG }]}
            onPress={() => setShowMethodPicker(true)}
          >
            <Text style={[s.filterChipTxt, { color: methodFilter !== "All Methods" ? PRIMARY : TEXT }]} numberOfLines={1}>
              {methodFilter}
            </Text>
            <Ionicons name="chevron-down" size={13} color={methodFilter !== "All Methods" ? PRIMARY : MUTED} />
          </TouchableOpacity>

          {/* Count chip */}
          <View style={[s.countChip, { backgroundColor: PRIMARY + "15" }]}>
            <Text style={[s.countChipTxt, { color: PRIMARY }]}>{filtered.length} results</Text>
          </View>
        </View>

        {/* ── Content ── */}
        {loading ? (
          <View style={s.center}>
            <ActivityIndicator size="large" color={PRIMARY} />
            <Text style={[s.centerTxt, { color: MUTED }]}>Loading withdrawal requests…</Text>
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
            keyExtractor={w => w.id}
            renderItem={renderRow}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.cardList}
            ListEmptyComponent={
              <View style={s.center}>
                <Ionicons name="wallet-outline" size={44} color={isDark ? "#334155" : "#CBD5E1"} />
                <Text style={[s.centerTxt, { color: MUTED }]}>
                  {searchQuery ? `No results for "${searchQuery}"` : "No withdrawal requests found"}
                </Text>
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery("")}>
                    <Text style={{ color: PRIMARY, fontSize: 13, fontWeight: "600", marginTop: 4 }}>
                      Clear search
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            }
            ListFooterComponent={
              totalCount > 0 ? (
                <View style={[s.footer, { backgroundColor: SURFACE, borderTopColor: BORDER }]}>
                  <Text style={[s.footerCount, { color: MUTED }]}>
                    Showing {Math.min((page - 1) * perPage + 1, totalCount)}–{Math.min(page * perPage, totalCount)} of {totalCount} Withdrawal Requests
                  </Text>
                  <View style={s.pageRow}>
                    {/* Per-page */}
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

        {/* Modals */}
        <ConsoleModal />
        <FilterPicker visible={showStatusPicker} options={STATUS_OPTIONS} selected={statusFilter} onSelect={setStatusFilter} onClose={() => setShowStatusPicker(false)} title="Filter by Status" />
        <FilterPicker visible={showMethodPicker} options={METHOD_OPTIONS} selected={methodFilter} onSelect={setMethodFilter} onClose={() => setShowMethodPicker(false)} title="Filter by Method" />

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
function styles(colors: any, isDark: boolean) {
  const PRIMARY = colors.primary ?? "#2563EB";
  const TEXT    = colors.text    ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED   = isDark ? "#64748B" : "#6B7280";
  const SURFACE = isDark ? "#1E293B" : "#FFFFFF";
  const BORDER  = isDark ? "#273449" : "#E5E7EB";
  const INPUT_BG = isDark ? "#0F172A" : "#F8FAFC";
  const BG      = colors.background ?? (isDark ? "#0D1117" : "#F1F5F9");

  return StyleSheet.create({
    safeArea:    { flex: 1 },

    // Header
    header:      { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1 },
    backBox:     { width: 34, height: 34, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    headerTitle: { fontSize: 15, fontWeight: "700" },
    headerSub:   { fontSize: 11, marginTop: 1 },

    // Search bar
    searchWrap:  { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1 },
    searchBar:   { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
    searchInput: { flex: 1, fontSize: 13, padding: 0 },

    // Filter row
    filterRow:   { flexDirection: "row", gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, alignItems: "center" },
    filterChip:  { flexDirection: "row", alignItems: "center", gap: 6, flex: 1, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
    filterDot:   { width: 7, height: 7, borderRadius: 4 },
    filterChipTxt:{ fontSize: 12, fontWeight: "500", flex: 1 },
    countChip:   { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7 },
    countChipTxt:{ fontSize: 11, fontWeight: "700" },

    // ── Card list ──────────────────────────────────────────────────────────
    cardList:    { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 10, gap: 10 },

    card: {
      borderRadius: 12,
      borderWidth: 1,
      paddingHorizontal: 14,
      paddingTop: 12,
      paddingBottom: 0,
      overflow: "hidden",
    },

    // Top row: index + refId + status badge
    cardTopRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginBottom: 10,
    },
    cardIndexBadge: {
      width: 22,
      height: 22,
      borderRadius: 6,
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    },
    cardIndexTxt: { fontSize: 10, fontWeight: "800" },
    cardRefId:    { fontSize: 11, fontWeight: "600", flex: 1 },

    // Mid row: org + amount
    cardMidRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 10,
      gap: 8,
    },
    cardOrgBlock: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 5,
      flex: 1,
    },
    cardOrgTxt:   { fontSize: 13, fontWeight: "700", flex: 1 },
    cardAmount:   { fontSize: 15, fontWeight: "800", flexShrink: 0 },

    // Bottom row: method pill + date
    cardBottomRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderTopWidth: 1,
      paddingVertical: 9,
      marginTop: 2,
      gap: 8,
    },
    cardPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      borderWidth: 1,
      borderRadius: 20,
      paddingHorizontal: 9,
      paddingVertical: 4,
    },
    cardPillTxt:  { fontSize: 11, fontWeight: "600" },
    cardDateBlock: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    cardDateTxt:  { fontSize: 11 },

    // Status badge
    badge:       { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 4, alignSelf: "flex-start" },
    badgeDot:    { width: 5, height: 5, borderRadius: 3 },
    badgeTxt:    { fontSize: 9, fontWeight: "800" },

    // Pagination footer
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

    // States
    center:      { alignItems: "center", justifyContent: "center", gap: 10, padding: 40, minHeight: 220 },
    centerTxt:   { fontSize: 13, textAlign: "center" },
    retryBtn:    { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 8, marginTop: 4 },
    retryTxt:    { color: "#fff", fontWeight: "600", fontSize: 13 },

    // Filter picker sheet
    overlay:     { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.5)" },
    sheet:       { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, paddingBottom: 36 },
    sheetHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14, paddingBottom: 12, borderBottomWidth: 1 },
    sheetTitle:  { fontSize: 15, fontWeight: "800" },
    closeBtn:    { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    sheetOpt:    { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 14, borderBottomWidth: 0.5 },
    sheetOptTxt: { fontSize: 14, fontWeight: "500" },

    // Console modal
    consoleOverlay:   { flex: 1, backgroundColor: "rgba(0,0,0,0.6)" },
    consoleCard:      { flex: 1, marginTop: 40, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: "hidden" },

    // Console top bar
    consoleTopBar:    { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 14, borderBottomWidth: 1 },
    consoleBackBtn:   { width: 40, height: 40, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
    consoleTitleMain: { fontSize: 16, fontWeight: "800" },
    consoleSubDate:   { fontSize: 11, marginTop: 2 },

    // Console banner
    consoleBanner:    { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, paddingVertical: 14, marginHorizontal: 14, marginTop: 14, borderRadius: 10 },
    consoleBannerTxt: { fontSize: 13, fontWeight: "800", color: "#fff", letterSpacing: 1 },
    consoleBannerStatus:{ flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5 },
    bannerDot:        { width: 6, height: 6, borderRadius: 3 },
    consoleBannerStatusTxt:{ fontSize: 11, fontWeight: "800" },

    // Console body card
    consoleBody:      { marginHorizontal: 14, marginTop: 12, borderRadius: 12, borderWidth: 1, padding: 16, gap: 0 },
    awaitingLabel:    { fontSize: 10, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase", marginBottom: 10 },

    // Ref row
    refRow:           { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingBottom: 14, borderBottomWidth: 1, marginBottom: 14, gap: 10 },
    refTxt:           { fontSize: 13, fontWeight: "700", flex: 1 },
    refAmount:        { fontSize: 18, fontWeight: "800", flexShrink: 0 },

    // Two col
    twoColRow:        { flexDirection: "row", paddingBottom: 14, borderBottomWidth: 1, marginBottom: 14, gap: 16 },
    twoColCell:       { flex: 1, gap: 4 },
    fieldLabel:       { fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
    fieldValue:       { fontSize: 13, fontWeight: "600" },

    // Section label
    sectionLabel:     { fontSize: 11, fontWeight: "800", letterSpacing: 0.8, textTransform: "uppercase", marginBottom: 12 },

    // Input fields (read-only display)
    fieldBlock:       { marginBottom: 12 },
    fieldLabelSm:     { fontSize: 10, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 5 },
    inputBox:         { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 11 },
    inputTxt:         { fontSize: 13 },

    // Two input row
    twoInputRow:      { flexDirection: "row", gap: 10, marginBottom: 12 },

    // Upload button
    uploadBtn:        { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 11, borderStyle: "dashed" },
    uploadTxt:        { fontSize: 12, fontWeight: "600" },
    uploadNote:       { fontSize: 11, flex: 1 },

    // Action buttons
    actionRow:        { flexDirection: "row", gap: 10, marginTop: 16 },
    actionBtn:        { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 10, paddingVertical: 13 },
    actionBtnTxt:     { color: "#fff", fontWeight: "700", fontSize: 14 },

    // Status info (non-pending)
    statusInfo:       { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 16 },
    statusInfoTxt:    { fontSize: 13, fontWeight: "600", flex: 1 },
  });
}