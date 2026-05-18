// app/home.tsx
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Image, Modal, Platform, SafeAreaView, ScrollView,
  StyleSheet, Text, TouchableOpacity, View,
} from "react-native";
import { useLang } from "../context/LangContext";

const TAB_HEIGHT = 70;
const FAB_SIZE   = 64;

export default function HomeScreen() {
  const router = useRouter();
  const { t, colors, theme } = useLang();
  const [menuVisible, setMenuVisible] = useState(false);
  const [userName, setUserName]       = useState("Corporate Admin");
  const [userCnic, setUserCnic]       = useState("—");
  const [userRole, setUserRole]       = useState("Corporate Admin");

  const isDark = theme === "dark";

  // ── Load user info from storage ──────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const raw  = await AsyncStorage.getItem("fdh_user");
        const role = await AsyncStorage.getItem("fdh_role");
        if (raw) {
          const user = JSON.parse(raw);
          const name =
            user?.fullName  ??
            user?.firstName ??
            user?.username  ??
            user?.userName  ??
            "Corporate Admin";
          const cnic =
            user?.cnic     ??
            user?.fdhId    ??
            user?.fhirId   ??
            user?.userId   ??
            "—";
          setUserName(name);
          setUserCnic(String(cnic));
        }
        if (role) setUserRole(role);
      } catch (e) {
        console.warn("Could not load user info:", e);
      }
    })();
  }, []);

  const menuItems = [
    { label: "Panel",            icon: <MaterialCommunityIcons name="view-dashboard-outline" size={32} color={colors.primary} />, route: "/panel" },
    { label: "Cover Letter",     icon: <Ionicons name="document-text-outline" size={32} color={colors.primary} />,               route: "/cover-letter" },
    { label: "Insurance Request",icon: <MaterialCommunityIcons name="shield-check-outline" size={32} color={colors.primary} />,  route: "/insurance" },
    { label: "Add Sub Admin",    icon: <Ionicons name="person-add-outline" size={32} color={colors.primary} />,                  route: "/add-sub-admin" },
  ];

  const s = styles(colors, isDark);

  return (
    <SafeAreaView style={[s.safeArea, { backgroundColor: colors.background }]}>

      {/* ── Header ── */}
      <View style={[s.header, { backgroundColor: colors.background }]}>
        <TouchableOpacity style={[s.headerIcon, { backgroundColor: colors.surface }]}>
          <Ionicons name="notifications-outline" size={24} color={colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.headerIcon, { backgroundColor: colors.surface }]}
          onPress={() => setMenuVisible(true)}
        >
          <Ionicons name="menu-outline" size={26} color={colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>

        {/* ── Top Section ── */}
        <View style={s.topSection}>

          {/* Avatar circle with initials */}
          <View style={[s.avatarCircle, { backgroundColor: colors.primary + "22", borderColor: colors.primary }]}>
            <Text style={[s.avatarInitials, { color: colors.primary }]}>
              {userName.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
            </Text>
          </View>

          <Text style={[s.hiText, { color: colors.text }]}>Hi, {userName}</Text>

          {/* FDH ID / CNIC */}
          <View style={[s.badge, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[s.badgeText, { color: colors.text }]}>FDH ID • {userCnic}</Text>
          </View>

          {/* Currently logged in bar */}
          <View style={[s.loggedInBar, { backgroundColor: colors.primary + "15", borderColor: colors.primary }]}>
            <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
            <Text style={[s.loggedInText, { color: colors.primary }]}>
              Currently logged in as {userRole}
            </Text>
          </View>
        </View>

        {/* ── Card Section ── */}
        <View style={s.cardSection}>
          <View style={[s.blueBehindBar, { backgroundColor: colors.primary }]} />
          <View style={[s.menuCard, { backgroundColor: colors.card, borderColor: colors.primary }]}>
            <View style={s.menuGrid}>
              {menuItems.map((item) => (
                <TouchableOpacity
                  key={item.label}
                  style={[s.menuItem, { backgroundColor: colors.primaryLight }]}
                  onPress={() => router.push(item.route as any)}
                >
                  {item.icon}
                  <Text style={[s.menuLabel, { color: colors.text }]}>{item.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* ── Tab Bar ── */}
      <View style={[s.tabBar, { backgroundColor: colors.primary }]}>
        <TouchableOpacity style={s.tabItem} onPress={() => router.push("/home")}>
          <Ionicons name="home" size={22} color="#fff" />
          <Text style={s.tabLabel}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.tabItem} onPress={() => router.push("/panel")}>
          <Ionicons name="grid-outline" size={22} color="#fff" />
          <Text style={s.tabLabel}>Dashboard</Text>
        </TouchableOpacity>
        <View style={s.fabWrapper}>
          <TouchableOpacity style={[s.fabButton, { borderColor: colors.primaryLight }]}>
            <Image source={require("../assets/images/icon.png")} style={s.fabLogo} resizeMode="contain" />
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={s.tabItem} onPress={() => router.push("/insurance")}>
          <MaterialCommunityIcons name="shield-check-outline" size={22} color="#fff" />
          <Text style={s.tabLabel}>Insurance</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.tabItem} onPress={() => router.push("/corporate-profile" as any)}>
          <Ionicons name="person-circle-outline" size={22} color="#fff" />
          <Text style={s.tabLabel}>{t.profile}</Text>
        </TouchableOpacity>
      </View>

      {/* ── Sidebar Drawer ── */}
      <Modal visible={menuVisible} transparent animationType="fade" onRequestClose={() => setMenuVisible(false)}>
        <TouchableOpacity style={s.modalBackdrop} activeOpacity={1} onPress={() => setMenuVisible(false)} />
        <View style={[s.drawer, { backgroundColor: colors.card }]}>

          {/* Drawer Header — user info */}
          <View style={[s.drawerUserSection, { borderBottomColor: colors.border }]}>
            <TouchableOpacity style={s.drawerCloseBtn} onPress={() => setMenuVisible(false)}>
              <Ionicons name="close" size={22} color={colors.text} />
            </TouchableOpacity>
            <View style={[s.drawerAvatar, { backgroundColor: colors.primary + "22", borderColor: colors.primary }]}>
              <Text style={[s.drawerAvatarText, { color: colors.primary }]}>
                {userName.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
              </Text>
            </View>
            <Text style={[s.drawerUserName, { color: colors.text }]}>{userName}</Text>
            <Text style={[s.drawerUserRole, { color: colors.textMuted }]}>{userRole}</Text>
            <Text style={[s.drawerUserCnic, { color: colors.textMuted }]}>CNIC: {userCnic}</Text>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>

            {/* Menu Items — matching image 2 */}
            {[
              { icon: "language-outline",           label: "Language",        sub: "English",                    iconBg: isDark ? "#1E3A5F" : "#EEF2FF", iconColor: colors.primary },
              { icon: "wallet-outline",              label: "Wallet",          sub: "View balance & transactions", iconBg: isDark ? "#052E16" : "#F0FFF4", iconColor: "#22C55E" },
              { icon: "document-text-outline",       label: "Record",          sub: "Vitals, labs & reports",     iconBg: isDark ? "#0F2744" : "#F0F4FF", iconColor: colors.primary },
              { icon: "people-outline",              label: "Switch Profile",  sub: "Family & dependents",        iconBg: isDark ? "#1E3A5F" : "#EEF2FF", iconColor: colors.primary },
              { icon: "call-outline",                label: "Contact Us",      sub: "",                           iconBg: isDark ? "#2E1065" : "#F5F0FF", iconColor: "#8B5CF6" },
              { icon: "settings-outline",            label: "Settings",        sub: "",                           iconBg: isDark ? "#1E3A5F" : "#EEF2FF", iconColor: colors.primary },
              { icon: "help-circle-outline",         label: "Help",            sub: "",                           iconBg: isDark ? "#2E1065" : "#F5F0FF", iconColor: "#8B5CF6" },
              { icon: "shield-checkmark-outline",    label: "Privacy Policy",  sub: "",                           iconBg: isDark ? "#0F2744" : "#F0F4FF", iconColor: colors.primary },
              { icon: "finger-print-outline",        label: "Manage Consent",  sub: "",                           iconBg: isDark ? "#422006" : "#FEF3C7", iconColor: "#F59E0B" },
            ].map((item) => (
              <TouchableOpacity
                key={item.label}
                style={[s.drawerRow, { borderBottomColor: colors.border }]}
              >
                <View style={s.drawerRowLeft}>
                  <View style={[s.drawerIconBox, { backgroundColor: item.iconBg }]}>
                    <Ionicons name={item.icon as any} size={18} color={item.iconColor} />
                  </View>
                  <View>
                    <Text style={[s.drawerRowLabel, { color: colors.text }]}>{item.label}</Text>
                    {!!item.sub && (
                      <Text style={[s.drawerRowSub, { color: colors.textMuted }]}>{item.sub}</Text>
                    )}
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </TouchableOpacity>
            ))}

            {/* Logout */}
            <TouchableOpacity
              style={[s.drawerRow, s.logoutRow, { borderBottomColor: colors.border }]}
              onPress={async () => {
                await AsyncStorage.multiRemove(["fdh_access_token", "fdh_refresh_token", "fdh_role", "fdh_user"]);
                setMenuVisible(false);
                router.replace("/login");
              }}
            >
              <View style={s.drawerRowLeft}>
                <View style={[s.drawerIconBox, { backgroundColor: isDark ? "#450A0A" : "#FFF0F0" }]}>
                  <Ionicons name="log-out-outline" size={18} color="#EF4444" />
                </View>
                <Text style={[s.drawerRowLabel, { color: "#EF4444" }]}>Logout</Text>
              </View>
            </TouchableOpacity>

            {/* Footer */}
            <View style={s.drawerFooter}>
              <Text style={[s.drawerFooterText, { color: colors.textMuted }]}>
                Secured by FDH · Your health data is encrypted and private.
              </Text>
            </View>
          </ScrollView>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

function styles(colors: any, isDark: boolean) {
  return StyleSheet.create({
    safeArea:   { flex: 1 },
    header: {
      flexDirection: "row", justifyContent: "flex-end",
      paddingHorizontal: 16,
      paddingTop: Platform.OS === "android" ? 14 : 8,
      paddingBottom: 4, gap: 10,
    },
    headerIcon: {
      width: 40, height: 40, borderRadius: 20,
      alignItems: "center", justifyContent: "center",
    },
    scrollContent: { flexGrow: 1, paddingBottom: TAB_HEIGHT + 20 },
    topSection:    { alignItems: "center", paddingTop: 16, paddingBottom: 24, paddingHorizontal: 24 },

    // Avatar
    avatarCircle: {
      width: 90, height: 90, borderRadius: 45,
      alignItems: "center", justifyContent: "center",
      borderWidth: 2, marginBottom: 12,
    },
    avatarInitials: { fontSize: 32, fontWeight: "800" },

    hiText: { fontSize: 22, fontWeight: "800", marginBottom: 10 },

    badge: {
      borderRadius: 20, paddingHorizontal: 18, paddingVertical: 7,
      borderWidth: 1, marginBottom: 14,
    },
    badgeText: { fontSize: 13 },

    // Logged in bar
    loggedInBar: {
      flexDirection: "row", alignItems: "center", gap: 8,
      borderWidth: 0.5, borderRadius: 20,
      paddingHorizontal: 16, paddingVertical: 8,
      alignSelf: "stretch", justifyContent: "center",
    },
    loggedInText: { fontSize: 13, fontWeight: "600" },

    // Card
    cardSection: {
      width: "100%", alignItems: "center",
      justifyContent: "center", paddingVertical: 16,
    },
    blueBehindBar: {
      position: "absolute", left: 0, right: 0,
      top: "25%", bottom: "25%", zIndex: 0,
    },
    menuCard: {
      borderRadius: 20, padding: 16, width: "88%",
      borderWidth: 0.5, elevation: 0, shadowOpacity: 0, zIndex: 1,
    },
    menuGrid: {
      flexDirection: "row", flexWrap: "wrap",
      justifyContent: "space-between", gap: 12,
    },
    menuItem: {
      width: "47%", borderRadius: 16,
      paddingVertical: 26, alignItems: "center", gap: 10,
    },
    menuLabel: { fontSize: 13, fontWeight: "700", textAlign: "center" },

    // Tab bar
    tabBar: {
      position: "absolute", bottom: 0, left: 0, right: 0,
      flexDirection: "row", height: TAB_HEIGHT,
      alignItems: "center", justifyContent: "space-around",
      paddingBottom: Platform.OS === "android" ? 8 : 4,
    },
    tabItem:  { alignItems: "center", flex: 1, gap: 2, paddingTop: 6 },
    tabLabel: { color: "#fff", fontSize: 10, fontWeight: "500" },
    fabWrapper: {
      flex: 1, alignItems: "center", justifyContent: "center",
      marginBottom: FAB_SIZE * 0.6,
    },
    fabButton: {
      width: FAB_SIZE, height: FAB_SIZE, borderRadius: FAB_SIZE / 2,
      backgroundColor: "#fff", alignItems: "center", justifyContent: "center",
      shadowColor: "#000", shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2, shadowRadius: 8, elevation: 10, borderWidth: 3,
    },
    fabLogo: { width: 44, height: 44 },

    // Modal
    modalBackdrop: {
      position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: "rgba(0,0,0,0.5)",
    },
    drawer: {
      position: "absolute", top: 0, right: 0, bottom: 0, width: "78%",
      paddingTop: Platform.OS === "android" ? 40 : 54,
      shadowColor: "#000", shadowOffset: { width: -4, height: 0 },
      shadowOpacity: 0.2, shadowRadius: 12, elevation: 20,
    },

    // Drawer user section
    drawerUserSection: {
      alignItems: "center", paddingHorizontal: 20,
      paddingBottom: 20, borderBottomWidth: 1, marginBottom: 8,
    },
    drawerCloseBtn: { alignSelf: "flex-end", marginBottom: 8 },
    drawerAvatar: {
      width: 64, height: 64, borderRadius: 32,
      alignItems: "center", justifyContent: "center",
      borderWidth: 2, marginBottom: 10,
    },
    drawerAvatarText: { fontSize: 22, fontWeight: "800" },
    drawerUserName:   { fontSize: 16, fontWeight: "800", marginBottom: 2 },
    drawerUserRole:   { fontSize: 12, marginBottom: 2 },
    drawerUserCnic:   { fontSize: 11 },

    // Drawer rows
    drawerRow: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingVertical: 13, borderBottomWidth: 1,
      paddingHorizontal: 20,
    },
    logoutRow: { marginTop: 8 },
    drawerRowLeft:  { flexDirection: "row", alignItems: "center", gap: 14, flex: 1 },
    drawerIconBox: {
      width: 36, height: 36, borderRadius: 10,
      alignItems: "center", justifyContent: "center",
    },
    drawerRowLabel: { fontSize: 14, fontWeight: "600" },
    drawerRowSub:   { fontSize: 11, marginTop: 1 },

    drawerFooter: { padding: 20, alignItems: "center" },
    drawerFooterText: { fontSize: 11, textAlign: "center", lineHeight: 16 },
  });
}