// app/hospital-admin/home.tsx
import Ionicons from "react-native-vector-icons/Ionicons";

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
import { useLang } from "../../context/LangContext";
import type { RootStackParamList } from "../../navigation/types";

const TAB_HEIGHT    = 70;
const FAB_SIZE      = 64;
const SIDEBAR_WIDTH = 240;

const BASE_URL = "http://68.178.167.169/fdh";
const API_VER  = "v1";

// ⚠️ Placeholder routes — these screens don't exist yet. Wire up real ones
// once the Hospital Admin feature set is defined (mirrors how System Admin
// started out before Group Directories / Roles & Rights / etc. were built).
const SIDEBAR_ITEMS = [
  { label: "Home",                    icon: "home-outline",             route: "HospitalAdminHome" },
  { label: "Doctors",                 icon: "people-outline",           route: "Doctors" },
  { label: "Departments",             icon: "business-outline",         route: "Departments" },
  { label: "Create Admin",            icon: "person-add-outline",       route: "CreateAdmin" },
  { label: "My Approvals",            icon: "checkmark-circle-outline", route: "MyApprovals" },
  { label: "Pre Intimations",         icon: "list-outline",             route: "PreIntimations" },
  { label: "Financial Dashboard",     icon: "bar-chart-outline",        route: "FinancialDashboard" },
  { label: "Invoices",                icon: "receipt-outline",          route: "Invoices" },
  { label: "Pre Intimation Status",   icon: "alert-circle-outline",     route: "PreIntimationStatus" },
  { label: "Issued GOP",              icon: "alert-circle-outline",     route: "IssuedGOP" },
  { label: "Share Access",            icon: "share-social-outline",     route: "ShareAccess" },
  { label: "Services Management",     icon: "construct-outline",        route: "ServicesManagement" },
  { label: "Services List",          icon: "document-text-outline",    route: "ServicesList" },
  { label: "Services Status",         icon: "document-text-outline",    route: "ServicesStatus" },
  { label: "Request Withdrawal",      icon: "cash-outline",             route: "RequestWithdrawal" },
  { label: "Hospital Wallet",         icon: "wallet-outline",           route: "HospitalWallet" },
  { label: "My Cases",                icon: "file-tray-full-outline",   route: "MyCases" },
  { label: "Hospital Profile",        icon: "person-outline",           route: "HospitalProfile" },
];

const SIDEBAR_BOTTOM = [
  { label: "Settings", icon: "settings-outline", route: "HospitalAdminSettings" },
  { label: "Profile",  icon: "person-outline",   route: "HospitalAdminProfile" },
];

// Routes that require the hospital's organizationFhirId as a route param.
// Add to this set as more hospital-scoped screens come online.
const HOSPITAL_SCOPED_ROUTES = new Set(["Departments", "Doctors", "HospitalProfile"]);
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

// ── Resolve the hospital's org ID out of the stored user object ────────────
// Tried several likely field spellings, matching the defensive fallback-chain
// pattern already used elsewhere in this app (e.g. userCnic resolution below).
// Update this list if you confirm the actual field name from swagger/backend.
function pickOrgId(user: any): string {
  if (!user) return "";
  const candidates = [
    user?.organizationFhirId,
    user?.OrganizationFhirId,
    user?.hospitalId,
    user?.HospitalId,
    user?.hospitalFhirId,
    user?.HospitalFhirId,
    user?.organizationId,
    user?.OrganizationId,
    user?.orgId,
    user?.fhirId,
  ];
  for (const c of candidates) {
    if (c !== undefined && c !== null && String(c).trim() !== "") return String(c);
  }
  return "";
}

