import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { doc, getDoc } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors, useThemeLanguage } from "../context/LangContext";
import { logoutUser } from "../controllers/authController";
import { auth, db } from "../services/firebase";

type AdminProfile = {
  fullName:  string;
  email:     string;
  phone:     string;
  role:      string;
  uid:       string;
  createdAt: any;
};

export default function CorporateProfileScreen() {
  const router = useRouter();
  const { t, colors } = useThemeLanguage();
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const user = auth.currentUser;
        if (!user) return;
        const snap = await getDoc(doc(db, "users", user.uid));
        if (snap.exists()) setProfile(snap.data() as AdminProfile);
      } catch (e) {
        console.error("Error fetching profile:", e);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const handleLogout = async () => {
    await logoutUser();
    router.replace("/login");
  };

  const infoItems = profile
    ? [
        { icon: "person-outline",           label: "Full Name",  value: profile.fullName  || "—" },
        { icon: "mail-outline",             label: "Email",      value: profile.email     || "—" },
        { icon: "call-outline",             label: "Phone",      value: profile.phone     || "—" },
        { icon: "shield-checkmark-outline", label: "Role",       value: profile.role      || "—" },
        { icon: "id-card-outline",          label: "FDH ID",     value: "CorpAdmin01"              },
        { icon: "business-outline",         label: "Company",    value: "First Digital Healthcare" },
        { icon: "location-outline",         label: "Location",   value: "Islamabad, Pakistan"      },
      ]
    : [];

  const styles = createStyles(colors);

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t.myProfile}</Text>
        <TouchableOpacity
          style={styles.settingsBtn}
          onPress={() => router.push("/settings")}
        >
          <Ionicons name="settings-outline" size={22} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Avatar */}
          <View style={styles.avatarSection}>
            <View style={styles.avatarCircle}>
              <Image
                source={require("../assets/images/icon.png")}
                style={styles.avatarImage}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.adminName}>{profile?.fullName || "FDH Admin"}</Text>
            <View style={styles.verifiedRow}>
              <Ionicons name="checkmark-circle" size={16} color={colors.success} />
              <Text style={styles.verifiedText}>{t.verifiedProfile}</Text>
            </View>
            <View style={styles.roleBadge}>
              <MaterialCommunityIcons name="shield-account-outline" size={14} color={colors.primary} />
              <Text style={styles.roleText}>{t.administrator}</Text>
            </View>
          </View>

          {/* Stats Row */}
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statNum}>24</Text>
              <Text style={styles.statLabel}>{t.activeCases}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statNum}>138</Text>
              <Text style={styles.statLabel}>{t.employees}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statNum}>12</Text>
              <Text style={styles.statLabel}>{t.pendingGOPs}</Text>
            </View>
          </View>

          {/* Info Card */}
          <View style={styles.infoCard}>
            <Text style={styles.sectionTitle}>{t.accountInfo}</Text>
            {infoItems.map((item) => (
              <View key={item.label} style={styles.infoRow}>
                <View style={styles.infoIconBox}>
                  <Ionicons name={item.icon as any} size={18} color={colors.primary} />
                </View>
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>{item.label}</Text>
                  <Text style={styles.infoValue}>{item.value}</Text>
                </View>
              </View>
            ))}
          </View>

          {/* Logout */}
          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={20} color="#fff" />
            <Text style={styles.logoutText}>{t.signOut}</Text>
          </TouchableOpacity>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function createStyles(colors: Colors) {
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 16, paddingTop: Platform.OS === "android" ? 14 : 8,
      paddingBottom: 12, backgroundColor: colors.topBar,
      borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    backBtn:       { padding: 4 },
    settingsBtn:   { padding: 4 },
    headerTitle:   { fontSize: 16, fontWeight: "700", color: colors.text },
    center:        { flex: 1, alignItems: "center", justifyContent: "center" },
    scrollContent: { paddingBottom: 40, paddingTop: 10 },
    avatarSection: { alignItems: "center", paddingVertical: 24 },
    avatarCircle: {
      width: 100, height: 100, borderRadius: 50,
      backgroundColor: colors.infoBoxBg, borderWidth: 3, borderColor: colors.primary,
      alignItems: "center", justifyContent: "center", marginBottom: 12,
      shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15, shadowRadius: 10, elevation: 6,
    },
    avatarImage:  { width: 72, height: 72 },
    adminName:    { fontSize: 20, fontWeight: "800", color: colors.text, marginBottom: 6 },
    verifiedRow:  { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 8 },
    verifiedText: { color: colors.success, fontWeight: "600", fontSize: 13 },
    roleBadge: {
      flexDirection: "row", alignItems: "center", gap: 4,
      backgroundColor: colors.primaryLight, borderRadius: 20,
      paddingHorizontal: 14, paddingVertical: 5,
    },
    roleText:  { color: colors.primary, fontWeight: "600", fontSize: 13 },
    statsRow: {
      flexDirection: "row", gap: 10,
      paddingHorizontal: 16, marginBottom: 16,
    },
    statCard: {
      flex: 1, backgroundColor: colors.card, borderRadius: 14, padding: 14,
      alignItems: "center", elevation: 3,
      shadowColor: colors.shadow, shadowOffset: { width: 0, height: 2 },
      shadowOpacity: colors.shadowOpacity, shadowRadius: 6,
    },
    statNum:   { fontSize: 22, fontWeight: "800", color: colors.statNum },
    statLabel: { fontSize: 10, color: colors.textMuted, marginTop: 2, textAlign: "center" },
    infoCard: {
      marginHorizontal: 16, backgroundColor: colors.card,
      borderRadius: 16, padding: 16, marginBottom: 16,
      elevation: 3, shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: colors.shadowOpacity, shadowRadius: 6,
    },
    sectionTitle: { fontSize: 14, fontWeight: "700", color: colors.primary, marginBottom: 14 },
    infoRow: {
      flexDirection: "row", alignItems: "center", gap: 12,
      paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    infoIconBox: {
      width: 36, height: 36, borderRadius: 10,
      backgroundColor: colors.infoBoxBg, alignItems: "center", justifyContent: "center",
    },
    infoContent: { flex: 1 },
    infoLabel:   { fontSize: 11, color: colors.textMuted, fontWeight: "600", marginBottom: 2 },
    infoValue:   { fontSize: 14, color: colors.text, fontWeight: "600" },
    logoutBtn: {
      flexDirection: "row", alignItems: "center", justifyContent: "center",
      gap: 8, marginHorizontal: 16, backgroundColor: colors.danger,
      borderRadius: 12, paddingVertical: 14, marginBottom: 10,
    },
    logoutText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  });
}