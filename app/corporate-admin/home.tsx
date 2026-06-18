// app/corporate/home.tsx
import Ionicons from "react-native-vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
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
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";
import { CORPORATE_NAV_ITEMS, CORPORATE_NAV_BOTTOM, type NavItem } from "../../navigation/navItems";

const TAB_HEIGHT    = 70;
const FAB_SIZE      = 64;
const SIDEBAR_WIDTH = 240;

// Quick-access cards shown on the home screen body
const QUICK_MENU: NavItem[] = [
  CORPORATE_NAV_ITEMS.find(i => i.route === "Panel")!,
  CORPORATE_NAV_ITEMS.find(i => i.route === "SubAdminDashboard")!,
  CORPORATE_NAV_ITEMS.find(i => i.route === "AddSubAdmin")!,
  CORPORATE_NAV_ITEMS.find(i => i.route === "CoverLetters")!,
];

export default function CorporateAdminHomeScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeRoute, setActiveRoute] = useState<keyof RootStackParamList>("Home");
  const [userName,    setUserName]    = useState("Corporate Admin");
  const [userFdhId,   setUserFdhId]   = useState("—");
  const [userRole,    setUserRole]    = useState("Corporate Admin");
  const [memberSince, setMemberSince] = useState("Jan 2024");

  useEffect(() => {
    (async () => {
      try {
        const raw  = await AsyncStorage.getItem("fdh_user");
        const role = await AsyncStorage.getItem("fdh_role");
        if (raw) {
          const user = JSON.parse(raw);

          // Name — try every known field variant
          const name =
            user?.fullName  ??
            user?.firstName ??
            user?.username  ??
            user?.userName  ??
            "Corporate Admin";
          setUserName(name);

          // FDH ID — SA home shows the username (e.g. "RetroSA12"), not a numeric ID
          const fdhId =
            user?.username  ??
            user?.userName  ??
            user?.fdhId     ??
            user?.fdh_id    ??
            user?.userId    ??
            user?.id        ??
            "—";
          setUserFdhId(String(fdhId));

          // Member since
          if (user?.createdAt || user?.joinDate) {
            const d = new Date(user.createdAt ?? user.joinDate);
            setMemberSince(
              d.toLocaleDateString("en-US", { month: "short", year: "numeric" })
            );
          }
        }
        if (role) setUserRole(role);
      } catch (e) {
        console.warn("Could not load user info:", e);
      }
    })();
  }, []);

  const s = styles(colors, isDark);

  const handleNav = (route: keyof RootStackParamList) => {
    setActiveRoute(route);
    setSidebarOpen(false);
    navigation.navigate(route as any);
  };

  const handleLogout = async () => {
    await Promise.all([
      AsyncStorage.removeItem("fdh_access_token"),
      AsyncStorage.removeItem("fdh_refresh_token"),
      AsyncStorage.removeItem("fdh_role"),
      AsyncStorage.removeItem("fdh_user"),
    ]);
    setSidebarOpen(false);
    navigation.reset({ index: 0, routes: [{ name: "Login" }] });
  };

  const renderSidebarItem = (item: NavItem, index: number) => {
    const isActive  = activeRoute === item.route;
    const iconColor = item.danger ? "#EF4444" : isActive ? colors.primary : isDark ? "#94A3B8" : "#64748B";
    const isLogout  = item.danger && item.route === "Login";
    return (
      <TouchableOpacity
        key={index}
        style={[s.sidebarItem, isActive && !isLogout && s.sidebarItemActive]}
        onPress={() => (isLogout ? handleLogout() : handleNav(item.route))}
        activeOpacity={0.7}
      >
        <Ionicons name={item.icon as any} size={20} color={iconColor} />
        <Text style={[s.sidebarLabel, isActive && !isLogout && s.sidebarLabelActive, item.danger && s.sidebarLabelDanger]}>
          {item.label}
        </Text>
        {item.hasChildren && (
          <Ionicons name="chevron-down" size={14} color={isDark ? "#94A3B8" : "#64748B"} style={{ marginLeft: "auto" }} />
        )}
      </TouchableOpacity>
    );
  };

  return (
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
            <Ionicons name="ellipsis-vertical" size={22} color={colors.primary} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>

          {/* ── Top Section ── */}
          <View style={s.topSection}>

            {/* Avatar */}
            <View style={[s.avatarCircle, { backgroundColor: colors.primary + "22", borderColor: colors.primary }]}>
              <Ionicons name="person" size={40} color={colors.primary} />
            </View>

            {/* Hi, Name */}
            <Text style={[s.hiText, { color: colors.text }]}>Hi, {userName}</Text>

            {/* FDH ID pill — single pill matching SA screenshot */}
            <View style={[s.fdhPill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[s.fdhPillLabel, { color: colors.textMuted ?? "#6B7280" }]}>FDH ID</Text>
              <View style={[s.fdhPillDot, { backgroundColor: colors.textMuted ?? "#6B7280" }]} />
              <Text style={[s.fdhPillValue, { color: colors.text }]} numberOfLines={1}>{userFdhId}</Text>
            </View>

            {/* Currently logged in bar */}
            <View style={[s.loggedInBar, { backgroundColor: colors.primary + "15", borderColor: colors.primary }]}>
              <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
              <Text style={[s.loggedInText, { color: colors.primary }]}>
                Currently logged in as {userRole}
              </Text>
            </View>
          </View>

          {/* ── Quick-access menu ── */}
          <View style={s.cardSection}>
            <View style={[s.blueBehindBar, { backgroundColor: colors.primary }]} />
            <View style={[s.menuCard, { backgroundColor: colors.card, borderColor: colors.primary }]}>
              <View style={s.menuGrid}>
                {QUICK_MENU.map((item) => (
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
          <TouchableOpacity style={s.tabItem} onPress={() => handleNav("Home")}>
            <Ionicons name="home" size={22} color="#fff" />
            <Text style={s.tabLabel}>Home</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.tabItem} onPress={() => handleNav("Organizations")}>
            <Ionicons name="business-outline" size={22} color="#fff" />
            <Text style={s.tabLabel}>Organizations</Text>
          </TouchableOpacity>
          <View style={s.fabWrapper}>
            <TouchableOpacity style={[s.fabButton, { borderColor: colors.primaryLight }]}>
              <Image source={require("../../assets/images/icon.png")} style={s.fabLogo} resizeMode="contain" />
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={s.tabItem} onPress={() => handleNav("CorporateReports")}>
            <Ionicons name="bar-chart-outline" size={22} color="#fff" />
            <Text style={s.tabLabel}>Reports</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.tabItem} onPress={() => handleNav("CorporateProfile")}>
            <View style={s.tabAvatarCircle}>
              <Ionicons name="person" size={14} color="#fff" />
            </View>
            <Text style={s.tabLabel}>Profile</Text>
          </TouchableOpacity>
        </View>

        {/* ── Sidebar Modal (RIGHT) ── */}
        <Modal
          visible={sidebarOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setSidebarOpen(false)}
        >
          <TouchableOpacity style={s.modalBackdrop} activeOpacity={1} onPress={() => setSidebarOpen(false)} />

          <View style={[s.sidebar, { backgroundColor: isDark ? "#0F172A" : "#FFFFFF" }]}>
            <View style={s.drawerHeader}>
              <TouchableOpacity onPress={() => setSidebarOpen(false)}>
                <Ionicons name="close" size={22} color={isDark ? "#fff" : "#1E293B"} />
              </TouchableOpacity>
            </View>

            <View style={s.profileCardWrap}>
              <View style={[s.profileCard, { backgroundColor: isDark ? "#1E293B" : "#FFFFFF", borderColor: isDark ? "#334155" : "#E2E8F0" }]}>
                <View style={s.pcLeft}>
                  <View style={[s.pcAvatar, { backgroundColor: colors.primary + "18" }]}>
                    <Ionicons name="person" size={24} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.pcName, { color: isDark ? "#F1F5F9" : "#1E293B" }]} numberOfLines={1}>{userName}</Text>
                    <Text style={[s.pcRole, { color: isDark ? "#64748B" : "#94A3B8" }]}>{userRole}</Text>
                  </View>
                </View>
                <View style={s.pcMemberSinceWrap}>
                  <Text style={[s.pcMemberSinceLabel, { color: isDark ? "#64748B" : "#94A3B8" }]}>Member since</Text>
                  <Text style={[s.pcMemberSinceValue, { color: isDark ? "#94A3B8" : "#64748B" }]}>{memberSince}</Text>
                </View>
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
              <View style={s.sidebarSection}>
                {CORPORATE_NAV_ITEMS.map((item, i) => renderSidebarItem(item, i))}
              </View>
              <View style={[s.divider, { backgroundColor: isDark ? "#1E293B" : "#F1F5F9" }]} />
              <Text style={[s.sidebarSectionLabel, { color: isDark ? "#475569" : "#94A3B8" }]}>MORE</Text>
              <View style={s.sidebarSection}>
                {CORPORATE_NAV_BOTTOM.map((item, i) => renderSidebarItem(item, i + 100))}
              </View>
              <View style={s.drawerFooter}>
                <Text style={[s.drawerFooterText, { color: isDark ? "#475569" : "#94A3B8" }]}>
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
    safeArea: { flex: 1 },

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

    scrollContent: {
      flexGrow: 1,
      paddingBottom: TAB_HEIGHT + (Platform.OS === "android" ? 16 : 20),
    },

    topSection: {
      alignItems: "center",
      paddingTop: Platform.OS === "android" ? 12 : 16,
      paddingBottom: Platform.OS === "android" ? 20 : 28,
      paddingHorizontal: 20,
    },
    avatarCircle: {
      width: 90, height: 90, borderRadius: 45,
      alignItems: "center", justifyContent: "center",
      borderWidth: 0.5, marginBottom: 14,
    },
    hiText: {
      fontSize: 22, fontWeight: "800", marginBottom: 16, textAlign: "center",
    },

    // ── FDH ID single pill (matching SA screenshot) ──
    fdhPill: {
      flexDirection: "row", alignItems: "center",
      borderWidth: 1, borderRadius: 24,
      paddingHorizontal: 20, paddingVertical: 10,
      marginBottom: 14, gap: 8,
    },
    fdhPillLabel: { fontSize: 14, fontWeight: "600" },
    fdhPillDot:   { width: 5, height: 5, borderRadius: 3 },
    fdhPillValue: { fontSize: 14, fontWeight: "700", flexShrink: 1 },

    loggedInBar: {
      flexDirection: "row", alignItems: "center", gap: 6,
      borderWidth: 0.5, borderRadius: 8,
      paddingHorizontal: 14, paddingVertical: 10,
      alignSelf: "stretch", justifyContent: "center",
      flexWrap: "wrap",
    },
    loggedInText: { fontSize: 13, fontWeight: "600", textAlign: "center", flexShrink: 1 },

    cardSection: {
      width: "100%", alignItems: "center", justifyContent: "center", paddingVertical: 16,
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
      flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 12,
    },
    menuItem: {
      width: "47%", borderRadius: 16, paddingVertical: 26, alignItems: "center", gap: 10,
    },
    menuLabel: { fontSize: 13, fontWeight: "700", textAlign: "center" },

    tabBar: {
      position: "absolute", bottom: 0, left: 0, right: 0,
      flexDirection: "row",
      height: Platform.OS === "android" ? 60 : TAB_HEIGHT,
      alignItems: "center", justifyContent: "space-around",
      paddingBottom: Platform.OS === "android" ? 6 : 4,
    },
    tabItem:  { alignItems: "center", flex: 1, gap: 2, paddingTop: 6 },
    tabLabel: { color: "#fff", fontSize: 10, fontWeight: "500" },

    tabAvatarCircle: {
      width: 24, height: 24, borderRadius: 12,
      backgroundColor: "rgba(255,255,255,0.25)",
      alignItems: "center", justifyContent: "center",
    },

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

    modalBackdrop: {
      position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: "rgba(0,0,0,0.5)",
    },
    sidebar: {
      position: "absolute", top: 0, right: 0, bottom: 0,
      width: SIDEBAR_WIDTH,
      paddingTop: Platform.OS === "android" ? 32 : 54,
      shadowColor: "#000",
      shadowOffset: { width: -4, height: 0 },
      shadowOpacity: 0.15, shadowRadius: 12, elevation: 20,
    },
    drawerHeader: { paddingHorizontal: 14, paddingBottom: 10 },

    profileCardWrap: { paddingHorizontal: 10, paddingBottom: 10 },
    profileCard: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      borderWidth: 0.5, borderRadius: 18,
      paddingHorizontal: 12, paddingVertical: 12,
      shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.07, shadowRadius: 4, elevation: 1,
    },
    pcLeft:  { flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 },
    pcAvatar: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
    pcName: { fontSize: 13, fontWeight: "800", marginBottom: 2 },
    pcRole: { fontSize: 10, fontWeight: "400", flexWrap: "wrap" },
    pcMemberSinceWrap:  { alignItems: "flex-end", flexShrink: 0, paddingLeft: 4 },
    pcMemberSinceLabel: { fontSize: 9,  fontWeight: "400", lineHeight: 13 },
    pcMemberSinceValue: { fontSize: 10, fontWeight: "600", lineHeight: 14 },

    sidebarSection: { paddingHorizontal: 10, paddingTop: 4 },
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
    sidebarSectionLabel: { fontSize: 10, fontWeight: "700", letterSpacing: 1, paddingHorizontal: 22, marginBottom: 4 },

    drawerFooter:     { padding: 20, alignItems: "center" },
    drawerFooterText: { fontSize: 11, textAlign: "center", lineHeight: 16 },
  });
}