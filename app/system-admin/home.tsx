// app/system-admin/home.tsx
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useLang } from "../../context/LangContext";

const TAB_HEIGHT  = 70;
const FAB_SIZE    = 64;
const SIDEBAR_WIDTH = 240;

const SIDEBAR_ITEMS = [
  { label: "Home",                icon: "home-outline",             route: "/system-admin/home" },
  { label: "Create Account",      icon: "person-add-outline",       route: "/system-admin/create-account" },
  { label: "Discounts",           icon: "pricetag-outline",         route: "/system-admin/discounts" },
  { label: "Block Users",         icon: "ban-outline",              route: "/system-admin/block-users" },
  { label: "Delete Patient",      icon: "person-remove-outline",    route: "/system-admin/delete-patient" },
  { label: "Permanently Delete",  icon: "trash-outline",            route: "/system-admin/perm-delete" },
  { label: "Activity Log",        icon: "list-outline",             route: "/system-admin/activity-log" },
  { label: "OTP Bypass",          icon: "shield-half-outline",      route: "/system-admin/otp-bypass" },
  { label: "Withdrawal Requests", icon: "cash-outline",             route: "/system-admin/withdrawals" },
  { label: "Medical Cases",       icon: "medkit-outline",           route: "/system-admin/medical-cases" },
  { label: "Reports",             icon: "bar-chart-outline",        route: "/system-admin/reports", hasChildren: true },
  { label: "My Approvals",        icon: "checkmark-circle-outline", route: "/system-admin/approvals" },
  { label: "Organizations",       icon: "business-outline",         route: "/system-admin/organizations" },
  { label: "Hospital Group",      icon: "medical-outline",          route: "/system-admin/hospital-group" },
  { label: "Access Rights",       icon: "key-outline",              route: "/system-admin/access-rights" },
  { label: "Manage F-Pin",        icon: "lock-closed-outline",      route: "/system-admin/manage-fpin" },
  { label: "Send FDH-Coins",      icon: "wallet-outline",           route: "/system-admin/send-coins" },
];

const SIDEBAR_BOTTOM = [
  { label: "Settings", icon: "settings-outline",   route: "/system-admin/settings" },
  { label: "Help",     icon: "help-circle-outline", route: "/system-admin/help" },
  { label: "Logout",   icon: "log-out-outline",     route: "/logout", danger: true },
];

