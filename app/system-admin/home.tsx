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

const TAB_HEIGHT    = 70;
const FAB_SIZE      = 64;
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
];

// ── Hospital Building Icon ─────────────────────────────────────────────────
// Matches: wide center tower + circle-cross badge on top + two side wings
// with 2×2 windows + rectangular door cutout + ground strip
function HospitalGroupIcon({ size = 44, color }: { size?: number; color: string }) {
  const s = size;
  const w = "#fff"; // cutout/window colour

  // Ground strip
  const groundH = s * 0.07;
  const groundY = s * 0.93;

  // Center tower
  const ctW = s * 0.38;
  const ctH = s * 0.68;
  const ctL = (s - ctW) / 2;
  const ctT = s * 0.25;
  const ctR = s * 0.06;

  // Circle badge on top of center tower
  const circR  = s * 0.20;
  const circCX = s / 2;
  const circCY = ctT - circR * 0.15;

  // Cross inside circle
  const cxBarW = circR * 0.50;
  const cxBarH = circR * 1.10;

  // Door (white cutout in center tower)
  const doorW = ctW * 0.44;
  const doorH = ctH * 0.34;
  const doorL = ctL + (ctW - doorW) / 2;
  const doorT = ctT + ctH - doorH;
  const doorR = doorW * 0.12;

  // Side wings
  const wingW = s * 0.22;
  const wingH = s * 0.46;
  const wingT = ctT + ctH - wingH;
  const wingR = s * 0.04;
  const leftWingL  = ctL - wingW - s * 0.03;
  const rightWingL = ctL + ctW + s * 0.03;

  // 2×2 windows per wing
  const wSize = wingW * 0.26;
  const wGap  = (wingW - wSize * 2) / 3;
  const wRowY = [wingT + wingH * 0.14, wingT + wingH * 0.14 + wSize + wGap * 0.9];

  return (
    <View style={{ width: s, height: s }}>

      {/* Ground strip */}
      <View style={{ position:"absolute", left: 0, top: groundY, width: s, height: groundH, backgroundColor: color, borderRadius: groundH / 2 }} />

      {/* Left wing */}
      <View style={{ position:"absolute", left: leftWingL, top: wingT, width: wingW, height: wingH, backgroundColor: color, borderTopLeftRadius: wingR, borderTopRightRadius: wingR }} />
      {/* Left wing 2×2 windows */}
      {wRowY.map((ry, ri) => [0, 1].map(ci => (
        <View key={`lw${ri}${ci}`} style={{
          position:"absolute",
          left: leftWingL + wGap + ci * (wSize + wGap),
          top: ry,
          width: wSize, height: wSize,
          backgroundColor: w, borderRadius: 2,
        }} />
      )))}

      {/* Right wing */}
      <View style={{ position:"absolute", left: rightWingL, top: wingT, width: wingW, height: wingH, backgroundColor: color, borderTopLeftRadius: wingR, borderTopRightRadius: wingR }} />
      {/* Right wing 2×2 windows */}
      {wRowY.map((ry, ri) => [0, 1].map(ci => (
        <View key={`rw${ri}${ci}`} style={{
          position:"absolute",
          left: rightWingL + wGap + ci * (wSize + wGap),
          top: ry,
          width: wSize, height: wSize,
          backgroundColor: w, borderRadius: 2,
        }} />
      )))}

      {/* Center tower body */}
      <View style={{ position:"absolute", left: ctL, top: ctT, width: ctW, height: ctH, backgroundColor: color, borderTopLeftRadius: ctR, borderTopRightRadius: ctR }} />

      {/* Circle badge background (white ring) */}
      <View style={{
        position:"absolute",
        left: circCX - circR - 2, top: circCY - circR - 2,
        width: (circR + 2) * 2, height: (circR + 2) * 2,
        borderRadius: circR + 2, backgroundColor: w,
      }} />
      {/* Circle badge fill */}
      <View style={{
        position:"absolute",
        left: circCX - circR * 0.82, top: circCY - circR * 0.82,
        width: circR * 0.82 * 2, height: circR * 0.82 * 2,
        borderRadius: circR, backgroundColor: color,
      }} />
      {/* Cross horizontal */}
      <View style={{
        position:"absolute",
        left: circCX - cxBarH / 2, top: circCY - cxBarW / 2,
        width: cxBarH, height: cxBarW,
        backgroundColor: w, borderRadius: 2,
      }} />
      {/* Cross vertical */}
      <View style={{
        position:"absolute",
        left: circCX - cxBarW / 2, top: circCY - cxBarH / 2,
        width: cxBarW, height: cxBarH,
        backgroundColor: w, borderRadius: 2,
      }} />

      {/* Door cutout on center tower */}
      <View style={{
        position:"absolute",
        left: doorL, top: doorT,
        width: doorW, height: doorH,
        backgroundColor: w,
        borderTopLeftRadius: doorR, borderTopRightRadius: doorR,
      }} />

    </View>
  );
}

