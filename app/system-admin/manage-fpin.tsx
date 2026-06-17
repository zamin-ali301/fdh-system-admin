// app/system-admin/manage-fpin.tsx
import Ionicons from "react-native-vector-icons/Ionicons";

import AsyncStorage from "@react-native-async-storage/async-storage";

import React, { useState } from "react";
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

const getToken    = async () => { try { return await AsyncStorage.getItem("fdh_access_token"); } catch { return null; } };
const authHeaders = async () => { const t = await getToken(); return { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) }; };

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
    if (!pin || pin.length !== 4) { Alert.alert("Invalid PIN", "F-Pin must be exactly 4 digits."); return; }
    if (pin !== confirm)           { Alert.alert("Mismatch",   "PINs do not match."); return; }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/v${API_VER}/Wallet/SetFPin`, {
        method: "POST", headers: await authHeaders(),
        body: JSON.stringify({ fPin: pin }),
      });
      if (!res.ok) throw new Error("Failed to set F-Pin");
      Alert.alert("Success", "F-Pin has been set successfully.");
      setPin(""); setConfirm("");
    } catch (e: any) { Alert.alert("Error", e?.message ?? "Failed to set F-Pin."); }
    finally { setLoading(false); }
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
            <Text style={[s.headerTitle, { color: TEXT }]}>Manage F-Pin</Text>
            <Text style={[s.headerSub,   { color: MUTED }]}>Set or update your 4-digit wallet security PIN</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
          <View style={[s.card, { backgroundColor: SURFACE, borderColor: BORDER }]}>

            {/* Security notice */}
            <View style={[s.notice, { backgroundColor: "#21367d", borderColor: PRIMARY + "30" }]}>
              <Ionicons name="shield-checkmark-outline" size={18} color={PRIMARY} />
              <Text style={[s.noticeTxt, { color: "#b3b3b3" }]}>
                F-Pin is a 4-digit security PIN used for wallet transactions. Keep it secure and do not share with anyone.
              </Text>
            </View>

            {/* Enter F-Pin */}
            <Text style={[s.label, { color: TEXT }]}>Enter F-Pin <Text style={{ color: "#EF4444" }}>*</Text></Text>
            <View style={[s.inputWrap, { backgroundColor: INPUT_BG, borderColor: BORDER }]}>
              <Ionicons name="lock-closed-outline" size={16} color={MUTED} />
              <TextInput
                style={[s.pinInput, { color: TEXT }]}
                placeholder="Enter F-Pin"
                placeholderTextColor={MUTED}
                secureTextEntry={!showPin}
                keyboardType="numeric"
                maxLength={4}
                value={pin}
                onChangeText={setPin}
              />
              <TouchableOpacity onPress={() => setShowPin(v => !v)} style={s.eyeBtn}>
                <Ionicons name={showPin ? "eye-off-outline" : "eye-outline"} size={18} color={MUTED} />
              </TouchableOpacity>
            </View>

            {/* PIN dots */}
            <View style={s.dotsRow}>
              {[0,1,2,3].map(i => (
                <View key={i} style={[s.dot, { backgroundColor: pin.length > i ? PRIMARY : (isDark ? "#334155" : "#E2E8F0") }]} />
              ))}
            </View>

            {/* Confirm F-Pin */}
            <Text style={[s.label, { color: TEXT, marginTop: 8 }]}>Confirm F-Pin <Text style={{ color: "#EF4444" }}>*</Text></Text>
            <View style={[s.inputWrap, { backgroundColor: INPUT_BG, borderColor: BORDER }]}>
              <Ionicons name="lock-closed-outline" size={16} color={MUTED} />
              <TextInput
                style={[s.pinInput, { color: TEXT }]}
                placeholder="Confirm F-Pin"
                placeholderTextColor={MUTED}
                secureTextEntry={!showConfirm}
                keyboardType="numeric"
                maxLength={4}
                value={confirm}
                onChangeText={setConfirm}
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
                  {pin === confirm ? "PINs match" : "PINs do not match"}
                </Text>
              </View>
            )}

            {/* Buttons */}
            <View style={[s.btnRow, { marginTop: 24 }]}>
              <TouchableOpacity style={[s.resetBtn, { borderColor: BORDER }]} onPress={() => { setPin(""); setConfirm(""); }}>
                <Text style={[s.resetTxt, { color: MUTED }]}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.setBtn, { backgroundColor: PRIMARY, opacity: loading ? 0.7 : 1 }]} onPress={handleSetPin} disabled={loading}>
                {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.setBtnTxt}>Set F-Pin</Text>}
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
    pinInput:    { flex: 1, paddingVertical: 12, fontSize: 20, letterSpacing: 8 },
    eyeBtn:      { padding: 8 },
    dotsRow:     { flexDirection: "row", justifyContent: "center", gap: 10, marginTop: 12, marginBottom: 4 },
    dot:         { width: 10, height: 10, borderRadius: 5 },
    matchRow:    { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 8 },
    btnRow:      { flexDirection: "row", gap: 12 },
    resetBtn:    { flex: 1, borderWidth: 1.5, borderRadius: 10, paddingVertical: 13, alignItems: "center" },
    resetTxt:    { fontWeight: "700", fontSize: 14 },
    setBtn:      { flex: 2, borderRadius: 10, paddingVertical: 13, alignItems: "center" },
    setBtnTxt:   { color: "#ffffff", fontWeight: "700", fontSize: 14 },
  });
}