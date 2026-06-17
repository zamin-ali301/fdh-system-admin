// app/system-admin/otp-bypass.tsx
<<<<<<< HEAD
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
=======
import Ionicons from "react-native-vector-icons/Ionicons";

import AsyncStorage from "@react-native-async-storage/async-storage";

>>>>>>> 5399326 (add new fdh admin account creation screen)
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useLang } from "../../context/LangContext";
<<<<<<< HEAD
=======
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";
>>>>>>> 5399326 (add new fdh admin account creation screen)

const API_BASE = "http://68.178.167.169/fdh";

const getToken = async () => {
  try { return await AsyncStorage.getItem("fdh_access_token"); } catch { return null; }
};

const authHeaders = async (): Promise<Record<string, string>> => {
  const token = await getToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

interface UserResult {
  userId:   number;
  userName: string;
  fullName: string;
  email:    string;
  fdhId:    string;
  isActive?: boolean;
}

const parseUser = (u: any): UserResult => ({
  userId:   u.userId   ?? u.UserId   ?? u.id   ?? 0,
  userName: u.userName ?? u.UserName ?? u.username ?? u.Username ?? "",
  fullName: u.fullName ?? u.FullName ?? u.name   ?? u.Name      ?? "—",
  email:    u.email    ?? u.Email    ?? "—",
  fdhId:    u.fdhId    ?? u.FdhId    ?? u.fdhID  ?? u.FDHID     ?? "",
  isActive: u.isActive ?? u.IsActive ?? u.active ?? true,
});

const extractList = (json: any): any[] =>
  Array.isArray(json?.items)       ? json.items      :
  Array.isArray(json?.data?.items) ? json.data.items :
  Array.isArray(json?.data)        ? json.data       :
  Array.isArray(json)              ? json            :
  json?.data ? [json.data]         : [];

export default function OtpBypassScreen() {
<<<<<<< HEAD
  const router = useRouter();
=======
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
>>>>>>> 5399326 (add new fdh admin account creation screen)
  const { colors, theme } = useLang();
  const isDark  = theme === "dark";
  const PRIMARY = colors.primary ?? "#2563EB";
  const s = styles(isDark, PRIMARY);

  const [fdhId,         setFdhId]         = useState("");
  const [searchLoading, setSearchLoading] = useState(false);
  const [bypassLoading, setBypassLoading] = useState(false);
  const [foundUser,     setFoundUser]     = useState<UserResult | null>(null);
  const [bypassDone,    setBypassDone]    = useState(false);
  const [debugLog,      setDebugLog]      = useState<string[]>([]);

  const log = (msg: string) => {
    console.log("[OtpBypass]", msg);
    setDebugLog(prev => [...prev.slice(-6), msg]);
  };

  const handleSearch = async () => {
    const query = fdhId.trim();
    if (!query) { Alert.alert("Validation", "Please enter an FDH ID."); return; }
    try {
      setSearchLoading(true); setFoundUser(null); setBypassDone(false); setDebugLog([]);
      const headers = await authHeaders();
      let match: UserResult | null = null;

      if (!match) {
        log(`Attempt 1: users-list-search?fdhId=${query}`);
        try {
          const res = await fetch(`${API_BASE}/api/v1/SystemAdmin/users-list-search?fdhId=${encodeURIComponent(query)}&page=1&pageSize=20`, { headers });
          log(`Attempt 1 status: ${res.status}`);
          if (res.ok) {
            const json = await res.json();
            const list = extractList(json);
            log(`Attempt 1 items: ${list.length}`);
            match = list.map(parseUser).find(u => u.fdhId.toLowerCase() === query.toLowerCase()) ?? (list.length > 0 ? parseUser(list[0]) : null);
          }
        } catch (e: any) { log(`Attempt 1 error: ${e.message}`); }
      }

      if (!match) {
        log(`Attempt 2: users-list-search?search=${query}`);
        try {
          const res = await fetch(`${API_BASE}/api/v1/SystemAdmin/users-list-search?search=${encodeURIComponent(query)}&page=1&pageSize=20`, { headers });
          log(`Attempt 2 status: ${res.status}`);
          if (res.ok) {
            const json = await res.json();
            const list = extractList(json);
            log(`Attempt 2 items: ${list.length}`);
            match = list.map(parseUser).find(u => u.fdhId.toLowerCase() === query.toLowerCase()) ?? (list.length > 0 ? parseUser(list[0]) : null);
          }
        } catch (e: any) { log(`Attempt 2 error: ${e.message}`); }
      }

      if (!match) {
        log(`Attempt 3: treating FDH ID as username directly`);
        match = { userId: 0, userName: query, fullName: query, email: "—", fdhId: query, isActive: true };
      }

      if (match) { setFoundUser(match); log(`Found: ${match.fullName} (@${match.userName})`); }
      else { Alert.alert("Not Found", "No user found with this FDH ID."); }
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Something went wrong.");
    } finally { setSearchLoading(false); }
  };

  const handleBypass = async () => {
    if (!foundUser?.userName) { Alert.alert("Error", "User not loaded. Please search first."); return; }
    Alert.alert("Confirm Bypass", `Bypass OTP verification for ${foundUser.fullName}?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Bypass", style: "destructive", onPress: async () => {
        try {
          setBypassLoading(true);
          const headers = await authHeaders();
          const url = `${API_BASE}/api/v1/SystemAdmin/BypassOtpVerification/${encodeURIComponent(foundUser.userName)}`;
          log(`Bypass PUT: ${url}`);
          const res = await fetch(url, { method: "PUT", headers });
          log(`Bypass status: ${res.status}`);
          const txt = await res.text();
          log(`Bypass body: ${txt.slice(0, 120)}`);
          if (!res.ok) {
            let msg = `Bypass failed (${res.status})`;
            try { const j = JSON.parse(txt); msg = j?.message ?? j?.title ?? msg; } catch {}
            throw new Error(msg);
          }
          setBypassDone(true);
        } catch (e: any) { Alert.alert("Error", e?.message ?? "Bypass failed."); }
        finally { setBypassLoading(false); }
      }},
    ]);
  };

  const handleClear = () => { setFdhId(""); setFoundUser(null); setBypassDone(false); setDebugLog([]); };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safeArea}>

        {/* ── Header (hospital-group style) ── */}
        <View style={s.header}>
<<<<<<< HEAD
          <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
=======
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
>>>>>>> 5399326 (add new fdh admin account creation screen)
            <Ionicons name="arrow-back" size={18} color={PRIMARY} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>OTP Bypass</Text>
            <Text style={s.headerSub}>Bypass OTP verification for users</Text>
          </View>
        </View>

        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">

            <View style={s.banner}>
              <View style={s.bannerIconWrap}>
                <Ionicons name="shield-checkmark-outline" size={30} color="#fff" />
              </View>
              <Text style={s.bannerTitle}>OTP Bypass</Text>
              <Text style={s.bannerSub}>Bypass OTP verification for users</Text>
            </View>

            <View style={s.infoBox}>
              <Ionicons name="information-circle" size={17} color="#3B82F6" style={{ marginTop: 1 }} />
              <Text style={s.infoText}>
                <Text style={{ fontWeight: "800" }}>Important: </Text>
                This bypasses OTP for the specified user. Use carefully and only when necessary.
              </Text>
            </View>

            <View style={s.card}>
              <Text style={s.sectionTitle}>Find User by FDH ID</Text>
              <Text style={s.label}>FDH ID <Text style={s.req}>*</Text></Text>
              <TextInput
                style={s.input} value={fdhId}
                onChangeText={v => { setFdhId(v); setFoundUser(null); setBypassDone(false); }}
                placeholder="Enter FDH ID" placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                autoCapitalize="none" autoCorrect={false}
              />
              <Text style={s.helperText}>Enter the FDH ID to look up the user before bypassing.</Text>
              <View style={s.btnRow}>
                <TouchableOpacity style={[s.searchBtn, { backgroundColor: PRIMARY }, searchLoading && { opacity: 0.7 }]} onPress={handleSearch} disabled={searchLoading} activeOpacity={0.85}>
                  {searchLoading ? <ActivityIndicator color="#fff" size="small" /> : <><Ionicons name="search-outline" size={15} color="#fff" /><Text style={s.searchBtnTxt}>Search User</Text></>}
                </TouchableOpacity>
                <TouchableOpacity style={s.clearBtn} onPress={handleClear} activeOpacity={0.8}>
                  <Text style={s.clearBtnTxt}>Clear</Text>
                </TouchableOpacity>
              </View>
            </View>

            {debugLog.length > 0 && (
              <View style={s.debugBox}>
                <Text style={s.debugTitle}>Debug Log</Text>
                {debugLog.map((l, i) => <Text key={i} style={s.debugLine}>{l}</Text>)}
              </View>
            )}

            {foundUser && (
              <View style={s.card}>
                <View style={s.userHead}>
                  <View style={[s.avatar, { backgroundColor: PRIMARY + "20" }]}>
                    <Text style={[s.avatarTxt, { color: PRIMARY }]}>
                      {foundUser.fullName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.userName}>{foundUser.fullName}</Text>
                    {foundUser.userName !== foundUser.fdhId && <Text style={s.userSub}>@{foundUser.userName}</Text>}
                  </View>
                  <View style={[s.badge, { backgroundColor: foundUser.isActive ? "#D1FAE5" : "#FEE2E2" }]}>
                    <Text style={[s.badgeTxt, { color: foundUser.isActive ? "#065F46" : "#991B1B" }]}>
                      {foundUser.isActive ? "Active" : "Inactive"}
                    </Text>
                  </View>
                </View>
                <View style={s.divider} />
                {[{ label: "Email", val: foundUser.email }, { label: "FDH ID", val: foundUser.fdhId || "—" }, { label: "Username", val: foundUser.userName ? `@${foundUser.userName}` : "—" }].map(({ label, val }) => (
                  <View key={label} style={s.infoRow}>
                    <Text style={s.infoLabel}>{label}</Text>
                    <Text style={s.infoVal} numberOfLines={1}>{val}</Text>
                  </View>
                ))}
                <View style={s.divider} />
                {bypassDone ? (
                  <View style={s.successBanner}>
                    <Ionicons name="checkmark-circle" size={18} color="#16A34A" />
                    <Text style={s.successTxt}>OTP bypass applied successfully.</Text>
                  </View>
                ) : (
                  <TouchableOpacity style={[s.bypassBtn, bypassLoading && { opacity: 0.7 }]} onPress={handleBypass} disabled={bypassLoading} activeOpacity={0.85}>
                    {bypassLoading ? <ActivityIndicator color="#fff" size="small" /> : <><Ionicons name="shield-checkmark-outline" size={15} color="#fff" /><Text style={s.bypassBtnTxt}>Bypass OTP for this User</Text></>}
                  </TouchableOpacity>
                )}
              </View>
            )}

            <View style={s.warningBox}>
              <Ionicons name="warning" size={17} color="#F59E0B" style={{ marginTop: 1 }} />
              <Text style={s.warningText}>
                <Text style={{ fontWeight: "800" }}>Security Note: </Text>
                This action is logged and monitored. Only bypass OTP for legitimate reasons.
              </Text>
            </View>

          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function styles(isDark: boolean, PRIMARY: string) {
  const TEXT     = isDark ? "#F1F5F9" : "#111827";
  const MUTED    = isDark ? "#64748B" : "#6B7280";
  const BG       = isDark ? "#0D1117" : "#F1F5F9";
  const SURFACE  = isDark ? "#111827" : "#FFFFFF";
  const BORDER   = isDark ? "#1E293B" : "#E5E7EB";
  const INPUT_BG = isDark ? "#1E293B" : "#FFFFFF";

  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: BG },

    // ── Header (hospital-group style) ──────────────────────────────
    header: {
      flexDirection: "row", alignItems: "center", gap: 10,
      paddingHorizontal: 14,
      paddingTop: Platform.OS === "android" ? 14 : 8,
      paddingBottom: 12,
      backgroundColor: SURFACE,
      borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    backBtn: {
      width: 34, height: 34, borderRadius: 8,
      backgroundColor: PRIMARY + "18",
      alignItems: "center", justifyContent: "center",
    },
    headerTitle: { fontSize: 15, fontWeight: "700", color: TEXT },
    headerSub:   { fontSize: 11, color: MUTED, marginTop: 1 },
    // ──────────────────────────────────────────────────────────────

    scroll: { padding: 14, paddingBottom: 40 },

    banner: {
      backgroundColor: "#172554", borderRadius: 16,
      alignItems: "center", paddingVertical: 24, paddingHorizontal: 20, marginBottom: 12,
    },
    bannerIconWrap: {
      width: 52, height: 52, borderRadius: 26,
      backgroundColor: "rgba(255,255,255,0.18)",
      alignItems: "center", justifyContent: "center", marginBottom: 10,
    },
    bannerTitle: { color: "#fff", fontSize: 20, fontWeight: "800" },
    bannerSub:   { color: "#E5E7EB", fontSize: 13, marginTop: 4, textAlign: "center" },

    infoBox: {
      flexDirection: "row", alignItems: "flex-start", gap: 10,
      borderWidth: 1.2, borderColor: "#38BDF8", borderRadius: 12,
      padding: 12, marginBottom: 12,
      backgroundColor: isDark ? "#172554" : "#F0F9FF",
    },
    infoText: { flex: 1, fontSize: 13, lineHeight: 20, color: isDark ? "#E2E8F0" : "#0F172A" },

    card: {
      backgroundColor: SURFACE, borderRadius: 14,
      borderWidth: 1, borderColor: BORDER,
      padding: 14, marginBottom: 12, elevation: 2,
    },
    sectionTitle: { fontSize: 14, fontWeight: "700", color: TEXT, marginBottom: 12 },
    label:        { fontSize: 13, fontWeight: "600", color: TEXT, marginBottom: 6 },
    req:          { color: "#EF4444" },
    input: {
      borderWidth: 1, borderColor: BORDER, borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: Platform.OS === "android" ? 10 : 13,
      fontSize: 14, color: TEXT, backgroundColor: INPUT_BG, marginBottom: 6,
    },
    helperText: { fontSize: 12, color: MUTED, marginBottom: 14, lineHeight: 18 },

    btnRow:    { flexDirection: "row", gap: 10 },
    searchBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 10, paddingVertical: 12 },
    searchBtnTxt: { color: "#fff", fontSize: 14, fontWeight: "700" },
    clearBtn: { paddingHorizontal: 18, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: BORDER, backgroundColor: INPUT_BG, alignItems: "center" },
    clearBtnTxt: { fontSize: 14, fontWeight: "600", color: MUTED },

    debugBox:  { backgroundColor: isDark ? "#0F172A" : "#F8FAFC", borderWidth: 1, borderColor: BORDER, borderRadius: 10, padding: 10, marginBottom: 12 },
    debugTitle:{ fontSize: 11, fontWeight: "700", color: MUTED, marginBottom: 4 },
    debugLine: { fontSize: 10, color: MUTED, lineHeight: 16, fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace" },

    userHead:  { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
    avatar:    { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    avatarTxt: { fontSize: 14, fontWeight: "800" },
    userName:  { fontSize: 14, fontWeight: "700", color: TEXT },
    userSub:   { fontSize: 12, color: MUTED, marginTop: 2 },
    badge:     { borderRadius: 20, paddingHorizontal: 9, paddingVertical: 3, flexShrink: 0 },
    badgeTxt:  { fontSize: 11, fontWeight: "700" },
    divider:   { height: 1, backgroundColor: BORDER, marginVertical: 10 },
    infoRow:   { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 5 },
    infoLabel: { fontSize: 13, fontWeight: "600", color: MUTED },
    infoVal:   { fontSize: 13, fontWeight: "600", color: TEXT, flexShrink: 1, marginLeft: 12, textAlign: "right" },

    bypassBtn:     { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#EF4444", borderRadius: 10, paddingVertical: 13 },
    bypassBtnTxt:  { color: "#fff", fontSize: 14, fontWeight: "700" },
    successBanner: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#D1FAE5", borderRadius: 10, padding: 12 },
    successTxt:    { flex: 1, fontSize: 13, fontWeight: "600", color: "#065F46" },

    warningBox: {
      flexDirection: "row", alignItems: "flex-start", gap: 10,
      borderWidth: 1.2, borderColor: "#FB923C", borderRadius: 12, padding: 12,
      backgroundColor: isDark ? "#422006" : "#FFF7ED",
    },
    warningText: { flex: 1, fontSize: 13, lineHeight: 20, color: isDark ? "#FED7AA" : "#9A3412" },
  });
}