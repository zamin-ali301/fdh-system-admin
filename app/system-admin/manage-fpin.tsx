// app/system-admin/manage-fpin.tsx
import Ionicons from "react-native-vector-icons/Ionicons";

import AsyncStorage from "@react-native-async-storage/async-storage";

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useState } from "react";
import {
  ActivityIndicator, Alert, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useLang } from "../../context/LangContext";
import type { RootStackParamList } from "../../navigation/types";

const API_BASE = "http://68.178.167.169/fdh";
const API_VER  = "1";

const getToken = async () => { try { return await AsyncStorage.getItem("fdh_access_token"); } catch { return null; } };
const getApplicationId = async (): Promise<string> => {
  try { return (await AsyncStorage.getItem("fdh_application_id")) ?? "1"; } catch { return "1"; }
};
const getUserId = async (): Promise<string | null> => {
  try {
    const raw = await AsyncStorage.getItem("fdh_user");
    if (!raw) return null;
    const user = JSON.parse(raw);
    return user?.id ?? user?.Id ?? user?.userId ?? user?.UserId ?? null;
  } catch { return null; }
};
const authHeaders = async () => {
  const [t, appId] = await Promise.all([getToken(), getApplicationId()]);
  return {
    "Content-Type": "application/json",
    "ApplicationId": appId,
    ...(t ? { Authorization: `Bearer ${t}` } : {}),
  };
};

const readErr = async (res: Response): Promise<string> => {
  try {
    const text = await res.text();
    try {
      const j = JSON.parse(text);
      if (j?.errors && typeof j.errors === "object")
        return Object.values(j.errors).flat().join(", ");
      return j?.message ?? j?.Message ?? j?.error ?? j?.title ?? JSON.stringify(j);
    } catch { return text || `HTTP ${res.status}`; }
  } catch { return `HTTP ${res.status}`; }
};

