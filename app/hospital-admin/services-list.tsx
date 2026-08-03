// app/hospital-admin/services.tsx
// "Services" screen — read-only card grid of all hospital services,
// showing standard/corporate pricing, discount, tax, final price, and
// PR1–PR10 prerequisite slots. Header matches the rest of the Services
// Management flow (services-management.tsx / add-edit-service.tsx / import-services.tsx).
import Ionicons from "react-native-vector-icons/Ionicons";

import AsyncStorage from "@react-native-async-storage/async-storage";

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useLang } from "../../context/LangContext";
import type { RootStackParamList } from "../../navigation/types";

const API_BASE = "http://68.178.167.169/fdh";

interface ServiceRow {
  hospitalServiceId: string;
  code?: string;
  name?: string;
  stdCashAmount?: number;
  corporateAmount?: number;
  taxValue?: number;
  preRequisites?: string[];
}

const getToken = async () => { try { return await AsyncStorage.getItem("fdh_access_token"); } catch { return null; } };
const authHeaders = async () => {
  const t = await getToken();
  return { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) };
};
const readErrorBody = async (res: Response): Promise<string> => {
  try {
    const text = await res.text();
    try {
      const json = JSON.parse(text);
      return json?.message ?? json?.Message ?? json?.error ?? json?.title ?? JSON.stringify(json);
    } catch { return text || `HTTP ${res.status}`; }
  } catch { return `HTTP ${res.status}`; }
};
const fmt = (n?: number) =>
  (n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const discountAmount = (r: ServiceRow) => (r.stdCashAmount ?? 0) - (r.corporateAmount ?? 0);
const discountPercent = (r: ServiceRow) => {
  if (!r.stdCashAmount) return 0;
  return (discountAmount(r) / r.stdCashAmount) * 100;
};
const taxAmount = (r: ServiceRow) => (r.corporateAmount ?? 0) * ((r.taxValue ?? 0) / 100);
const finalPrice = (r: ServiceRow) => (r.corporateAmount ?? 0) + taxAmount(r);

/**
 * Resolves the hospital organization FHIR id for the logged-in user.
 *
 * Resolution order:
 *  1. Cached `fdh_user` blob in AsyncStorage (fast path, no network).
 *  2. GET /RoleSwitch/{userId}/roles — returns each role's FHIR/org linkage.
 *  3. GET /SubSystemAdmin/{userId} — Hospital Admin detail endpoint, used as
 *     a last resort when RoleSwitch returns organizationFhirId as null
 *     (known to happen for Sub-System Admin / Hospital Admin roles).
 *
 * Logs each step via console.warn so it can be traced in Metro/device logs
 * without needing an on-screen debug panel.
 */
const getHospitalOrgFhirId = async (): Promise<number | null> => {
  // 1) Fast path: cached user object.
  try {
    const raw = await AsyncStorage.getItem("fdh_user");
    if (raw) {
      const user = JSON.parse(raw);
      const candidate =
        user?.hospitalOrgFhirId ?? user?.organizationFhirId ?? user?.orgFhirId ??
        user?.hospitalId ?? user?.hospital?.organizationFhirId;
      if (candidate !== undefined && candidate !== null) return Number(candidate);
    }
  } catch (e) {
    console.warn("[getHospitalOrgFhirId] fdh_user parse failed:", e);
  }

  // Resolve the userId needed for the network fallbacks.
  let userId: string | null = null;
  try {
    userId = await AsyncStorage.getItem("fdh_user_id");
    if (!userId) {
      const raw = await AsyncStorage.getItem("fdh_user");
      if (raw) {
        const user = JSON.parse(raw);
        userId = user?.userId ?? user?.id ?? user?.sub ?? null;
      }
    }
  } catch (e) {
    console.warn("[getHospitalOrgFhirId] userId resolution failed:", e);
  }
  if (!userId) {
    console.warn("[getHospitalOrgFhirId] no userId available, cannot resolve org id");
    return null;
  }

  // 2) RoleSwitch: FHIR/organization linkage per role.
  try {
    const res = await fetch(
      `${API_BASE}/api/v1/RoleSwitch/${userId}/roles?applicationId=1`,
      { headers: await authHeaders() }
    );
    if (res.ok) {
      const roles = await res.json();
      const list: any[] = Array.isArray(roles) ? roles : roles?.items ?? roles?.roles ?? [];
      const withHospitalOrg = list.find(
        (r) => r?.hospitalOrgFhirId !== undefined && r?.hospitalOrgFhirId !== null
      );
      const withOrg = list.find(
        (r) => r?.organizationFhirId !== undefined && r?.organizationFhirId !== null
      );
      const candidate = withHospitalOrg?.hospitalOrgFhirId ?? withOrg?.organizationFhirId;
      if (candidate !== undefined && candidate !== null) return Number(candidate);
    } else {
      console.warn("[getHospitalOrgFhirId] RoleSwitch non-OK status:", res.status);
    }
  } catch (e) {
    console.warn("[getHospitalOrgFhirId] RoleSwitch call failed:", e);
  }

  // 3) SubSystemAdmin detail endpoint fallback.
  try {
    const res = await fetch(`${API_BASE}/api/v1/SubSystemAdmin/${userId}`, {
      headers: await authHeaders(),
    });
    if (res.ok) {
      const data = await res.json();
      const candidate =
        data?.organizationFhirId ?? data?.hospitalOrgFhirId ?? data?.organizationId ??
        data?.hospital?.organizationFhirId ?? data?.hospital?.fhirId;
      if (candidate !== undefined && candidate !== null) return Number(candidate);
    } else {
      console.warn("[getHospitalOrgFhirId] SubSystemAdmin non-OK status:", res.status);
    }
  } catch (e) {
    console.warn("[getHospitalOrgFhirId] SubSystemAdmin call failed:", e);
  }

  return null;
};

const MIN_SEARCH_CHARS = 3;
const PR_SLOTS = 10;

export default function ServicesScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";
  const s = styles(colors, isDark);

  const [hospitalOrgFhirId, setHospitalOrgFhirId] = useState<number | null>(null);
  const [orgIdResolved, setOrgIdResolved] = useState(false);
  const [rows, setRows] = useState<ServiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const resolveOrgId = useCallback(async () => {
    setOrgIdResolved(false);
    const id = await getHospitalOrgFhirId();
    setHospitalOrgFhirId(id);
    setOrgIdResolved(true);
    if (!id) {
      // Nothing to fetch without an org id — stop the spinner instead of
      // hanging forever, and let the UI show the "couldn't resolve" state.
      setLoading(false);
    }
  }, []);

  useEffect(() => { resolveOrgId(); }, [resolveOrgId]);

  const fetchPaged = useCallback(async (orgId: number, pageNum: number) => {
    const params = new URLSearchParams();
    params.append("page", String(pageNum));
    params.append("pageSize", "20");
    params.append("sortBy", "Code");
    params.append("sortDirection", "asc");
    const res = await fetch(
      `${API_BASE}/api/v1/Service/hospitals/${orgId}?${params.toString()}`,
      { headers: await authHeaders() }
    );
    if (!res.ok) throw new Error(`Failed to load services: ${await readErrorBody(res)}`);
    const json = await res.json();
    setRows(json?.items ?? []);
    setTotalPages(json?.totalPages ?? 1);
  }, []);

  const fetchSearch = useCallback(async (orgId: number, q: string) => {
    const params = new URLSearchParams();
    params.append("q", q);
    params.append("limit", "50");
    const res = await fetch(
      `${API_BASE}/api/v1/Service/hospitals/${orgId}/services/search?${params.toString()}`,
      { headers: await authHeaders() }
    );
    if (!res.ok) throw new Error(`Search failed: ${await readErrorBody(res)}`);
    const json = await res.json();
    setRows(Array.isArray(json) ? json : json?.items ?? []);
    setTotalPages(1);
  }, []);

  const loadData = useCallback(async (pageNum: number, term: string) => {
    if (!hospitalOrgFhirId) return;
    try {
      setLoading(true); setError(null);
      const trimmed = term.trim();
      if (trimmed.length >= MIN_SEARCH_CHARS) {
        await fetchSearch(hospitalOrgFhirId, trimmed);
      } else {
        await fetchPaged(hospitalOrgFhirId, pageNum);
      }
    } catch (e: any) {
      setError(e?.message ?? "Failed to load services");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [hospitalOrgFhirId, fetchPaged, fetchSearch]);

  useEffect(() => { if (hospitalOrgFhirId) loadData(page, search); }, [hospitalOrgFhirId, page]);
  useEffect(() => {
    if (!hospitalOrgFhirId) return;
    const t = setTimeout(() => { setPage(1); loadData(1, search); }, 400);
    return () => clearTimeout(t);
  }, [search, hospitalOrgFhirId]);

  const renderCard = ({ item }: { item: ServiceRow }) => (
    <View style={s.card}>
      <View style={s.cardTopRow}>
        <Text style={s.cardName} numberOfLines={1}>{item.name ?? "Untitled service"}</Text>
        <View style={s.codePill}>
          <Text style={s.codePillTxt}>{item.code ?? "—"}</Text>
        </View>
      </View>

      <View style={s.priceRow}>
        <Text style={s.priceLabel}>Standard Price:</Text>
        <Text style={s.priceValue}>{fmt(item.stdCashAmount)}</Text>
      </View>
      <View style={s.priceRow}>
        <Text style={s.priceLabel}>Corporate Rate:</Text>
        <Text style={s.priceValue}>{fmt(item.corporateAmount)}</Text>
      </View>
      <View style={s.priceRow}>
        <Text style={s.priceLabel}>Discount ({discountPercent(item).toFixed(0)}%):</Text>
        <Text style={[s.priceValue, s.negativeTxt]}>-{fmt(discountAmount(item))}</Text>
      </View>
      <View style={s.priceRow}>
        <Text style={s.priceLabel}>Tax ({(item.taxValue ?? 0).toFixed(0)}%):</Text>
        <Text style={[s.priceValue, s.taxTxt]}>+{fmt(taxAmount(item))}</Text>
      </View>

      <View style={s.finalPriceRow}>
        <Text style={s.finalPriceLabel}>Final Price:</Text>
        <Text style={s.finalPriceValue}>{fmt(finalPrice(item))}</Text>
      </View>

      <View style={s.prGrid}>
        {Array.from({ length: PR_SLOTS }).map((_, idx) => (
          <View key={idx} style={s.prSlot}>
            <Text style={s.prTxt}>PR{idx + 1}: {item.preRequisites?.[idx] ?? "-"}</Text>
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safeArea}>

        <View style={s.header}>
          <TouchableOpacity style={s.backBox} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={18} color={colors.primary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>Services</Text>
            <Text style={s.headerSub}>View and manage all available services</Text>
          </View>
        </View>

        <View style={s.toolbarRow}>
          <View style={s.searchWrap}>
            <Ionicons name="search-outline" size={15} color={isDark ? "#64748B" : "#9CA3AF"} />
            <TextInput
              style={s.searchInput}
              placeholder="Search hospital services (min 3 characters)…"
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
        </View>

        {!orgIdResolved ? (
          <View style={s.centerState}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={s.centerText}>Loading…</Text>
          </View>
        ) : !hospitalOrgFhirId ? (
          <View style={s.centerState}>
            <Ionicons name="alert-circle-outline" size={40} color="#EF4444" />
            <Text style={[s.centerText, { color: "#EF4444" }]}>
              Could not determine your hospital organization. Please log out and back in, then try again.
            </Text>
            <TouchableOpacity style={[s.retryBtn, { backgroundColor: colors.primary }]} onPress={resolveOrgId}>
              <Text style={s.retryTxt}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : loading ? (
          <View style={s.centerState}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={s.centerText}>Loading…</Text>
          </View>
        ) : error ? (
          <View style={s.centerState}>
            <Ionicons name="cloud-offline-outline" size={40} color="#EF4444" />
            <Text style={[s.centerText, { color: "#EF4444" }]}>{error}</Text>
            <TouchableOpacity style={[s.retryBtn, { backgroundColor: colors.primary }]} onPress={() => loadData(page, search)}>
              <Text style={s.retryTxt}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <FlatList
              data={rows}
              keyExtractor={(r) => r.hospitalServiceId}
              renderItem={renderCard}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ padding: 12, paddingBottom: 24 }}
              ListEmptyComponent={
                <View style={s.centerState}>
                  <Ionicons name="pricetags-outline" size={40} color={isDark ? "#334155" : "#CBD5E1"} />
                  <Text style={s.centerText}>No services found</Text>
                </View>
              }
            />
            {search.trim().length < MIN_SEARCH_CHARS && totalPages > 1 && (
              <View style={s.paginationRow}>
                <TouchableOpacity
                  style={[s.pageBtn, page === 1 && s.pageBtnDisabled]}
                  disabled={page === 1}
                  onPress={() => setPage(p => Math.max(1, p - 1))}
                >
                  <Ionicons name="chevron-back" size={15} color={colors.text ?? "#111827"} />
                </TouchableOpacity>
                <View style={[s.pageBtn, s.pageBtnActive]}>
                  <Text style={s.pageBtnActiveTxt}>{page} / {totalPages}</Text>
                </View>
                <TouchableOpacity
                  style={[s.pageBtn, page === totalPages && s.pageBtnDisabled]}
                  disabled={page === totalPages}
                  onPress={() => setPage(p => Math.min(totalPages, p + 1))}
                >
                  <Ionicons name="chevron-forward" size={15} color={colors.text ?? "#111827"} />
                </TouchableOpacity>
              </View>
            )}
          </>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function styles(colors: any, isDark: boolean) {
  const PRIMARY  = colors.primary    ?? "#2563EB";
  const TEXT     = colors.text       ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED    = colors.textMuted  ?? (isDark ? "#64748B" : "#6B7280");
  const BG       = colors.background ?? (isDark ? "#0D1117" : "#F1F5F9");
  const SURFACE  = isDark ? "#1E293B" : "#FFFFFF";
  const BORDER   = isDark ? "#273449" : "#E5E7EB";
  const INPUT_BG = isDark ? "#0F172A" : "#F8FAFC";

  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: BG },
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

    toolbarRow: {
      paddingHorizontal: 12, paddingVertical: 10,
      backgroundColor: SURFACE, borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    searchWrap: {
      flexDirection: "row", alignItems: "center", gap: 8,
      paddingHorizontal: 12, paddingVertical: 9,
      backgroundColor: INPUT_BG, borderRadius: 8, borderWidth: 1, borderColor: BORDER,
    },
    searchInput: { flex: 1, fontSize: 13, color: TEXT, padding: 0 },

    card: {
      backgroundColor: SURFACE, borderRadius: 10, borderWidth: 1, borderColor: BORDER,
      borderTopWidth: 3, borderTopColor: PRIMARY, padding: 14, marginBottom: 12,
    },
    cardTopRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8, marginBottom: 10 },
    cardName: { flex: 1, fontSize: 13, fontWeight: "700", color: PRIMARY },
    codePill: { backgroundColor: INPUT_BG, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
    codePillTxt: { fontSize: 10, fontWeight: "700", color: PRIMARY },

    priceRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 },
    priceLabel: { fontSize: 11, color: MUTED },
    priceValue: { fontSize: 12, fontWeight: "600", color: TEXT },
    negativeTxt: { color: "#DC2626" },
    taxTxt: { color: "#D97706" },

    finalPriceRow: {
      flexDirection: "row", justifyContent: "space-between",
      backgroundColor: isDark ? "#0F2540" : "#DBEAFE",
      borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, marginTop: 8,
    },
    finalPriceLabel: { fontSize: 12, fontWeight: "700", color: TEXT },
    finalPriceValue: { fontSize: 13, fontWeight: "700", color: TEXT },

    prGrid: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
    prSlot: { backgroundColor: INPUT_BG, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 5, width: "31%" },
    prTxt: { fontSize: 9, color: MUTED, fontWeight: "600" },

    paginationRow: {
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
      paddingHorizontal: 14, paddingVertical: 10,
      backgroundColor: SURFACE, borderTopWidth: 1, borderTopColor: BORDER,
    },
    pageBtn: {
      minWidth: 40, height: 32, borderRadius: 6, alignItems: "center", justifyContent: "center",
      paddingHorizontal: 10, backgroundColor: INPUT_BG, borderWidth: 1, borderColor: BORDER,
    },
    pageBtnDisabled: { opacity: 0.4 },
    pageBtnActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
    pageBtnActiveTxt: { fontSize: 12, color: "#fff", fontWeight: "700" },

    centerState: { alignItems: "center", justifyContent: "center", gap: 8, padding: 40, minHeight: 160 },
    centerText: { fontSize: 13, color: MUTED, textAlign: "center" },
    retryBtn: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 8, marginTop: 4 },
    retryTxt: { color: "#fff", fontWeight: "600", fontSize: 13 },
  });
}