// app/system-admin/profile.tsx
import Ionicons from "react-native-vector-icons/Ionicons";

import AsyncStorage from "@react-native-async-storage/async-storage";

import React, { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Animated,
    Modal,
    Platform,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useLang } from "../../context/LangContext";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";

// ─── Types ────────────────────────────────────────────────────────────────────
interface UserProfile {
  // Identity
  fullName?:     string;
  firstName?:    string;
  lastName?:     string;
  username?:     string;
  userName?:     string;
  // Contact
  email?:        string;
  emailAddress?: string;
  phone?:        string;
  phoneNumber?:  string;
  mobile?:       string;
  // National ID
  cnic?:         string;
  nationalId?:   string;
  nationalID?:   string;
  idNumber?:     string;
  nid?:          string;
  fdhId?:        string;
  fhirId?:       string;
  // Role / org
  role?:         string;
  designation?:  string;
  department?:   string;
  organization?: string;
  hospitalName?: string;
  // Dates
  createdAt?:    string;
  joinDate?:     string;
  dateOfBirth?:  string;
  dob?:          string;
  // Address
  address?:      string;
  city?:         string;
  province?:     string;
  country?:      string;
  // Status
  isActive?:     boolean;
  isVerified?:   boolean;
  status?:       string;
  // Account
  gender?:       string;
  bloodGroup?:   string;
  profilePicture?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const BASE_URL = "https://your-api.example.com"; // replace with actual

function pick<T>(obj: any, keys: string[]): T | undefined {
  for (const k of keys) {
    if (obj?.[k] !== undefined && obj?.[k] !== null && obj?.[k] !== "") return obj[k];
  }
  return undefined;
}

function formatDate(raw?: string): string {
  if (!raw) return "—";
  const d = new Date(raw);
  if (isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("en-US", { day: "2-digit", month: "short", year: "numeric" });
}

// ─── Info Row ─────────────────────────────────────────────────────────────────
function InfoRow({
  icon, label, value, accent, colors, isDark, copyable = false,
}: {
  icon: string; label: string; value: string;
  accent?: string; colors: any; isDark: boolean; copyable?: boolean;
}) {
  const isEmpty = !value || value === "—" || value === "";
  return (
    <View style={[irS.row, { backgroundColor: isDark ? "#1E293B" : "#F8FAFC", borderColor: isDark ? "#334155" : "#E2E8F0" }]}>
      <View style={[irS.iconBox, { backgroundColor: (accent ?? colors.primary) + "18" }]}>
        <Ionicons name={icon as any} size={16} color={accent ?? colors.primary} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[irS.label, { color: isDark ? "#64748B" : "#94A3B8" }]}>{label}</Text>
        <Text
          style={[irS.value, { color: isEmpty ? (isDark ? "#475569" : "#CBD5E1") : (isDark ? "#F1F5F9" : "#1E293B") }]}
          numberOfLines={2}
        >
          {isEmpty ? "Not provided" : value}
        </Text>
      </View>
    </View>
  );
}
const irS = StyleSheet.create({
  row:     { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 0.5 },
  iconBox: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  label:   { fontSize: 10, fontWeight: "600", letterSpacing: 0.3, marginBottom: 2, textTransform: "uppercase" },
  value:   { fontSize: 13, fontWeight: "600", lineHeight: 18 },
});

// ─── Section Header ───────────────────────────────────────────────────────────
function SectionHeader({ title, icon, colors, isDark }: { title: string; icon: string; colors: any; isDark: boolean }) {
  return (
    <View style={shS.row}>
      <View style={[shS.iconBox, { backgroundColor: colors.primary + "18" }]}>
        <Ionicons name={icon as any} size={14} color={colors.primary} />
      </View>
      <Text style={[shS.title, { color: isDark ? "#94A3B8" : "#64748B" }]}>{title}</Text>
      <View style={[shS.line, { backgroundColor: isDark ? "#1E293B" : "#E2E8F0" }]} />
    </View>
  );
}
const shS = StyleSheet.create({
  row:     { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10, marginTop: 20 },
  iconBox: { width: 26, height: 26, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  title:   { fontSize: 11, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase" },
  line:    { flex: 1, height: 1 },
});

// ─── Status Chip ──────────────────────────────────────────────────────────────
function StatusChip({ active, verified }: { active?: boolean; verified?: boolean }) {
  return (
    <View style={stS.row}>
      <View style={[stS.chip, { backgroundColor: active !== false ? "#D1FAE5" : "#FEE2E2" }]}>
        <Ionicons name={active !== false ? "checkmark-circle" : "close-circle"} size={12} color={active !== false ? "#059669" : "#DC2626"} />
        <Text style={[stS.txt, { color: active !== false ? "#059669" : "#DC2626" }]}>
          {active !== false ? "Active" : "Inactive"}
        </Text>
      </View>
      {verified !== undefined && (
        <View style={[stS.chip, { backgroundColor: verified ? "#DBEAFE" : "#FEF3C7" }]}>
          <Ionicons name={verified ? "shield-checkmark" : "shield-half"} size={12} color={verified ? "#2563EB" : "#D97706"} />
          <Text style={[stS.txt, { color: verified ? "#2563EB" : "#D97706" }]}>
            {verified ? "Verified" : "Unverified"}
          </Text>
        </View>
      )}
    </View>
  );
}
const stS = StyleSheet.create({
  row:  { flexDirection: "row", gap: 6, marginTop: 6, flexWrap: "wrap" },
  chip: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  txt:  { fontSize: 11, fontWeight: "700" },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function ProfileScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";

  const [profile,    setProfile]    = useState<UserProfile | null>(null);
  const [role,       setRole]       = useState("System Admin");
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error,      setError]      = useState<string | null>(null);

  // Edit modal
  const [editOpen,    setEditOpen]    = useState(false);
  const [editField,   setEditField]   = useState<{ key: string; label: string; value: string } | null>(null);
  const [editValue,   setEditValue]   = useState("");
  const [editSaving,  setEditSaving]  = useState(false);

  // Pulse animation for avatar
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (loading) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1.06, duration: 700, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1,    duration: 700, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulse.stopAnimation();
      pulse.setValue(1);
    }
  }, [loading]);

