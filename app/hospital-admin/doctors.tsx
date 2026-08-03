// app/system-admin/doctors.tsx
import Ionicons from "react-native-vector-icons/Ionicons";

import AsyncStorage from "@react-native-async-storage/async-storage";

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useLang } from "../../context/LangContext";
import type { RootStackParamList } from "../../navigation/types";

const API_BASE = "http://68.178.167.169/fdh";
const API_VER = "1";

// ── Types ─────────────────────────────────────────────────────────────────
interface DoctorDepartment { departmentId: string; name: string; code?: string; }
interface Doctor {
  practitionerId: string;
  userId?: string;
  fullName: string;
  fdhId?: string;
  departments: DoctorDepartment[];
}
interface DepartmentOption { id: string; name: string; code?: string; }

// ── Helpers ───────────────────────────────────────────────────────────────
const getToken = async () => { try { return await AsyncStorage.getItem("fdh_access_token"); } catch { return null; } };
const authHeaders = async (extra: Record<string, string> = {}) => {
  const t = await getToken();
  return { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}), ...extra };
};
const readErrorBody = async (res: Response): Promise<string> => {
  try {
    const text = await res.text();
    try {
      const json = JSON.parse(text);
      if (json?.errors && typeof json.errors === "object") {
        const msgs = Object.values(json.errors).flat().join(", ");
        if (msgs) return msgs;
      }
      return json?.message ?? json?.Message ?? json?.error ?? json?.title ?? JSON.stringify(json);
    } catch { return text || `HTTP ${res.status}`; }
  } catch { return `HTTP ${res.status}`; }
};

// ── Add-department dropdown panel ───────────────────────────────────────────
interface AddPanelProps {
  query: string;
  onChangeQuery: (q: string) => void;
  results: DepartmentOption[];
  onAdd: (item: DepartmentOption) => void;
  loading: boolean;
  colors: any;
  isDark: boolean;
  s: any;
}
const AddDeptPanel = ({ query, onChangeQuery, results, onAdd, loading, colors, isDark, s }: AddPanelProps) => (
  <View style={s.addPanel}>
    <View style={s.addSearchRow}>
      <Ionicons name="search-outline" size={14} color={isDark ? "#64748B" : "#9CA3AF"} />
      <TextInput
        style={s.addSearchInput}
        placeholder="Search departments…"
        placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
        value={query}
        onChangeText={onChangeQuery}
        autoFocus
      />
      {query.length > 0 && (
        <TouchableOpacity onPress={() => onChangeQuery("")}>
          <Ionicons name="close-circle" size={14} color={isDark ? "#64748B" : "#9CA3AF"} />
        </TouchableOpacity>
      )}
    </View>
    {loading && <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 4 }} />}
    {results.map((item, i) => (
      <TouchableOpacity key={i} style={s.suggRow} onPress={() => onAdd(item)}>
        <Text style={s.suggName} numberOfLines={1}>
          {item.name}{item.code ? ` (${item.code})` : ""}
        </Text>
        <View style={[s.suggAddBtn, { backgroundColor: colors.primary + "20" }]}>
          <Ionicons name="add" size={14} color={colors.primary} />
        </View>
      </TouchableOpacity>
    ))}
  </View>
);

