// app/system-admin/send-coins.tsx
import Ionicons from "react-native-vector-icons/Ionicons";

import AsyncStorage from "@react-native-async-storage/async-storage";

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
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
const API_VER  = "1";

const getToken    = async () => { try { return await AsyncStorage.getItem("fdh_access_token"); } catch { return null; } };
const authHeaders = async (extra: Record<string, string> = {}) => {
  const t = await getToken();
  return { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}), ...extra };
};

// ── Response-shape helpers (same tolerant approach used on other admin
// screens, since the private Swagger docs aren't available to confirm
// exact field/wrapper names) ────────────────────────────────────────────
const extractList = (json: any): any[] => {
  if (Array.isArray(json?.data?.items))   return json.data.items;
  if (Array.isArray(json?.data))          return json.data;
  if (Array.isArray(json?.items))         return json.items;
  if (Array.isArray(json))                return json;
  if (json?.data && typeof json.data === "object") {
    for (const k of Object.keys(json.data)) {
      if (Array.isArray((json.data as any)[k]) && (json.data as any)[k].length > 0) return (json.data as any)[k];
    }
  }
  if (json && typeof json === "object") {
    for (const k of Object.keys(json)) {
      if (Array.isArray((json as any)[k]) && (json as any)[k].length > 0) return (json as any)[k];
    }
  }
  return [];
};
const extractTotal = (json: any, fallback = 0): number =>
  json?.data?.totalCount ?? json?.data?.total ?? json?.totalCount ?? json?.total ?? json?.count ?? fallback;

