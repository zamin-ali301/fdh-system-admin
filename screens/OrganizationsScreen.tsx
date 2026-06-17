<<<<<<< HEAD
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
=======
import Ionicons from "react-native-vector-icons/Ionicons";


>>>>>>> 5399326 (add new fdh admin account creation screen)
import React, { useState } from "react";
import {
    Image,
    Platform,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import { useLang } from "../context/LangContext";
<<<<<<< HEAD
=======
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
>>>>>>> 5399326 (add new fdh admin account creation screen)

// ─── Types ───────────────────────────────────────────────────────────────────
export interface Organization {
  orgId: string;
  organizationName: string;
  type: "Corporate" | "Hospital" | "Clinic";
  admin?: string;
  adminPhone?: string;
  inclusionDate: string;
  status: "Active" | "Inactive";
}

// ─── Empty data — will be replaced by API ───────────────────────────────────
const MOCK_DATA: Organization[] = [];

const FILTER_OPTIONS = ["Corporates", "Hospitals", "Clinics"] as const;
const PER_PAGE = 10;

export default function OrganizationsScreen() {
<<<<<<< HEAD
  const router = useRouter();
=======
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
>>>>>>> 5399326 (add new fdh admin account creation screen)
  const { colors, theme } = useLang();
  const isDark = theme === "dark";

  const [filter, setFilter]         = useState<typeof FILTER_OPTIONS[number]>("Corporates");
  const [filterOpen, setFilterOpen] = useState(false);
  const [search, setSearch]         = useState("");
  const [page, setPage]             = useState(1);

  const s = styles(colors, isDark);

  // Filter + search
  const filtered = MOCK_DATA.filter((o) => {
    const matchType =
      filter === "Corporates" ? o.type === "Corporate" :
      filter === "Hospitals"  ? o.type === "Hospital"  :
      o.type === "Clinic";
    const matchSearch =
      !search.trim() ||
      o.organizationName.toLowerCase().includes(search.toLowerCase()) ||
      o.orgId.includes(search);
    return matchType && matchSearch;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const pageData   = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const StatusBadge = ({ status }: { status: Organization["status"] }) => (
    <View style={[s.badge, status === "Active" ? s.badgeActive : s.badgeInactive]}>
      <Text style={[s.badgeText, status === "Active" ? s.badgeTextActive : s.badgeTextInactive]}>
        {status}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={s.safeArea}>
      {/* ── Header ── */}
      <View style={s.header}>
<<<<<<< HEAD
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
=======
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBtn}>
>>>>>>> 5399326 (add new fdh admin account creation screen)
          <Ionicons name="chevron-back" size={22} color={colors.primary} />
        </TouchableOpacity>

        <View style={s.headerCenter}>
          <Image
            source={require("../assets/images/icon.png")}
            style={s.headerLogo}
            resizeMode="contain"
          />
        </View>

        <View style={s.headerRight}>
          <View style={s.headerGreet}>
            <Text style={s.hiText}>Hi Retro!</Text>
            <Text style={s.adminIdText}>RetroSA12 | System A...</Text>
          </View>
          <View style={s.avatarCircle}>
            <Ionicons name="person" size={18} color="#fff" />
          </View>
        </View>
      </View>

      {/* ── Page Title ── */}
      <View style={s.titleBar}>
        <View style={s.titleLeft}>
<<<<<<< HEAD
          <TouchableOpacity style={s.backIconBtn} onPress={() => router.back()}>
=======
          <TouchableOpacity style={s.backIconBtn} onPress={() => navigation.goBack()}>
>>>>>>> 5399326 (add new fdh admin account creation screen)
            <Ionicons name="arrow-back" size={20} color={colors.primary} />
          </TouchableOpacity>
          <View>
            <Text style={s.pageTitle}>Organizations</Text>
            <Text style={s.pageSub}>Manage and view all organizations.</Text>
          </View>
        </View>
      </View>

      {/* ── Toolbar: Filter dropdown + Search ── */}
      <View style={s.toolbar}>
        {/* Dropdown */}
        <View style={{ position: "relative", zIndex: 10 }}>
          <TouchableOpacity
            style={s.dropdown}
            onPress={() => setFilterOpen(!filterOpen)}
          >
            <Text style={s.dropdownText}>{filter}</Text>
            <Ionicons name="chevron-down" size={14} color={isDark ? "#94A3B8" : "#64748B"} />
          </TouchableOpacity>
          {filterOpen && (
            <View style={[s.dropdownMenu, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {FILTER_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt}
                  style={[s.dropdownOption, filter === opt && { backgroundColor: colors.primary + "18" }]}
                  onPress={() => { setFilter(opt); setFilterOpen(false); setPage(1); }}
                >
                  <Text style={[s.dropdownOptionText, filter === opt && { color: colors.primary, fontWeight: "700" }]}>
                    {opt}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Search */}
        <View style={s.searchBox}>
          <Ionicons name="search-outline" size={16} color={isDark ? "#64748B" : "#94A3B8"} />
          <TextInput
            style={s.searchInput}
            placeholder="Search by name or ID..."
            placeholderTextColor={isDark ? "#475569" : "#94A3B8"}
            value={search}
            onChangeText={(v) => { setSearch(v); setPage(1); }}
          />
        </View>
      </View>

      {/* ── Table ── */}
      <ScrollView style={s.tableWrapper} horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ minWidth: 680 }}>
          {/* Table Head */}
          <View style={[s.tableRow, s.tableHead, { backgroundColor: isDark ? "#1E293B" : "#F8FAFC" }]}>
            {["ORG ID", "ORGANIZATION NAME", "TYPE", "ADMIN", "INCLUSION DATE", "STATUS"].map((col) => (
              <Text key={col} style={[s.thCell, col === "ORGANIZATION NAME" && { width: 160 }]}>
                {col}
              </Text>
            ))}
          </View>

          {/* Table Body */}
          {pageData.length === 0 ? (
            <View style={s.emptyState}>
              <Ionicons name="business-outline" size={48} color={isDark ? "#334155" : "#CBD5E1"} />
              <Text style={s.emptyTitle}>No Organizations Yet</Text>
              <Text style={s.emptySub}>Data will appear here once fetched from the API.</Text>
            </View>
          ) : (
            pageData.map((org, i) => (
              <View
                key={org.orgId}
                style={[
                  s.tableRow,
                  s.tableBody,
                  i % 2 === 0
                    ? { backgroundColor: colors.card }
                    : { backgroundColor: isDark ? "#0F172A" : "#FAFAFA" },
                ]}
              >
                <Text style={[s.tdCell, s.tdId]}>{org.orgId}</Text>
                <Text style={[s.tdCell, { width: 160, fontWeight: "600" }]}>{org.organizationName}</Text>
                <Text style={s.tdCell}>{org.type}</Text>
                <View style={s.tdAdminCell}>
                  {org.admin ? (
                    <>
                      <Text style={[s.tdCell, { color: colors.text, fontWeight: "600" }]}>{org.admin}</Text>
                      <Text style={[s.tdCell, { color: colors.primary, fontSize: 11 }]}>{org.adminPhone}</Text>
                    </>
                  ) : (
                    <Text style={[s.tdCell, { color: isDark ? "#475569" : "#CBD5E1" }]}>—</Text>
                  )}
                </View>
                <Text style={s.tdCell}>{org.inclusionDate}</Text>
                <View style={s.tdStatusCell}>
                  <StatusBadge status={org.status} />
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* ── Pagination ── */}
      <View style={s.pagination}>
        <Text style={s.paginationInfo}>
          Showing {filtered.length === 0 ? "0" : `${(page - 1) * PER_PAGE + 1}–${Math.min(page * PER_PAGE, filtered.length)}`} of {filtered.length} organizations
        </Text>
        <View style={s.paginationBtns}>
          {["First", "Previous"].map((label) => (
            <TouchableOpacity
              key={label}
              style={[s.pgBtn, page === 1 && s.pgBtnDisabled]}
              onPress={() => label === "First" ? setPage(1) : setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              <Text style={[s.pgBtnText, page === 1 && s.pgBtnTextDisabled]}>{label}</Text>
            </TouchableOpacity>
          ))}

          {Array.from({ length: Math.min(5, totalPages) }, (_, i) => i + 1).map((num) => (
            <TouchableOpacity
              key={num}
              style={[s.pgNum, page === num && s.pgNumActive]}
              onPress={() => setPage(num)}
            >
              <Text style={[s.pgNumText, page === num && s.pgNumTextActive]}>{num}</Text>
            </TouchableOpacity>
          ))}

          {["Next", "Last"].map((label) => (
            <TouchableOpacity
              key={label}
              style={[s.pgBtn, page === totalPages && s.pgBtnDisabled]}
              onPress={() => label === "Next" ? setPage(p => Math.min(totalPages, p + 1)) : setPage(totalPages)}
              disabled={page === totalPages}
            >
              <Text style={[s.pgBtnText, page === totalPages && s.pgBtnTextDisabled]}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}

function styles(colors: any, isDark: boolean) {
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.background },

    // Header
    header: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 14,
      paddingTop: Platform.OS === "android" ? 14 : 8,
      paddingBottom: 10,
      borderBottomWidth: 1, borderBottomColor: colors.border,
      backgroundColor: colors.background, gap: 8,
    },
    backBtn: {
      width: 36, height: 36, borderRadius: 10,
      backgroundColor: colors.surface,
      alignItems: "center", justifyContent: "center",
    },
    headerCenter: { flex: 1, alignItems: "center" },
    headerLogo:   { width: 40, height: 40 },
    headerRight:  { flexDirection: "row", alignItems: "center", gap: 8 },
    headerGreet:  { alignItems: "flex-end" },
    hiText:       { fontSize: 13, fontWeight: "700", color: colors.text },
    adminIdText:  { fontSize: 10, color: colors.textMuted },
    avatarCircle: {
      width: 34, height: 34, borderRadius: 17,
      backgroundColor: colors.primary,
      alignItems: "center", justifyContent: "center",
    },

    // Title bar
    titleBar: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 16, paddingVertical: 14,
      borderBottomWidth: 1, borderBottomColor: colors.border,
      backgroundColor: colors.background,
    },
    titleLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
    backIconBtn: {
      width: 36, height: 36, borderRadius: 8,
      backgroundColor: colors.surface,
      alignItems: "center", justifyContent: "center",
    },
    pageTitle: { fontSize: 17, fontWeight: "800", color: colors.text },
    pageSub:   { fontSize: 12, color: colors.textMuted, marginTop: 1 },

    // Toolbar
    toolbar: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16, paddingVertical: 12,
      gap: 12, backgroundColor: colors.background,
    },
    dropdown: {
      flexDirection: "row", alignItems: "center", gap: 8,
      borderWidth: 1, borderColor: colors.border,
      borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8,
      backgroundColor: colors.card,
    },
    dropdownText: { fontSize: 13, fontWeight: "600", color: colors.text },
    dropdownMenu: {
      position: "absolute", top: 40, left: 0, width: 150,
      borderRadius: 10, borderWidth: 1,
      shadowColor: "#000", shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.1, shadowRadius: 8, elevation: 8,
      overflow: "hidden",
    },
    dropdownOption: { paddingHorizontal: 14, paddingVertical: 11 },
    dropdownOptionText: { fontSize: 13, color: colors.text },
    searchBox: {
      flex: 1, flexDirection: "row", alignItems: "center", gap: 8,
      borderWidth: 1, borderColor: colors.border,
      borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8,
      backgroundColor: colors.card,
    },
    searchInput: { flex: 1, fontSize: 13, color: colors.text, padding: 0 },

    // Table
    tableWrapper: { flex: 1 },
    tableRow:     { flexDirection: "row", alignItems: "center" },
    tableHead:    { paddingVertical: 10, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
    tableBody:    { paddingVertical: 12, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: isDark ? "#1E293B" : "#F1F5F9" },
    thCell: {
      width: 120, fontSize: 11, fontWeight: "700",
      color: isDark ? "#64748B" : "#94A3B8",
      letterSpacing: 0.5,
    },
    tdCell:      { width: 120, fontSize: 13, color: colors.text },
    tdId:        { fontFamily: Platform.OS === "ios" ? "Courier" : "monospace", color: colors.textMuted, fontSize: 12 },
    tdAdminCell: { width: 120 },
    tdStatusCell:{ width: 120 },

    // Badges
    badge: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, alignSelf: "flex-start" },
    badgeActive:       { backgroundColor: isDark ? "#052E16" : "#DCFCE7" },
    badgeInactive:     { backgroundColor: isDark ? "#450A0A" : "#FEE2E2" },
    badgeText:         { fontSize: 11, fontWeight: "700" },
    badgeTextActive:   { color: "#16A34A" },
    badgeTextInactive: { color: "#DC2626" },

    // Empty state
    emptyState: { alignItems: "center", paddingVertical: 60, paddingHorizontal: 20 },
    emptyTitle: { fontSize: 16, fontWeight: "700", color: isDark ? "#475569" : "#94A3B8", marginTop: 14 },
    emptySub:   { fontSize: 13, color: isDark ? "#334155" : "#CBD5E1", marginTop: 6, textAlign: "center" },

    // Pagination
    pagination: {
      borderTopWidth: 1, borderTopColor: colors.border,
      paddingHorizontal: 16, paddingVertical: 12,
      backgroundColor: colors.background,
    },
    paginationInfo: { fontSize: 12, color: colors.textMuted, marginBottom: 8 },
    paginationBtns: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 },
    pgBtn: {
      paddingHorizontal: 10, paddingVertical: 6,
      borderRadius: 6, borderWidth: 1, borderColor: colors.border,
      backgroundColor: colors.card,
    },
    pgBtnDisabled: { opacity: 0.4 },
    pgBtnText:     { fontSize: 12, color: colors.text, fontWeight: "500" },
    pgBtnTextDisabled: { color: colors.textMuted },
    pgNum: {
      width: 30, height: 30, borderRadius: 6,
      alignItems: "center", justifyContent: "center",
      borderWidth: 1, borderColor: colors.border,
      backgroundColor: colors.card,
    },
    pgNumActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    pgNumText:   { fontSize: 12, fontWeight: "600", color: colors.text },
    pgNumTextActive: { color: "#fff" },
  });
}
