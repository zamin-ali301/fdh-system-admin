// app/corporate/CorporateProfileScreen.tsx
import Ionicons from "react-native-vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useLang } from "../../context/LangContext";

const API_BASE = "http://68.178.167.169/fdh";

interface ProfileData {
  userId:           string;
  fullName:         string;
  firstName:        string;
  username:         string;
  email:            string;
  phoneNumber:      string;
  cnic:             string;
  organization:     string;
  fhirOrganizationId: string;
  coverages:        any[];
  dependents:       any[];
}

// ─── Header ───────────────────────────────────────────────────────────────────
function ScreenHeader({ title, subtitle, onBack, colors }: {
  title: string; subtitle: string; onBack: () => void; colors: any;
}) {
  return (
    <View style={[hdr.wrapper, { backgroundColor: colors.background, borderBottomColor: colors.border }]}>
      <TouchableOpacity onPress={onBack} style={[hdr.backBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        <Ionicons name="arrow-back" size={20} color={colors.primary} />
      </TouchableOpacity>
      <View style={hdr.textBox}>
        <Text style={[hdr.title, { color: colors.text }]}>{title}</Text>
        <Text style={[hdr.subtitle, { color: colors.textMuted }]}>{subtitle}</Text>
      </View>
    </View>
  );
}
const hdr = StyleSheet.create({
  wrapper:  { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, paddingTop: Platform.OS === "android" ? 44 : 14 },
  backBtn:  { width: 38, height: 38, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center", marginRight: 12 },
  textBox:  { flex: 1 },
  title:    { fontSize: 18, fontWeight: "800" },
  subtitle: { fontSize: 12, marginTop: 1 },
});

// ─── Info Row ─────────────────────────────────────────────────────────────────
function InfoRow({ icon, label, value, colors }: { icon: string; label: string; value: string; colors: any }) {
  return (
    <View style={[row.wrapper, { borderBottomColor: colors.border }]}>
      <View style={[row.iconBox, { backgroundColor: colors.primary + "15" }]}>
        <Ionicons name={icon as any} size={16} color={colors.primary} />
      </View>
      <View style={row.content}>
        <Text style={[row.label, { color: colors.textMuted }]}>{label}</Text>
        <Text style={[row.value, { color: colors.text }]}>{value ?? "—"}</Text>
      </View>
    </View>
  );
}
const row = StyleSheet.create({
  wrapper: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  iconBox: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  content: { flex: 1 },
  label:   { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 2 },
  value:   { fontSize: 14, fontWeight: "600" },
});

// ─── Stat Card ────────────────────────────────────────────────────────────────
function StatCard({ label, value, icon, color }: { label: string; value: number; icon: string; color: string }) {
  return (
    <View style={[sc.box, { backgroundColor: color + "12", borderColor: color + "30" }]}>
      <Ionicons name={icon as any} size={22} color={color} />
      <Text style={[sc.val, { color }]}>{value}</Text>
      <Text style={[sc.label, { color }]}>{label}</Text>
    </View>
  );
}
const sc = StyleSheet.create({
  box:   { flex: 1, borderRadius: 14, borderWidth: 1, alignItems: "center", paddingVertical: 14, gap: 4 },
  val:   { fontSize: 24, fontWeight: "900" },
  label: { fontSize: 11, fontWeight: "700" },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function CorporateProfileScreen() {
  const navigation = useNavigation<any>();
  const { colors } = useLang();
  const [profile, setProfile]       = useState<ProfileData | null>(null);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError]           = useState("");

  const fetchProfile = useCallback(async (isRefresh = false) => {
    try {
      isRefresh ? setRefreshing(true) : setLoading(true);
      setError("");
      const token = await AsyncStorage.getItem("fdh_access_token");
      const res   = await fetch(`${API_BASE}/api/v1/Corporate/me/employee-details`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      });
      const json  = await res.json();
      if (res.ok && json?.data) {
        setProfile(json.data);
      } else {
        setError(json?.message ?? "Failed to load profile.");
      }
    } catch (e: any) {
      setError(e?.message ?? "Network error.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchProfile(); }, []);

  const handleLogout = async () => {
    await Promise.all([
      AsyncStorage.removeItem("fdh_access_token"),
      AsyncStorage.removeItem("fdh_refresh_token"),
      AsyncStorage.removeItem("fdh_role"),
      AsyncStorage.removeItem("fdh_user"),
    ]);
    navigation.reset({ index: 0, routes: [{ name: "Login" }] });
  };

  const s = styles(colors);
  const initials = profile?.fullName?.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase() ?? "CA";

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="My Profile"
        subtitle="Corporate Admin account details"
        onBack={() => navigation.goBack()}
        colors={colors}
      />

      {loading ? (
        <ActivityIndicator color={colors.primary} size="large" style={s.loader} />
      ) : error ? (
        <View style={s.errorBox}>
          <Ionicons name="alert-circle-outline" size={40} color="#EF4444" />
          <Text style={[s.errorText, { color: colors.text }]}>{error}</Text>
          <TouchableOpacity style={[s.retryBtn, { backgroundColor: colors.primary }]} onPress={() => fetchProfile()}>
            <Text style={s.retryTxt}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={s.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchProfile(true)} colors={[colors.primary]} />}
        >
          {/* Avatar */}
          <View style={s.avatarSection}>
            <View style={[s.avatar, { backgroundColor: colors.primary + "20", borderColor: colors.primary }]}>
              <Text style={[s.avatarTxt, { color: colors.primary }]}>{initials}</Text>
            </View>
            <Text style={[s.name, { color: colors.text }]}>{profile?.fullName ?? "—"}</Text>
            <View style={[s.roleBadge, { backgroundColor: colors.primary + "15", borderColor: colors.primary + "40" }]}>
              <Ionicons name="shield-checkmark" size={14} color={colors.primary} />
              <Text style={[s.roleText, { color: colors.primary }]}>Corporate Admin</Text>
            </View>
          </View>

          {/* Stats */}
          <View style={s.statsRow}>
            <StatCard label="Coverages"  value={profile?.coverages?.length  ?? 0} icon="shield-checkmark-outline" color={colors.primary} />
            <StatCard label="Dependents" value={profile?.dependents?.length ?? 0} icon="people-outline"           color="#10B981" />
          </View>

          {/* Personal Info */}
          <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[s.cardTitle, { color: colors.text }]}>Personal Information</Text>
            <InfoRow icon="person-outline"    label="Full Name"     value={profile?.fullName    ?? "—"} colors={colors} />
            <InfoRow icon="at-outline"        label="Username"      value={profile?.username     ?? "—"} colors={colors} />
            <InfoRow icon="mail-outline"      label="Email"         value={profile?.email        ?? "—"} colors={colors} />
            <InfoRow icon="call-outline"      label="Phone"         value={profile?.phoneNumber  ?? "—"} colors={colors} />
            <InfoRow icon="card-outline"      label="CNIC"          value={profile?.cnic         ?? "—"} colors={colors} />
          </View>

          {/* Organization Info */}
          <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[s.cardTitle, { color: colors.text }]}>Organization</Text>
            <InfoRow icon="business-outline"  label="Organization"     value={profile?.organization        ?? "—"} colors={colors} />
            <InfoRow icon="fingerprint-outline" label="FHIR Org ID"    value={profile?.fhirOrganizationId  ?? "—"} colors={colors} />
            <InfoRow icon="key-outline"       label="User ID"          value={profile?.userId              ?? "—"} colors={colors} />
          </View>

          {/* Logout */}
          <TouchableOpacity
            style={[s.logoutBtn, { borderColor: "#EF4444" }]}
            onPress={handleLogout}
          >
            <Ionicons name="log-out-outline" size={20} color="#EF4444" />
            <Text style={s.logoutTxt}>Logout</Text>
          </TouchableOpacity>

        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function styles(colors: any) {
  return StyleSheet.create({
    safe:          { flex: 1 },
    loader:        { flex: 1, justifyContent: "center" },
    scroll:        { padding: 16, paddingBottom: 40 },
    avatarSection: { alignItems: "center", marginBottom: 20 },
    avatar:        { width: 88, height: 88, borderRadius: 44, alignItems: "center", justifyContent: "center", borderWidth: 2, marginBottom: 12 },
    avatarTxt:     { fontSize: 30, fontWeight: "900" },
    name:          { fontSize: 20, fontWeight: "800", marginBottom: 8 },
    roleBadge:     { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6, borderWidth: 1 },
    roleText:      { fontSize: 13, fontWeight: "700" },
    statsRow:      { flexDirection: "row", gap: 12, marginBottom: 16 },
    card:          { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 16 },
    cardTitle:     { fontSize: 15, fontWeight: "800", marginBottom: 8 },
    errorBox:      { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
    errorText:     { fontSize: 14, textAlign: "center", paddingHorizontal: 32 },
    retryBtn:      { borderRadius: 10, paddingHorizontal: 28, paddingVertical: 12 },
    retryTxt:      { color: "#fff", fontWeight: "700" },
    logoutBtn:     { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 14, borderWidth: 1.5, paddingVertical: 14, marginTop: 4 },
    logoutTxt:     { color: "#EF4444", fontWeight: "800", fontSize: 15 },
  });
}