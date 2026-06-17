<<<<<<< HEAD
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
=======
import Ionicons from "react-native-vector-icons/Ionicons";


>>>>>>> 5399326 (add new fdh admin account creation screen)
import React, { useState } from "react";
import {
    Image, Modal, Platform, SafeAreaView,
    ScrollView, StyleSheet, Text, TouchableOpacity, View,
} from "react-native";
import ProfileSwitcher from "../components/ProfileSwitcher";
import { useLang } from "../context/LangContext";
<<<<<<< HEAD
=======
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
>>>>>>> 5399326 (add new fdh admin account creation screen)

const SIDEBAR_WIDTH = 240;

const SIDEBAR_ITEMS = [
  { label: "Home",                icon: "home-outline",            route: "/system-admin/home" },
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
  { label: "Settings", icon: "settings-outline",    route: "/system-admin/settings" },
  { label: "Help",     icon: "help-circle-outline",  route: "/system-admin/help" },
  { label: "Logout",   icon: "log-out-outline",      route: "/logout", danger: true },
];

export default function SystemAdminHomeScreen() {
<<<<<<< HEAD
  const router = useRouter();
=======
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
>>>>>>> 5399326 (add new fdh admin account creation screen)
  const { colors, theme } = useLang();
  const isDark = theme === "dark";
  const [sidebarOpen, setSidebarOpen]         = useState(false);
  const [switcherVisible, setSwitcherVisible] = useState(false);
  const [activeRoute, setActiveRoute]         = useState("/system-admin/home");
  const s = styles(colors, isDark);

  const handleNav = (route: string) => {
    setActiveRoute(route);
    setSidebarOpen(false);
<<<<<<< HEAD
    router.push(route as any);
=======
    navigation.navigate(route as any);
>>>>>>> 5399326 (add new fdh admin account creation screen)
  };

  const renderSidebarItem = (item: any, index: number) => {
    const isActive = activeRoute === item.route;
    return (
      <TouchableOpacity
        key={index}
        style={[s.sidebarItem, isActive && s.sidebarItemActive]}
        onPress={() => handleNav(item.route)}
        activeOpacity={0.7}
      >
        <Ionicons
          name={item.icon}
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
    <SafeAreaView style={s.safeArea}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => setSidebarOpen(true)} style={s.menuBtn}>
          <Ionicons name="menu-outline" size={26} color={colors.primary} />
        </TouchableOpacity>
        <View style={s.headerCenter}>
          <Image source={require("../assets/images/icon.png")} style={s.headerLogo} resizeMode="contain" />
        </View>
        <TouchableOpacity style={s.headerRight} onPress={() => setSwitcherVisible(true)}>
          <View style={s.headerGreet}>
            <Text style={s.hiText}>Hi Retro!</Text>
            <Text style={s.adminIdText}>RetroSA12 | System A...</Text>
          </View>
          <View style={s.avatarCircle}>
            <Ionicons name="person" size={20} color="#fff" />
          </View>
        </TouchableOpacity>
      </View>

      {/* Body */}
      <ScrollView style={s.body} contentContainerStyle={{ padding: 20 }}>
        <View style={s.roleCard}>
          <View>
            <Text style={s.roleTitle}>System Administrator</Text>
            <Text style={s.roleSub}>Full access • RetroSA12</Text>
          </View>
          <TouchableOpacity style={s.switchBtn} onPress={() => setSwitcherVisible(true)}>
            <Ionicons name="swap-horizontal-outline" size={16} color="#fff" />
            <Text style={s.switchBtnText}>Switch Profile</Text>
          </TouchableOpacity>
        </View>

        <View style={s.statsRow}>
          {[
            { label: "Organizations", value: "59", icon: "business-outline", color: "#3B82F6" },
            { label: "Active Users",  value: "—",  icon: "people-outline",   color: "#10B981" },
            { label: "Pending",       value: "—",  icon: "time-outline",     color: "#F59E0B" },
          ].map((stat) => (
            <View key={stat.label} style={[s.statCard, { borderTopColor: stat.color }]}>
              <Ionicons name={stat.icon as any} size={22} color={stat.color} />
              <Text style={s.statValue}>{stat.value}</Text>
              <Text style={s.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        <Text style={s.sectionTitle}>Quick Access</Text>
        <View style={s.quickGrid}>
          {[
            { label: "Organizations",  icon: "business-outline",  route: "/system-admin/organizations",  color: "#3B82F6" },
            { label: "Create Account", icon: "person-add-outline", route: "/system-admin/create-account", color: "#10B981" },
            { label: "Activity Log",   icon: "list-outline",       route: "/system-admin/activity-log",   color: "#8B5CF6" },
            { label: "Reports",        icon: "bar-chart-outline",  route: "/system-admin/reports",        color: "#F59E0B" },
          ].map((item) => (
            <TouchableOpacity key={item.label} style={s.quickCard} onPress={() => handleNav(item.route)}>
              <View style={[s.quickIcon, { backgroundColor: item.color + "20" }]}>
                <Ionicons name={item.icon as any} size={26} color={item.color} />
              </View>
              <Text style={s.quickLabel}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* Sidebar Modal */}
      <Modal visible={sidebarOpen} transparent animationType="fade" onRequestClose={() => setSidebarOpen(false)}>
        <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={() => setSidebarOpen(false)} />
        <View style={s.sidebar}>
          <View style={s.sidebarHeader}>
            <Image source={require("../assets/images/icon.png")} style={s.sidebarLogo} resizeMode="contain" />
            <View style={{ flex: 1 }}>
              <Text style={s.sidebarAppName}>FDH Admin</Text>
              <Text style={s.sidebarRole}>System Administrator</Text>
            </View>
            <TouchableOpacity onPress={() => setSidebarOpen(false)}>
              <Ionicons name="close" size={22} color={isDark ? "#fff" : "#1E293B"} />
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
            <View style={s.sidebarSection}>
              {SIDEBAR_ITEMS.map((item, i) => renderSidebarItem(item, i))}
            </View>
            <View style={[s.divider, { backgroundColor: colors.border }]} />
            <Text style={s.sidebarSectionLabel}>MORE</Text>
            <View style={s.sidebarSection}>
              {SIDEBAR_BOTTOM.map((item, i) => renderSidebarItem(item, i + 100))}
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* Profile Switcher */}
      <ProfileSwitcher
        visible={switcherVisible}
        onClose={() => setSwitcherVisible(false)}
        currentRole="system"
      />
    </SafeAreaView>
  );
}

function styles(colors: any, isDark: boolean) {
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 14, paddingTop: Platform.OS === "android" ? 14 : 8,
      paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.border,
      backgroundColor: colors.background, gap: 8,
    },
    menuBtn: { width: 38, height: 38, borderRadius: 10, backgroundColor: colors.surface, alignItems: "center", justifyContent: "center" },
    headerCenter: { flex: 1, alignItems: "center" },
    headerLogo: { width: 44, height: 44 },
    headerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
    headerGreet: { alignItems: "flex-end" },
    hiText: { fontSize: 13, fontWeight: "700", color: colors.text },
    adminIdText: { fontSize: 10, color: colors.textMuted },
    avatarCircle: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
    body: { flex: 1 },
    roleCard: {
      backgroundColor: colors.primary, borderRadius: 16, padding: 18,
      flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 18,
    },
    roleTitle: { color: "#fff", fontWeight: "800", fontSize: 15 },
    roleSub: { color: "rgba(255,255,255,0.75)", fontSize: 12, marginTop: 2 },
    switchBtn: {
      flexDirection: "row", alignItems: "center", gap: 6,
      backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 20,
      paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: "rgba(255,255,255,0.3)",
    },
    switchBtnText: { color: "#fff", fontWeight: "600", fontSize: 12 },
    statsRow: { flexDirection: "row", gap: 10, marginBottom: 22 },
    statCard: {
      flex: 1, backgroundColor: colors.card, borderRadius: 12, padding: 14,
      alignItems: "center", gap: 4, borderTopWidth: 3,
      shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
    },
    statValue: { fontSize: 18, fontWeight: "800", color: colors.text },
    statLabel: { fontSize: 10, color: colors.textMuted, textAlign: "center" },
    sectionTitle: { fontSize: 15, fontWeight: "700", color: colors.text, marginBottom: 12 },
    quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
    quickCard: {
      width: "47%", backgroundColor: colors.card, borderRadius: 14, padding: 16,
      alignItems: "center", gap: 10,
      shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2,
    },
    quickIcon: { width: 52, height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center" },
    quickLabel: { fontSize: 12, fontWeight: "600", color: colors.text, textAlign: "center" },
    backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.5)" },
    sidebar: {
      position: "absolute", top: 0, left: 0, bottom: 0, width: SIDEBAR_WIDTH,
      backgroundColor: isDark ? "#0F172A" : "#FFFFFF",
      paddingTop: Platform.OS === "android" ? 40 : 54,
      shadowColor: "#000", shadowOffset: { width: 4, height: 0 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 20,
    },
    sidebarHeader: {
      flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 16,
      borderBottomWidth: 1, borderBottomColor: isDark ? "#1E293B" : "#E2E8F0", marginBottom: 4, gap: 10,
    },
    sidebarLogo: { width: 36, height: 36 },
    sidebarAppName: { fontSize: 14, fontWeight: "800", color: isDark ? "#F1F5F9" : "#1E293B" },
    sidebarRole: { fontSize: 10, color: isDark ? "#64748B" : "#94A3B8", marginTop: 1 },
    sidebarSection: { paddingHorizontal: 10, paddingTop: 4 },
    sidebarItem: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, marginBottom: 2, gap: 12 },
    sidebarItemActive: { backgroundColor: colors.primary + "18" },
    sidebarLabel: { fontSize: 13, fontWeight: "500", color: isDark ? "#94A3B8" : "#64748B", flex: 1 },
    sidebarLabelActive: { color: colors.primary, fontWeight: "700" },
    sidebarLabelDanger: { color: "#EF4444" },
    divider: { height: 1, marginHorizontal: 16, marginVertical: 8 },
    sidebarSectionLabel: { fontSize: 10, fontWeight: "700", letterSpacing: 1, color: isDark ? "#475569" : "#94A3B8", paddingHorizontal: 22, marginBottom: 4 },
  });
}