export default function HospitalAdminHomeScreen() {
  console.log('[DEBUG] HospitalAdminHomeScreen rendering NOW');
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeRoute, setActiveRoute] = useState<keyof RootStackParamList>("HospitalAdminHome" as keyof RootStackParamList);
  const [userName, setUserName]       = useState("Hospital Admin");
  const [userCnic, setUserCnic]       = useState("—");
  const [userRole, setUserRole]       = useState("Hospital Admin");
  const [memberSince, setMemberSince] = useState("Jan 2024");
  const [userEmail,  setUserEmail]    = useState("");
  const [userPhone,  setUserPhone]    = useState("");
  const [hospitalId, setHospitalId]   = useState("");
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

        console.log('[DEBUG] raw fdh_user value:', raw);   // <-- add this, unconditional
        console.log('[DEBUG] raw fdh_role value:', role);  // <-- and this
        if (raw) {
          const user = JSON.parse(raw);
          console.log('[DEBUG] fdh_user shape:', JSON.stringify(user, null, 2));
          const name =
            user?.fullName  ??
            user?.firstName ??
            user?.username  ??
            user?.userName  ??
            "Hospital Admin";
          const cnic =
            user?.username    ??
            user?.userName    ??
            user?.cnic        ??
            user?.nationalId  ??
            user?.nationalID  ??
            user?.idNumber    ??
            user?.nid         ??
            user?.fdhId       ??
            user?.fhirId      ??
            "—";
          setUserName(name);
          setUserCnic(String(cnic));
          setUserEmail(user?.email ?? user?.emailAddress ?? "");
          setUserPhone(user?.phone ?? user?.phoneNumber ?? user?.mobile ?? "");
          if (user?.createdAt || user?.joinDate) {
            const d = new Date(user.createdAt ?? user.joinDate);
            setMemberSince(d.toLocaleDateString("en-US", { month: "short", year: "numeric" }));
          }
          // ── Resolve + persist the hospital org ID ──
          // Written to AsyncStorage under the same key departments.tsx (and
          // any future hospital-scoped screen) already falls back to, so
          // this fixes those screens without touching them again. Also kept
          // in state so we can pass it as an explicit route param below —
          // that avoids a race where the target screen's first fetch fires
          // before this AsyncStorage write has landed.
          const orgId = pickOrgId(user);
          if (orgId) {
            setHospitalId(orgId);
            AsyncStorage.setItem("fdh_hospital_id", orgId).catch((e) =>
              console.warn("Could not persist fdh_hospital_id:", e)
            );
          } else {
            console.warn(
              "[HospitalAdminHome] Could not resolve hospital org ID from fdh_user — " +
              "check pickOrgId() field names against the actual login response shape."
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

  // Quick-access menu cards — placeholders, wire up real routes once defined
  const menuItems = [
    { label: "Doctors",         icon: "people-outline",           route: "Doctors" as keyof RootStackParamList },
    { label: "Departments",     icon: "business-outline",         route: "Departments"     as keyof RootStackParamList },
    { label: "Create Admin",  icon: "person-add-outline",       route: "CreateAdmin"           as keyof RootStackParamList },
    { label: "Pre Intimations",    icon: "list-outline", route: "PreIntimations"       as keyof RootStackParamList },
  ];

  const s = styles(colors, isDark);

  // ── Navigation: attaches { hospitalId } for any hospital-scoped route ──
  const handleNav = (route: keyof RootStackParamList) => {
    setActiveRoute(route);
    setSidebarOpen(false);

    if (HOSPITAL_SCOPED_ROUTES.has(route as string)) {
      if (!hospitalId) {
        console.warn(
          `[HospitalAdminHome] Navigating to "${String(route)}" without a resolved hospitalId — ` +
          `the target screen will show "No hospital selected."`
        );
      }
      navigation.navigate(route as any, { hospitalId });
      return;
    }

    navigation.navigate(route as any);
  };

  const renderSidebarItem = (
    item: { label: string; icon: string; route: string; hasChildren?: boolean; danger?: boolean },
    index: number
  ) => {
    const isActive  = activeRoute === item.route;
    const iconColor = item.danger ? "#EF4444" : isActive ? colors.primary : isDark ? "#94A3B8" : "#64748B";
    return (
      <TouchableOpacity
        key={index}
        style={[s.sidebarItem, isActive && s.sidebarItemActive]}
        onPress={() => handleNav(item.route as keyof RootStackParamList)}
        activeOpacity={0.7}
      >
        <Ionicons name={item.icon as any} size={20} color={iconColor} />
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
    <SafeAreaProvider>
      <SafeAreaView style={[s.safeArea, { backgroundColor: colors.background }]}>

        {/* ── Header ── */}
        <View style={[s.header, { backgroundColor: colors.background }]}>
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
          {/* Top Section */}
          <View style={s.topSection}>
            <View style={[s.avatarCircle, { backgroundColor: colors.primary + "22", borderColor: colors.primary }]}>
              <Ionicons name="person" size={40} color={colors.primary} />
            </View>
            <Text style={[s.hiText, { color: colors.text }]}>Hi, {userName}</Text>
            <View style={[s.badge, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[s.badgeText, { color: colors.text }]}>FDH ID • {userCnic}</Text>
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
          <TouchableOpacity style={s.tabItem} onPress={() => handleNav("HospitalAdminHome" as keyof RootStackParamList)}>
            <Ionicons name="home" size={22} color="#fff" />
            <Text style={s.tabLabel}>Home</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.tabItem} onPress={() => handleNav("Invoices" as keyof RootStackParamList)}>
            <Ionicons name="receipt-outline" size={22} color="#fff" />
            <Text style={s.tabLabel}>Invoices</Text>
          </TouchableOpacity>
          <View style={s.fabWrapper}>
            <TouchableOpacity style={[s.fabButton, { borderColor: colors.primaryLight }]}>
              <Image source={require("../../assets/images/icon.png")} style={s.fabLogo} resizeMode="contain" />
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={s.tabItem} onPress={() => handleNav("FinancialDashboard" as keyof RootStackParamList)}>
            <Ionicons name="bar-chart-outline" size={20} color="#fff" />
            <Text style={s.tabLabel}>F.Dashboard</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.tabItem} onPress={() => handleNav("HospitalProfile" as keyof RootStackParamList)}>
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
                  <View style={s.pcAvatarWrap}>
                    <View style={[s.pcAvatar, { backgroundColor: colors.primary + "18" }]}>
                      <Ionicons name="person" size={24} color={colors.primary} />
                    </View>
                    <TouchableOpacity style={[s.pcPencil, { backgroundColor: colors.primary }]} activeOpacity={0.8}>
                      <Ionicons name="pencil" size={9} color="#fff" />
                    </TouchableOpacity>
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
                {SIDEBAR_ITEMS.map((item, i) => renderSidebarItem(item, i))}
              </View>
              <View style={[s.divider, { backgroundColor: isDark ? "#1E293B" : "#F1F5F9" }]} />
              <Text style={[s.sidebarSectionLabel, { color: isDark ? "#475569" : "#94A3B8" }]}>MORE</Text>
              <View style={s.sidebarSection}>
                {SIDEBAR_BOTTOM.map((item, i) => renderSidebarItem(item as any, i + 100))}
              </View>
              <TouchableOpacity
                style={[s.logoutRow, { borderTopColor: isDark ? "#1E293B" : "#F1F5F9" }]}
                onPress={async () => {
                  await Promise.all([
                    AsyncStorage.removeItem("fdh_access_token"),
                    AsyncStorage.removeItem("fdh_refresh_token"),
                    AsyncStorage.removeItem("fdh_role"),
                    AsyncStorage.removeItem("fdh_user"),
                  ]);
                  setSidebarOpen(false);
                  navigation.reset({ index: 0, routes: [{ name: "Login" }] });
                }}
              >
                <View style={[s.drawerIconBox, { backgroundColor: isDark ? "#450A0A" : "#FFF0F0" }]}>
                  <Ionicons name="log-out-outline" size={18} color="#EF4444" />
                </View>
                <Text style={[s.sidebarLabel, { color: "#EF4444" }]}>Logout</Text>
              </TouchableOpacity>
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

    scrollContent: { flexGrow: 1, paddingBottom: TAB_HEIGHT + (Platform.OS === "android" ? 16 : 20) },

    topSection: {
      alignItems: "center",
      paddingTop: Platform.OS === "android" ? 12 : 16,
      paddingBottom: Platform.OS === "android" ? 16 : 24,
      paddingHorizontal: 20,
    },
    avatarCircle: {
      width: 80, height: 80, borderRadius: 40,
      alignItems: "center", justifyContent: "center",
      borderWidth: 0.5, marginBottom: 10,
    },
    avatarInitials: { fontSize: 28, fontWeight: "800" },
    hiText:         { fontSize: 20, fontWeight: "800", marginBottom: 12 },
    badge: {
      borderRadius: 8, paddingHorizontal: 18, paddingVertical: 7,
      borderWidth: 1, marginBottom: 14,
    },
    badgeText: { fontSize: 13 },

    loggedInBar: {
      flexDirection: "row", alignItems: "center", gap: 6,
      borderWidth: 0.5, borderRadius: 8,
      paddingHorizontal: 14, paddingVertical: 8,
      alignSelf: "stretch", justifyContent: "center",
      flexWrap: "wrap",
    },
    loggedInText: { fontSize: 12, fontWeight: "600", textAlign: "center", flexShrink: 1 },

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
    tabAvatarTxt: { fontSize: 9, fontWeight: "800", color: "#fff" },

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
    pcLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 },
    pcAvatarWrap: { position: "relative" },
    pcAvatar: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
    pcAvatarText: { fontSize: 16, fontWeight: "800" },
    pcPencil: {
      position: "absolute", bottom: 0, right: 0,
      width: 18, height: 18, borderRadius: 9,
      alignItems: "center", justifyContent: "center",
      borderWidth: 1.5, borderColor: isDark ? "#0F172A" : "#FFFFFF",
    },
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
    sidebarItemActive:     { backgroundColor: colors.primary + "18" },
    sidebarCustomIconWrap: { width: 20, height: 20, alignItems: "center", justifyContent: "center" },
    sidebarLabel:          { fontSize: 13, fontWeight: "500", color: isDark ? "#94A3B8" : "#64748B", flex: 1 },
    sidebarLabelActive:    { color: colors.primary, fontWeight: "700" },
    sidebarLabelDanger:    { color: "#EF4444" },
    divider:               { height: 1, marginHorizontal: 16, marginVertical: 8 },
    sidebarSectionLabel:   { fontSize: 10, fontWeight: "700", letterSpacing: 1, paddingHorizontal: 22, marginBottom: 4 },

    logoutRow: {
      flexDirection: "row", alignItems: "center", gap: 12,
      paddingHorizontal: 22, paddingVertical: 14,
      borderTopWidth: 1, marginTop: 8,
    },
    drawerIconBox: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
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