export default function SendFDHCoinsScreen() {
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

  const [activeTab,   setActiveTab]   = useState<"patient" | "corporate">("patient");
  const [patientId,   setPatientId]   = useState("");
  const [searching,   setSearching]   = useState(false);
  const [foundPatient,setFoundPatient]= useState<null|{name:string;fdhId:string;balance:string;status:string}>(null);
  const [amount,      setAmount]      = useState("");
  const [note,        setNote]        = useState("");
  const [sending,     setSending]     = useState(false);
  const [corpId,      setCorpId]      = useState("");
  const [searchingCorp,setSearchingCorp]=useState(false);
  const [foundCorp,   setFoundCorp]   = useState<null|{name:string;orgId:string;balance:string}>(null);
  const [corpAmount,  setCorpAmount]  = useState("");
  const [corpNote,    setCorpNote]    = useState("");
  const [sendingCorp, setSendingCorp] = useState(false);

  // Cache of the full user list, fetched once from the known-working
  // GetAllUsers endpoint and reused for lookups (see fetchAllUsersFlat).
  const allUsersCache = useRef<any[] | null>(null);

  const s = styles(colors, isDark);

  // ── FIX: patient search previously called a guessed endpoint,
  // `GET /User/GetByFdhId?fdhId=...`, that isn't a real route on this
  // backend — it always 404'd, so "Patient not found" fired on every
  // search regardless of whether the FDH ID existed. This now reuses
  // `POST /SystemAdmin/GetAllUsers`, the endpoint already confirmed working
  // elsewhere in the app (approvals.tsx), fetching the full user list once
  // and matching by FDH ID client-side.
  const fetchAllUsersFlat = async (): Promise<any[]> => {
    const headers = await authHeaders();
    const PAGE_SIZE = 200;
    const MAX_PAGES = 50; // safety cap (10,000 users)
    let all: any[] = [];
    let page = 1;
    while (page <= MAX_PAGES) {
      const res = await fetch(`${API_BASE}/api/v${API_VER}/SystemAdmin/GetAllUsers`, {
        method: "POST",
        headers,
        body: JSON.stringify({ applicationId: 1, roleId: null, search: null, pageNumber: page, pageSize: PAGE_SIZE }),
      });
      if (!res.ok) break;
      const json = await res.json().catch(() => null);
      const raw = extractList(json);
      if (raw.length === 0) break;
      all = all.concat(raw);
      const total = extractTotal(json, all.length);
      if (all.length >= total || raw.length < PAGE_SIZE) break;
      page++;
    }
    return all;
  };

  const handleSearchPatient = async () => {
    const term = patientId.trim();
    if (!term) return;
    setSearching(true); setFoundPatient(null);
    try {
      if (!allUsersCache.current) {
        allUsersCache.current = await fetchAllUsersFlat();
      }
      const lower = term.toLowerCase();
      const u = allUsersCache.current.find((u: any) => {
        const fdhId = String(u.fdhId ?? u.userName ?? u.username ?? "").toLowerCase();
        return fdhId === lower || fdhId.includes(lower);
      });
      if (!u) throw new Error("Patient not found");
      setFoundPatient({
        name: u?.fullName
                ?? (u?.firstName ? `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() : null)
                ?? u?.name ?? "—",
        fdhId: u?.fdhId ?? u?.userName ?? u?.username ?? term,
        balance: u?.walletBalance != null ? `Rs. ${u.walletBalance}` : "Rs. 0",
        status: u?.isVerified ? "Active" : (u?.isEnabled === false ? "Disabled" : (u?.status ?? "—")),
      });
    } catch (e: any) {
      Alert.alert("Not Found", e?.message ?? "Patient not found.");
    } finally {
      setSearching(false);
    }
  };

  const handleSendCoins = async () => {
    if (!amount || !foundPatient) return;
    setSending(true);
    try {
      const res = await fetch(`${API_BASE}/api/v${API_VER}/Wallet/SendCoins`, { method: "POST", headers: await authHeaders(), body: JSON.stringify({ fdhId: foundPatient.fdhId, amount: Number(amount), note }) });
      if (!res.ok) throw new Error("Failed to send");
      Alert.alert("Success", `${amount} FDH-Coins sent to ${foundPatient.name}`);
      setFoundPatient(null); setPatientId(""); setAmount(""); setNote("");
    } catch (e: any) { Alert.alert("Error", e?.message ?? "Failed to send coins."); }
    finally { setSending(false); }
  };

  // ── FIX: corporate search called a guessed endpoint,
  // `GET /Organization/GetById?id=...`, that also isn't a confirmed real
  // route (same root cause as the patient search — no Swagger access to
  // verify organization endpoint names). This now tries a short list of
  // plausible route shapes that follow this backend's existing naming
  // conventions, and falls back to matching a corporate/organization-role
  // user out of the same GetAllUsers list used for patients. If none of
  // these match your backend's actual route, that's the one piece that
  // still needs the real endpoint name confirmed.
  const fetchOrganizationById = async (term: string): Promise<any | null> => {
    const headers = await authHeaders();
    const encoded = encodeURIComponent(term);

    const attempts: Array<() => Promise<Response>> = [
      () => fetch(`${API_BASE}/api/v${API_VER}/Organization/GetById?id=${encoded}`, { headers }),
      () => fetch(`${API_BASE}/api/v${API_VER}/Organization/${encoded}`, { headers }),
      () => fetch(`${API_BASE}/api/v${API_VER}/Corporate/GetById?id=${encoded}`, { headers }),
      () => fetch(`${API_BASE}/api/v${API_VER}/SystemAdmin/GetOrganizationById?id=${encoded}`, { headers }),
    ];

    for (const attempt of attempts) {
      try {
        const res = await attempt();
        if (res.ok) {
          const json = await res.json().catch(() => null);
          const o = json?.data ?? json;
          if (o && typeof o === "object" && Object.keys(o).length > 0) return o;
        }
      } catch {
        // try the next shape
      }
    }

    // Fallback: look for a corporate/organization-role user in the same
    // GetAllUsers list, matched by org/FDH ID.
    if (!allUsersCache.current) {
      allUsersCache.current = await fetchAllUsersFlat();
    }
    const lower = term.toLowerCase();
    const match = allUsersCache.current.find((u: any) => {
      const roleRaw = u.roleName ?? u.role ?? u.userRole ?? "";
      const roleStr = (typeof roleRaw === "object" ? (roleRaw?.name ?? "") : roleRaw).toLowerCase();
      const isOrgRole = roleStr.includes("corporate") || roleStr.includes("organization") || roleStr.includes("org");
      if (!isOrgRole) return false;
      const orgId = String(u.orgId ?? u.fdhId ?? u.userName ?? u.username ?? "").toLowerCase();
      return orgId === lower || orgId.includes(lower);
    });
    return match ?? null;
  };

  const handleSearchCorp = async () => {
    const term = corpId.trim();
    if (!term) return;
    setSearchingCorp(true); setFoundCorp(null);
    try {
      const o = await fetchOrganizationById(term);
      if (!o) throw new Error("Organization not found");
      setFoundCorp({
        name: o?.name ?? o?.fullName ?? o?.organizationName ?? "—",
        orgId: o?.orgId ?? o?.fdhId ?? o?.id ?? term,
        balance: o?.walletBalance != null ? `Rs. ${o.walletBalance}` : "Rs. 0",
      });
    } catch (e: any) {
      Alert.alert("Not Found", e?.message ?? "Organization not found.");
    } finally {
      setSearchingCorp(false);
    }
  };

  // The "Send Coins" button on the Corporate tab previously had no
  // onPress handler at all, so it did nothing when tapped — wired it up
  // to mirror the patient flow.
  const handleSendCorpCoins = async () => {
    if (!corpAmount || !foundCorp) return;
    setSendingCorp(true);
    try {
      const res = await fetch(`${API_BASE}/api/v${API_VER}/Wallet/SendCoins`, {
        method: "POST",
        headers: await authHeaders(),
        body: JSON.stringify({ orgId: foundCorp.orgId, amount: Number(corpAmount), note: corpNote }),
      });
      if (!res.ok) throw new Error("Failed to send");
      Alert.alert("Success", `${corpAmount} FDH-Coins sent to ${foundCorp.name}`);
      setFoundCorp(null); setCorpId(""); setCorpAmount(""); setCorpNote("");
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Failed to send coins.");
    } finally {
      setSendingCorp(false);
    }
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
            <Text style={[s.headerTitle, { color: TEXT }]}>Send FDH-Coins</Text>
            <Text style={[s.headerSub,   { color: MUTED }]}>Transfer coins to a patient or corporate account</Text>
          </View>
        </View>

        {/* Tabs */}
        <View style={[s.tabRow, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
          {(["patient", "corporate"] as const).map(t => (
            <TouchableOpacity key={t} style={[s.tab, activeTab === t && { borderBottomColor: PRIMARY, borderBottomWidth: 2.5 }]}
              onPress={() => { setActiveTab(t); setFoundPatient(null); setFoundCorp(null); }}>
              <Ionicons name={t === "patient" ? "person-outline" : "business-outline"} size={15} color={activeTab === t ? PRIMARY : MUTED} />
              <Text style={[s.tabLabel, { color: activeTab === t ? PRIMARY : MUTED }, activeTab === t && { fontWeight: "700" }]}>
                {t === "patient" ? "Patient" : "Corporate"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

          {activeTab === "patient" && (
            <View style={[s.card, { backgroundColor: SURFACE, borderColor: BORDER }]}>
              <Text style={[s.sectionTitle, { color: TEXT }]}>Search Patient</Text>
              <View style={s.searchRow}>
                <View style={[s.inputWrap, { flex: 1, backgroundColor: INPUT_BG, borderColor: BORDER }]}>
                  <Ionicons name="search-outline" size={15} color={MUTED} />
                  <TextInput style={[s.input, { color: TEXT }]} placeholder="Enter Patient FDH ID" placeholderTextColor={MUTED} value={patientId} onChangeText={setPatientId} autoCapitalize="none" />
                </View>
                <TouchableOpacity style={[s.searchBtn, { backgroundColor: PRIMARY, opacity: searching ? 0.7 : 1 }]} onPress={handleSearchPatient} disabled={searching}>
                  {searching ? <ActivityIndicator size="small" color="#fff" /> : <Text style={s.searchBtnTxt}>Search</Text>}
                </TouchableOpacity>
              </View>

              {foundPatient && (
                <View style={[s.resultBox, { backgroundColor: PRIMARY + "0D", borderColor: PRIMARY + "30" }]}>
                  <View style={s.resultTitleRow}>
                    <Ionicons name="checkmark-circle" size={16} color="#16A34A" />
                    <Text style={[s.resultTitle, { color: "#16A34A" }]}>Patient Found</Text>
                  </View>
                  <View style={s.infoGrid}>
                    {[["Name", foundPatient.name], ["FDH ID", foundPatient.fdhId], ["Balance", foundPatient.balance], ["Status", foundPatient.status]].map(([label, val]) => (
                      <View key={label} style={s.infoCell}>
                        <Text style={[s.infoLabel, { color: MUTED }]}>{label}</Text>
                        <Text style={[s.infoVal, { color: TEXT }]}>{val}</Text>
                      </View>
                    ))}
                  </View>
                  <Text style={[s.fieldLabel, { color: TEXT }]}>Amount (FDH-Coins) <Text style={{ color: "#EF4444" }}>*</Text></Text>
                  <View style={[s.inputWrap, { backgroundColor: INPUT_BG, borderColor: BORDER, marginBottom: 12 }]}>
                    <Ionicons name="wallet-outline" size={15} color={MUTED} />
                    <TextInput style={[s.input, { color: TEXT }]} placeholder="Enter amount" placeholderTextColor={MUTED} keyboardType="numeric" value={amount} onChangeText={setAmount} />
                  </View>
                  <Text style={[s.fieldLabel, { color: TEXT }]}>Reason / Note</Text>
                  <View style={[s.inputWrap, { backgroundColor: INPUT_BG, borderColor: BORDER, marginBottom: 16 }]}>
                    <Ionicons name="create-outline" size={15} color={MUTED} />
                    <TextInput style={[s.input, { color: TEXT }]} placeholder="Enter reason for sending coins" placeholderTextColor={MUTED} value={note} onChangeText={setNote} />
                  </View>
                  <TouchableOpacity style={[s.actionBtn, { backgroundColor: "#16A34A", opacity: sending ? 0.7 : 1 }]} onPress={handleSendCoins} disabled={sending}>
                    {sending ? <ActivityIndicator color="#fff" /> : <><Ionicons name="send-outline" size={16} color="#fff" /><Text style={s.actionBtnTxt}>Send Coins</Text></>}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {activeTab === "corporate" && (
            <View style={[s.card, { backgroundColor: SURFACE, borderColor: BORDER }]}>
              <Text style={[s.sectionTitle, { color: TEXT }]}>Search Corporate</Text>
              <View style={s.searchRow}>
                <View style={[s.inputWrap, { flex: 1, backgroundColor: INPUT_BG, borderColor: BORDER }]}>
                  <Ionicons name="search-outline" size={15} color={MUTED} />
                  <TextInput style={[s.input, { color: TEXT }]} placeholder="Enter Corporate ID" placeholderTextColor={MUTED} value={corpId} onChangeText={setCorpId} />
                </View>
                <TouchableOpacity style={[s.searchBtn, { backgroundColor: PRIMARY, opacity: searchingCorp ? 0.7 : 1 }]} onPress={handleSearchCorp} disabled={searchingCorp}>
                  {searchingCorp ? <ActivityIndicator size="small" color="#fff" /> : <Text style={s.searchBtnTxt}>Search</Text>}
                </TouchableOpacity>
              </View>
              {foundCorp ? (
                <View style={[s.resultBox, { backgroundColor: PRIMARY + "0D", borderColor: PRIMARY + "30" }]}>
                  <View style={s.resultTitleRow}>
                    <Ionicons name="checkmark-circle" size={16} color="#16A34A" />
                    <Text style={[s.resultTitle, { color: "#16A34A" }]}>Organization Found</Text>
                  </View>
                  <View style={s.infoGrid}>
                    {[["Name", foundCorp.name], ["Org ID", foundCorp.orgId], ["Balance", foundCorp.balance]].map(([label, val]) => (
                      <View key={label} style={s.infoCell}>
                        <Text style={[s.infoLabel, { color: MUTED }]}>{label}</Text>
                        <Text style={[s.infoVal, { color: TEXT }]}>{val}</Text>
                      </View>
                    ))}
                  </View>
                  <Text style={[s.fieldLabel, { color: TEXT }]}>Amount (FDH-Coins) <Text style={{ color: "#EF4444" }}>*</Text></Text>
                  <View style={[s.inputWrap, { backgroundColor: INPUT_BG, borderColor: BORDER, marginBottom: 12 }]}>
                    <Ionicons name="wallet-outline" size={15} color={MUTED} />
                    <TextInput style={[s.input, { color: TEXT }]} placeholder="Enter amount" placeholderTextColor={MUTED} keyboardType="numeric" value={corpAmount} onChangeText={setCorpAmount} />
                  </View>
                  <Text style={[s.fieldLabel, { color: TEXT }]}>Note</Text>
                  <View style={[s.inputWrap, { backgroundColor: INPUT_BG, borderColor: BORDER, marginBottom: 16 }]}>
                    <Ionicons name="create-outline" size={15} color={MUTED} />
                    <TextInput style={[s.input, { color: TEXT }]} placeholder="Optional note" placeholderTextColor={MUTED} value={corpNote} onChangeText={setCorpNote} />
                  </View>
                  <TouchableOpacity style={[s.actionBtn, { backgroundColor: "#16A34A", opacity: sendingCorp ? 0.7 : 1 }]} onPress={handleSendCorpCoins} disabled={sendingCorp}>
                    {sendingCorp ? <ActivityIndicator color="#fff" /> : <><Ionicons name="send-outline" size={16} color="#fff" /><Text style={s.actionBtnTxt}>Send Coins</Text></>}
                  </TouchableOpacity>
                </View>
              ) : !searchingCorp && (
                <View style={s.emptyState}>
                  <Ionicons name="business-outline" size={40} color={isDark ? "#334155" : "#CBD5E1"} />
                  <Text style={[s.emptyTxt, { color: MUTED }]}>Search for a corporate organization to send FDH-Coins</Text>
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function styles(colors: any, isDark: boolean) {
  return StyleSheet.create({
    safeArea:    { flex: 1 },
    header:      { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1 },
    backBox:     { width: 34, height: 34, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    headerTitle: { fontSize: 15, fontWeight: "700" },
    headerSub:   { fontSize: 11, marginTop: 1 },
    tabRow:      { flexDirection: "row", borderBottomWidth: 1, paddingHorizontal: 16 },
    tab:         { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 13, borderBottomWidth: 2, borderBottomColor: "transparent" },
    tabLabel:    { fontSize: 14, fontWeight: "500" },
    scroll:      { padding: 14, paddingBottom: 40 },
    card:        { borderRadius: 12, padding: 16, borderWidth: 1, marginBottom: 14 },
    sectionTitle:{ fontSize: 14, fontWeight: "700", marginBottom: 14 },
    searchRow:   { flexDirection: "row", gap: 10, alignItems: "center" },
    inputWrap:   { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12 },
    input:       { flex: 1, paddingVertical: 10, fontSize: 13 },
    searchBtn:   { paddingHorizontal: 16, paddingVertical: 11, borderRadius: 8, alignItems: "center", justifyContent: "center", minWidth: 80 },
    searchBtnTxt:{ color: "#fff", fontWeight: "700", fontSize: 13 },
    resultBox:   { marginTop: 16, borderRadius: 10, padding: 14, borderWidth: 1 },
    resultTitleRow:{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 12 },
    resultTitle: { fontSize: 13, fontWeight: "700" },
    infoGrid:    { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 16 },
    infoCell:    { width: "47%" },
    infoLabel:   { fontSize: 11, marginBottom: 2 },
    infoVal:     { fontSize: 13, fontWeight: "700" },
    fieldLabel:  { fontSize: 12, fontWeight: "600", marginBottom: 7 },
    actionBtn:   { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 10, paddingVertical: 13 },
    actionBtnTxt:{ color: "#fff", fontWeight: "700", fontSize: 14 },
    emptyState:  { alignItems: "center", paddingVertical: 48, gap: 10 },
    emptyTxt:    { fontSize: 13, textAlign: "center", maxWidth: 240 },
  });
}