  // ── Load profile ──────────────────────────────────────────────────────────
  const loadProfile = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    setError(null);
    try {
      // 1. Try to get token & cached user from AsyncStorage
      const [raw, storedRole, token] = await Promise.all([
        AsyncStorage.getItem("fdh_user"),
        AsyncStorage.getItem("fdh_role"),
        AsyncStorage.getItem("fdh_access_token"),
      ]);

      if (storedRole) setRole(storedRole);

      // 2. If we have a token, try the live API first
      if (token) {
        try {
          const res = await fetch(`${BASE_URL}/api/v1/users/me`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            const data = await res.json();
            const user: UserProfile = data?.user ?? data?.data ?? data;
            setProfile(user);
            // Cache the fresh data
            await AsyncStorage.setItem("fdh_user", JSON.stringify(user));
            return;
          }
        } catch {
          // API unreachable — fall through to cached data
        }
      }

      // 3. Fall back to cached AsyncStorage data
      if (raw) {
        setProfile(JSON.parse(raw));
      } else {
        setError("No profile data found. Please log in again.");
      }
    } catch (e) {
      setError("Failed to load profile.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { loadProfile(); }, []);

  // ── Save a single field ────────────────────────────────────────────────────
  const saveField = async () => {
    if (!editField || !profile) return;
    setEditSaving(true);
    try {
      const token = await AsyncStorage.getItem("fdh_access_token");
      const body  = { [editField.key]: editValue };

      if (token) {
        await fetch(`${BASE_URL}/api/v1/users/me`, {
          method: "PATCH",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      }

      // Optimistic update
      const updated = { ...profile, [editField.key]: editValue };
      setProfile(updated);
      await AsyncStorage.setItem("fdh_user", JSON.stringify(updated));
      setEditOpen(false);
    } catch {
      Alert.alert("Error", "Could not save changes. Please try again.");
    } finally {
      setEditSaving(false);
    }
  };

  // ── Derived display values ─────────────────────────────────────────────────
  const p = profile ?? {};

  const fullName    = pick<string>(p, ["fullName", "firstName"]) ?? "—";
  const displayName = fullName !== "—" && (p as any).lastName
    ? `${fullName} ${(p as any).lastName}`.trim()
    : fullName;

  const cnic        = pick<string>(p, ["cnic", "nationalId", "nationalID", "idNumber", "nid"]) ?? "—";
  const fdhId       = pick<string>(p, ["fdhId", "fhirId", "username", "userName"]) ?? "—";
  const email       = pick<string>(p, ["email", "emailAddress"]) ?? "—";
  const phone       = pick<string>(p, ["phone", "phoneNumber", "mobile"]) ?? "—";
  const dob         = formatDate(pick<string>(p, ["dateOfBirth", "dob"]));
  const joinedAt    = formatDate(pick<string>(p, ["createdAt", "joinDate"]));
  const gender      = pick<string>(p, ["gender"]) ?? "—";
  const bloodGroup  = pick<string>(p, ["bloodGroup"]) ?? "—";
  const designation = pick<string>(p, ["designation", "role"]) ?? role;
  const department  = pick<string>(p, ["department"]) ?? "—";
  const org         = pick<string>(p, ["organization", "hospitalName"]) ?? "—";
  const address     = pick<string>(p, ["address"]) ?? "—";
  const city        = pick<string>(p, ["city"]) ?? "—";
  const province    = pick<string>(p, ["province"]) ?? "—";
  const country     = pick<string>(p, ["country"]) ?? "—";

  const initials = displayName
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "SA";

  const s = styles(colors, isDark);

  // ── Edit helper ────────────────────────────────────────────────────────────
  const openEdit = (key: string, label: string, current: string) => {
    setEditField({ key, label, value: current });
    setEditValue(current === "—" || current === "Not provided" ? "" : current);
    setEditOpen(true);
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <SafeAreaProvider>
      <SafeAreaView style={[s.safe, { backgroundColor: colors.background }]}>

        {/* ── Header ── */}
        <View style={[s.header, { backgroundColor: colors.background, borderBottomColor: colors.border }]}>
          <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={colors.primary} />
          </TouchableOpacity>
          <Text style={[s.headerTitle, { color: colors.text }]}>My Profile</Text>
          <TouchableOpacity
            style={[s.refreshBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => loadProfile(true)}
          >
            <Ionicons name="refresh-outline" size={18} color={colors.primary} />
          </TouchableOpacity>
        </View>

        {/* ── Loading skeleton ── */}
        {loading ? (
          <View style={s.loadingCenter}>
            <Animated.View style={[s.skeletonAvatar, { transform: [{ scale: pulse }], backgroundColor: isDark ? "#1E293B" : "#E2E8F0" }]} />
            <View style={[s.skeletonLine, { width: "50%", backgroundColor: isDark ? "#1E293B" : "#E2E8F0" }]} />
            <View style={[s.skeletonLine, { width: "30%", backgroundColor: isDark ? "#1E293B" : "#E2E8F0" }]} />
            <ActivityIndicator color={colors.primary} style={{ marginTop: 24 }} />
            <Text style={[s.loadingTxt, { color: isDark ? "#475569" : "#94A3B8" }]}>Loading profile…</Text>
          </View>
        ) : error ? (
          <View style={s.loadingCenter}>
            <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
            <Text style={[s.errorTxt, { color: colors.text }]}>{error}</Text>
            <TouchableOpacity style={[s.retryBtn, { backgroundColor: colors.primary }]} onPress={() => loadProfile()}>
              <Text style={s.retryTxt}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.scroll}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => loadProfile(true)}
                tintColor={colors.primary}
                colors={[colors.primary]}
              />
            }
          >
            {/* ── Hero card ── */}
            <View style={[s.heroCard, { backgroundColor: colors.primary }]}>
              {/* Avatar circle */}
              <View style={s.avatarWrap}>
                <View style={[s.avatarOuter, { borderColor: "rgba(255,255,255,0.4)" }]}>
                  <View style={[s.avatarInner, { backgroundColor: "rgba(255,255,255,0.2)" }]}>
                    <Text style={s.avatarInitials}>{initials}</Text>
                  </View>
                </View>
                <TouchableOpacity style={s.avatarEditBtn}>
                  <Ionicons name="camera-outline" size={14} color={colors.primary} />
                </TouchableOpacity>
              </View>

              <Text style={s.heroName}>{displayName}</Text>
              <Text style={s.heroRole}>{role}</Text>

              {/* FDH ID badge */}
              <View style={s.heroBadge}>
                <Ionicons name="id-card-outline" size={12} color="rgba(255,255,255,0.9)" />
                <Text style={s.heroBadgeTxt}>FDH ID · {fdhId}</Text>
              </View>

              <StatusChip
                active={p.isActive !== false}
                verified={(p as any).isVerified}
              />

              {/* Joined badge */}
              <Text style={s.heroJoined}>Member since {joinedAt}</Text>
            </View>

            {/* ── Content ── */}
            <View style={s.content}>

              {/* ─ Personal Info ─ */}
              <SectionHeader title="Personal Information" icon="person-outline" colors={colors} isDark={isDark} />

              <InfoRow icon="person-outline"    label="Full Name"    value={displayName}  colors={colors} isDark={isDark} />
              <InfoRow icon="male-female-outline" label="Gender"     value={gender}       colors={colors} isDark={isDark} />
              <InfoRow icon="calendar-outline"  label="Date of Birth" value={dob}         colors={colors} isDark={isDark} />
              <InfoRow icon="water-outline"     label="Blood Group"  value={bloodGroup}   colors={colors} isDark={isDark} accent="#EF4444" />

              {/* ─ Contact ─ */}
              <SectionHeader title="Contact Details" icon="call-outline" colors={colors} isDark={isDark} />

              <TouchableOpacity onPress={() => openEdit("email", "Email Address", email)} activeOpacity={0.75}>
                <View style={s.editableRow}>
                  <InfoRow icon="mail-outline"   label="Email Address" value={email} colors={colors} isDark={isDark} accent="#6366F1" />
                  <View style={s.editBadge}>
                    <Ionicons name="pencil-outline" size={11} color={colors.primary} />
                  </View>
                </View>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => openEdit("phone", "Phone Number", phone)} activeOpacity={0.75}>
                <View style={s.editableRow}>
                  <InfoRow icon="call-outline"   label="Phone Number"  value={phone} colors={colors} isDark={isDark} accent="#10B981" />
                  <View style={s.editBadge}>
                    <Ionicons name="pencil-outline" size={11} color={colors.primary} />
                  </View>
                </View>
              </TouchableOpacity>

              {/* ─ Identity ─ */}
              <SectionHeader title="Identity & Access" icon="shield-outline" colors={colors} isDark={isDark} />

              <InfoRow icon="card-outline"      label="CNIC / National ID" value={cnic}        colors={colors} isDark={isDark} accent="#8B5CF6" />
              <InfoRow icon="finger-print-outline" label="FDH ID"          value={fdhId}       colors={colors} isDark={isDark} accent={colors.primary} />
              <InfoRow icon="briefcase-outline" label="Designation"         value={designation} colors={colors} isDark={isDark} />
              <InfoRow icon="grid-outline"      label="Department"          value={department}  colors={colors} isDark={isDark} />
              <InfoRow icon="business-outline"  label="Organization"        value={org}         colors={colors} isDark={isDark} />

              {/* ─ Address ─ */}
              <SectionHeader title="Address" icon="location-outline" colors={colors} isDark={isDark} />

              <TouchableOpacity onPress={() => openEdit("address", "Address", address)} activeOpacity={0.75}>
                <View style={s.editableRow}>
                  <InfoRow icon="home-outline"      label="Street Address" value={address}  colors={colors} isDark={isDark} />
                  <View style={s.editBadge}>
                    <Ionicons name="pencil-outline" size={11} color={colors.primary} />
                  </View>
                </View>
              </TouchableOpacity>

              <InfoRow icon="map-outline"         label="City"     value={city}     colors={colors} isDark={isDark} />
              <InfoRow icon="flag-outline"        label="Province" value={province} colors={colors} isDark={isDark} />
              <InfoRow icon="earth-outline"       label="Country"  value={country}  colors={colors} isDark={isDark} />

              {/* ─ Account ─ */}
              <SectionHeader title="Account" icon="settings-outline" colors={colors} isDark={isDark} />

              <InfoRow icon="time-outline"  label="Account Created"  value={joinedAt}                          colors={colors} isDark={isDark} />
              <InfoRow icon="layers-outline" label="Account Status"  value={p.isActive !== false ? "Active" : "Inactive"} colors={colors} isDark={isDark} accent={p.isActive !== false ? "#10B981" : "#EF4444"} />
              <InfoRow icon="shield-checkmark-outline" label="Verification" value={(p as any).isVerified ? "Verified" : "Not Verified"} colors={colors} isDark={isDark} accent={(p as any).isVerified ? "#2563EB" : "#F59E0B"} />

              {/* ─ Danger zone ─ */}
              <View style={[s.dangerZone, { backgroundColor: isDark ? "#450A0A" : "#FFF5F5", borderColor: "#FCA5A5" }]}>
                <View style={s.dangerHeader}>
                  <Ionicons name="warning-outline" size={16} color="#EF4444" />
                  <Text style={s.dangerTitle}>Danger Zone</Text>
                </View>
                <TouchableOpacity
                  style={[s.dangerBtn, { backgroundColor: isDark ? "#7F1D1D" : "#FEE2E2" }]}
                  onPress={() => Alert.alert("Logout", "Are you sure you want to logout?", [
                    { text: "Cancel", style: "cancel" },
                    { text: "Logout", style: "destructive", onPress: async () => {
                      await Promise.all([
                        AsyncStorage.removeItem("fdh_access_token"),
                        AsyncStorage.removeItem("fdh_refresh_token"),
                        AsyncStorage.removeItem("fdh_role"),
                        AsyncStorage.removeItem("fdh_user"),
                      ]);
                      navigation.reset({ index: 0, routes: [{ name: "Login" }] });
                    }},
                  ])}
                >
                  <Ionicons name="log-out-outline" size={16} color="#EF4444" />
                  <Text style={s.dangerBtnTxt}>Logout</Text>
                </TouchableOpacity>
              </View>

              <View style={{ height: 32 }} />
            </View>
          </ScrollView>
        )}

        {/* ── Edit Modal ── */}
        <Modal visible={editOpen} transparent animationType="slide" onRequestClose={() => setEditOpen(false)}>
          <TouchableOpacity style={s.modalBackdrop} activeOpacity={1} onPress={() => setEditOpen(false)} />
          <View style={[s.editSheet, { backgroundColor: isDark ? "#0F172A" : "#FFFFFF" }]}>
            <View style={[s.sheetHandle, { backgroundColor: colors.border }]} />
            <View style={s.editHeader}>
              <Text style={[s.editTitle, { color: colors.text }]}>Edit {editField?.label}</Text>
              <TouchableOpacity onPress={() => setEditOpen(false)}>
                <Ionicons name="close" size={22} color={colors.text} />
              </TouchableOpacity>
            </View>
            <View style={s.editBody}>
              <Text style={[s.editLabel, { color: isDark ? "#64748B" : "#94A3B8" }]}>{editField?.label}</Text>
              <TextInput
                style={[s.editInput, {
                  borderColor: colors.primary,
                  color: colors.text,
                  backgroundColor: isDark ? "#1E293B" : "#F8FAFC",
                }]}
                value={editValue}
                onChangeText={setEditValue}
                placeholder={`Enter ${editField?.label}`}
                placeholderTextColor={isDark ? "#475569" : "#CBD5E1"}
                autoFocus
                autoCapitalize="none"
                keyboardType={editField?.key === "phone" ? "phone-pad" : editField?.key === "email" ? "email-address" : "default"}
              />
            </View>
            <View style={[s.editFooter, { borderTopColor: colors.border }]}>
              <TouchableOpacity style={[s.editCancelBtn, { borderColor: colors.border }]} onPress={() => setEditOpen(false)}>
                <Text style={[s.editCancelTxt, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.editSaveBtn, { backgroundColor: colors.primary, opacity: editSaving ? 0.7 : 1 }]}
                onPress={saveField}
                disabled={editSaving}
              >
                {editSaving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={s.editSaveTxt}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
function styles(colors: any, isDark: boolean) {
  return StyleSheet.create({
    safe: { flex: 1 },

    // Header
    header: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16,
      paddingTop: Platform.OS === "android" ? 14 : 8,
      paddingBottom: 10, borderBottomWidth: 0.5, gap: 10,
    },
    backBtn:     { padding: 4 },
    headerTitle: { flex: 1, fontSize: 18, fontWeight: "800" },
    refreshBtn:  { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 0.5 },

    // Loading
    loadingCenter: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 12 },
    skeletonAvatar:{ width: 90, height: 90, borderRadius: 45 },
    skeletonLine:  { height: 14, borderRadius: 7, marginVertical: 4 },
    loadingTxt:    { fontSize: 13, marginTop: 8 },
    errorTxt:      { fontSize: 14, textAlign: "center", lineHeight: 20 },
    retryBtn:      { borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12, marginTop: 8 },
    retryTxt:      { color: "#fff", fontSize: 14, fontWeight: "700" },

    scroll: { flexGrow: 1, paddingBottom: 40 },

    // Hero card
    heroCard: {
      margin: 16, borderRadius: 20, padding: 24,
      alignItems: "center",
      shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.18, shadowRadius: 12, elevation: 8,
    },
    avatarWrap:   { position: "relative", marginBottom: 14 },
    avatarOuter:  { width: 88, height: 88, borderRadius: 44, borderWidth: 3, alignItems: "center", justifyContent: "center" },
    avatarInner:  { width: 76, height: 76, borderRadius: 38, alignItems: "center", justifyContent: "center" },
    avatarInitials:{ fontSize: 28, fontWeight: "800", color: "#FFFFFF" },
    avatarEditBtn: {
      position: "absolute", bottom: 0, right: 0,
      width: 26, height: 26, borderRadius: 13,
      backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center",
      borderWidth: 2, borderColor: "#FFFFFF",
      shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.15, shadowRadius: 4, elevation: 4,
    },
    heroName:    { fontSize: 20, fontWeight: "800", color: "#FFFFFF", marginBottom: 4, textAlign: "center" },
    heroRole:    { fontSize: 13, color: "rgba(255,255,255,0.8)", marginBottom: 10, fontWeight: "500" },
    heroBadge:   { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5, marginBottom: 10 },
    heroBadgeTxt:{ fontSize: 11, fontWeight: "700", color: "rgba(255,255,255,0.95)" },
    heroJoined:  { fontSize: 10, color: "rgba(255,255,255,0.6)", marginTop: 8, fontWeight: "500" },

    // Content area
    content: { paddingHorizontal: 16 },

    // Editable row wrapper
    editableRow: { position: "relative" },
    editBadge:   {
      position: "absolute", top: 10, right: 10,
      width: 22, height: 22, borderRadius: 6,
      backgroundColor: colors.primary + "18",
      alignItems: "center", justifyContent: "center",
    },

    // Danger zone
    dangerZone:   { borderRadius: 14, borderWidth: 1, padding: 14, marginTop: 24 },
    dangerHeader: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 12 },
    dangerTitle:  { fontSize: 13, fontWeight: "800", color: "#EF4444" },
    dangerBtn:    { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11 },
    dangerBtnTxt: { fontSize: 13, fontWeight: "700", color: "#EF4444" },

    // Modal backdrop
    modalBackdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.45)" },

    // Edit bottom sheet
    editSheet: {
      position: "absolute", left: 0, right: 0, bottom: 0,
      borderTopLeftRadius: 24, borderTopRightRadius: 24,
      paddingBottom: Platform.OS === "ios" ? 34 : 20,
      shadowColor: "#000", shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.12, shadowRadius: 12, elevation: 20,
    },
    sheetHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginTop: 10, marginBottom: 6 },
    editHeader:  { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 12 },
    editTitle:   { fontSize: 16, fontWeight: "800" },
    editBody:    { paddingHorizontal: 20, paddingBottom: 16 },
    editLabel:   { fontSize: 11, fontWeight: "700", letterSpacing: 0.4, marginBottom: 6, textTransform: "uppercase" },
    editInput:   { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, fontWeight: "500" },
    editFooter:  { flexDirection: "row", gap: 10, paddingHorizontal: 20, paddingTop: 14, borderTopWidth: 0.5 },
    editCancelBtn:{ flex: 1, borderWidth: 1, borderRadius: 12, alignItems: "center", paddingVertical: 13 },
    editCancelTxt:{ fontSize: 14, fontWeight: "700" },
    editSaveBtn:  { flex: 2, borderRadius: 12, alignItems: "center", paddingVertical: 13 },
    editSaveTxt:  { fontSize: 14, fontWeight: "700", color: "#fff" },
  });
}