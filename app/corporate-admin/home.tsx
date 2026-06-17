// app/corporate/home.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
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
import Ionicons from "react-native-vector-icons/Ionicons";
import { useLang } from "../../context/LangContext";
import { CORPORATE_NAV_BOTTOM, CORPORATE_NAV_ITEMS, type NavItem } from "../../navigation/navItems";
import type { RootStackParamList } from "../../navigation/types";

const TAB_HEIGHT    = 70;
const FAB_SIZE      = 64;
const SIDEBAR_WIDTH = 240;

const BASE_URL = "http://68.178.167.169/fdh";
const API_VER  = "v1";

// Quick-access cards shown on the home screen body
const QUICK_MENU: NavItem[] = [
  CORPORATE_NAV_ITEMS.find(i => i.route === "Panel")!,
  CORPORATE_NAV_ITEMS.find(i => i.route === "Insurance")!,
  CORPORATE_NAV_ITEMS.find(i => i.route === "AddSubAdmin")!,
  CORPORATE_NAV_ITEMS.find(i => i.route === "CoverLetters")!,
];

// ── Notification types ──────────────────────────────────────────────────────
type NotificationItem = {
  id:        string;
  title:     string;
  message:   string;
  type:      string;
  isRead:    boolean;
  createdAt: string;
};

function fmtRelative(val: any): string {
  if (!val) return "";
  try {
    const d = new Date(val);
    const diffMs = Date.now() - d.getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch { return ""; }
}

function mapNotification(raw: any): NotificationItem {
  return {
    id:        String(raw?.id ?? raw?.notificationId ?? Math.random()),
    title:     raw?.title ?? raw?.notificationType ?? raw?.type ?? "Notification",
    message:   raw?.message ?? raw?.body ?? raw?.description ?? "",
    type:      raw?.notificationType ?? raw?.type ?? "",
    isRead:    !!(raw?.isRead ?? raw?.read),
    createdAt: raw?.createdAt ?? raw?.createdOn ?? raw?.date ?? "",
  };
}

function extractNotifRows(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== "object") return [];
  const candidates = [
    data?.items, data?.data?.items,
    data?.notifications, data?.data?.notifications,
    data?.results, data?.data?.results,
    data?.records, data?.data?.records,
    data?.data,
  ];
  for (const c of candidates) {
    if (Array.isArray(c) && c.length > 0) return c;
  }
  return [];
}