export default function SystemAdminHomeScreen() {
  const router = useRouter();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeRoute, setActiveRoute] = useState("/system-admin/home");
  const [userName, setUserName]       = useState("System Admin");
  const [userCnic, setUserCnic]       = useState("—");
  const [userRole, setUserRole]       = useState("System Admin");

  // ── Load user info from storage ──────────────────────────────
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
            "System Admin";
          const cnic =
            user?.cnic   ??
            user?.fdhId  ??
            user?.fhirId ??
            user?.userId ??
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
    { label: "Organizations",  icon: "business-outline",         route: "/system-admin/organizations" },
    { label: "Activity Log",   icon: "list-outline",             route: "/system-admin/activity-log" },
    { label: "Create Account", icon: "person-add-outline",       route: "/system-admin/create-account" },
    { label: "Reports",        icon: "bar-chart-outline",        route: "/system-admin/reports" },
  ];

  const s = styles(colors, isDark);

  const handleNav = (route: string) => {
    setActiveRoute(route);
    setSidebarOpen(false);
    router.push(route as any);
  };

  const renderSidebarItem = (
    item: { label: string; icon: string; route: string; hasChildren?: boolean; danger?: boolean },
    index: number
  ) => {
    const isActive = activeRoute === item.route;
    return (
      <TouchableOpacity
        key={index}
        style={[s.sidebarItem, isActive && s.sidebarItemActive]}
        onPress={() => handleNav(item.route)}
        activeOpacity={0.7}
      >
        <Ionicons
          name={item.icon as any}
          size={20}
          color={item.danger ? "#EF4444" : isActive ? colors.primary : isDark ? "#94A3B8" : "#64748B"}
        />
        <Text style={[s.sidebarLabel, isActive && s.sidebarLabelActive, item.danger && s.sidebarLabelDanger]}>
          {item.label}
        </Text>
        {item.hasChildren && (
          <Ionicons name="chevron-down" size={14} color={isDark ? "#94A3B8" : "#64748B"} style={{ marginLeft: "auto" }} />
        )}
      </TouchableOpacity>
    );
  };

  return (
    // ── SafeAreaProvider wraps everything ──────────────────────
    <SafeAreaProvider>
      <SafeAreaView style={[s.safeArea, { backgroundColor: colors.background }]}>

        {/* ── Header ── */}
        <View style={[s.header, { backgroundColor: colors.background }]}>
          <TouchableOpacity style={[s.headerIcon, { backgroundColor: colors.surface }]}>
            <Ionicons name="notifications-outline" size={24} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.headerIcon, { backgroundColor: colors.surface }]}
            onPress={() => setSidebarOpen(true)}
          >
            <Ionicons name="menu-outline" size={26} color={colors.primary} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>

          {/* ── Top Section ── */}
          <View style={s.topSection}>

            {/* Avatar */}
            <View style={[s.avatarCircle, { backgroundColor: colors.primary + "22", borderColor: colors.primary }]}>
              <Text style={[s.avatarInitials, { color: colors.primary }]}>
                {userName.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
              </Text>
            </View>

            <Text style={[s.hiText, { color: colors.text }]}>Hi, {userName}</Text>

            {/* FDH ID */}
            <View style={[s.badge, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[s.badgeText, { color: colors.text }]}>FDH ID • {userCnic}</Text>
            </View>

            {/* Logged in bar */}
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
                    onPress={() => handleNav(item.route)}
                  >
                    <Ionicons name={item.icon as any} size={32} color={colors.primary} />
                    <Text style={[s.menuLabel, { color: colors.text }]}>{item.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        </ScrollView>

        {/* ── Tab Bar ── */}
        <View style={[s.tabBar, { backgroundColor: colors.primary }]}>
          <TouchableOpacity style={s.tabItem} onPress={() => handleNav("/system-admin/home")}>
            <Ionicons name="home" size={22} color="#fff" />
            <Text style={s.tabLabel}>Home</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.tabItem} onPress={() => handleNav("/system-admin/organizations")}>
            <Ionicons name="business-outline" size={22} color="#fff" />
            <Text style={s.tabLabel}>Organizations</Text>
          </TouchableOpacity>
          <View style={s.fabWrapper}>
            <TouchableOpacity style={[s.fabButton, { borderColor: colors.primaryLight }]}>
              <Image source={require("../../assets/images/icon.png")} style={s.fabLogo} resizeMode="contain" />
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={s.tabItem} onPress={() => handleNav("/system-admin/activity-log")}>
            <Ionicons name="list-outline" size={22} color="#fff" />
            <Text style={s.tabLabel}>Activity</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.tabItem} onPress={() => handleNav("/system-admin/reports")}>
            <Ionicons name="bar-chart-outline" size={22} color="#fff" />
            <Text style={s.tabLabel}>Reports</Text>
          </TouchableOpacity>
        </View>

        {/* ── Sidebar Modal (RIGHT side) ── */}
        <Modal visible={sidebarOpen} transparent animationType="fade" onRequestClose={() => setSidebarOpen(false)}>
          {/* Backdrop — tapping closes the drawer */}
          <TouchableOpacity style={s.modalBackdrop} activeOpacity={1} onPress={() => setSidebarOpen(false)} />

          {/* Drawer panel anchored to the RIGHT */}
          <View style={[s.sidebar, { backgroundColor: isDark ? "#0F172A" : "#FFFFFF" }]}>

            {/* Sidebar user section */}
            <View style={[s.drawerUserSection, { borderBottomColor: colors.border }]}>
              {/* Close button — now on the LEFT edge of the drawer */}
              <TouchableOpacity style={s.drawerCloseBtn} onPress={() => setSidebarOpen(false)}>
                <Ionicons name="close" size={22} color={isDark ? "#fff" : "#1E293B"} />
              </TouchableOpacity>
              <View style={[s.drawerAvatar, { backgroundColor: colors.primary + "22", borderColor: colors.primary }]}>
                <Text style={[s.drawerAvatarText, { color: colors.primary }]}>
                  {userName.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
                </Text>
              </View>
              <Text style={[s.drawerUserName, { color: isDark ? "#F1F5F9" : "#1E293B" }]}>{userName}</Text>
              <Text style={[s.drawerUserRole, { color: isDark ? "#64748B" : "#94A3B8" }]}>{userRole}</Text>
              <Text style={[s.drawerUserCnic, { color: isDark ? "#64748B" : "#94A3B8" }]}>ID: {userCnic}</Text>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
              <View style={s.sidebarSection}>
                {SIDEBAR_ITEMS.map((item, i) => renderSidebarItem(item, i))}
              </View>
              <View style={[s.divider, { backgroundColor: colors.border }]} />
              <Text style={[s.sidebarSectionLabel, { color: isDark ? "#475569" : "#94A3B8" }]}>MORE</Text>
              <View style={s.sidebarSection}>
                {SIDEBAR_BOTTOM.map((item, i) => renderSidebarItem(item as any, i + 100))}
              </View>

              {/* Logout */}
              <TouchableOpacity
                style={[s.logoutRow, { borderTopColor: colors.border }]}
                onPress={async () => {
                  await AsyncStorage.multiRemove(["fdh_access_token", "fdh_refresh_token", "fdh_role", "fdh_user"]);
                  setSidebarOpen(false);
                  router.replace("/login");
                }}
              >
                <View style={[s.drawerIconBox, { backgroundColor: isDark ? "#450A0A" : "#FFF0F0" }]}>
                  <Ionicons name="log-out-outline" size={18} color="#EF4444" />
                </View>
                <Text style={[s.sidebarLabel, { color: "#EF4444" }]}>Logout</Text>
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
    </SafeAreaProvider>
  );
}

