<<<<<<< HEAD
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
=======
import Ionicons from "react-native-vector-icons/Ionicons";


import React from "react";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
>>>>>>> 5399326 (add new fdh admin account creation screen)
import {
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  getColors,
  Language,
  useLang
} from "../context/LangContext";

// Only show the 6 languages you want in Settings
const DISPLAY_LANGUAGES: { code: Language; label: string; native: string; flag: string }[] = [
  { code: "en", label: "English",  native: "English",   flag: "🇬🇧" },
  { code: "ur", label: "Urdu",     native: "اردو",      flag: "🇵🇰" },
  { code: "ar", label: "Arabic",   native: "العربية",   flag: "🇸🇦" },
  { code: "fr", label: "French",   native: "Français",  flag: "🇫🇷" },
  { code: "zh", label: "Chinese",  native: "中文",       flag: "🇨🇳" },
  { code: "es", label: "Spanish",  native: "Español",   flag: "🇪🇸" },
];

export default function SettingsScreen() {
<<<<<<< HEAD
  const router = useRouter();
=======
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
>>>>>>> 5399326 (add new fdh admin account creation screen)
  const { t, colors, theme, toggleTheme, language, setLanguage } = useLang();

  const isDark = theme === "dark";
  const styles = createStyles(colors);

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
<<<<<<< HEAD
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
=======
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
>>>>>>> 5399326 (add new fdh admin account creation screen)
          <Ionicons name="arrow-back" size={22} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t.settings}</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* Appearance Section */}
        <Text style={styles.sectionHeader}>{t.appearance}</Text>
        <View style={styles.card}>
          <View style={styles.settingRow}>
            <View style={styles.settingLeft}>
              <View style={[styles.iconBox, { backgroundColor: isDark ? "#1A3A6A" : "#EEF2FF" }]}>
                <Ionicons
                  name={isDark ? "moon" : "sunny-outline"}
                  size={20}
                  color={colors.primary}
                />
              </View>
              <View>
                <Text style={styles.settingLabel}>{isDark ? t.darkMode : t.lightMode}</Text>
                <Text style={styles.settingSubLabel}>
                  {isDark ? "Dark background enabled" : "Light background enabled"}
                </Text>
              </View>
            </View>
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: "#D1D5DB", true: "#1A56A4" }}
              thumbColor={isDark ? "#FFFFFF" : "#F9FAFB"}
              ios_backgroundColor="#D1D5DB"
            />
          </View>
        </View>

        {/* Preview Card */}
        <View style={[styles.previewCard, { backgroundColor: isDark ? "#1E293B" : "#F8FAFC" }]}>
          <View style={styles.previewRow}>
            <View style={[styles.previewDot, { backgroundColor: colors.primary }]} />
            <View style={[styles.previewLine, { backgroundColor: isDark ? "#334155" : "#E2E8F0", width: "60%" }]} />
          </View>
          <View style={styles.previewRow}>
            <View style={[styles.previewDot, { backgroundColor: colors.success }]} />
            <View style={[styles.previewLine, { backgroundColor: isDark ? "#334155" : "#E2E8F0", width: "40%" }]} />
          </View>
          <View style={styles.previewRow}>
            <View style={[styles.previewDot, { backgroundColor: "#F59E0B" }]} />
            <View style={[styles.previewLine, { backgroundColor: isDark ? "#334155" : "#E2E8F0", width: "50%" }]} />
          </View>
          <Text style={[styles.previewLabel, { color: colors.textMuted }]}>
            {isDark ? "Dark mode preview" : "Light mode preview"}
          </Text>
        </View>

        {/* Language Section */}
        <Text style={styles.sectionHeader}>{t.language}</Text>
        <View style={styles.card}>
          {DISPLAY_LANGUAGES.map((lang, index) => {
            const isSelected = language === lang.code;
            const isLast = index === DISPLAY_LANGUAGES.length - 1;
            return (
              <TouchableOpacity
                key={lang.code}
                style={[styles.langRow, !isLast && styles.langRowBorder]}
                onPress={() => setLanguage(lang.code)}
                activeOpacity={0.7}
              >
                <View style={styles.langLeft}>
                  <Text style={styles.langFlag}>{lang.flag}</Text>
                  <View>
                    <Text style={styles.langLabel}>{lang.label}</Text>
                    <Text style={styles.langNative}>{lang.native}</Text>
                  </View>
                </View>
                <View style={[
                  styles.radioOuter,
                  { borderColor: isSelected ? colors.primary : colors.border }
                ]}>
                  {isSelected && <View style={styles.radioInner} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* App Info */}
        <Text style={styles.sectionHeader}>App Info</Text>
        <View style={styles.card}>
          {[
            { icon: "information-circle-outline", label: t.version,      value: "1.0.0" },
            { icon: "business-outline",           label: "Organization",  value: "First Digital Healthcare" },
            { icon: "shield-checkmark-outline",   label: t.security,     value: "Firebase Auth" },
          ].map(({ icon, label, value }, i, arr) => (
            <View key={label} style={[styles.infoRow, i < arr.length - 1 && styles.infoRowBorder]}>
              <View style={[styles.iconBox, { backgroundColor: colors.primaryLight }]}>
                <Ionicons name={icon as any} size={18} color={colors.primary} />
              </View>
              <Text style={styles.infoLabel}>{label}</Text>
              <Text style={styles.infoValue}>{value}</Text>
            </View>
          ))}
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(colors: ReturnType<typeof getColors>) {
  return StyleSheet.create({
    safeArea:      { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 16, paddingTop: Platform.OS === "android" ? 14 : 8,
      paddingBottom: 12, backgroundColor: colors.topBar,
      borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    backBtn:       { padding: 4 },
    headerTitle:   { fontSize: 16, fontWeight: "700", color: colors.text },
    scrollContent: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 20 },
    sectionHeader: {
      fontSize: 11, fontWeight: "700", color: colors.textMuted,
      textTransform: "uppercase", letterSpacing: 1, marginBottom: 10, marginTop: 4,
    },
    card: {
      backgroundColor: colors.card, borderRadius: 16, marginBottom: 24,
      shadowColor: colors.shadow, shadowOffset: { width: 0, height: 2 },
      shadowOpacity: colors.shadowOpacity, shadowRadius: 6, elevation: 3,
      overflow: "hidden",
    },
    settingRow: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 16, paddingVertical: 14,
    },
    settingLeft:   { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
    iconBox: {
      width: 40, height: 40, borderRadius: 10,
      alignItems: "center", justifyContent: "center",
    },
    settingLabel:    { fontSize: 15, fontWeight: "600", color: colors.text },
    settingSubLabel: { fontSize: 12, color: colors.textMuted, marginTop: 1 },
    previewCard: {
      borderRadius: 12, padding: 16, marginBottom: 24,
      borderWidth: 1, borderColor: colors.border,
    },
    previewRow:  { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
    previewDot:  { width: 10, height: 10, borderRadius: 5 },
    previewLine: { height: 8, borderRadius: 4 },
    previewLabel:{ fontSize: 12, textAlign: "center", marginTop: 4 },
    langRow: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 16, paddingVertical: 14,
    },
    langRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
    langLeft:  { flexDirection: "row", alignItems: "center", gap: 14 },
    langFlag:  { fontSize: 26 },
    langLabel: { fontSize: 15, fontWeight: "600", color: colors.text },
    langNative:{ fontSize: 13, color: colors.textMuted, marginTop: 1 },
    radioOuter: {
      width: 22, height: 22, borderRadius: 11, borderWidth: 2,
      alignItems: "center", justifyContent: "center",
    },
    radioInner:{ width: 11, height: 11, borderRadius: 6, backgroundColor: colors.primary },
    infoRow: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16, paddingVertical: 13, gap: 12,
    },
    infoRowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
    infoLabel: { flex: 1, fontSize: 14, color: colors.text, fontWeight: "500" },
    infoValue: { fontSize: 13, color: colors.textMuted },
  });
}