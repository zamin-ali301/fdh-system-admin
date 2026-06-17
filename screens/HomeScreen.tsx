<<<<<<< HEAD
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
=======
import Ionicons from "react-native-vector-icons/Ionicons";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";


>>>>>>> 5399326 (add new fdh admin account creation screen)
import React, { useState } from "react";
import {
  Image, Modal, Platform, SafeAreaView, ScrollView,
  StyleSheet, Switch, Text, TouchableOpacity, View,
} from "react-native";
import { useLang } from "../context/LangContext";
<<<<<<< HEAD
=======
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
>>>>>>> 5399326 (add new fdh admin account creation screen)

const TAB_HEIGHT = 70;
const FAB_SIZE   = 64;

export default function HomeScreen() {
<<<<<<< HEAD
  const router = useRouter();
=======
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
>>>>>>> 5399326 (add new fdh admin account creation screen)
  const { t, colors, theme, toggleTheme, language, setLanguage } = useLang();
  const [menuVisible, setMenuVisible] = useState(false);

  const isDark = theme === "dark";

  const menuItems = [
    { label: "Panel", icon: <MaterialCommunityIcons name="view-dashboard-outline" size={32} color={colors.primary} />, route: "/panel" },
    { label: "Employee Profile",  icon: <Ionicons name="person-outline" size={32} color={colors.primary} />,                       route: "/eprofile" },
    { label: "Reports",  icon: <Ionicons name="bar-chart-outline" size={32} color={colors.primary} />,                     route: "/reports" },
    { label: "Insurance",     icon: <MaterialCommunityIcons name="shield-check-outline" size={32} color={colors.primary} />,    route: "/insurance" },
  ];

  const LANG_OPTIONS = [
    { code: "en" as const, label: "English", native: "English",  flag: "🇬🇧" },
    { code: "ur" as const, label: "Urdu",    native: "اردو",     flag: "🇵🇰" },
    { code: "ar" as const, label: "Arabic",  native: "العربية",  flag: "🇸🇦" },
  ];

  const s = styles(colors);

  return (
    <SafeAreaView style={[s.safeArea, { backgroundColor: colors.background }]}>

      {/* Header */}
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

        {/* Top section */}
        <View style={s.topSection}>
          <View style={s.logoContainer}>
            <Image
              source={require("../assets/images/icon.png")}
              style={s.logo}
              resizeMode="contain"
            />
          </View>
          <Text style={[s.hiText, { color: colors.text }]}>Hi, FDH</Text>
          <View style={s.badgeRow}>
            <View style={[s.badge, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[s.badgeText, { color: colors.text }]}>FDH ID • CorpAdmin01</Text>
            </View>
          </View>
          <View style={s.infoRow}>
            <View style={[s.infoBadge, { backgroundColor: colors.infoBoxBg, borderWidth: 0.5, borderColor: colors.primary }]}>
              <Text style={[s.adminBadgeText, { color: colors.primary }]}>{t.administrator}</Text>
            </View>
            <View style={[s.infoBadge, { backgroundColor: isDark ? "#052E16" : "#F0FFF4", borderWidth: 1, borderColor: "#22C55E" }]}>
              <Ionicons name="checkmark-circle" size={16} color="#22C55E" />
              <Text style={s.verifiedText}>{t.verifiedProfile}</Text>
            </View>
          </View>
        </View>

        {/* Card + blue bar */}
        <View style={s.cardSection}>
          <View style={[s.blueBehindBar, { backgroundColor: colors.primary }]} />
          <View style={[s.menuCard, { backgroundColor: colors.card, borderColor: colors.primary }]}>
            <View style={s.menuGrid}>
              {menuItems.map((item) => (
                <TouchableOpacity
                  key={item.label}
                  style={[s.menuItem, { backgroundColor: colors.primaryLight }]}
<<<<<<< HEAD
                  onPress={() => router.push(item.route as any)}
=======
                  onPress={() => navigation.navigate(item.route as any)}
>>>>>>> 5399326 (add new fdh admin account creation screen)
                >
                  {item.icon}
                  <Text style={[s.menuLabel, { color: colors.text }]}>{item.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Tab bar */}
      <View style={[s.tabBar, { backgroundColor: colors.primary }]}>
<<<<<<< HEAD
        <TouchableOpacity style={s.tabItem} onPress={() => router.push("/home")}>
          <Ionicons name="home" size={22} color="#fff" />
          <Text style={s.tabLabel}>{t.back.replace("Back","Home") || "Home"}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.tabItem} onPress={() => router.push("/panel")}>
=======
        <TouchableOpacity style={s.tabItem} onPress={() => navigation.navigate("/home")}>
          <Ionicons name="home" size={22} color="#fff" />
          <Text style={s.tabLabel}>{t.back.replace("Back","Home") || "Home"}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.tabItem} onPress={() => navigation.navigate("/panel")}>
>>>>>>> 5399326 (add new fdh admin account creation screen)
          <Ionicons name="grid-outline" size={22} color="#fff" />
          <Text style={s.tabLabel}>Dashboard</Text>
        </TouchableOpacity>
        <View style={s.fabWrapper}>
          <TouchableOpacity style={[s.fabButton, { borderColor: colors.primaryLight }]}>
            <Image source={require("../assets/images/icon.png")} style={s.fabLogo} resizeMode="contain" />
          </TouchableOpacity>
        </View>
<<<<<<< HEAD
        <TouchableOpacity style={s.tabItem} onPress={() => router.push("/insurance")}>
          <MaterialCommunityIcons name="shield-check-outline" size={22} color="#fff" />
          <Text style={s.tabLabel}>Insurance</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.tabItem} onPress={() => router.push("/corporate-profile" as any)}>
=======
        <TouchableOpacity style={s.tabItem} onPress={() => navigation.navigate("/insurance")}>
          <MaterialCommunityIcons name="shield-check-outline" size={22} color="#fff" />
          <Text style={s.tabLabel}>Insurance</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.tabItem} onPress={() => navigation.navigate("/corporate-profile" as any)}>
>>>>>>> 5399326 (add new fdh admin account creation screen)
          <Ionicons name="person-circle-outline" size={22} color="#fff" />
          <Text style={s.tabLabel}>{t.profile}</Text>
        </TouchableOpacity>
      </View>

      {/* ── Settings Drawer ── */}
      <Modal visible={menuVisible} transparent animationType="fade" onRequestClose={() => setMenuVisible(false)}>
        <TouchableOpacity style={s.modalBackdrop} activeOpacity={1} onPress={() => setMenuVisible(false)} />

        <View style={[s.drawer, { backgroundColor: colors.card }]}>
          {/* Drawer Header */}
          <View style={[s.drawerHeader, { borderBottomColor: colors.border }]}>
            <Text style={[s.drawerTitle, { color: colors.text }]}>{t.settings}</Text>
            <TouchableOpacity onPress={() => setMenuVisible(false)}>
              <Ionicons name="close" size={24} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>

            {/* ── Appearance ── */}
            <View style={s.drawerSection}>
              <Text style={[s.drawerSectionTitle, { color: colors.textMuted }]}>{t.appearance.toUpperCase()}</Text>

              <View style={[s.drawerRow, { borderBottomColor: colors.border }]}>
                <View style={s.drawerRowLeft}>
                  <View style={[s.drawerIconBox, { backgroundColor: isDark ? "#1E3A5F" : "#EEF2FF" }]}>
                    <Ionicons name="moon-outline" size={18} color={colors.primary} />
                  </View>
                  <View>
                    <Text style={[s.drawerRowLabel, { color: colors.text }]}>{t.darkMode}</Text>
                    <Text style={[s.drawerRowSub, { color: colors.textMuted }]}>
                      {isDark ? "✓ Active" : "Tap to enable"}
                    </Text>
                  </View>
                </View>
                <Switch
                  value={isDark}
                  onValueChange={toggleTheme}
                  trackColor={{ false: "#E2E8F0", true: colors.primary }}
                  thumbColor="#fff"
                />
              </View>

              <View style={[s.drawerRow, { borderBottomColor: colors.border }]}>
                <View style={s.drawerRowLeft}>
                  <View style={[s.drawerIconBox, { backgroundColor: isDark ? "#422006" : "#FEF3C7" }]}>
                    <Ionicons name="sunny-outline" size={18} color="#F59E0B" />
                  </View>
                  <View>
                    <Text style={[s.drawerRowLabel, { color: colors.text }]}>{t.lightMode}</Text>
                    <Text style={[s.drawerRowSub, { color: colors.textMuted }]}>
                      {!isDark ? "✓ Active" : "Tap Dark Mode off"}
                    </Text>
                  </View>
                </View>
                <View style={[s.activeIndicator, { backgroundColor: !isDark ? "#D1FAE5" : colors.surface }]}>
                  <Text style={[s.activeIndicatorText, { color: !isDark ? "#065F46" : colors.textMuted }]}>
                    {!isDark ? "ON" : "OFF"}
                  </Text>
                </View>
              </View>
            </View>

            {/* ── Language ── */}
            <View style={s.drawerSection}>
              <Text style={[s.drawerSectionTitle, { color: colors.textMuted }]}>{t.language.toUpperCase()}</Text>
              {LANG_OPTIONS.map((lang) => (
                <TouchableOpacity
                  key={lang.code}
                  style={[s.drawerRow, { borderBottomColor: colors.border }]}
                  onPress={() => setLanguage(lang.code)}
                >
                  <View style={s.drawerRowLeft}>
                    <View style={[s.drawerIconBox, { backgroundColor: isDark ? "#052E16" : "#F0FFF4" }]}>
                      <Text style={{ fontSize: 18 }}>{lang.flag}</Text>
                    </View>
                    <View>
                      <Text style={[s.drawerRowLabel, { color: colors.text }]}>{lang.label}</Text>
                      <Text style={[s.drawerRowSub, { color: colors.textMuted }]}>{lang.native}</Text>
                    </View>
                  </View>
                  {language === lang.code && (
                    <Ionicons name="checkmark-circle" size={22} color={colors.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </View>

            {/* ── Other ── */}
            <View style={s.drawerSection}>
              <Text style={[s.drawerSectionTitle, { color: colors.textMuted }]}>OTHER</Text>
              {[
                { icon: "notifications-outline",      label: t.notifications, sub: "Manage alerts",     iconBg: isDark ? "#450A0A" : "#FFF0F0", iconColor: "#EF4444" },
                { icon: "shield-checkmark-outline",   label: t.security,      sub: "Manage your data",  iconBg: isDark ? "#0F2744" : "#F0F4FF", iconColor: colors.primary },
                { icon: "help-circle-outline",        label: "Help & Support", sub: "FAQs and contact",  iconBg: isDark ? "#2E1065" : "#F5F0FF", iconColor: "#8B5CF6" },
                { icon: "information-circle-outline", label: t.about,          sub: `${t.version} 1.0.0`, iconBg: isDark ? "#450A0A" : "#FFF0F0", iconColor: "#EF4444" },
              ].map((item) => (
                <TouchableOpacity key={item.label} style={[s.drawerRow, { borderBottomColor: colors.border }]}>
                  <View style={s.drawerRowLeft}>
                    <View style={[s.drawerIconBox, { backgroundColor: item.iconBg }]}>
                      <Ionicons name={item.icon as any} size={18} color={item.iconColor} />
                    </View>
                    <View>
                      <Text style={[s.drawerRowLabel, { color: colors.text }]}>{item.label}</Text>
                      <Text style={[s.drawerRowSub, { color: colors.textMuted }]}>{item.sub}</Text>
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              ))}
            </View>

          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function styles(colors: ReturnType<typeof import("../context/LangContext").getColors>) {
  return StyleSheet.create({
    safeArea:    { flex: 1 },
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
    topSection:    { alignItems: "center", paddingTop: 8, paddingBottom: 24 },
    logoContainer: { marginBottom: 12 },
    logo:          { width: 110, height: 110 },
    hiText:        { fontSize: 22, fontWeight: "800", marginBottom: 10 },
    badgeRow:      { marginBottom: 10 },
    badge:         { borderRadius: 20, paddingHorizontal: 18, paddingVertical: 7, borderWidth: 1 },
    badgeText:     { fontSize: 13 },
    infoRow:       { flexDirection: "row", gap: 10 },
    infoBadge: {
      borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7,
      flexDirection: "row", alignItems: "center", gap: 4,
    },
    adminBadgeText: { fontWeight: "700", fontSize: 13 },
    verifiedText:   { color: "#22C55E", fontWeight: "600", fontSize: 13 },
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
      shadowOpacity: 0.2, shadowRadius: 8, elevation: 10,
      borderWidth: 3,
    },
    fabLogo:        { width: 44, height: 44 },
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
    drawerHeader: {
      flexDirection: "row", justifyContent: "space-between",
      alignItems: "center", paddingHorizontal: 20,
      paddingBottom: 16, borderBottomWidth: 1, marginBottom: 8,
    },
    drawerTitle:        { fontSize: 20, fontWeight: "800" },
    drawerSection:      { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8 },
    drawerSectionTitle: { fontSize: 11, fontWeight: "700", letterSpacing: 1, marginBottom: 10 },
    drawerRow: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingVertical: 12, borderBottomWidth: 1,
    },
    drawerRowLeft:      { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
    drawerIconBox: {
      width: 36, height: 36, borderRadius: 10,
      alignItems: "center", justifyContent: "center",
    },
    drawerRowLabel:      { fontSize: 14, fontWeight: "600" },
    drawerRowSub:        { fontSize: 11, marginTop: 1 },
    activeIndicator:     { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
    activeIndicatorText: { fontSize: 11, fontWeight: "700" },
  });
}