// ── Screen ────────────────────────────────────────────────────────────────
export default function DoctorsScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";
  const s = styles(colors, isDark);

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [syncing, setSyncing] = useState(false);

  // add-department panel state, keyed per doctor
  const [openPanelFor, setOpenPanelFor] = useState<string | null>(null);
  const [deptQuery, setDeptQuery] = useState("");
  const [deptResults, setDeptResults] = useState<DepartmentOption[]>([]);
  const [deptLoading, setDeptLoading] = useState(false);
  const [rowBusy, setRowBusy] = useState<string | null>(null);

  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cache of ALL departments — swagger's GET /lookup/departments takes no
  // query params (no `search`/`name`/etc.), so there's nothing to send the
  // server per keystroke. Fetch the full list once, then filter in-memory.
  const allDeptsRef = useRef<DepartmentOption[] | null>(null);

  // ── Fetch doctors + their departments ──────────────────────────────────
  const fetchDoctors = useCallback(async () => {
    try {
      setLoading(true); setError(null);
      const res = await fetch(
        `${API_BASE}/api/v${API_VER}/Doctor/GetAllFhirPractitioner`,
        { headers: await authHeaders() }
      );
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      const json = await res.json();
      const rawItems: any[] =
        Array.isArray(json?.items) ? json.items :
        Array.isArray(json?.data) ? json.data :
        Array.isArray(json) ? json : [];

      const mapped: Doctor[] = rawItems.map((d: any) => ({
        practitionerId: String(d.practitionerId ?? d.id ?? d.fhirId ?? ""),
        userId: d.userId,
        fullName: d.fullName ?? d.name ?? [d.firstName, d.lastName].filter(Boolean).join(" ") ?? "—",
        fdhId: d.fdhId ?? d.userName ?? d.identifier,
        departments: [],
      })).filter((d: Doctor) => d.practitionerId);

      const withDepts = await Promise.all(
        mapped.map(async (doc) => {
          try {
            const dRes = await fetch(
              `${API_BASE}/api/v${API_VER}/Department/doctors/${doc.practitionerId}/departments`,
              { headers: await authHeaders() }
            );
            if (!dRes.ok) return doc;
            const dJson = await dRes.json();
            const list: any[] =
              Array.isArray(dJson?.items) ? dJson.items :
              Array.isArray(dJson?.data) ? dJson.data :
              Array.isArray(dJson) ? dJson : [];
            return {
              ...doc,
              departments: list.map((x: any) => ({
                departmentId: String(x.departmentId ?? x.id ?? ""),
                name: x.name ?? x.departmentName ?? "—",
                code: x.code ?? x.departmentCode,
              })),
            };
          } catch { return doc; }
        })
      );
      setDoctors(withDepts);
    } catch (e: any) {
      setError(e?.message ?? "Failed to load doctors");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchDoctors(); }, [fetchDoctors]);

  const filtered = doctors.filter(d => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return d.fullName.toLowerCase().includes(q) || (d.fdhId ?? "").toLowerCase().includes(q);
  });

  // ── Sync (re-fetch) ─────────────────────────────────────────────────────
  const handleSync = async () => {
    setSyncing(true);
    await fetchDoctors();
    setSyncing(false);
  };

  // ── Load (and cache) the full department list from swagger's
  // GET /lookup/departments — no query params exist on this endpoint. ─────
  const loadAllDepartments = useCallback(async (): Promise<DepartmentOption[]> => {
    if (allDeptsRef.current) return allDeptsRef.current;
    const res = await fetch(
      `${API_BASE}/api/v${API_VER}/lookup/departments`,
      { headers: await authHeaders() }
    );
    if (!res.ok) throw new Error(`Failed to load departments: ${await readErrorBody(res)}`);
    const json = await res.json();
    const list: any[] =
      Array.isArray(json?.items) ? json.items :
      Array.isArray(json?.data) ? json.data :
      Array.isArray(json) ? json : [];
    const normalized = list.map((x: any) => ({
      id: String(x.departmentId ?? x.id ?? ""),
      name: x.name ?? x.departmentName ?? "—",
      code: x.code ?? x.departmentCode,
    }));
    allDeptsRef.current = normalized;
    return normalized;
  }, []);

  // ── Department search — filters the cached full list locally; no
  // network call is made per keystroke since the API has nothing to search on. ──
  const searchDepartments = (q: string) => {
    setDeptQuery(q);
    if (searchTimer.current) clearTimeout(searchTimer.current);

    searchTimer.current = setTimeout(async () => {
      try {
        setDeptLoading(true);
        const all = await loadAllDepartments();
        const trimmed = q.trim().toLowerCase();
        const filteredList = trimmed.length < 1
          ? all
          : all.filter((x) =>
              x.name.toLowerCase().includes(trimmed) ||
              (x.code ?? "").toLowerCase().includes(trimmed)
            );
        setDeptResults(filteredList);
      } catch {
        setDeptResults([]);
      } finally {
        setDeptLoading(false);
      }
    }, 150); // short debounce is fine now — pure in-memory filter, no round trip
  };

  // ── Associate department to doctor (swagger: POST Department/doctors/{practitionerId}/departments) ──
  const addDepartment = async (doctor: Doctor, dept: DepartmentOption) => {
    if (doctor.departments.find(d => d.departmentId === dept.id)) return;
    try {
      setRowBusy(doctor.practitionerId);
      const res = await fetch(
        `${API_BASE}/api/v${API_VER}/Department/doctors/${doctor.practitionerId}/departments`,
        {
          method: "POST",
          headers: await authHeaders(),
          body: JSON.stringify({ departmentIds: [dept.id] }),
        }
      );
      if (!res.ok) throw new Error(`Add department failed: ${await readErrorBody(res)}`);
      setDoctors(prev => prev.map(d =>
        d.practitionerId === doctor.practitionerId
          ? { ...d, departments: [...d.departments, { departmentId: dept.id, name: dept.name, code: dept.code }] }
          : d
      ));
      setOpenPanelFor(null); setDeptQuery(""); setDeptResults([]);
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Could not add department");
    } finally {
      setRowBusy(null);
    }
  };

  // ── Remove department from doctor (swagger: DELETE .../{departmentId}) ──
  const removeDepartment = (doctor: Doctor, dept: DoctorDepartment) => {
    Alert.alert("Remove Department", `Remove "${dept.name}" from ${doctor.fullName}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove", style: "destructive", onPress: async () => {
          try {
            setRowBusy(doctor.practitionerId);
            const res = await fetch(
              `${API_BASE}/api/v${API_VER}/Department/doctors/${doctor.practitionerId}/departments/${dept.departmentId}`,
              { method: "DELETE", headers: await authHeaders() }
            );
            if (!res.ok) throw new Error(`Remove failed: ${await readErrorBody(res)}`);
            setDoctors(prev => prev.map(d =>
              d.practitionerId === doctor.practitionerId
                ? { ...d, departments: d.departments.filter(x => x.departmentId !== dept.departmentId) }
                : d
            ));
          } catch (e: any) {
            Alert.alert("Error", e?.message ?? "Could not remove department");
          } finally {
            setRowBusy(null);
          }
        },
      },
    ]);
  };

  // ── Card renderer ────────────────────────────────────────────────────────
  const renderDoctor = ({ item: doc, index }: { item: Doctor; index: number }) => {
    const isOpen = openPanelFor === doc.practitionerId;
    const isBusy = rowBusy === doc.practitionerId;
    return (
      <View style={[s.card, index > 0 && { marginTop: 10 }]}>
        <Text style={s.docName} numberOfLines={1}>{doc.fullName}</Text>
        {!!doc.fdhId && <Text style={s.docId}>ID: {doc.fdhId}</Text>}

        <View style={s.deptHeadRow}>
          <Ionicons name="business-outline" size={13} color={colors.primary} />
          <Text style={s.deptHeadTxt}>Assigned Departments</Text>
        </View>

        <View style={s.chipWrap}>
          {doc.departments.length === 0 ? (
            <Text style={s.noneTxt}>No departments assigned</Text>
          ) : (
            doc.departments.map((dep) => (
              <View key={dep.departmentId} style={s.chip}>
                <Text style={s.chipTxt} numberOfLines={1}>
                  {dep.name}{dep.code ? ` (${dep.code})` : ""}
                </Text>
                <TouchableOpacity
                  style={s.chipX}
                  onPress={() => removeDepartment(doc, dep)}
                  disabled={isBusy}
                >
                  <Ionicons name="close" size={11} color="#fff" />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>

        {isOpen && (
          <AddDeptPanel
            query={deptQuery}
            onChangeQuery={searchDepartments}
            results={deptResults}
            onAdd={(dept) => addDepartment(doc, dept)}
            loading={deptLoading}
            colors={colors}
            isDark={isDark}
            s={s}
          />
        )}

        <TouchableOpacity
          style={[s.addDeptBtn, { backgroundColor: "#10B981" }, isBusy && { opacity: 0.7 }]}
          disabled={isBusy}
          onPress={() => {
            if (isOpen) { setOpenPanelFor(null); setDeptQuery(""); setDeptResults([]); }
            else {
              setOpenPanelFor(doc.practitionerId);
              setDeptQuery("");
              // Show the cached full list immediately if we already have it,
              // otherwise kick off the (one-time) fetch right away.
              setDeptResults(allDeptsRef.current ?? []);
              searchDepartments("");
            }
          }}
        >
          {isBusy
            ? <ActivityIndicator color="#fff" size="small" />
            : <Text style={s.addDeptTxt}>{isOpen ? "Close" : "Add Department"}</Text>}
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safeArea}>

        {/* Header — matches hospital-group.tsx */}
        <View style={s.header}>
          <TouchableOpacity style={s.backBox} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={18} color={colors.primary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>Doctor Management</Text>
            <Text style={s.headerSub}>Manage doctor department assignments</Text>
          </View>
        </View>

        {/* Toolbar — search + count + sync */}
        <View style={s.toolbarRow}>
          <View style={s.searchWrap}>
            <Ionicons name="search-outline" size={15} color={isDark ? "#64748B" : "#9CA3AF"} />
            <TextInput
              style={s.searchInput}
              placeholder="Search doctors by name or ID…"
              placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch("")}>
                <Ionicons name="close-circle" size={15} color={isDark ? "#64748B" : "#9CA3AF"} />
              </TouchableOpacity>
            )}
          </View>
          <View style={[s.countPill, { backgroundColor: colors.primary }]}>
            <Text style={s.countPillTxt}>{filtered.length} Doctors</Text>
          </View>
        </View>

        {/* List */}
        {loading ? (
          <View style={s.centerState}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={s.centerText}>Loading…</Text>
          </View>
        ) : error ? (
          <View style={s.centerState}>
            <Ionicons name="cloud-offline-outline" size={40} color="#EF4444" />
            <Text style={[s.centerText, { color: "#EF4444" }]}>{error}</Text>
            <TouchableOpacity style={[s.retryBtn, { backgroundColor: colors.primary }]} onPress={fetchDoctors}>
              <Text style={s.retryTxt}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={d => d.practitionerId}
            renderItem={renderDoctor}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.listContent}
            ListEmptyComponent={
              <View style={s.centerState}>
                <Ionicons name="medkit-outline" size={40} color={isDark ? "#334155" : "#CBD5E1"} />
                <Text style={s.centerText}>No doctors found</Text>
              </View>
            }
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────
function styles(colors: any, isDark: boolean) {
  const PRIMARY = colors.primary ?? "#2563EB";
  const TEXT = colors.text ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED = colors.textMuted ?? (isDark ? "#64748B" : "#6B7280");
  const BG = colors.background ?? (isDark ? "#0D1117" : "#F1F5F9");
  const SURFACE = isDark ? "#1E293B" : "#FFFFFF";
  const BORDER = isDark ? "#273449" : "#E5E7EB";
  const INPUT_BG = isDark ? "#0F172A" : "#F8FAFC";

  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: BG },

    // Header — identical pattern to hospital-group.tsx
    header: {
      flexDirection: "row", alignItems: "center", gap: 10,
      paddingHorizontal: 14, paddingVertical: 12,
      backgroundColor: SURFACE, borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    backBox: {
      width: 34, height: 34, borderRadius: 8,
      backgroundColor: PRIMARY + "18", alignItems: "center", justifyContent: "center",
    },
    headerTitle: { fontSize: 15, fontWeight: "700", color: TEXT },
    headerSub: { fontSize: 11, color: MUTED, marginTop: 1 },

    // Toolbar
    toolbarRow: {
      flexDirection: "row", alignItems: "center", gap: 8,
      paddingHorizontal: 12, paddingVertical: 10,
      backgroundColor: SURFACE, borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    searchWrap: {
      flex: 1, flexDirection: "row", alignItems: "center", gap: 8,
      paddingHorizontal: 12, paddingVertical: 9,
      backgroundColor: INPUT_BG, borderRadius: 8, borderWidth: 1, borderColor: BORDER,
    },
    searchInput: { flex: 1, fontSize: 13, color: TEXT, padding: 0 },
    countPill: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, flexShrink: 0 },
    countPillTxt: { color: "#fff", fontSize: 12, fontWeight: "700" },

    // List
    listContent: { paddingHorizontal: 12, paddingBottom: 20, paddingTop: 8 },

    // Card
    card: {
      backgroundColor: SURFACE, borderRadius: 12,
      borderWidth: 1, borderColor: BORDER, padding: 14,
    },
    docName: { fontSize: 15, fontWeight: "700", color: TEXT },
    docId: { fontSize: 11, color: MUTED, marginTop: 2 },

    deptHeadRow: {
      flexDirection: "row", alignItems: "center", gap: 6,
      marginTop: 12, marginBottom: 8,
      paddingTop: 10, borderTopWidth: 1, borderTopColor: BORDER,
    },
    deptHeadTxt: { fontSize: 12, fontWeight: "700", color: TEXT },

    chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
    noneTxt: { fontSize: 12, color: MUTED, fontStyle: "italic" },
    chip: {
      flexDirection: "row", alignItems: "center", gap: 6,
      backgroundColor: PRIMARY + "18", borderRadius: 16,
      paddingLeft: 10, paddingRight: 6, paddingVertical: 6,
    },
    chipTxt: { fontSize: 11, fontWeight: "600", color: PRIMARY, maxWidth: 180 },
    chipX: {
      width: 16, height: 16, borderRadius: 8,
      backgroundColor: "#EF4444", alignItems: "center", justifyContent: "center",
    },

    addDeptBtn: { borderRadius: 8, paddingVertical: 11, alignItems: "center" },
    addDeptTxt: { color: "#fff", fontSize: 13, fontWeight: "700" },

    // Add-department search panel
    addPanel: {
      backgroundColor: INPUT_BG, borderRadius: 8, borderWidth: 1, borderColor: BORDER,
      padding: 8, marginBottom: 10,
    },
    addSearchRow: {
      flexDirection: "row", alignItems: "center", gap: 6,
      borderWidth: 1, borderColor: BORDER, borderRadius: 7,
      paddingHorizontal: 8, paddingVertical: Platform.OS === "android" ? 6 : 8,
      backgroundColor: SURFACE, marginBottom: 6,
    },
    addSearchInput: { flex: 1, fontSize: 12, color: TEXT, padding: 0 },
    suggRow: {
      flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8,
      borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    suggName: { flex: 1, fontSize: 12, color: TEXT },
    suggAddBtn: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center", flexShrink: 0 },

    // Empty / error states
    centerState: { alignItems: "center", justifyContent: "center", gap: 8, padding: 40, minHeight: 180 },
    centerText: { fontSize: 13, color: MUTED },
    retryBtn: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 8, marginTop: 4 },
    retryTxt: { color: "#fff", fontWeight: "600", fontSize: 13 },
  });
}