export default function SystemAdminHomeScreen() {
  const router = useRouter();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeRoute, setActiveRoute] = useState("/system-admin/home");
  const [userName, setUserName]       = useState("System Admin");
  // FIX: prefer cnic over fdhId/userId
  const [userCnic, setUserCnic]       = useState("—");
  const [userRole, setUserRole]       = useState("System Admin");
  const [memberSince, setMemberSince] = useState("Jan 2024");
  // profile details
  const [userEmail,  setUserEmail]    = useState("");
  const [userPhone,  setUserPhone]    = useState("");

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

  const menuItems = [
    { label: "Hospital Group", icon: "hospital-group", route: "/system-admin/hospital-group" },
    { label: "OTP Bypass",     icon: "shield-half-outline", route: "/system-admin/otp-bypass" },
    { label: "Create Account", icon: "person-add-outline",  route: "/system-admin/create-account" },
    { label: "Activity Log",   icon: "list-outline",        route: "/system-admin/activity-log" },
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
          color={
            item.danger ? "#EF4444"
            : isActive   ? colors.primary
            : isDark     ? "#94A3B8"
            : "#64748B"
          }
        />
        <Text style={[s.sidebarLabel, isActive && s.sidebarLabelActive, item.danger && s.sidebarLabelDanger]}>
          {item.label}
        </Text>
        {item.hasChildren && (
          <Ionicons
            name="chevron-down"
            size={14}
            color={isDark ? "#94A3B8" : "#64748B"}
            style={{ marginLeft: "auto" }}
          />
        )}
      </TouchableOpacity>
    );
  };

  const initials = userName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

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

          {/* Top Section */}
          <View style={s.topSection}>
            <View style={[s.avatarCircle, { backgroundColor: colors.primary + "22", borderColor: colors.primary }]}>
              <Text style={[s.avatarInitials, { color: colors.primary }]}>{initials}</Text>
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
                    {/* Hospital Group gets the custom icon, rest use Ionicons */}
                    {item.icon === "hospital-group" ? (
                      <HospitalGroupIcon size={44} color={colors.primary} />
                    ) : (
                      <Ionicons name={item.icon as any} size={32} color={colors.primary} />
                    )}
                    <Text style={[s.menuLabel, { color: colors.text }]}>{item.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        </ScrollView>

        {/* ── Tab Bar — order: Home | Organizations | FAB | Reports | Profile ── */}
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
          <TouchableOpacity style={s.tabItem} onPress={() => handleNav("/system-admin/reports")}>
            <Ionicons name="bar-chart-outline" size={22} color="#fff" />
            <Text style={s.tabLabel}>Reports</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.tabItem} onPress={() => handleNav("/system-admin/profile")}>
            <View style={s.tabAvatarCircle}>
              <Text style={s.tabAvatarTxt}>{initials}</Text>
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
          <TouchableOpacity
            style={s.modalBackdrop}
            activeOpacity={1}
            onPress={() => setSidebarOpen(false)}
          />

          <View style={[s.sidebar, { backgroundColor: isDark ? "#0F172A" : "#FFFFFF" }]}>

            {/* Close */}
            <View style={s.drawerHeader}>
              <TouchableOpacity onPress={() => setSidebarOpen(false)}>
                <Ionicons name="close" size={22} color={isDark ? "#fff" : "#1E293B"} />
              </TouchableOpacity>
            </View>

            {/* ── Profile card ── */}
            <View style={s.profileCardWrap}>
              <View
                style={[
                  s.profileCard,
                  {
                    backgroundColor: isDark ? "#1E293B" : "#FFFFFF",
                    borderColor:     isDark ? "#334155" : "#E2E8F0",
                  },
                ]}
              >
                <View style={s.pcLeft}>
                  <View style={s.pcAvatarWrap}>
                    <View style={[s.pcAvatar, { backgroundColor: colors.primary + "18" }]}>
                      <Text style={[s.pcAvatarText, { color: colors.primary }]}>{initials}</Text>
                    </View>
                    <TouchableOpacity
                      style={[s.pcPencil, { backgroundColor: colors.primary }]}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="pencil" size={9} color="#fff" />
                    </TouchableOpacity>
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={[s.pcName, { color: isDark ? "#F1F5F9" : "#1E293B" }]} numberOfLines={1}>
                      Retro
                    </Text>
                    <Text style={[s.pcRole, { color: isDark ? "#64748B" : "#94A3B8" }]} >
                      {userRole}
                    </Text>
                  </View>
                </View>

                <View style={s.pcMemberSinceWrap}>
                  <Text style={[s.pcMemberSinceLabel, { color: isDark ? "#64748B" : "#94A3B8" }]}>
                    Member since
                  </Text>
                  <Text style={[s.pcMemberSinceValue, { color: isDark ? "#94A3B8" : "#64748B" }]}>
                    {memberSince}
                  </Text>
                </View>
              </View>
            </View>

            {/* Nav items */}
            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
              <View style={s.sidebarSection}>
                {SIDEBAR_ITEMS.map((item, i) => renderSidebarItem(item, i))}
              </View>

              <View style={[s.divider, { backgroundColor: isDark ? "#1E293B" : "#F1F5F9" }]} />
              <Text style={[s.sidebarSectionLabel, { color: isDark ? "#475569" : "#94A3B8" }]}>MORE</Text>
              <View style={s.sidebarSection}>
                {SIDEBAR_BOTTOM.map((item, i) => renderSidebarItem(item as any, i + 100))}
              </View>

              {/* Logout */}
              <TouchableOpacity
                style={[s.logoutRow, { borderTopColor: isDark ? "#1E293B" : "#F1F5F9" }]}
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

    // Header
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

    scrollContent: { flexGrow: 1, paddingBottom: TAB_HEIGHT + (Platform.OS === "android" ? 16 : 20) },

    // Top section — tighter on Android so nothing gets clipped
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

    // Profile detail pills
    profileDetails: {
      flexDirection: "row", flexWrap: "wrap", justifyContent: "center",
      gap: 8, marginBottom: 14,
    },
    detailPill: {
      flexDirection: "row", alignItems: "center", gap: 5,
      borderWidth: 1, borderRadius: 16,
      paddingHorizontal: 12, paddingVertical: 6,
      maxWidth: "90%",
    },
    detailPillTxt: { fontSize: 12, fontWeight: "500" },

    loggedInBar: {
      flexDirection: "row", alignItems: "center", gap: 6,
      borderWidth: 0.5, borderRadius: 8,
      paddingHorizontal: 14, paddingVertical: 8,
      alignSelf: "stretch", justifyContent: "center",
      flexWrap: "wrap",
    },
    loggedInText: { fontSize: 12, fontWeight: "600", textAlign: "center", flexShrink: 1 },

    // Card section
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

    // Tab bar — Home | Reports | FAB | Profile | More
    tabBar: {
      position: "absolute", bottom: 0, left: 0, right: 0,
      flexDirection: "row",
      height: Platform.OS === "android" ? 60 : TAB_HEIGHT,
      alignItems: "center", justifyContent: "space-around",
      paddingBottom: Platform.OS === "android" ? 6 : 4,
    },
    tabItem:  { alignItems: "center", flex: 1, gap: 2, paddingTop: 6 },
    tabLabel: { color: "#fff", fontSize: 10, fontWeight: "500" },

    // Profile tab avatar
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

    // Modal backdrop
    modalBackdrop: {
      position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: "rgba(0,0,0,0.5)",
    },

    // Sidebar panel
    sidebar: {
      position: "absolute", top: 0, right: 0, bottom: 0,
      width: SIDEBAR_WIDTH,
      paddingTop: Platform.OS === "android" ? 32 : 54,
      shadowColor: "#000",
      shadowOffset: { width: -4, height: 0 },
      shadowOpacity: 0.15, shadowRadius: 12, elevation: 20,
    },

    drawerHeader: { paddingHorizontal: 14, paddingBottom: 10 },

    // Profile card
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
    pcAvatar: {
      width: 48, height: 48, borderRadius: 24,
      alignItems: "center", justifyContent: "center",
    },
    pcAvatarText: { fontSize: 16, fontWeight: "800" },
    pcPencil: {
      position: "absolute", bottom: 0, right: 0,
      width: 18, height: 18, borderRadius: 9,
      alignItems: "center", justifyContent: "center",
      borderWidth: 1.5, borderColor: isDark ? "#0F172A" : "#FFFFFF",
    },
    pcName: { fontSize: 13, fontWeight: "800", marginBottom: 2 },
    pcRole: { fontSize: 10, fontWeight: "400" ,flexWrap: "wrap"  },
    pcMemberSinceWrap:  { alignItems: "flex-end", flexShrink: 0, paddingLeft: 4},
    pcMemberSinceLabel: { fontSize: 9,  fontWeight: "400", lineHeight: 13 },
    pcMemberSinceValue: { fontSize: 10, fontWeight: "600", lineHeight: 14 },

    // Sidebar nav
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
    sidebarSectionLabel: {
      fontSize: 10, fontWeight: "700", letterSpacing: 1,
      paddingHorizontal: 22, marginBottom: 4,
    },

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