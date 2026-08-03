// app/system-admin/delete-patient.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Alert, Dimensions, FlatList, Modal,
  ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "react-native-vector-icons/Ionicons";
import { useLang } from "../../context/LangContext";
import type { RootStackParamList } from "../../navigation/types";

const { width: SCREEN_W } = Dimensions.get("window");

const API_BASE = "http://68.178.167.169/fdh";
const API_VER  = "1";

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

// ── Extraction helpers ────────────────────────────────────────────────────────
const extractList = (json: any): any[] => {
  if (Array.isArray(json?.data?.items))   return json.data.items;
  if (Array.isArray(json?.data?.users))   return json.data.users;
  if (Array.isArray(json?.data?.records)) return json.data.records;
  if (Array.isArray(json?.data?.data))    return json.data.data;
  if (Array.isArray(json?.data))          return json.data;
  if (Array.isArray(json?.items))         return json.items;
  if (Array.isArray(json?.users))         return json.users;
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

// ── Name builder ─────────────────────────────────────────────────────────────
const buildName = (u: any): string => {
  const full = u.fullName ?? u.FullName ?? u.full_name ?? u.name ?? u.Name ?? "";
  if (full.trim()) return full.trim();
  const first = u.firstName ?? u.FirstName ?? u.first_name ?? "";
  const last  = u.lastName  ?? u.LastName  ?? u.last_name  ?? "";
  const joined = [first, last].filter(Boolean).join(" ").trim();
  if (joined) return joined;
  return u.displayName ?? u.DisplayName ?? u.userName ?? u.UserName ?? u.username ?? u.fdhId ?? u.FdhId ?? "—";
};

// ── Types ─────────────────────────────────────────────────────────────────────
interface ActiveUser {
  userId: string; username: string; name: string;
  fdhId: string; role: string; email: string; status: string;
  raw: any;
}
interface SoftDeleted {
  userId: string; username: string; name: string;
  fdhId: string; role: string; email: string;
  raw: any;
}
interface PatientInfo {
  name: string;
  fatherHusbandName: string;
  gender: string;
  dob: string;
  network: string;
  phone: string;
  email: string;
  cnic: string;
  passport: string;
  country: string;
}

// ── Dedup helpers — keyed on the identifiers most likely to be unique.
// The search endpoint sometimes returns the same user twice (one match on
// name, one on fdhId), which is what produced duplicate FlatList keys. ──────
const deduplicateActiveUsers = (users: ActiveUser[]): ActiveUser[] => {
  const seen = new Set<string>();
  return users.filter(u => {
    const key = u.userId || u.username || u.email;
    if (!key || seen.has(key)) return false;
    seen.add(key); return true;
  });
};
const deduplicateSoftDeleted = (users: SoftDeleted[]): SoftDeleted[] => {
  const seen = new Set<string>();
  return users.filter(u => {
    const key = u.userId || u.username || u.email;
    if (!key || seen.has(key)) return false;
    seen.add(key); return true;
  });
};

const PER_PAGE_OPTIONS = [10, 20, 50];
type NavProp = NativeStackNavigationProp<RootStackParamList>;

// ── Extract patient info from raw object ──────────────────────────────────────
const extractPatientInfo = (raw: any, mapped: { name: string; email: string; fdhId: string }): PatientInfo => ({
  name:              mapped.name,
  fatherHusbandName: raw?.fatherName ?? raw?.fatherHusbandName ?? raw?.husbandName ?? raw?.father_name ?? "N/A",
  gender:            raw?.gender    ?? raw?.Gender    ?? raw?.sex ?? "N/A",
  dob:               raw?.dateOfBirth ?? raw?.dob ?? raw?.DateOfBirth ?? raw?.birthDate ?? "N/A",
  network:           raw?.network  ?? raw?.Network  ?? raw?.networkName ?? raw?.userName ?? raw?.UserName ?? "N/A",
  phone:             raw?.phoneNumber ?? raw?.phone  ?? raw?.PhoneNumber ?? raw?.mobile ?? "N/A",
  email:             mapped.email,
  cnic:              raw?.cnic ?? raw?.CNIC ?? raw?.nationalId ?? raw?.NationalId ?? "N/A",
  passport:          raw?.passportNumber ?? raw?.passport ?? raw?.PassportNumber ?? "N/A",
  country:           raw?.country ?? raw?.Country ?? raw?.countryName ?? "N/A",
});

// ── Component ─────────────────────────────────────────────────────────────────
export default function DeletePatientScreen() {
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

  const [activeTab,  setActiveTab]  = useState(0);
  const swipeRef = useRef<ScrollView>(null);

  const switchTab = (idx: number) => {
    setActiveTab(idx);
    swipeRef.current?.scrollTo({ x: SCREEN_W * idx, animated: true });
  };

  const [records,       setRecords]       = useState<ActiveUser[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState<string | null>(null);
  const [search,        setSearch]        = useState("");
  const [page,          setPage]          = useState(1);
  const [perPage,       setPerPage]       = useState(20);
  const [totalCount,    setTotalCount]    = useState(0);
  const [showPPicker,   setShowPPicker]   = useState(false);
  const [clientPaging,  setClientPaging]  = useState(false);
  const allActiveRef = useRef<ActiveUser[]>([]);

  const [softDeleted,      setSoftDeleted]      = useState<SoftDeleted[]>([]);
  const [softLoading,      setSoftLoading]      = useState(true);
  const [softError,        setSoftError]        = useState<string | null>(null);
  const [softPage,         setSoftPage]         = useState(1);
  const [softPerPage,      setSoftPerPage]      = useState(10);
  const [softTotal,        setSoftTotal]        = useState(0);
  const [showSoftPPicker,  setShowSoftPPicker]  = useState(false);
  const [softClientPaging, setSoftClientPaging] = useState(false);
  const allSoftRef = useRef<SoftDeleted[]>([]);

  const [confirmOpen,    setConfirmOpen]    = useState(false);
  const [confirmTarget,  setConfirmTarget]  = useState<ActiveUser | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const [infoOpen,   setInfoOpen]   = useState(false);
  const [infoData,   setInfoData]   = useState<PatientInfo | null>(null);
  const [infoIsSoft, setInfoIsSoft] = useState(false);

  const listRef     = useRef<FlatList>(null);
  const softListRef = useRef<FlatList>(null);
  const s = styles(colors, isDark);

  const mapActive = (u: any): ActiveUser => ({
    userId:   String(u.userId ?? u.id ?? u.Id ?? ""),
    username: u.userName ?? u.UserName ?? u.username ?? u.fdhId ?? u.FdhId ?? "",
    name:     buildName(u),
    fdhId:    u.fdhId    ?? u.FdhId    ?? u.userName ?? u.UserName ?? "—",
    role:     u.role     ?? u.Role     ?? u.roleName ?? u.RoleName ?? "Patient",
    email:    u.email    ?? u.Email    ?? u.emailAddress ?? u.EmailAddress ?? "—",
    status:   u.isVerified ?? u.IsVerified ? "Verified" : (u.status ?? u.Status ?? "—"),
    raw:      u,
  });
  const mapSoft = (u: any): SoftDeleted => ({
    userId:   String(u.userId ?? u.id ?? u.Id ?? ""),
    username: u.userName ?? u.UserName ?? u.username ?? u.fdhId ?? u.FdhId ?? "",
    name:     buildName(u),
    fdhId:    u.fdhId    ?? u.FdhId    ?? u.userName ?? u.UserName ?? "—",
    role:     u.role     ?? u.Role     ?? "Patient",
    email:    u.email    ?? u.Email    ?? u.emailAddress ?? u.EmailAddress ?? "—",
    raw:      u,
  });

  // ── Active users fetch — now takes explicit args so callers (search input,
  // per-page picker, pagination) can trigger it immediately on the same tick
  // instead of relying on an effect racing another effect. ──────────────────
  const fetchActive = useCallback(async (searchTerm: string, pageArg: number, perPageArg: number) => {
    try {
      setLoading(true); setError(null);
      const appId = await getApplicationId();
      let json: any;
      const trimmed = searchTerm.trim();

      if (trimmed) {
        // Send the same query text under every plausible field name the
        // backend's search endpoint might validate against (it may require
        // `username`/`userName` specifically rather than a generic `search`
        // param), so the "username is required" error can't fire regardless
        // of which key the API actually expects.
        const params = new URLSearchParams({
          search:        trimmed,
          username:      trimmed,
          userName:      trimmed,
          name:          trimmed,
          query:         trimmed,
          page:          String(pageArg),
          pageSize:      String(perPageArg),
          pageNumber:    String(pageArg),
          applicationId: appId,
        });
        const res = await fetch(`${API_BASE}/api/v${API_VER}/SystemAdmin/users-list-search?${params}`, { headers: await authHeaders() });
        if (!res.ok) throw new Error(await readErr(res));
        json = await res.json();
      } else {
        const res = await fetch(`${API_BASE}/api/v${API_VER}/SystemAdmin/GetAllUsers`, {
          method: "POST", headers: await authHeaders(),
          body: JSON.stringify({
            page: pageArg, pageNumber: pageArg, pageIndex: pageArg - 1,
            pageSize: perPageArg, recordsPerPage: perPageArg, limit: perPageArg,
            offset: (pageArg - 1) * perPageArg, applicationId: Number(appId),
          }),
        });
        if (!res.ok) throw new Error(await readErr(res));
        json = await res.json();
      }
      const raw = extractList(json);
      const total = extractTotal(json, raw.length);
      const mapped = deduplicateActiveUsers(raw.map(mapActive));
      if (mapped.length > perPageArg || (total > 0 && mapped.length === total)) {
        setClientPaging(true); allActiveRef.current = mapped;
        setTotalCount(mapped.length);
        const start = (pageArg - 1) * perPageArg;
        setRecords(mapped.slice(start, start + perPageArg));
      } else {
        setClientPaging(false); setTotalCount(total || mapped.length); setRecords(mapped);
      }
    } catch (e: any) { setError(e?.message ?? "Failed to load"); }
    finally { setLoading(false); }
  }, []);

  // ── Soft-deleted fetch — same explicit-args treatment ──────────────────────
  const fetchSoftDeleted = useCallback(async (searchTerm: string, perPageArg: number) => {
    try {
      setSoftLoading(true); setSoftError(null);
      const appId = await getApplicationId();
      let json2: any;
      const trimmed = searchTerm.trim();

      if (trimmed) {
        const params2 = new URLSearchParams({
          search:        trimmed,
          username:      trimmed,
          userName:      trimmed,
          name:          trimmed,
          query:         trimmed,
          applicationId: appId,
        });
        const res2 = await fetch(`${API_BASE}/api/v${API_VER}/SystemAdmin/deleted-users-search?${params2}`, { headers: await authHeaders() });
        json2 = res2.ok ? await res2.json() : {};
      } else {
        const res2 = await fetch(`${API_BASE}/api/v${API_VER}/SystemAdmin/deleted-users-list`, { headers: await authHeaders() });
        json2 = res2.ok ? await res2.json() : {};
      }
      const softRaw = extractList(json2);
      const softMapped = deduplicateSoftDeleted(softRaw.map(mapSoft));
      if (softMapped.length > perPageArg) {
        setSoftClientPaging(true); allSoftRef.current = softMapped;
        setSoftTotal(softMapped.length);
        setSoftDeleted(softMapped.slice(0, perPageArg));
      } else {
        setSoftClientPaging(false); setSoftTotal(softMapped.length); setSoftDeleted(softMapped);
      }
    } catch (e: any) { setSoftError(e?.message ?? "Failed to load"); }
    finally { setSoftLoading(false); }
  }, []);

  const handleActivePageChange = useCallback((newPage: number) => {
    setPage(newPage);
    if (clientPaging) {
      const start = (newPage - 1) * perPage;
      setRecords(allActiveRef.current.slice(start, start + perPage));
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    } else {
      fetchActive(search, newPage, perPage);
    }
  }, [clientPaging, perPage, search, fetchActive]);

  const handleSoftPageChange = useCallback((newPage: number) => {
    setSoftPage(newPage);
    if (softClientPaging) {
      const start = (newPage - 1) * softPerPage;
      setSoftDeleted(allSoftRef.current.slice(start, start + softPerPage));
      softListRef.current?.scrollToOffset({ offset: 0, animated: true });
    }
    // soft-deleted list has no server-side paging path today, so nothing else to do
  }, [softClientPaging, softPerPage]);

  // ── Search input handler — resets both lists' paging synchronously and
  // fetches both with page=1 immediately, instead of two separate effects
  // racing the fetch effects on every keystroke. ─────────────────────────────
  const handleSearchChange = useCallback((v: string) => {
    setSearch(v);
    setPage(1);
    setSoftPage(1);
    allActiveRef.current = [];
    allSoftRef.current = [];
    setClientPaging(false);
    setSoftClientPaging(false);
    fetchActive(v, 1, perPage);
    fetchSoftDeleted(v, softPerPage);
  }, [perPage, softPerPage, fetchActive, fetchSoftDeleted]);

  const handleClearSearch = useCallback(() => {
    setSearch("");
    setPage(1);
    setSoftPage(1);
    allActiveRef.current = [];
    allSoftRef.current = [];
    setClientPaging(false);
    setSoftClientPaging(false);
    fetchActive("", 1, perPage);
    fetchSoftDeleted("", softPerPage);
  }, [perPage, softPerPage, fetchActive, fetchSoftDeleted]);

  const handleActivePerPageChange = useCallback((opt: number) => {
    setPerPage(opt);
    setPage(1);
    allActiveRef.current = [];
    setClientPaging(false);
    fetchActive(search, 1, opt);
  }, [search, fetchActive]);

  const handleSoftPerPageChange = useCallback((opt: number) => {
    setSoftPerPage(opt);
    setSoftPage(1);
    allSoftRef.current = [];
    setSoftClientPaging(false);
    fetchSoftDeleted(search, opt);
  }, [search, fetchSoftDeleted]);

  // ── Initial load only ────────────────────────────────────────────────────
  useEffect(() => {
    fetchActive(search, page, perPage);
    fetchSoftDeleted(search, softPerPage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalPages     = Math.max(1, Math.ceil(totalCount / perPage));
  const softTotalPages = Math.max(1, Math.ceil(softTotal / softPerPage));

  const pageNums = (cur: number, total: number) => {
    const nums: number[] = [];
    for (let i = Math.max(1, cur - 1); i <= Math.min(total, cur + 1); i++) nums.push(i);
    return nums;
  };

  const openInfo = (u: ActiveUser | SoftDeleted, isSoft: boolean) => {
    const info = extractPatientInfo(u.raw, { name: u.name, email: u.email, fdhId: u.fdhId });
    setInfoData(info);
    setInfoIsSoft(isSoft);
    setInfoOpen(true);
  };

  const handleSoftDelete = async () => {
    if (!confirmTarget) return;
    try {
      setConfirmLoading(true);
      const res = await fetch(
        `${API_BASE}/api/v${API_VER}/SystemAdmin/Delete${encodeURIComponent(confirmTarget.username)}`,
        { method: "DELETE", headers: await authHeaders() }
      );
      if (!res.ok) throw new Error(await readErr(res));
      setConfirmOpen(false); setConfirmTarget(null);
      allActiveRef.current = []; allSoftRef.current = [];
      setClientPaging(false); setSoftClientPaging(false);
      fetchActive(search, page, perPage);
      fetchSoftDeleted(search, softPerPage);
    } catch (e: any) { Alert.alert("Error", e?.message ?? "Delete failed"); }
    finally { setConfirmLoading(false); }
  };

  const handleRestore = (u: SoftDeleted) => {
    Alert.alert("Restore User", `Restore ${u.name}?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Restore", onPress: async () => {
        try {
          const res = await fetch(
            `${API_BASE}/api/v${API_VER}/SystemAdmin/Enable${encodeURIComponent(u.username)}`,
            { method: "PUT", headers: await authHeaders() }
          );
          if (!res.ok) throw new Error(await readErr(res));
          allActiveRef.current = []; allSoftRef.current = [];
          setClientPaging(false); setSoftClientPaging(false);
          fetchActive(search, page, perPage);
          fetchSoftDeleted(search, softPerPage);
        } catch (e: any) { Alert.alert("Error", e?.message); }
      }},
    ]);
  };

  const PaginationBar = ({
    cur, total, count, pp, ppOptions, showPicker, setShowPicker, onPageChange, onPerPageChange,
  }: {
    cur: number; total: number; count: number; pp: number;
    ppOptions: number[]; showPicker: boolean;
    setShowPicker: (v: boolean) => void;
    onPageChange: (p: number) => void;
    onPerPageChange: (v: number) => void;
  }) => (
    <View style={[s.footer, { backgroundColor: SURFACE, borderTopColor: BORDER }]}>
      <Text style={[s.footerCount, { color: MUTED }]}>
        Showing {Math.min((cur - 1) * pp + 1, count)}–{Math.min(cur * pp, count)} of {count}
      </Text>
      <View style={s.pageRow}>
        <View>
          <TouchableOpacity style={[s.ppBtn, { borderColor: BORDER, backgroundColor: SURFACE }]} onPress={() => setShowPicker(!showPicker)}>
            <Text style={[s.ppTxt, { color: TEXT }]}>{pp}/pg</Text>
            <Ionicons name={showPicker ? "chevron-up" : "chevron-down"} size={10} color={MUTED} />
          </TouchableOpacity>
          {showPicker && (
            <View style={[s.ppDrop, { backgroundColor: SURFACE, borderColor: BORDER }]}>
              {ppOptions.map(opt => (
                <TouchableOpacity key={opt} style={[s.ppOpt, { borderBottomColor: BORDER }, pp === opt && { backgroundColor: PRIMARY + "15" }]}
                  onPress={() => { onPerPageChange(opt); setShowPicker(false); }}>
                  <Text style={[s.ppOptTxt, { color: TEXT }, pp === opt && { color: PRIMARY, fontWeight: "700" }]}>{opt}/page</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
        <TouchableOpacity style={[s.navBtn, { borderColor: BORDER, backgroundColor: SURFACE }, cur === 1 && s.navDis]} disabled={cur === 1} onPress={() => onPageChange(1)}>
          <Text style={[s.navTxt, { color: TEXT }]}>First</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.pageBtn, { borderColor: BORDER, backgroundColor: SURFACE }, cur === 1 && s.navDis]} disabled={cur === 1} onPress={() => onPageChange(cur - 1)}>
          <Ionicons name="chevron-back" size={14} color={MUTED} />
        </TouchableOpacity>
        {pageNums(cur, total).map(pg => (
          <TouchableOpacity key={pg} style={[s.pageBtn, { borderColor: BORDER, backgroundColor: SURFACE }, pg === cur && { backgroundColor: PRIMARY, borderColor: PRIMARY }]} onPress={() => onPageChange(pg)}>
            <Text style={[s.pageTxt, { color: TEXT }, pg === cur && { color: "#fff", fontWeight: "700" }]}>{pg}</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity style={[s.pageBtn, { borderColor: BORDER, backgroundColor: SURFACE }, cur === total && s.navDis]} disabled={cur === total} onPress={() => onPageChange(cur + 1)}>
          <Ionicons name="chevron-forward" size={14} color={MUTED} />
        </TouchableOpacity>
        <TouchableOpacity style={[s.navBtn, { borderColor: BORDER, backgroundColor: SURFACE }, cur === total && s.navDis]} disabled={cur === total} onPress={() => onPageChange(total)}>
          <Text style={[s.navTxt, { color: TEXT }]}>Last</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // ── Active row — icon only delete button ──────────────────────────────────
  const renderActiveRow = ({ item: r, index: idx }: { item: ActiveUser; index: number }) => (
    <TouchableOpacity activeOpacity={0.75} onPress={() => openInfo(r, false)} style={[s.card, idx > 0 && { marginTop: 8 }]}>
      <View style={s.cardRow}>
        <View style={[s.serial, { backgroundColor: PRIMARY + "18" }]}>
          <Text style={[s.serialTxt, { color: PRIMARY }]}>{(page - 1) * perPage + idx + 1}</Text>
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[s.cardName, { color: TEXT }]} numberOfLines={1}>{r.name}</Text>
          <Text style={[s.cardSub,  { color: MUTED }]} numberOfLines={1}>{r.fdhId}</Text>
          <Text style={[s.cardSub,  { color: MUTED }]} numberOfLines={1}>{r.email}</Text>
        </View>
        <View style={s.cardRight}>
          <View style={[s.roleBadge, { backgroundColor: PRIMARY + "18" }]}>
            <Text style={[s.roleTxt, { color: PRIMARY }]}>{r.role}</Text>
          </View>
          <View style={s.verBadge}>
            <Text style={s.verTxt}>{r.status}</Text>
          </View>
          <TouchableOpacity
            style={s.deleteIconBtn}
            onPress={() => { setConfirmTarget(r); setConfirmOpen(true); }}
            activeOpacity={0.8}
          >
            <Ionicons name="trash-outline" size={16} color="#EF4444" />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderSoftRow = ({ item: u, index: idx }: { item: SoftDeleted; index: number }) => (
    <TouchableOpacity activeOpacity={0.75} onPress={() => openInfo(u, true)} style={[s.card, idx > 0 && { marginTop: 8 }]}>
      <View style={s.cardRow}>
        <View style={[s.serial, { backgroundColor: "#F3E8FF" }]}>
          <Text style={[s.serialTxt, { color: "#9333EA" }]}>{(softPage - 1) * softPerPage + idx + 1}</Text>
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[s.cardName, { color: TEXT }]} numberOfLines={1}>{u.name}</Text>
          <Text style={[s.cardSub,  { color: MUTED }]} numberOfLines={1}>{u.fdhId}</Text>
          <Text style={[s.cardSub,  { color: MUTED }]} numberOfLines={1}>{u.email}</Text>
        </View>
        <View style={s.cardRight}>
          <View style={[s.roleBadge, { backgroundColor: PRIMARY + "18" }]}>
            <Text style={[s.roleTxt, { color: PRIMARY }]}>{u.role}</Text>
          </View>
          <View style={s.softBadge}>
            <Text style={s.softBadgeTxt}>Soft Deleted</Text>
          </View>
          <TouchableOpacity style={s.restoreBtn} onPress={() => handleRestore(u)} activeOpacity={0.8}>
            <Ionicons name="refresh-outline" size={11} color="#fff" />
            <Text style={s.restoreTxt}>Restore</Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );

  const InfoField = ({ label, value }: { label: string; value: string }) => (
    <View style={[s.infoField, { borderColor: BORDER, backgroundColor: INPUT_BG }]}>
      <Text style={[s.infoLabel, { color: MUTED }]}>{label}</Text>
      <Text style={[s.infoValue, { color: TEXT }]}>{value || "N/A"}</Text>
    </View>
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[s.safeArea, { backgroundColor: BG }]}>

        {/* Header */}
        <View style={[s.header, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
          <TouchableOpacity style={[s.backBox, { backgroundColor: PRIMARY + "18" }]} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={18} color={PRIMARY} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[s.headerTitle, { color: TEXT }]}>Delete Patient</Text>
            <Text style={[s.headerSub,   { color: MUTED }]}>Remove or restore patient accounts</Text>
          </View>
        </View>

        {/* Search */}
        <View style={[s.toolbar, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
          <View style={[s.searchWrap, { backgroundColor: INPUT_BG, borderColor: BORDER }]}>
            <Ionicons name="search-outline" size={15} color={MUTED} />
            <TextInput
              style={[s.searchInput, { color: TEXT }]}
              placeholder="Search by FDH ID or Name"
              placeholderTextColor={MUTED}
              value={search}
              onChangeText={handleSearchChange}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={handleClearSearch}>
                <Ionicons name="close-circle" size={15} color={MUTED} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Tab bar */}
        <View style={[s.tabBar, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
          {[
            { label: "Active Users", count: totalCount, color: PRIMARY },
            { label: "Soft Deleted", count: softTotal,  color: "#9333EA" },
          ].map((tab, i) => (
            <TouchableOpacity
              key={i}
              style={[s.tabItem, activeTab === i && { borderBottomColor: tab.color, borderBottomWidth: 2 }]}
              onPress={() => switchTab(i)}
            >
              <Text style={[s.tabLabel, { color: activeTab === i ? tab.color : MUTED }]}>{tab.label}</Text>
              {tab.count > 0 && (
                <View style={[s.tabBadge, { backgroundColor: (activeTab === i ? tab.color : MUTED) + "20" }]}>
                  <Text style={[s.tabBadgeTxt, { color: activeTab === i ? tab.color : MUTED }]}>{tab.count}</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>

        {/* Swipeable pages */}
        <ScrollView
          ref={swipeRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onMomentumScrollEnd={e => {
            const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
            setActiveTab(idx);
          }}
          style={{ flex: 1 }}
        >
          {/* PAGE 1: Active Users */}
          <View style={{ width: SCREEN_W, flex: 1 }}>
            {loading ? (
              <View style={s.center}>
                <ActivityIndicator size="large" color={PRIMARY} />
                <Text style={[s.centerTxt, { color: MUTED }]}>Loading…</Text>
              </View>
            ) : error ? (
              <View style={s.center}>
                <Ionicons name="cloud-offline-outline" size={40} color="#EF4444" />
                <Text style={[s.centerTxt, { color: "#EF4444" }]}>{error}</Text>
                <TouchableOpacity style={[s.retryBtn, { backgroundColor: PRIMARY }]}
                  onPress={() => { allActiveRef.current = []; setClientPaging(false); fetchActive(search, page, perPage); }}>
                  <Text style={s.retryTxt}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <FlatList
                ref={listRef}
                data={records}
                keyExtractor={(r, idx) => `${r.userId || r.username || r.email || "row"}-${idx}`}
                renderItem={renderActiveRow}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={s.listContent}
                ListEmptyComponent={
                  <View style={s.center}>
                    <Ionicons name="people-outline" size={40} color={isDark ? "#334155" : "#CBD5E1"} />
                    <Text style={[s.centerTxt, { color: MUTED }]}>No records found</Text>
                  </View>
                }
                ListFooterComponent={
                  totalCount > 0 ? (
                    <PaginationBar
                      cur={page} total={totalPages} count={totalCount} pp={perPage}
                      ppOptions={PER_PAGE_OPTIONS} showPicker={showPPicker}
                      setShowPicker={setShowPPicker}
                      onPageChange={handleActivePageChange}
                      onPerPageChange={handleActivePerPageChange}
                    />
                  ) : null
                }
              />
            )}
          </View>

          {/* PAGE 2: Soft Deleted */}
          <View style={{ width: SCREEN_W, flex: 1 }}>
            {softLoading ? (
              <View style={s.center}>
                <ActivityIndicator size="large" color="#9333EA" />
                <Text style={[s.centerTxt, { color: MUTED }]}>Loading…</Text>
              </View>
            ) : softError ? (
              <View style={s.center}>
                <Ionicons name="cloud-offline-outline" size={40} color="#EF4444" />
                <Text style={[s.centerTxt, { color: "#EF4444" }]}>{softError}</Text>
                <TouchableOpacity style={[s.retryBtn, { backgroundColor: "#9333EA" }]}
                  onPress={() => { allSoftRef.current = []; setSoftClientPaging(false); fetchSoftDeleted(search, softPerPage); }}>
                  <Text style={s.retryTxt}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <FlatList
                ref={softListRef}
                data={softDeleted}
                keyExtractor={(u, idx) => `${u.userId || u.username || u.email || "row"}-${idx}`}
                renderItem={renderSoftRow}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={s.listContent}
                ListEmptyComponent={
                  <View style={s.center}>
                    <View style={[s.emptyIcon, { backgroundColor: isDark ? "#1E293B" : "#F3E8FF" }]}>
                      <Ionicons name="checkmark-circle-outline" size={36} color="#9333EA" />
                    </View>
                    <Text style={[s.centerTxt, { color: MUTED }]}>No deleted users found</Text>
                  </View>
                }
                ListFooterComponent={
                  softTotal > 0 ? (
                    <PaginationBar
                      cur={softPage} total={softTotalPages} count={softTotal} pp={softPerPage}
                      ppOptions={[10, 20, 50]} showPicker={showSoftPPicker}
                      setShowPicker={setShowSoftPPicker}
                      onPageChange={handleSoftPageChange}
                      onPerPageChange={handleSoftPerPageChange}
                    />
                  ) : null
                }
              />
            )}
          </View>
        </ScrollView>

        {/* Delete confirm modal */}
        <Modal visible={confirmOpen} transparent animationType="fade" onRequestClose={() => setConfirmOpen(false)}>
          <View style={s.overlay}>
            <View style={[s.mCard, { backgroundColor: SURFACE }]}>
              <View style={s.mHead}>
                <View style={[s.mIcon, { backgroundColor: "#FEF3C7" }]}>
                  <Ionicons name="person-remove-outline" size={26} color="#D97706" />
                </View>
                <TouchableOpacity onPress={() => setConfirmOpen(false)}>
                  <Ionicons name="close-circle-outline" size={24} color={MUTED} />
                </TouchableOpacity>
              </View>
              <Text style={[s.mTitle, { color: TEXT }]}>Remove Patient</Text>
              <Text style={[s.mBody, { color: MUTED }]}>
                Remove{" "}
                <Text style={{ fontWeight: "700", color: TEXT }}>{confirmTarget?.name}</Text>
                {" "}from the system?{"\n\n"}The patient will be soft deleted and can be restored later.
              </Text>
              <View style={s.mBtns}>
                <TouchableOpacity style={[s.mCancel, { borderColor: BORDER }]} onPress={() => setConfirmOpen(false)}>
                  <Text style={[s.mCancelTxt, { color: TEXT }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.mAction, { backgroundColor: "#EF4444", opacity: confirmLoading ? 0.7 : 1 }]}
                  onPress={handleSoftDelete} disabled={confirmLoading}
                >
                  {confirmLoading
                    ? <ActivityIndicator color="#fff" size="small" />
                    : <Text style={s.mActionTxt}>Remove Patient</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Patient info modal */}
        <Modal visible={infoOpen} transparent animationType="fade" onRequestClose={() => setInfoOpen(false)}>
          <View style={s.overlay}>
            <View style={[s.infoCard, { backgroundColor: SURFACE }]}>
              <View style={[s.infoHeader, { borderBottomColor: BORDER }]}>
                <Text style={[s.infoTitle, { color: TEXT }]}>Patient Information</Text>
                <TouchableOpacity onPress={() => setInfoOpen(false)} style={[s.infoCloseBtn, { backgroundColor: "#FCA5A5"}]}>
                  <Ionicons name="close" size={16} color="#B91C1C" />
                </TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.infoScroll}>
                <View style={s.infoSectionRow}>
                  <View style={[s.infoSectionLine, { backgroundColor: infoIsSoft ? "#9333EA" : PRIMARY }]} />
                  <Text style={[s.infoSectionTitle, { color: infoIsSoft ? "#9333EA" : PRIMARY }]}>Patient Details</Text>
                </View>
                {infoData && (
                  <>
                    <View style={s.infoRow}>
                      <View style={s.infoCol}><InfoField label="Name"               value={infoData.name} /></View>
                      <View style={s.infoCol}><InfoField label="Father/Husband Name" value={infoData.fatherHusbandName} /></View>
                    </View>
                    <View style={s.infoRow}>
                      <View style={s.infoCol}><InfoField label="Gender"        value={infoData.gender} /></View>
                      <View style={s.infoCol}><InfoField label="Date of Birth" value={infoData.dob} /></View>
                    </View>
                    <View style={s.infoRow}>
                      <View style={s.infoCol}><InfoField label="Network"      value={infoData.network} /></View>
                      <View style={s.infoCol}><InfoField label="Phone Number" value={infoData.phone} /></View>
                    </View>
                    <InfoField label="Email" value={infoData.email} />
                    <View style={s.infoRow}>
                      <View style={s.infoCol}><InfoField label="CNIC"            value={infoData.cnic} /></View>
                      <View style={s.infoCol}><InfoField label="Passport Number" value={infoData.passport} /></View>
                    </View>
                    <View style={s.infoRow}>
                      <View style={s.infoCol}><InfoField label="Country" value={infoData.country} /></View>
                      <View style={s.infoCol} />
                    </View>
                  </>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>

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

  return StyleSheet.create({
    safeArea:    { flex: 1 },

    header:      { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1 },
    backBox:     { width: 34, height: 34, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    headerTitle: { fontSize: 15, fontWeight: "700" },
    headerSub:   { fontSize: 11, marginTop: 1 },

    toolbar:     { flexDirection: "row", paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1 },
    searchWrap:  { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 8, borderWidth: 1 },
    searchInput: { flex: 1, fontSize: 13, padding: 0 },

    tabBar:      { flexDirection: "row", borderBottomWidth: 1 },
    tabItem:     { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 12 },
    tabLabel:    { fontSize: 13, fontWeight: "600" },
    tabBadge:    { borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2 },
    tabBadgeTxt: { fontSize: 11, fontWeight: "700" },

    listContent: { paddingHorizontal: 12, paddingBottom: 16, paddingTop: 8 },

    card:        { backgroundColor: SURFACE, borderRadius: 12, borderWidth: 1, borderColor: BORDER },
    cardRow:     { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 12, gap: 10 },
    serial:      { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    serialTxt:   { fontSize: 11, fontWeight: "700" },
    cardName:    { fontSize: 13, fontWeight: "700" },
    cardSub:     { fontSize: 11 },
    cardRight:   { alignItems: "flex-end", gap: 6, flexShrink: 0 },
    roleBadge:   { borderRadius: 5, paddingHorizontal: 8, paddingVertical: 3 },
    roleTxt:     { fontSize: 11, fontWeight: "600" },
    verBadge:    { backgroundColor: "#D1FAE5", borderRadius: 5, paddingHorizontal: 8, paddingVertical: 3 },
    verTxt:      { fontSize: 11, fontWeight: "600", color: "#065F46" },

    deleteIconBtn: {
      width: 32,
      height: 32,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: "#FCA5A5",
      backgroundColor: "#FEF2F2",
      alignItems: "center",
      justifyContent: "center",
    },

    softBadge:    { backgroundColor: "#F3E8FF", borderRadius: 5, paddingHorizontal: 8, paddingVertical: 3 },
    softBadgeTxt: { fontSize: 11, fontWeight: "700", color: "#9333EA" },
    restoreBtn:   { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#16A34A", borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6 },
    restoreTxt:   { color: "#fff", fontSize: 11, fontWeight: "700" },

    footer:      { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 12, borderTopWidth: 1, flexWrap: "wrap", gap: 8 },
    footerCount: { fontSize: 12 },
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

    center:      { alignItems: "center", justifyContent: "center", gap: 8, padding: 40, minHeight: 220 },
    emptyIcon:   { width: 72, height: 72, borderRadius: 20, alignItems: "center", justifyContent: "center" },
    centerTxt:   { fontSize: 13 },
    retryBtn:    { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 8, marginTop: 4 },
    retryTxt:    { color: "#fff", fontWeight: "600", fontSize: 13 },

    overlay:     { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center" },
    mCard:       { width: "88%", borderRadius: 16, padding: 20, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 12, elevation: 12 },
    mHead:       { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 },
    mIcon:       { width: 48, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    mTitle:      { fontSize: 16, fontWeight: "800", marginBottom: 8 },
    mBody:       { fontSize: 13, lineHeight: 20, marginBottom: 20 },
    mBtns:       { flexDirection: "row", gap: 10 },
    mCancel:     { flex: 1, borderWidth: 1, borderRadius: 8, paddingVertical: 12, alignItems: "center" },
    mCancelTxt:  { fontWeight: "600", fontSize: 14 },
    mAction:     { flex: 1.4, borderRadius: 8, paddingVertical: 12, alignItems: "center" },
    mActionTxt:  { color: "#fff", fontWeight: "700", fontSize: 14 },

    infoCard:        { width: "92%", maxHeight: "82%", borderRadius: 16, overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.25, shadowRadius: 16, elevation: 16 },
    infoHeader:      { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, paddingVertical: 14, borderBottomWidth: 1 },
    infoTitle:       { fontSize: 16, fontWeight: "800" },
    infoCloseBtn:    { width: 28, height: 28, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: "#da5b5b" },
    infoScroll:      { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 20, gap: 10 },
    infoSectionRow:  { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 4 },
    infoSectionLine: { width: 3, height: 16, borderRadius: 2 },
    infoSectionTitle:{ fontSize: 13, fontWeight: "700" },
    infoRow:         { flexDirection: "row", gap: 10 },
    infoCol:         { flex: 1 },
    infoField:       { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 0 },
    infoLabel:       { fontSize: 10, fontWeight: "600", marginBottom: 3, textTransform: "uppercase", letterSpacing: 0.5 },
    infoValue:       { fontSize: 13, fontWeight: "500" },
  });
}