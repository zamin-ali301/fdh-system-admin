// app/system-admin/approvals.tsx
import Ionicons from "react-native-vector-icons/Ionicons";

import AsyncStorage from "@react-native-async-storage/async-storage";

import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator, Alert, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useLang } from "../../context/LangContext";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";

const API_BASE = "http://68.178.167.169/fdh";
const API_VER  = "1";

const getToken = async () => {
  try { return await AsyncStorage.getItem("fdh_access_token"); } catch { return null; }
};
const authHeaders = async () => {
  const t = await getToken();
  return { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) };
};
const readErr = async (res: Response) => {
  try {
    const text = await res.text();
    try { const j = JSON.parse(text); return j?.message ?? j?.error ?? JSON.stringify(j); }
    catch { return text || `HTTP ${res.status}`; }
  } catch { return `HTTP ${res.status}`; }
};

interface ApprovalItem {
  userId: string; username: string; name: string;
  fdhId: string; role: string; date: string;
}

export default function ApprovalsScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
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

  const [tab,          setTab]          = useState<"pending" | "approved">("pending");
  const [patients,     setPatients]     = useState<ApprovalItem[]>([]);
  const [doctors,      setDoctors]      = useState<ApprovalItem[]>([]);
  const [orgs,         setOrgs]         = useState<ApprovalItem[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState<string | null>(null);
  const [patSearch,    setPatSearch]    = useState("");
  const [docSearch,    setDocSearch]    = useState("");
  const [orgSearch,    setOrgSearch]    = useState("");
  const [syncLoading,  setSyncLoading]  = useState(false);

  const s = styles(colors, isDark);

  // ── Fetch unapproved users by role ────────────────────────────────────────
  // API: GET /api/v{version}/SystemAdmin/unapproved-users-by-role?role=Patient&page=1&pageSize=100
  const fetchByRole = async (role: string): Promise<ApprovalItem[]> => {
    const params = new URLSearchParams({ role, page: "1", pageSize: "100" });
    const res = await fetch(
      `${API_BASE}/api/v${API_VER}/SystemAdmin/unapproved-users-by-role?${params}`,
      { headers: await authHeaders() }
    );
    if (!res.ok) return [];
    const json = await res.json();
    const raw: any[] = Array.isArray(json?.data?.items) ? json.data.items
      : Array.isArray(json?.items) ? json.items
      : Array.isArray(json?.data)  ? json.data
      : Array.isArray(json)        ? json : [];
    return raw.map((u: any) => ({
      userId:   String(u.userId ?? u.id ?? ""),
      username: u.userName ?? u.username ?? "",
      name:     u.fullName  ?? u.name    ?? "—",
      fdhId:    u.fdhId     ?? u.userName ?? "—",
      role:     u.role      ?? role,
      date:     u.createdAt ?? u.submittedDate ?? u.joinDate ?? "—",
    }));
  };

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true); setError(null);
      const [p, d, o] = await Promise.all([
        fetchByRole("Patient"),
        fetchByRole("Doctor"),
        fetchByRole("Hospital"),
      ]);
      setPatients(p); setDoctors(d); setOrgs(o);
    } catch (e: any) { setError(e?.message ?? "Failed to load"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // ── Accept user ───────────────────────────────────────────────────────────
  // The Enable endpoint activates/approves the user
  // API: PUT /api/v{version}/SystemAdmin/Enable{username}
  const handleAccept = (item: ApprovalItem, type: string) => {
    Alert.alert(`Accept ${type}`, `Accept ${item.name}?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Accept", onPress: async () => {
        try {
          const res = await fetch(
            `${API_BASE}/api/v${API_VER}/SystemAdmin/Enable${item.username}`,
            { method: "PUT", headers: await authHeaders() }
          );
          if (!res.ok) throw new Error(await readErr(res));
          fetchAll();
        } catch (e: any) { Alert.alert("Error", e?.message); }
      }},
    ]);
  };

  const formatDate = (d: string) => {
    if (!d || d === "—") return "—";
    try { return new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }); }
    catch { return d; }
  };

  const Section = ({ title, data, type, search, setSearch, showFdhId = true }: any) => {
    const filtered = data.filter((d: ApprovalItem) =>
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.fdhId.toLowerCase().includes(search.toLowerCase())
    );
    return (
      <View style={[s.section, { backgroundColor: SURFACE, borderColor: BORDER }]}>
        <View style={s.sectionHead}>
          <Text style={[s.sectionTitle, { color: TEXT }]}>{title}</Text>
          {type === "Hospital" && (
            <TouchableOpacity style={[s.syncBtn, { backgroundColor: "#6366F1" }]}
              onPress={async () => { setSyncLoading(true); await fetchAll(); setSyncLoading(false); }}>
              {syncLoading
                ? <ActivityIndicator color="#fff" size="small" />
                : <><Ionicons name="sync-outline" size={13} color="#fff" /><Text style={s.syncTxt}>Sync</Text></>}
            </TouchableOpacity>
          )}
        </View>
        <View style={[s.searchWrap, { backgroundColor: INPUT_BG, borderColor: BORDER }]}>
          <Ionicons name="search-outline" size={14} color={MUTED} />
          <TextInput style={[s.searchInput, { color: TEXT }]} placeholder={`Search ${title.toLowerCase()}…`} placeholderTextColor={MUTED} value={search} onChangeText={setSearch} />
          {search.length > 0 && <TouchableOpacity onPress={() => setSearch("")}><Ionicons name="close-circle" size={14} color={MUTED} /></TouchableOpacity>}
        </View>
        {filtered.length === 0 ? (
          <View style={s.emptyWrap}>
            <Ionicons name="checkmark-circle-outline" size={30} color={isDark ? "#334155" : "#CBD5E1"} />
            <Text style={[s.emptyTxt, { color: MUTED }]}>No pending approvals</Text>
          </View>
        ) : filtered.map((item: ApprovalItem, i: number) => (
          <View key={item.userId} style={[s.row, { borderBottomColor: BORDER }]}>
            <View style={[s.serial, { backgroundColor: PRIMARY + "18" }]}>
              <Text style={[s.serialTxt, { color: PRIMARY }]}>{i + 1}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[s.rowName, { color: TEXT }]} numberOfLines={1}>{item.name}</Text>
              {showFdhId && <Text style={[s.rowSub, { color: MUTED }]} numberOfLines={1}>{item.fdhId}</Text>}
              <Text style={[s.rowDate, { color: MUTED }]}>{formatDate(item.date)}</Text>
            </View>
            <View style={[s.rolePill, { backgroundColor: PRIMARY + "18" }]}>
              <Text style={[s.roleTxt, { color: PRIMARY }]}>{item.role}</Text>
            </View>
            <TouchableOpacity
              style={[s.acceptBtn, { backgroundColor: "#16A34A" }]}
              onPress={() => handleAccept(item, type)}
            >
              <Text style={s.acceptTxt}>Accept</Text>
            </TouchableOpacity>
          </View>
        ))}
        <Text style={[s.countTxt, { color: MUTED }]}>
          Showing {filtered.length} of {data.length} records
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[s.safeArea, { backgroundColor: BG }]}>

        {/* Header */}
        <View style={[s.header, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
          <TouchableOpacity style={[s.backBox, { backgroundColor: PRIMARY + "18" }]} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={18} color={PRIMARY} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[s.headerTitle, { color: TEXT }]}>My Approvals</Text>
            <Text style={[s.headerSub,   { color: MUTED }]}>Review and approve pending user requests</Text>
          </View>
        </View>

        {/* Tabs */}
        <View style={[s.tabRow, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
          {(["pending", "approved"] as const).map(t => (
            <TouchableOpacity key={t}
              style={[s.tabChip, tab === t && { backgroundColor: PRIMARY }]}
              onPress={() => setTab(t)}>
              <Text style={[s.tabChipTxt, { color: tab === t ? "#fff" : MUTED }]}>
                {t === "pending" ? "Pending Approvals" : "Approved Patients"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {loading ? (
          <View style={s.center}><ActivityIndicator size="large" color={PRIMARY} /><Text style={[s.centerTxt, { color: MUTED }]}>Loading…</Text></View>
        ) : error ? (
          <View style={s.center}>
            <Ionicons name="cloud-offline-outline" size={40} color="#EF4444" />
            <Text style={[s.centerTxt, { color: "#EF4444" }]}>{error}</Text>
            <TouchableOpacity style={[s.retryBtn, { backgroundColor: PRIMARY }]} onPress={fetchAll}><Text style={s.retryTxt}>Retry</Text></TouchableOpacity>
          </View>
        ) : (
          <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
            <Section title="Patients Approvals"     data={patients} type="Patient"  search={patSearch} setSearch={setPatSearch} />
            <Section title="Doctors Approvals"      data={doctors}  type="Doctor"   search={docSearch} setSearch={setDocSearch} />
            <Section title="Organization Approvals" data={orgs}     type="Hospital" search={orgSearch} setSearch={setOrgSearch} showFdhId={false} />
          </ScrollView>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function styles(colors: any, isDark: boolean) {
  const PRIMARY = colors.primary ?? "#2563EB";
  const SURFACE = isDark ? "#1E293B" : "#FFFFFF";
  const BORDER  = isDark ? "#273449" : "#E5E7EB";
  const MUTED   = isDark ? "#64748B" : "#6B7280";
  return StyleSheet.create({
    safeArea:    { flex: 1 },
    header:      { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1 },
    backBox:     { width: 34, height: 34, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    headerTitle: { fontSize: 15, fontWeight: "700" },
    headerSub:   { fontSize: 11, marginTop: 1 },
    tabRow:      { flexDirection: "row", gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1 },
    tabChip:     { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20, backgroundColor: isDark ? "#1E293B" : "#F1F5F9" },
    tabChipTxt:  { fontSize: 13, fontWeight: "600" },
    scroll:      { padding: 12, paddingBottom: 40 },
    center:      { alignItems: "center", justifyContent: "center", gap: 8, padding: 40, minHeight: 300 },
    centerTxt:   { fontSize: 13 },
    retryBtn:    { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 8, marginTop: 4 },
    retryTxt:    { color: "#fff", fontWeight: "600", fontSize: 13 },
    section:     { borderRadius: 12, padding: 14, borderWidth: 1, marginBottom: 16 },
    sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
    sectionTitle:{ fontSize: 14, fontWeight: "700" },
    syncBtn:     { flexDirection: "row", gap: 4, alignItems: "center", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 7 },
    syncTxt:     { color: "#fff", fontSize: 11, fontWeight: "600" },
    searchWrap:  { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderRadius: 9, paddingHorizontal: 11, marginBottom: 10 },
    searchInput: { flex: 1, paddingVertical: 9, fontSize: 13, padding: 0 },
    row:         { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10, borderBottomWidth: 0.5 },
    serial:      { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    serialTxt:   { fontSize: 11, fontWeight: "700" },
    rowName:     { fontSize: 13, fontWeight: "700" },
    rowSub:      { fontSize: 11 },
    rowDate:     { fontSize: 10 },
    rolePill:    { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
    roleTxt:     { fontSize: 11, fontWeight: "600" },
    acceptBtn:   { borderRadius: 7, paddingVertical: 6, paddingHorizontal: 12 },
    acceptTxt:   { color: "#fff", fontSize: 12, fontWeight: "700" },
    emptyWrap:   { alignItems: "center", paddingVertical: 24, gap: 8 },
    emptyTxt:    { fontSize: 13 },
    countTxt:    { fontSize: 11, textAlign: "center", marginTop: 10 },
  });
}