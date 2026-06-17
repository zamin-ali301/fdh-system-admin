import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Ionicons from "react-native-vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";
import { useThemeLanguage } from "../../context/LangContext";

const BASE_URL = "http://68.178.167.169/fdh";
const API_VER = "v1";

// ── Types ──────────────────────────────────────────────────────────────────────
type SubAdmin = {
  id: string;
  name: string;
  fdhId: string;
  assignedCases: number;
  status: "Active" | "Inactive" | string;
};

// ── Helpers ────────────────────────────────────────────────────────────────────
function str(val: any, fb = "—"): string {
  if (val === null || val === undefined || val === "") return fb;
  return String(val);
}

function toNum(val: any): number {
  const n = Number(val);
  return isNaN(n) ? 0 : n;
}

function mapSubAdmin(raw: any): SubAdmin {
  const u = raw?.user ?? raw?.subAdmin ?? raw ?? {};
  return {
    id: str(u?.id ?? u?.userId ?? raw?.id, String(Math.random())),
    name: str(
      (u?.name ?? u?.fullName ?? u?.displayName ??
      ((u?.firstName ?? "") + " " + (u?.lastName ?? "")).trim()) ||
      (raw?.name ?? raw?.fullName)
    ),
    fdhId: str(u?.fdhId ?? u?.cnic ?? u?.nationalId ?? raw?.fdhId ?? raw?.cnic),
    assignedCases: toNum(
      u?.assignedCases ?? u?.caseCount ?? u?.cases ??
      raw?.assignedCases ?? raw?.caseCount
    ),
    status: str(u?.status ?? u?.accountStatus ?? raw?.status ?? "Active"),
  };
}

function extractList(data: any): any[] {
  if (Array.isArray(data)) return data;
  if (!data || typeof data !== "object") return [];
  const keys = [
    "subAdmins", "users", "members", "teamMembers", "data",
    "result", "results", "records", "items",
  ];
  for (const key of keys) {
    if (Array.isArray(data[key])) return data[key];
    if (data[key] && typeof data[key] === "object") {
      const inner = extractList(data[key]);
      if (inner.length > 0) return inner;
    }
  }
  return [];
}

// ── Status pill ────────────────────────────────────────────────────────────────
function statusStyle(status: string): { bg: string; text: string } {
  const s = (status ?? "").toLowerCase();
  if (s === "active")   return { bg: "#D1FAE5", text: "#065F46" };
  if (s === "inactive") return { bg: "#FEE2E2", text: "#991B1B" };
  if (s === "pending")  return { bg: "#FEF9C3", text: "#854D0E" };
  return { bg: "#F3F4F6", text: "#374151" };
}