export default function ManageFPinScreen() {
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

  const [pin,         setPin]         = useState("");
  const [confirm,     setConfirm]     = useState("");
  const [showPin,     setShowPin]     = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading,     setLoading]     = useState(false);

  const s = styles(colors, isDark);

  const handleSetPin = async () => {
    if (!/^\d{4}$/.test(pin)) { Alert.alert("Invalid PIN", "PIN must be exactly 4 digits."); return; }
    if (pin !== confirm)      { Alert.alert("Mismatch",    "PINs don't match.");             return; }

    const userId = await getUserId();
    if (!userId) { Alert.alert("Error", "User not found. Please log in again."); return; }

    setLoading(true);
    try {
      const headers = await authHeaders();
      const url = `${API_BASE}/api/v${API_VER}/Wallet/users/${userId}/fpin/set`;
      const res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({ fpin: pin }),
      });

      if (!res.ok) {
        if (res.status === 405) {
          const allow = res.headers.get("Allow") ?? res.headers.get("allow");
          console.log(`[manage-fpin] 405 on ${url} — Allow header:`, allow);
        }
        throw new Error(await readErr(res));
      }

      Alert.alert("Done", "PIN saved.");
      setPin(""); setConfirm("");
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Could not save PIN.");
    } finally {
      setLoading(false);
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
            <Text style={[s.headerTitle, { color: TEXT }]}>F-Pin</Text>
            <Text style={[s.headerSub,   { color: MUTED }]}>4-digit wallet security PIN</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
          <View style={[s.card, { backgroundColor: SURFACE, borderColor: BORDER }]}>

            {/* Security notice */}
            <View style={[s.notice, { backgroundColor: "#21367d", borderColor: PRIMARY + "30" }]}>
              <Ionicons name="shield-checkmark-outline" size={18} color={PRIMARY} />
              <Text style={[s.noticeTxt, { color: "#b3b3b3" }]}>
                Used for wallet transactions. Do not share with anyone.
              </Text>
            </View>

            {/* Enter F-Pin */}
            <Text style={[s.label, { color: TEXT }]}>New PIN <Text style={{ color: "#EF4444" }}>*</Text></Text>
            <View style={[s.inputWrap, { backgroundColor: INPUT_BG, borderColor: BORDER }]}>
              <Ionicons name="lock-closed-outline" size={16} color={MUTED} />
              <TextInput
                style={[s.pinInput, { color: TEXT }]}
                placeholder="Enter 4 digits"
                placeholderTextColor={MUTED}
                secureTextEntry={!showPin}
                keyboardType="numeric"
                maxLength={4}
                value={pin}
                onChangeText={(v) => setPin(v.replace(/[^0-9]/g, ""))}
              />
              <TouchableOpacity onPress={() => setShowPin(v => !v)} style={s.eyeBtn}>
                <Ionicons name={showPin ? "eye-off-outline" : "eye-outline"} size={18} color={MUTED} />
              </TouchableOpacity>
            </View>

            {/* Confirm F-Pin */}
            <Text style={[s.label, { color: TEXT, marginTop: 8 }]}>Confirm <Text style={{ color: "#EF4444" }}>*</Text></Text>
            <View style={[s.inputWrap, { backgroundColor: INPUT_BG, borderColor: BORDER }]}>
              <Ionicons name="lock-closed-outline" size={16} color={MUTED} />
              <TextInput
                style={[s.pinInput, { color: TEXT }]}
                placeholder="Re-enter PIN"
                placeholderTextColor={MUTED}
                secureTextEntry={!showConfirm}
                keyboardType="numeric"
                maxLength={4}
                value={confirm}
                onChangeText={(v) => setConfirm(v.replace(/[^0-9]/g, ""))}
              />
              <TouchableOpacity onPress={() => setShowConfirm(v => !v)} style={s.eyeBtn}>
                <Ionicons name={showConfirm ? "eye-off-outline" : "eye-outline"} size={18} color={MUTED} />
              </TouchableOpacity>
            </View>

            {/* Match indicator */}
            {confirm.length > 0 && (
              <View style={s.matchRow}>
                <Ionicons name={pin === confirm ? "checkmark-circle" : "close-circle"} size={14} color={pin === confirm ? "#16A34A" : "#EF4444"} />
                <Text style={{ fontSize: 12, color: pin === confirm ? "#16A34A" : "#EF4444" }}>
                  {pin === confirm ? "Match" : "No match"}
                </Text>
              </View>
            )}

            {/* Buttons */}
            <View style={[s.btnRow, { marginTop: 24 }]}>
              <TouchableOpacity style={[s.resetBtn, { borderColor: "#FCA5A5" }]} onPress={() => { setPin(""); setConfirm(""); }}>
                <Text style={[s.resetTxt, { color: "#B91C1C" }]}>Clear</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.setBtn, { backgroundColor: "#E2F0FF", opacity: loading ? 0.7 : 1 }]} onPress={handleSetPin} disabled={loading}>
                {loading ? <ActivityIndicator color="#00549A" /> : <Text style={s.setBtnTxt}>Save PIN</Text>}
              </TouchableOpacity>
            </View>
          </View>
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
    scroll:      { padding: 14, paddingBottom: 60 },
    card:        { borderRadius: 12, padding: 18, borderWidth: 1 },
    notice:      { flexDirection: "row", alignItems: "flex-start", gap: 10, borderRadius: 10, padding: 14, borderWidth: 1, marginBottom: 22 },
    noticeTxt:   { fontSize: 13, flex: 1, lineHeight: 18 },
    label:       { fontSize: 13, fontWeight: "600", marginBottom: 8 },
    inputWrap:   { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 10, paddingHorizontal: 13 },
    pinInput:    { flex: 1, paddingVertical: 12, fontSize: 15, letterSpacing: 2 },
    eyeBtn:      { padding: 8 },
    matchRow:    { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 8 },
    btnRow:      { flexDirection: "row", gap: 12 },
    resetBtn:    { flex: 1, borderWidth: 1.5, borderRadius: 10, paddingVertical: 13, alignItems: "center" , backgroundColor: "#FCA5A5" + "18"},
    resetTxt:    { fontWeight: "700", fontSize: 14 },
    setBtn:      { flex: 2, borderRadius: 10, paddingVertical: 13, alignItems: "center" },
    setBtnTxt:   { color: "#00549A", backgroundColor: "#E2F0FF", fontWeight: "700", fontSize: 14 },
  });
}