function styles(colors: any, isDark: boolean) {
  return StyleSheet.create({
    safeArea:      { flex: 1 },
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
    hiText:         { fontSize: 22, fontWeight: "800", marginBottom: 10 },
    badge: {
      borderRadius: 20, paddingHorizontal: 18, paddingVertical: 7,
      borderWidth: 1, marginBottom: 14,
    },
    badgeText: { fontSize: 13 },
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

    // ── Sidebar now anchored to the RIGHT ──────────────────────
    sidebar: {
      position: "absolute", top: 0, right: 0, bottom: 0, // <-- right: 0 (was left: 0)
      width: SIDEBAR_WIDTH,
      paddingTop: Platform.OS === "android" ? 40 : 54,
      shadowColor: "#000",
      shadowOffset: { width: -4, height: 0 }, // <-- negative width so shadow falls leftward
      shadowOpacity: 0.15, shadowRadius: 12, elevation: 20,
    },

    // Sidebar user section
    drawerUserSection: {
      alignItems: "center", paddingHorizontal: 16,
      paddingBottom: 16, borderBottomWidth: 1, marginBottom: 8,
    },
    // Close button aligned to the LEFT inside the right-side drawer
    drawerCloseBtn:   { alignSelf: "flex-start", marginBottom: 8 },
    drawerAvatar: {
      width: 60, height: 60, borderRadius: 30,
      alignItems: "center", justifyContent: "center",
      borderWidth: 2, marginBottom: 8,
    },
    drawerAvatarText: { fontSize: 20, fontWeight: "800" },
    drawerUserName:   { fontSize: 15, fontWeight: "800", marginBottom: 2 },
    drawerUserRole:   { fontSize: 11, marginBottom: 2 },
    drawerUserCnic:   { fontSize: 10 },

    // Sidebar items
    sidebarSection:  { paddingHorizontal: 10, paddingTop: 4 },
    sidebarItem: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 12, paddingVertical: 10,
      borderRadius: 10, marginBottom: 2, gap: 12,
    },
    sidebarItemActive:   { backgroundColor: colors.primary + "18" },
    sidebarLabel:        { fontSize: 13, fontWeight: "500", color: isDark ? "#94A3B8" : "#64748B", flex: 1 },
    sidebarLabelActive:  { color: colors.primary, fontWeight: "700" },
    sidebarLabelDanger:  { color: "#EF4444" },
    divider:             { height: 1, marginHorizontal: 16, marginVertical: 8 },
    sidebarSectionLabel: {
      fontSize: 10, fontWeight: "700", letterSpacing: 1,
      paddingHorizontal: 22, marginBottom: 4,
    },

    // Logout row
    logoutRow: {
      flexDirection: "row", alignItems: "center", gap: 12,
      paddingHorizontal: 22, paddingVertical: 14,
      borderTopWidth: 1, marginTop: 8,
    },
    drawerIconBox: {
      width: 36, height: 36, borderRadius: 10,
      alignItems: "center", justifyContent: "center",
    },

    drawerFooter:     { padding: 20, alignItems: "center" },
    drawerFooterText: { fontSize: 11, textAlign: "center", lineHeight: 16 },
  });
}