function extractUnreadCount(data: any): number {
  if (!data || typeof data !== "object") return 0;
  const candidates = [
    data?.unreadCount, data?.count, data?.total,
    data?.data?.unreadCount, data?.data?.count, data?.data?.total,
  ];
  for (const c of candidates) {
    const n = Number(c);
    if (!isNaN(n) && n >= 0) return n;
  }
  return 0;
}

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

  // Plain toggle switch (top-left, no icon) — purpose left generic (e.g. a
  // view/status toggle); wire its onValueChange up to whatever behavior you need.
  const [switchOn, setSwitchOn] = useState(false);

  // ── Notifications ──────────────────────────────────────────────────────
  const [notifVisible, setNotifVisible]   = useState(false);
  const [notifLoading, setNotifLoading]   = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount]     = useState(0);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const token = await AsyncStorage.getItem("fdh_access_token");
      if (!token) return;
      const res = await fetch(
        `${BASE_URL}/api/${API_VER}/CaseNotifications/unread-count`,
        { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } }
      );
      if (res.ok) {
        const data = await res.json();
        setUnreadCount(extractUnreadCount(data));
      }
    } catch (e) {
      console.warn("Could not load unread notification count:", e);
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    setNotifLoading(true);
    try {
      const token = await AsyncStorage.getItem("fdh_access_token");
      if (!token) return;
      const res = await fetch(
        `${BASE_URL}/api/${API_VER}/CaseNotifications?page=1&pageSize=20`,
        { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } }
      );
      if (res.ok) {
        const data = await res.json();
        setNotifications(extractNotifRows(data).map(mapNotification));
      }
    } catch (e) {
      console.warn("Could not load notifications:", e);
    } finally {
      setNotifLoading(false);
    }
  }, []);

  const openNotifications = () => {
    setNotifVisible(true);
    fetchNotifications();
  };

  const markAsRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      const token = await AsyncStorage.getItem("fdh_access_token");
      await fetch(
        `${BASE_URL}/api/${API_VER}/CaseNotifications/${id}/mark-read`,
        { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }
      );
    } catch (e) {
      console.warn("Could not mark notification as read:", e);
    }
  };

  const markAllAsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      const token = await AsyncStorage.getItem("fdh_access_token");
      await fetch(
        `${BASE_URL}/api/${API_VER}/CaseNotifications/mark-all-read`,
        { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }
      );
    } catch (e) {
      console.warn("Could not mark all notifications as read:", e);
    }
  };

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

    fetchUnreadCount();
  }, [fetchUnreadCount]);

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
          {/* Placeholder button — will switch between two pages later */}
          <TouchableOpacity
            style={[s.switchBtn, { backgroundColor: colors.primary }]}
            onPress={() => setSwitchOn((prev) => !prev)}
          >
            <Text style={s.switchBtnText}>Switch</Text>
          </TouchableOpacity>

          <View style={{ flex: 1 }} />

          <TouchableOpacity
            style={[s.headerIcon, { backgroundColor: colors.surface }]}
            onPress={openNotifications}
          >
            <Ionicons name="notifications-outline" size={24} color={colors.primary} />
            {unreadCount > 0 && (
              <View style={s.notifBadge}>
                <Text style={s.notifBadgeText}>{unreadCount > 99 ? "99+" : unreadCount}</Text>
              </View>
            )}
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
          <TouchableOpacity style={s.tabItem} onPress={() => handleNav("SubAdminDashboard")}>
            <Ionicons name="business-outline" size={22} color="#fff" />
            <Text style={s.tabLabel}>Sub-Admin</Text>
          </TouchableOpacity>
          <View style={s.fabWrapper}>
            <TouchableOpacity style={[s.fabButton, { borderColor: colors.primaryLight }]}>
              <Image source={require("../../assets/images/icon.png")} style={s.fabLogo} resizeMode="contain" />
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={s.tabItem} onPress={() => handleNav("Reports")}>
            <Ionicons name="bar-chart-outline" size={22} color="#fff" />
            <Text style={s.tabLabel}>Reports</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.tabItem} onPress={() => handleNav("Profile")}>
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

        {/* ── Notifications Modal ── */}
        <Modal
          visible={notifVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setNotifVisible(false)}
        >
          <TouchableOpacity style={s.modalBackdrop} activeOpacity={1} onPress={() => setNotifVisible(false)} />
          <View style={[s.notifSheet, { backgroundColor: isDark ? "#0F172A" : "#FFFFFF" }]}>
            <View style={s.notifHeader}>
              <Text style={[s.notifTitle, { color: isDark ? "#F1F5F9" : "#1E293B" }]}>Notifications</Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
                {unreadCount > 0 && (
                  <TouchableOpacity onPress={markAllAsRead}>
                    <Text style={[s.notifMarkAll, { color: colors.primary }]}>Mark all read</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={s.notifCloseBtn} onPress={() => setNotifVisible(false)}>
                  <Ionicons name="close" size={20} color="#B91C1C" />
                </TouchableOpacity>
              </View>
            </View>

            {notifLoading ? (
              <View style={s.notifLoading}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : notifications.length === 0 ? (
              <View style={s.notifEmpty}>
                <Ionicons name="notifications-off-outline" size={40} color={isDark ? "#334155" : "#CBD5E1"} />
                <Text style={[s.notifEmptyText, { color: isDark ? "#64748B" : "#94A3B8" }]}>
                  No notifications yet
                </Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
                {notifications.map((n) => (
                  <TouchableOpacity
                    key={n.id}
                    style={[
                      s.notifItem,
                      { borderBottomColor: isDark ? "#1E293B" : "#F1F5F9" },
                      !n.isRead && { backgroundColor: colors.primary + "0C" },
                    ]}
                    onPress={() => !n.isRead && markAsRead(n.id)}
                  >
                    {!n.isRead && <View style={[s.notifDot, { backgroundColor: colors.primary }]} />}
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[s.notifItemTitle, { color: isDark ? "#F1F5F9" : "#1E293B" }, !n.isRead && { fontWeight: "800" }]}
                        numberOfLines={1}
                      >
                        {n.title}
                      </Text>
                      {!!n.message && (
                        <Text style={[s.notifItemMsg, { color: isDark ? "#94A3B8" : "#64748B" }]} numberOfLines={2}>
                          {n.message}
                        </Text>
                      )}
                      <Text style={[s.notifItemTime, { color: isDark ? "#475569" : "#94A3B8" }]}>
                        {fmtRelative(n.createdAt)}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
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
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16,
      paddingTop: Platform.OS === "android" ? 14 : 8,
      paddingBottom: 4, gap: 10,
    },
    switchBtn: {
      paddingHorizontal: 16, paddingVertical: 8,
      borderRadius: 8,
      alignItems: "center", justifyContent: "center",
    },
    switchBtnText: {
      color: "#fff", fontSize: 13, fontWeight: "700",
    },
    headerIcon: {
      width: 40, height: 40, borderRadius: 20,
      alignItems: "center", justifyContent: "center",
      position: "relative",
    },
    notifBadge: {
      position: "absolute", top: -2, right: -2,
      minWidth: 17, height: 17, borderRadius: 9,
      backgroundColor: "#EF4444",
      alignItems: "center", justifyContent: "center",
      paddingHorizontal: 3,
      borderWidth: 1.5, borderColor: "#fff",
    },
    notifBadgeText: { color: "#fff", fontSize: 9, fontWeight: "800" },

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
      borderWidth: 0.5, borderRadius: 8,
      paddingHorizontal: 20, paddingVertical: 10,
      marginBottom: 10, gap: 8,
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

    // ── Notifications sheet ──
    notifSheet: {
      position: "absolute", top: 0, right: 0, left: 0,
      maxHeight: "75%",
      borderBottomLeftRadius: 20, borderBottomRightRadius: 20,
      paddingTop: Platform.OS === "android" ? 40 : 60,
      paddingHorizontal: 4,
      shadowColor: "#000", shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.15, shadowRadius: 14, elevation: 20,
    },
    notifHeader: {
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      paddingHorizontal: 18, paddingBottom: 12,
    },
    notifTitle:   { fontSize: 17, fontWeight: "800" },
    notifMarkAll: { fontSize: 12, fontWeight: "700" },
    notifLoading: { paddingVertical: 40, alignItems: "center" },
    notifEmpty:   { paddingVertical: 50, alignItems: "center", gap: 10 },
    notifEmptyText: { fontSize: 13 },
    notifItem: {
      flexDirection: "row", alignItems: "flex-start", gap: 10,
      paddingHorizontal: 18, paddingVertical: 12,
      borderBottomWidth: 1,
    },
    notifDot: { width: 7, height: 7, borderRadius: 4, marginTop: 6 },
    notifItemTitle: { fontSize: 13, fontWeight: "600", marginBottom: 2 },
    notifItemMsg:   { fontSize: 12, lineHeight: 16, marginBottom: 4 },
    notifItemTime:  { fontSize: 10 },
    notifCloseBtn: {
      width: 30, height: 30, borderRadius: 15,
      backgroundColor: "#FCA5A5",
      alignItems: "center", justifyContent: "center",
    },
  });
}