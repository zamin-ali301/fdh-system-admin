// app/system-admin/settings.tsx
import Ionicons from "react-native-vector-icons/Ionicons";


import React, { useState } from "react";
import {
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useLang } from "../../context/LangContext";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";

// ── Types ─────────────────────────────────────────────────────────────────────
type ThemeMode = "light" | "dark" | "system";

// ── Theme option card data ────────────────────────────────────────────────────
const THEME_OPTIONS: { mode: ThemeMode; label: string; desc: string; icon: string }[] = [
  {
    mode:  "light",
    label: "Light",
    desc:  "Clean white interface, easy on the eyes in bright environments.",
    icon:  "sunny-outline",
  },
  {
    mode:  "dark",
    label: "Dark",
    desc:  "Dark background, reduces eye strain in low-light conditions.",
    icon:  "moon-outline",
  },
  {
    mode:  "system",
    label: "System Default",
    desc:  "Follows your device's appearance setting automatically.",
    icon:  "phone-portrait-outline",
  },
];

// ── Mini preview thumbnails ────────────────────────────────────────────────────
function ThemePreview({ mode }: { mode: ThemeMode }) {
  const bg      = mode === "dark"   ? "#0F172A" : mode === "light" ? "#F1F5F9" : "#E2E8F0";
  const surface = mode === "dark"   ? "#1E293B" : "#FFFFFF";
  const bar     = mode === "dark"   ? "#1D4ED8" : "#2563EB";
  const text    = mode === "dark"   ? "#94A3B8" : "#CBD5E1";
  const text2   = mode === "dark"   ? "#475569" : "#E2E8F0";

  return (
    <View style={[preview.wrap, { backgroundColor: bg }]}>
      {/* fake header bar */}
      <View style={[preview.bar, { backgroundColor: bar }]}>
        <View style={[preview.barDot, { backgroundColor: "rgba(255,255,255,0.5)" }]} />
        <View style={[preview.barLine, { backgroundColor: "rgba(255,255,255,0.4)", width: 28 }]} />
      </View>
      {/* fake card */}
      <View style={[preview.card, { backgroundColor: surface }]}>
        <View style={[preview.line, { backgroundColor: text, width: 36 }]} />
        <View style={[preview.line, { backgroundColor: text2, width: 24, marginTop: 3 }]} />
      </View>
      {/* fake card 2 */}
      <View style={[preview.card, { backgroundColor: surface, marginTop: 4 }]}>
        <View style={[preview.line, { backgroundColor: text, width: 30 }]} />
        <View style={[preview.line, { backgroundColor: text2, width: 20, marginTop: 3 }]} />
      </View>
    </View>
  );
}

const preview = StyleSheet.create({
  wrap:    { width: 62, height: 52, borderRadius: 8, overflow: "hidden", padding: 5 },
  bar:     { height: 10, borderRadius: 4, marginBottom: 5, flexDirection: "row", alignItems: "center", paddingHorizontal: 4, gap: 3 },
  barDot:  { width: 4, height: 4, borderRadius: 2 },
  barLine: { height: 3, borderRadius: 2 },
  card:    { borderRadius: 4, padding: 4 },
  line:    { height: 3, borderRadius: 2 },
});

