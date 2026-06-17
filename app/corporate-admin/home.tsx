// app/home.tsx
import Ionicons from "react-native-vector-icons/Ionicons";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";

import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";

import React, { useEffect, useState } from "react";
import {
  Image, Modal, Platform, SafeAreaView, ScrollView,
  StyleSheet, Text, TouchableOpacity, View,
} from "react-native";
import { useLang } from "../../context/LangContext";

const TAB_HEIGHT = 70;
const FAB_SIZE   = 64;

type NavProp = NativeStackNavigationProp<RootStackParamList>;

export default function HomeScreen() {
  const navigation = useNavigation<NavProp>();
  const { t, colors, theme } = useLang();
  const [menuVisible, setMenuVisible] = useState(false);
  const [userName, setUserName]       = useState("Corporate Admin");
  const [userUserId, setUserUserId]   = useState("—");
  const [userCnic, setUserCnic]       = useState("—");
  const [userRole, setUserRole]       = useState("Corporate Admin");
  const [userEmail, setUserEmail]     = useState("—");

  const isDark = theme === "dark";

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
          // FDH ID = userId specifically
          const userId = user?.userId ?? user?.id ?? "—";
          const cnic   = user?.cnic   ?? "—";
          const email  = user?.email  ?? user?.emailAddress ?? "—";
          setUserName(name);
          setUserUserId(String(userId));
          setUserCnic(String(cnic));
          setUserEmail(String(email));
        }
        if (role) setUserRole(role);
      } catch (e) {
        console.warn("Could not load user info:", e);
      }
    })();
  }, []);

  const menuItems = [
    {
      label: "Panel",
      icon: <MaterialCommunityIcons name="view-dashboard-outline" size={32} color={colors.primary} />,
      route: "Panel" as keyof RootStackParamList,
    },
    {
      label: "Cover Letter",
      icon: <Ionicons name="document-text-outline" size={32} color={colors.primary} />,
      route: "Home" as keyof RootStackParamList,
    },
    {
      label: "Insurance Request",
      icon: <MaterialCommunityIcons name="shield-check-outline" size={32} color={colors.primary} />,
      route: "Insurance" as keyof RootStackParamList,
    },
    {
      label: "Add Sub Admin",
      icon: <Ionicons name="person-add-outline" size={32} color={colors.primary} />,
      route: "SystemAdminHome" as keyof RootStackParamList,
    },
  ];

  const s = styles(colors, isDark);

  // ── Sidebar nav items matching Image 1 ───────────────────────────
  type DrawerItem =
    | { type: "nav"; icon: string; iconLib?: "mci"; label: string; route?: keyof RootStackParamList; hasChevron?: boolean }
    | { type: "section"; label: string }
    | { type: "logout" };

  const drawerItems: DrawerItem[] = [
    { type: "nav",  icon: "home-outline",             label: "Home",                route: "Home" },
    { type: "nav",  icon: "view-dashboard-outline",   label: "Panel",               route: "Panel", iconLib: "mci" },
    { type: "nav",  icon: "document-text-outline",    label: "Cover Letters",       route: "Home" },
    { type: "nav",  icon: "people-outline",           label: "Sub-Admin Dashboard", route: "SystemAdminHome" },
    { type: "nav",  icon: "shield-checkmark-outline", label: "Insurance Request",   route: "Insurance" },
    { type: "nav",  icon: "person-add-outline",       label: "Add Sub Admin",       route: "SystemAdminHome" },
    { type: "nav",  icon: "document-outline",         label: "Reports",             hasChevron: true },
    { type: "nav",  icon: "person-outline",           label: "Profile",             route: "CorporateProfile" },
    { type: "nav",  icon: "code-outline",             label: "API Settings" },
    { type: "section", label: "More" },
    { type: "nav",  icon: "settings-outline",         label: "Settings" },
    { type: "nav",  icon: "help-circle-outline",      label: "Help" },
    { type: "logout" },
  ];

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

        {/* ── Top Section (original — avatar + name + badge + logged-in bar) ── */}
        <View style={s.topSection}>
          <View style={[s.avatarCircle, { backgroundColor: colors.primary + "22", borderColor: colors.primary }]}>
            <Text style={[s.avatarInitials, { color: colors.primary }]}>
              {userName.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
            </Text>
          </View>

          <Text style={[s.hiText, { color: colors.text }]}>Hi, {userName}</Text>

          <View style={[s.badge, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[s.badgeText, { color: colors.text }]}>FDH ID • {userUserId}</Text>
          </View>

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
                  onPress={() => navigation.navigate(item.route as any)}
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
        <TouchableOpacity style={s.tabItem} onPress={() => navigation.navigate("Home")}>
          <Ionicons name="home" size={22} color="#fff" />
          <Text style={s.tabLabel}>Home</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.tabItem} onPress={() => navigation.navigate("Panel")}>
          <Ionicons name="grid-outline" size={22} color="#fff" />
          <Text style={s.tabLabel}>Dashboard</Text>
        </TouchableOpacity>
        <View style={s.fabWrapper}>
          <TouchableOpacity style={[s.fabButton, { borderColor: colors.primaryLight }]}>
            <Image source={require("../../assets/images/icon.png")} style={s.fabLogo} resizeMode="contain" />
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={s.tabItem} onPress={() => navigation.navigate("Insurance")}>
          <MaterialCommunityIcons name="shield-check-outline" size={22} color="#fff" />
          <Text style={s.tabLabel}>Insurance</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.tabItem} onPress={() => navigation.navigate("CorporateProfile")}>
          <Ionicons name="person-circle-outline" size={22} color="#fff" />
          <Text style={s.tabLabel}>{t.profile}</Text>
        </TouchableOpacity>
      </View>

      {/* ── Sidebar Drawer ── */}
      <Modal visible={menuVisible} transparent animationType="fade" onRequestClose={() => setMenuVisible(false)}>
        <TouchableOpacity style={s.modalBackdrop} activeOpacity={1} onPress={() => setMenuVisible(false)} />
        <View style={[s.drawer, { backgroundColor: colors.card }]}>

          {/* ── Drawer Header — user info in bordered card ── */}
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

            {/* ── Bordered info card ── */}
            <View style={[s.drawerInfoCard, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <View style={s.drawerInfoRow}>
                <View style={s.drawerInfoItem}>
                  <Text style={[s.drawerInfoLabel, { color: colors.textMuted }]}>FDH ID</Text>
                  <Text style={[s.drawerInfoValue, { color: colors.text }]} numberOfLines={1}>{userUserId}</Text>
                </View>
                <View style={[s.drawerInfoVDivider, { backgroundColor: colors.border }]} />
                <View style={s.drawerInfoItem}>
                  <Text style={[s.drawerInfoLabel, { color: colors.textMuted }]}>CNIC</Text>
                  <Text style={[s.drawerInfoValue, { color: colors.text }]} numberOfLines={1}>{userCnic}</Text>
                </View>
              </View>
              <View style={[s.drawerInfoHDivider, { backgroundColor: colors.border }]} />
              <View style={[s.drawerInfoRow, { paddingVertical: 8 }]}>
                <Text style={[s.drawerInfoLabel, { color: colors.textMuted }]}>Email  </Text>
                <Text style={[s.drawerInfoValue, { color: colors.primary, flex: 1 }]} numberOfLines={1}>{userEmail}</Text>
              </View>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {drawerItems.map((item, idx) => {
              if (item.type === "section") {
                return (
                  <View key={`sec-${idx}`} style={s.drawerSection}>
                    <Text style={[s.drawerSectionLabel, { color: colors.textMuted }]}>{item.label}</Text>
                  </View>
                );
              }
              if (item.type === "logout") {
                return (
                  <TouchableOpacity
                    key="logout"
                    style={[s.drawerRow, { borderBottomColor: colors.border }]}
                    onPress={async () => {
                      await Promise.all([
                        AsyncStorage.removeItem("fdh_access_token"),
                        AsyncStorage.removeItem("fdh_refresh_token"),
                        AsyncStorage.removeItem("fdh_role"),
                        AsyncStorage.removeItem("fdh_user"),
                        AsyncStorage.removeItem("fdh_application_id"),
                      ]);
                      setMenuVisible(false);
                      navigation.reset({ index: 0, routes: [{ name: "Login" }] });
                    }}
                  >
                    <View style={s.drawerRowLeft}>
                      <View style={[s.drawerIconBox, { backgroundColor: isDark ? "#450A0A" : "#FFF0F0" }]}>
                        <Ionicons name="log-out-outline" size={18} color="#EF4444" />
                      </View>
                      <Text style={[s.drawerRowLabel, { color: "#EF4444" }]}>Logout</Text>
                    </View>
                  </TouchableOpacity>
                );
              }
              // nav item — no active highlight needed (pass current route if desired)
              return (
                <TouchableOpacity
                  key={`nav-${idx}`}
                  style={[s.drawerRow, { borderBottomColor: colors.border }]}
                  onPress={() => {
                    if (item.route) {
                      setMenuVisible(false);
                      navigation.navigate(item.route as any);
                    }
                  }}
                >
                  <View style={s.drawerRowLeft}>
                    <View style={[s.drawerIconBox, { backgroundColor: isDark ? "#1E3A5F" : "#EEF6FF" }]}>
                      {item.iconLib === "mci"
                        ? <MaterialCommunityIcons name={item.icon as any} size={18} color={colors.primary} />
                        : <Ionicons name={item.icon as any} size={18} color={colors.primary} />
                      }
                    </View>
                    <Text style={[s.drawerRowLabel, { color: colors.text }]}>{item.label}</Text>
                  </View>
                  {item.hasChevron && (
                    <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
                  )}
                </TouchableOpacity>
              );
            })}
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
    loggedInBar: {
      flexDirection: "row", alignItems: "center", gap: 8,
      borderWidth: 0.5, borderRadius: 20,
      paddingHorizontal: 16, paddingVertical: 8,
      alignSelf: "stretch", justifyContent: "center",
    },
    loggedInText: { fontSize: 13, fontWeight: "600" },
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
    drawerUserSection: {
      alignItems: "center", paddingHorizontal: 16,
      paddingBottom: 16, borderBottomWidth: 1, marginBottom: 4,
    },
    drawerCloseBtn: { alignSelf: "flex-end", marginBottom: 8 },
    drawerAvatar: {
      width: 64, height: 64, borderRadius: 32,
      alignItems: "center", justifyContent: "center",
      borderWidth: 2, marginBottom: 10,
    },
    drawerAvatarText: { fontSize: 22, fontWeight: "800" },
    drawerUserName:   { fontSize: 16, fontWeight: "800", marginBottom: 2 },
    drawerUserRole:   { fontSize: 12, marginBottom: 10 },

    // ── Bordered info card inside drawer ──
    drawerInfoCard: {
      width: "100%", borderWidth: 0.5, borderRadius: 12, overflow: "hidden",
    },
    drawerInfoRow: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 12, paddingVertical: 10,
    },
    drawerInfoItem:    { flex: 1, alignItems: "center" },
    drawerInfoVDivider:{ width: 0.5, height: 32 },
    drawerInfoHDivider:{ height: 0.5 },
    drawerInfoLabel:   { fontSize: 9, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 3 },
    drawerInfoValue:   { fontSize: 12, fontWeight: "700" },

    drawerSection: {
      paddingHorizontal: 20, paddingTop: 14, paddingBottom: 4,
    },
    drawerSectionLabel: { fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.8 },
    drawerRow: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20,
    },
    drawerRowLeft:  { flexDirection: "row", alignItems: "center", gap: 14, flex: 1 },
    drawerIconBox: {
      width: 36, height: 36, borderRadius: 10,
      alignItems: "center", justifyContent: "center",
    },
    drawerRowLabel: { fontSize: 14, fontWeight: "600" },
    drawerFooter: { padding: 20, alignItems: "center" },
    drawerFooterText: { fontSize: 11, textAlign: "center", lineHeight: 16 },
  });
}