// ── Component ──────────────────────────────────────────────────────────────────
export default function SubAdminDashboard() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors } = useThemeLanguage();

  const [admins, setAdmins]     = useState<SubAdmin[]>([]);
  const [loading, setLoading]   = useState(false);
  const [search, setSearch]     = useState("");

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchSubAdmins = useCallback(async () => {
    setLoading(true);
    setAdmins([]);
    try {
      const [token, rawUser, appId] = await Promise.all([
        AsyncStorage.getItem("fdh_access_token"),
        AsyncStorage.getItem("fdh_user"),
        AsyncStorage.getItem("fdh_application_id"),
      ]);
      if (!token) { setLoading(false); return; }

      const user      = rawUser ? JSON.parse(rawUser) : {};
      const orgFhirId =
        user?.organizationFhirId ?? user?.orgFhirId ??
        user?.corporateFhirId    ?? user?.fhirId ?? null;

      const headers: Record<string, string> = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        ApplicationId: appId ?? "1",
      };

      const endpoints: string[] = [];
      if (orgFhirId) {
        endpoints.push(`${BASE_URL}/api/${API_VER}/Corporate/${orgFhirId}/sub-admins`);
        endpoints.push(`${BASE_URL}/api/${API_VER}/Corporate/${orgFhirId}/team-members`);
        endpoints.push(`${BASE_URL}/api/${API_VER}/Corporate/${orgFhirId}/users`);
      }
      endpoints.push(`${BASE_URL}/api/${API_VER}/SystemAdmin/sub-admins`);
      endpoints.push(`${BASE_URL}/api/${API_VER}/User/sub-admins`);

      let list: any[] = [];
      for (const url of endpoints) {
        try {
          const res  = await fetch(url, { headers });
          const text = await res.text();
          if (!res.ok) continue;
          const data  = JSON.parse(text);
          const found = extractList(data);
          if (found.length > 0) { list = found; break; }
        } catch { /* try next */ }
      }

      setAdmins(list.map(mapSubAdmin));
    } catch (err) {
      console.warn("fetchSubAdmins:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchSubAdmins(); }, [fetchSubAdmins]);

  // ── Filter ─────────────────────────────────────────────────────────────────
  const filtered = admins.filter((a) => {
    const q = search.toLowerCase();
    return (
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.fdhId.toLowerCase().includes(q)
    );
  });

  const s = styles(colors);

  // ── Row ────────────────────────────────────────────────────────────────────
  const renderRow = ({ item, index }: { item: SubAdmin; index: number }) => {
    const sc    = statusStyle(item.status);
    const isAlt = index % 2 === 1;
    const hasActiveCases = item.assignedCases > 0;

    return (
      <View style={[s.row, isAlt && s.rowAlt]}>
        {/* Avatar + Name */}
        <View style={s.nameCell}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>
              {item.name.split(" ").map((w) => w[0] ?? "").slice(0, 2).join("").toUpperCase()}
            </Text>
          </View>
          <Text style={s.nameText} numberOfLines={1}>{item.name}</Text>
        </View>

        {/* FDH ID */}
        <Text style={[s.cell, s.fdhCell]} numberOfLines={1}>{item.fdhId}</Text>

        {/* Assigned Cases */}
        <Text
          style={[s.cell, s.casesCell, hasActiveCases && s.caseActive]}
          numberOfLines={1}
        >
          {item.assignedCases}
        </Text>

        {/* Status */}
        <View style={s.statusCell}>
          <View style={[s.pill, { backgroundColor: sc.bg }]}>
            <Text style={[s.pillText, { color: sc.text }]}>{item.status}</Text>
          </View>
        </View>
      </View>
    );
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={s.container}>

      {/* Top bar */}
      <View style={s.topBar}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
        </TouchableOpacity>
        <Text style={s.title}>Sub-Admin Dashboard</Text>
        <View style={{ flex: 1 }} />
        <TouchableOpacity style={s.refreshBtn} onPress={fetchSubAdmins}>
          <Ionicons name="refresh-outline" size={20} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Search */}
      <View style={s.searchRow}>
        <TouchableOpacity onPress={fetchSubAdmins} style={s.syncBtn}>
          <Ionicons name="sync-outline" size={16} color={colors.textMuted} />
        </TouchableOpacity>
        <View style={[s.searchBox, { borderColor: colors.border, backgroundColor: colors.searchBg }]}>
          <Ionicons name="search-outline" size={15} color={colors.textMuted} />
          <TextInput
            style={[s.searchInput, { color: colors.inputText }]}
            placeholder="Search by Name or FDH ID"
            placeholderTextColor={colors.placeholder}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Table header */}
      <View style={[s.header, { backgroundColor: colors.surfaceSecondary, borderBottomColor: colors.border }]}>
        <Text style={[s.headerCell, s.nameCell]}>NAME</Text>
        <Text style={[s.headerCell, s.fdhCell]}>FDH ID</Text>
        <Text style={[s.headerCell, s.casesCell]}>ASSIGNED CASES</Text>
        <Text style={[s.headerCell, s.statusCell]}>STATUS</Text>
      </View>

      {/* Body */}
      {loading ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[s.emptyText, { color: colors.textMuted }]}>Loading team members…</Text>
        </View>
      ) : filtered.length === 0 ? (
        <View style={s.center}>
          <Ionicons name="people-outline" size={48} color={colors.border} />
          <Text style={[s.emptyText, { color: colors.textMuted }]}>No sub-admins found</Text>
          <Text style={[s.emptySubText, { color: colors.placeholder }]}>Tap refresh or adjust search</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={renderRow}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 24 }}
        />
      )}

      {/* Footer count */}
      {!loading && filtered.length > 0 && (
        <View style={[s.footer, { borderTopColor: colors.border }]}>
          <Text style={[s.footerText, { color: colors.textMuted }]}>
            {filtered.length} team member{filtered.length !== 1 ? "s" : ""}
            {search ? ` matching "${search}"` : ""}
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────
function styles(colors: any) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },

    topBar: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingVertical: 12,
      backgroundColor: colors.topBar ?? colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 8,
    },
    backBtn: {
      width: 34, height: 34, borderRadius: 8,
      backgroundColor: colors.primaryLight,
      alignItems: "center", justifyContent: "center",
    },
    refreshBtn: {
      width: 34, height: 34, borderRadius: 8,
      backgroundColor: colors.primaryLight,
      alignItems: "center", justifyContent: "center",
    },
    title: { fontSize: 16, fontWeight: "700", color: colors.text },

    searchRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 10,
      paddingVertical: 8,
      gap: 8,
    },
    syncBtn: { padding: 4 },
    searchBox: {
      flex: 1, flexDirection: "row", alignItems: "center", gap: 6,
      borderWidth: 1, borderRadius: 8,
      paddingHorizontal: 10, paddingVertical: 7,
    },
    searchInput: { flex: 1, fontSize: 13, padding: 0 },

    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderBottomWidth: 2,
    },
    headerCell: {
      fontSize: 10, fontWeight: "800",
      color: colors.textMuted,
      letterSpacing: 0.3,
    },

    row: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 12,
      paddingHorizontal: 12,
      backgroundColor: colors.surface,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderLight ?? colors.border,
    },
    rowAlt: { backgroundColor: colors.background },

    // Column flex widths
    nameCell:   { flex: 3, flexDirection: "row", alignItems: "center", gap: 10, paddingRight: 6 },
    fdhCell:    { flex: 2.5, paddingRight: 6 },
    casesCell:  { flex: 1.8, paddingRight: 6 },
    statusCell: { flex: 1.4 },

    cell: { fontSize: 13, color: colors.text },
    caseActive: { color: "#0EA5E9", fontWeight: "600" },

    avatar: {
      width: 32, height: 32, borderRadius: 16,
      backgroundColor: colors.primaryLight ?? "#EEF2FF",
      alignItems: "center", justifyContent: "center",
    },
    avatarText: { fontSize: 11, fontWeight: "700", color: colors.primary },
    nameText:   { flex: 1, fontSize: 13, fontWeight: "500", color: colors.text },

    pill: {
      borderRadius: 5,
      paddingHorizontal: 8,
      paddingVertical: 3,
      alignSelf: "flex-start",
    },
    pillText: { fontSize: 11, fontWeight: "700" },

    center: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 60 },
    emptyText:    { fontSize: 15, fontWeight: "600", marginTop: 12, color: colors.textMuted },
    emptySubText: { fontSize: 12, marginTop: 4, color: colors.placeholder },

    footer: {
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderTopWidth: StyleSheet.hairlineWidth,
      alignItems: "center",
    },
    footerText: { fontSize: 12 },
  });
}