// ── Screen ────────────────────────────────────────────────────────────────────
export default function SettingsScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors, theme, setTheme } = useLang() as any;
  const isDark = theme === "dark";
  const s = styles(colors, isDark);

  // local selection — mirrors current theme
  const [selected, setSelected] = useState<ThemeMode>(
    (theme === "dark" || theme === "light" || theme === "system") ? theme : "system"
  );

  const applyTheme = (mode: ThemeMode) => {
    setSelected(mode);
    if (typeof setTheme === "function") setTheme(mode);
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safeArea}>

        {/* ── Header ── */}
        <View style={s.header}>
          <TouchableOpacity style={s.backBox} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={18} color={colors.primary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>Settings</Text>
            <Text style={s.headerSub}>Customise your app experience</Text>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={s.scrollContent}
        >

          {/* ── Appearance section ── */}
          <Text style={s.sectionLabel}>APPEARANCE</Text>
          <View style={s.sectionCard}>

            <View style={s.sectionRow}>
              <View style={[s.sectionIconBox, { backgroundColor: colors.primary + "18" }]}>
                <Ionicons name="color-palette-outline" size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.sectionTitle}>Theme</Text>
                <Text style={s.sectionDesc}>Choose how the app looks on your device.</Text>
              </View>
            </View>

            {/* Theme option cards */}
            <View style={s.themeGrid}>
              {THEME_OPTIONS.map((opt) => {
                const isActive = selected === opt.mode;
                return (
                  <TouchableOpacity
                    key={opt.mode}
                    style={[
                      s.themeCard,
                      isActive && { borderColor: colors.primary, borderWidth: 2, backgroundColor: colors.primary + "0C" },
                    ]}
                    onPress={() => applyTheme(opt.mode)}
                    activeOpacity={0.8}
                  >
                    {/* Preview thumbnail */}
                    <ThemePreview mode={opt.mode} />

                    {/* Label row */}
                    <View style={s.themeCardBottom}>
                      <View style={s.themeCardLabel}>
                        <Ionicons
                          name={opt.icon as any}
                          size={13}
                          color={isActive ? colors.primary : isDark ? "#64748B" : "#94A3B8"}
                        />
                        <Text style={[s.themeCardName, isActive && { color: colors.primary, fontWeight: "700" }]}>
                          {opt.label}
                        </Text>
                      </View>
                      {/* Radio dot */}
                      <View style={[
                        s.radioDot,
                        isActive
                          ? { borderColor: colors.primary, backgroundColor: colors.primary }
                          : { borderColor: isDark ? "#475569" : "#CBD5E1" },
                      ]}>
                        {isActive && <View style={s.radioDotInner} />}
                      </View>
                    </View>

                    <Text style={s.themeCardDesc} numberOfLines={2}>{opt.desc}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* ── Current theme banner ── */}
          <View style={[s.activeBanner, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "40" }]}>
            <Ionicons
              name={
                selected === "dark"   ? "moon"      :
                selected === "light"  ? "sunny"     : "phone-portrait-outline"
              }
              size={16}
              color={colors.primary}
            />
            <Text style={[s.activeBannerTxt, { color: colors.primary }]}>
              {selected === "system"
                ? "Using system default theme"
                : `${selected === "dark" ? "Dark" : "Light"} theme is active`}
            </Text>
          </View>

          {/* ── About / App Info section ── */}
          <Text style={s.sectionLabel}>ABOUT</Text>
          <View style={s.sectionCard}>
            {[
              { icon: "information-circle-outline", label: "App Version",    value: "1.0.0" },
              { icon: "shield-checkmark-outline",   label: "Privacy Policy", value: "View" },
              { icon: "document-text-outline",      label: "Terms of Use",   value: "View" },
            ].map((row, i, arr) => (
              <TouchableOpacity
                key={row.label}
                style={[
                  s.infoRow,
                  i < arr.length - 1 && { borderBottomWidth: 1, borderBottomColor: isDark ? "#1E293B" : "#F1F5F9" },
                ]}
                activeOpacity={0.7}
              >
                <View style={[s.sectionIconBox, { backgroundColor: isDark ? "#1E293B" : "#F8FAFC" }]}>
                  <Ionicons name={row.icon as any} size={17} color={isDark ? "#64748B" : "#94A3B8"} />
                </View>
                <Text style={s.infoLabel}>{row.label}</Text>
                <Text style={[s.infoValue, { color: colors.primary }]}>{row.value}</Text>
                <Ionicons name="chevron-forward" size={14} color={isDark ? "#475569" : "#CBD5E1"} />
              </TouchableOpacity>
            ))}
          </View>

          {/* ── Footer note ── */}
          <Text style={s.footerNote}>
            Secured by FDH · Your health data is encrypted and private.
          </Text>

        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
function styles(colors: any, isDark: boolean) {
  const TEXT     = colors.text       ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED    = colors.textMuted  ?? (isDark ? "#64748B" : "#6B7280");
  const BG       = colors.background ?? (isDark ? "#0D1117" : "#F1F5F9");
  const SURFACE  = isDark ? "#1E293B" : "#FFFFFF";
  const BORDER   = isDark ? "#273449" : "#E5E7EB";

  return StyleSheet.create({
    safeArea:    { flex: 1, backgroundColor: BG },
    scrollContent: { paddingHorizontal: 14, paddingBottom: 40, paddingTop: 8 },

    // Header
    header: {
      flexDirection: "row", alignItems: "center", gap: 10,
      paddingHorizontal: 14, paddingVertical: 12,
      backgroundColor: SURFACE,
      borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    backBox: {
      width: 34, height: 34, borderRadius: 8,
      backgroundColor: colors.primary + "18",
      alignItems: "center", justifyContent: "center",
    },
    headerTitle: { fontSize: 15, fontWeight: "700", color: TEXT },
    headerSub:   { fontSize: 11, color: MUTED, marginTop: 1 },

    // Section labels
    sectionLabel: {
      fontSize: 10, fontWeight: "700", letterSpacing: 1,
      color: MUTED, marginTop: 20, marginBottom: 8, marginLeft: 2,
    },

    // White card wrapper
    sectionCard: {
      backgroundColor: SURFACE, borderRadius: 14,
      borderWidth: 1, borderColor: BORDER,
      overflow: "hidden", padding: 14,
    },

    // Top row inside card (icon + title/desc)
    sectionRow: {
      flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16,
    },
    sectionIconBox: {
      width: 36, height: 36, borderRadius: 10,
      alignItems: "center", justifyContent: "center",
    },
    sectionTitle: { fontSize: 14, fontWeight: "700", color: TEXT, marginBottom: 2 },
    sectionDesc:  { fontSize: 12, color: MUTED, lineHeight: 16 },

    // Theme grid — 3 cards in a row
    themeGrid: {
      flexDirection: "row", gap: 8,
    },
    themeCard: {
      flex: 1, borderRadius: 12, borderWidth: 1, borderColor: BORDER,
      backgroundColor: isDark ? "#0F172A" : "#F8FAFC",
      padding: 8, gap: 6,
    },
    themeCardBottom: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      marginTop: 2,
    },
    themeCardLabel: { flexDirection: "row", alignItems: "center", gap: 4 },
    themeCardName:  { fontSize: 11, fontWeight: "600", color: TEXT },
    themeCardDesc:  { fontSize: 9, color: MUTED, lineHeight: 13 },

    // Radio button
    radioDot: {
      width: 14, height: 14, borderRadius: 7, borderWidth: 2,
      alignItems: "center", justifyContent: "center",
    },
    radioDotInner: { width: 5, height: 5, borderRadius: 3, backgroundColor: "#fff" },

    // Active theme banner
    activeBanner: {
      flexDirection: "row", alignItems: "center", gap: 8,
      borderRadius: 10, borderWidth: 1,
      paddingHorizontal: 14, paddingVertical: 10,
      marginTop: 10,
    },
    activeBannerTxt: { fontSize: 13, fontWeight: "600" },

    // About rows
    infoRow: {
      flexDirection: "row", alignItems: "center", gap: 12,
      paddingVertical: 12,
    },
    infoLabel: { flex: 1, fontSize: 13, fontWeight: "500", color: TEXT },
    infoValue: { fontSize: 12, fontWeight: "600" },

    footerNote: {
      fontSize: 11, color: MUTED, textAlign: "center",
      marginTop: 28, lineHeight: 16,
    },
  });
}