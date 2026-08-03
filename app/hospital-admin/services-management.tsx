 // app/hospital-admin/services-management.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "react-native-vector-icons/Ionicons";
import { useLang } from "../../context/LangContext";
import type { RootStackParamList } from "../../navigation/types";

const API_BASE = "http://68.178.167.169/fdh";

interface ServiceRow {
  hospitalServiceId: string;
  code?: string;
  name?: string;
  description?: string;
  type?: string;
  subtype?: string;
  stdCashAmount?: number;
  corporateAmount?: number;
  price?: number;
  currency?: string;
  isActive?: boolean;
  docRequired?: boolean;
  preRequisites?: string[];
  taxType?: string;
  taxValue?: number;
  discountType?: string;
  discountValue?: number;
}

const getToken = async () => {
  try {
    return await AsyncStorage.getItem("fdh_access_token");
  } catch {
    return null;
  }
};

const authHeaders = async (extra: Record<string, string> = {}) => {
  const t = await getToken();
  return {
    "Content-Type": "application/json",
    ...(t ? { Authorization: `Bearer ${t}` } : {}),
    ...extra,
  };
};

const readErrorBody = async (res: Response): Promise<string> => {
  try {
    const text = await res.text();
    try {
      const json = JSON.parse(text);
      return json?.message ?? json?.Message ?? json?.error ?? json?.title ?? JSON.stringify(json);
    } catch {
      return text || `HTTP ${res.status}`;
    }
  } catch {
    return `HTTP ${res.status}`;
  }
};

const formatAmount = (n?: number) => {
  if (n === undefined || n === null) return "0.00";
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const discountAmount = (row: ServiceRow) => (row.stdCashAmount ?? 0) - (row.corporateAmount ?? 0);

const discountPercent = (row: ServiceRow) => {
  if (!row.stdCashAmount) return 0;
  return (discountAmount(row) / row.stdCashAmount) * 100;
};

const taxAmount = (row: ServiceRow) => {
  const base = row.corporateAmount ?? row.stdCashAmount ?? 0;
  return base * ((row.taxValue ?? 0) / 100);
};

// Falls back to whatever shape the cached user object happens to have.
// Kept only as a fast first check before hitting the backend.
const getHospitalOrgFhirIdFromStorage = async (): Promise<number | null> => {
  try {
    const raw = await AsyncStorage.getItem("fdh_user");
    if (!raw) return null;
    const user = JSON.parse(raw);
    const candidate =
      user?.hospitalOrgFhirId ??
      user?.organizationFhirId ??
      user?.orgFhirId ??
      user?.hospitalId ??
      user?.hospital?.organizationFhirId;
    return candidate !== undefined && candidate !== null ? Number(candidate) : null;
  } catch {
    return null;
  }
};

// The Service/hospitals/{id} endpoint requires the REAL hospital org FHIR ID
// (per the OpenAPI spec — it's a required int, not token-scoped like some
// other endpoints in this API). Hospital admins are registered as
// Sub-System Admins linked to an Organization via FHIR PractitionerRole, so
// SubSystemAdmin/{userId} is the authoritative source for that link.
const getHospitalOrgFhirIdFromBackend = async (): Promise<number | null> => {
  try {
    const raw = await AsyncStorage.getItem("fdh_user");
    if (!raw) return null;
    const user = JSON.parse(raw);
    const userId = user?.userId ?? user?.id;
    if (!userId) return null;

    const res = await fetch(`${API_BASE}/api/v1/SubSystemAdmin/${userId}`, {
      headers: await authHeaders(),
    });
    if (!res.ok) return null;
    const json = await res.json();

    const candidate =
      json?.hospitalOrgFhirId ??
      json?.organizationFhirId ??
      json?.orgFhirId ??
      json?.organization?.id ??
      json?.hospital?.organizationFhirId;
    return candidate !== undefined && candidate !== null ? Number(candidate) : null;
  } catch {
    return null;
  }
};

const PAGE_SIZE = 10;
const MIN_SEARCH_CHARS = 3;

export default function ServicesManagementScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  // Loosely typed on purpose (matches the `as any` pattern already used for
  // navigation.navigate calls below) so this doesn't require touching
  // navigation/types.ts just to read an optional param.
  const route = useRoute<any>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";
  const s = styles(colors, isDark);

  const [hospitalOrgFhirId, setHospitalOrgFhirId] = useState<number | null>(null);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [rows, setRows] = useState<ServiceRow[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Resolve which hospital we're managing. Prefer the route param (this is
  // how this same screen forwards hospitalOrgFhirId to AddEditService /
  // ImportServices, so callers into this screen should follow the same
  // convention). Only fall back to the cached user object if no param was
  // supplied, and surface a real error instead of hanging on a spinner
  // forever if neither source has an ID.
  const resolveHospitalId = useCallback(async () => {
    setResolveError(null);

    const fromRoute = route.params?.hospitalOrgFhirId;
    if (fromRoute !== undefined && fromRoute !== null && !Number.isNaN(Number(fromRoute))) {
      setHospitalOrgFhirId(Number(fromRoute));
      return;
    }

    const fromStorage = await getHospitalOrgFhirIdFromStorage();
    if (fromStorage !== null) {
      setHospitalOrgFhirId(fromStorage);
      return;
    }

    const fromBackend = await getHospitalOrgFhirIdFromBackend();
    if (fromBackend !== null) {
      setHospitalOrgFhirId(fromBackend);
    } else {
      setHospitalOrgFhirId(null);
      setResolveError(
        "Couldn't determine which hospital to load. Please go back and re-select it."
      );
    }
  }, [route.params?.hospitalOrgFhirId]);

  useEffect(() => {
    resolveHospitalId();
  }, [resolveHospitalId]);

  const fetchPaged = useCallback(async (orgId: number, pageNum: number) => {
    const params = new URLSearchParams();
    params.append("page", String(pageNum));
    params.append("pageSize", String(PAGE_SIZE));
    params.append("sortBy", "Code");
    params.append("sortDirection", "asc");

    const res = await fetch(
      `${API_BASE}/api/v1/Service/hospitals/${orgId}?${params.toString()}`,
      { headers: await authHeaders() }
    );

    if (!res.ok) throw new Error(`Failed to load services: ${await readErrorBody(res)}`);

    const json = await res.json();
    const mapped: ServiceRow[] = (json?.items ?? []).map((it: any) => ({
      hospitalServiceId: String(it.hospitalServiceId),
      code: it.code,
      name: it.name,
      description: it.description,
      type: it.type,
      subtype: it.subtype,
      stdCashAmount: it.stdCashAmount,
      corporateAmount: it.corporateAmount,
      price: it.price,
      currency: it.currency,
      isActive: it.isActive,
      docRequired: it.docRequired,
      preRequisites: it.preRequisites,
      taxType: it.taxType,
      taxValue: it.taxValue,
      discountType: it.discountType,
      discountValue: it.discountValue,
    }));

    setRows(mapped);
    setTotal(json?.totalCount ?? mapped.length);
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
    const list: any[] = Array.isArray(json) ? json : json?.items ?? [];

    const mapped: ServiceRow[] = list.map((it: any) => ({
      hospitalServiceId: String(it.hospitalServiceId),
      code: it.code,
      name: it.name,
      description: it.description,
      type: it.type,
      subtype: it.subtype,
      stdCashAmount: it.stdCashAmount,
      corporateAmount: it.corporateAmount,
      price: it.price,
      currency: it.currency,
      isActive: it.isActive,
      docRequired: it.docRequired,
      preRequisites: it.preRequisites,
      taxType: it.taxType,
      taxValue: it.taxValue,
      discountType: it.discountType,
      discountValue: it.discountValue,
    }));

    setRows(mapped);
    setTotal(mapped.length);
    setTotalPages(1);
  }, []);

  const loadData = useCallback(
    async (pageNum: number, searchTerm: string) => {
      if (!hospitalOrgFhirId) return;

      setLoading(true);
      setError(null);

      try {
        const trimmed = searchTerm.trim();
        if (trimmed.length >= MIN_SEARCH_CHARS) {
          await fetchSearch(hospitalOrgFhirId, trimmed);
        } else {
          await fetchPaged(hospitalOrgFhirId, pageNum);
        }
      } catch (e: any) {
        setError(e?.message ?? "Failed to load services");
        setRows([]);
        setTotal(0);
        setTotalPages(1);
      } finally {
        setLoading(false);
      }
    },
    [hospitalOrgFhirId, fetchPaged, fetchSearch]
  );

  useEffect(() => {
    if (!hospitalOrgFhirId) return;
    const t = setTimeout(() => {
      loadData(page, search);
    }, 400);
    return () => clearTimeout(t);
  }, [hospitalOrgFhirId, page, search, loadData]);

  const deleteService = useCallback(
    (row: ServiceRow) => {
      if (!hospitalOrgFhirId) return;

      Alert.alert(
        "Delete service",
        `Remove "${row.name ?? row.code}" from this hospital's service list?`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: async () => {
              setDeletingId(row.hospitalServiceId);
              try {
                const res = await fetch(
                  `${API_BASE}/api/v1/Service/hospitals/${hospitalOrgFhirId}/services/${row.hospitalServiceId}`,
                  { method: "DELETE", headers: await authHeaders() }
                );
                if (!res.ok) throw new Error(await readErrorBody(res));
                await loadData(page, search);
              } catch (e: any) {
                Alert.alert("Delete failed", e?.message ?? "Could not delete this service.");
              } finally {
                setDeletingId(null);
              }
            },
          },
        ]
      );
    },
    [hospitalOrgFhirId, loadData, page, search]
  );

  const exportCsv = useCallback(async () => {
    if (rows.length === 0) {
      Alert.alert("Nothing to export", "There are no services on this page.");
      return;
    }

    const header = [
      "Code",
      "Description",
      "Std Cash",
      "Corporate",
      "Disc %",
      "D. Amt",
      "Tax %",
      "T. Amt",
      "Type",
      "Subtype",
      "Doc Req",
    ];

    const lines = rows.map((r) =>
      [
        r.code ?? "",
        (r.name ?? "").replace(/,/g, " "),
        formatAmount(r.stdCashAmount),
        formatAmount(r.corporateAmount),
        discountPercent(r).toFixed(2),
        formatAmount(discountAmount(r)),
        (r.taxValue ?? 0).toFixed(2),
        formatAmount(taxAmount(r)),
        r.type ?? "",
        r.subtype ?? "",
        r.docRequired ? "Yes" : "No",
      ].join(",")
    );

    const csv = [header.join(","), ...lines].join("\n");

    try {
      await Share.share({ message: csv, title: "services-export.csv" });
    } catch {
      Alert.alert("Export failed", "Could not open the share sheet.");
    }
  }, [rows]);

  const renderRow = ({ item, index }: { item: ServiceRow; index: number }) => {
    const srNo = (page - 1) * PAGE_SIZE + index + 1;

    return (
      <View style={s.card}>
        <View style={s.cardTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.cardCode}>#{srNo} · {item.code ?? "—"}</Text>
            <Text style={s.cardName} numberOfLines={2}>
              {item.name ?? item.description ?? "Untitled service"}
            </Text>
          </View>
          {item.isActive === false && (
            <View style={[s.statusPill, { backgroundColor: "#FEE2E2" }]}>
              <Text style={[s.statusPillTxt, { color: "#B91C1C" }]}>Inactive</Text>
            </View>
          )}
        </View>

        <View style={s.cardDivider} />

        <View style={s.cardGrid}>
          <View style={s.gridItem}>
            <Text style={s.gridLabel}>STD CASH</Text>
            <Text style={s.gridValue}>{formatAmount(item.stdCashAmount)}</Text>
          </View>
          <View style={s.gridItem}>
            <Text style={s.gridLabel}>CORPORATE</Text>
            <Text style={s.gridValue}>{formatAmount(item.corporateAmount)}</Text>
          </View>
          <View style={s.gridItem}>
            <Text style={s.gridLabel}>DISC %</Text>
            <Text style={s.gridValue}>{discountPercent(item).toFixed(2)}%</Text>
          </View>
          <View style={s.gridItem}>
            <Text style={s.gridLabel}>D. AMT</Text>
            <Text style={s.gridValue}>{formatAmount(discountAmount(item))}</Text>
          </View>
          <View style={s.gridItem}>
            <Text style={s.gridLabel}>TAX %</Text>
            <Text style={s.gridValue}>{(item.taxValue ?? 0).toFixed(0)}%</Text>
          </View>
          <View style={s.gridItem}>
            <Text style={s.gridLabel}>T. AMT</Text>
            <Text style={s.gridValue}>{formatAmount(taxAmount(item))}</Text>
          </View>
        </View>

        <View style={s.cardGrid}>
          <View style={s.gridItemWide}>
            <Text style={s.gridLabel}>TYPE</Text>
            <Text style={s.gridValue} numberOfLines={1}>{item.type ?? "—"}</Text>
          </View>
          <View style={s.gridItemWide}>
            <Text style={s.gridLabel}>SUBTYPE</Text>
            <Text style={s.gridValue} numberOfLines={1}>{item.subtype ?? "—"}</Text>
          </View>
        </View>

        <View style={s.cardDivider} />

        <View style={s.cardBottomRow}>
          <View style={s.docReqBadge}>
            <Ionicons
              name={item.docRequired ? "document-attach" : "document-outline"}
              size={12}
              color={item.docRequired ? "#B45309" : isDark ? "#475569" : "#94A3B8"}
            />
            <Text style={s.docReqTxt}>
              {item.docRequired
                ? `Doc required${item.preRequisites?.length ? ` · ${item.preRequisites.length} prereq(s)` : ""}`
                : "No document required"}
            </Text>
          </View>

          <View style={s.rowActions}>
            <TouchableOpacity
              style={s.actionBtn}
              onPress={() => navigation.navigate("AddEditService" as any, { service: item, hospitalOrgFhirId })}
            >
              <Ionicons name="create-outline" size={16} color={colors.primary} />
            </TouchableOpacity>
            <TouchableOpacity
              style={s.actionBtn}
              disabled={deletingId === item.hospitalServiceId}
              onPress={() => deleteService(item)}
            >
              {deletingId === item.hospitalServiceId ? (
                <ActivityIndicator size="small" color="#EF4444" />
              ) : (
                <Ionicons name="trash-outline" size={16} color="#EF4444" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  const showPagination = useMemo(
    () => search.trim().length < MIN_SEARCH_CHARS,
    [search]
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safeArea}>
        <View style={s.header}>
          <TouchableOpacity style={s.backBox} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={18} color={colors.primary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>Services Management</Text>
            <Text style={s.headerSub}>Manage and configure hospital services</Text>
          </View>
        </View>

        <View style={s.toolbarRow}>
          <View style={s.searchWrap}>
            <Ionicons name="search-outline" size={15} color={isDark ? "#64748B" : "#9CA3AF"} />
            <TextInput
              style={s.searchInput}
              placeholder="Search services (min 3 characters)…"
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
            <Text style={s.countPillTxt}>{total} Services</Text>
          </View>
        </View>

        <View style={s.actionsRow}>
          <TouchableOpacity
            style={[s.actionPill, { backgroundColor: colors.primary }]}
            onPress={() => navigation.navigate("AddEditService" as any, { hospitalOrgFhirId })}
          >
            <Ionicons name="add" size={15} color="#fff" />
            <Text style={s.actionPillTxt}>Add New</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.actionPill, s.actionPillGhost]}
            onPress={() => navigation.navigate("ImportServices" as any, { hospitalOrgFhirId })}
          >
            <Ionicons name="cloud-upload-outline" size={15} color={colors.primary} />
            <Text style={[s.actionPillTxt, { color: colors.primary }]}>Import</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.actionPill, s.actionPillGhost]} onPress={exportCsv}>
            <Ionicons name="download-outline" size={15} color={colors.primary} />
            <Text style={[s.actionPillTxt, { color: colors.primary }]}>Export</Text>
          </TouchableOpacity>
        </View>

        {resolveError ? (
          <View style={s.centerState}>
            <Ionicons name="alert-circle-outline" size={40} color="#EF4444" />
            <Text style={[s.centerText, { color: "#EF4444" }]}>{resolveError}</Text>
            <TouchableOpacity
              style={[s.retryBtn, { backgroundColor: colors.primary }]}
              onPress={resolveHospitalId}
            >
              <Text style={s.retryTxt}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : !hospitalOrgFhirId ? (
          <View style={s.centerState}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={s.centerText}>Resolving hospital…</Text>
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
            <TouchableOpacity
              style={[s.retryBtn, { backgroundColor: colors.primary }]}
              onPress={() => loadData(page, search)}
            >
              <Text style={s.retryTxt}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <FlatList
              data={rows}
              keyExtractor={(r) => r.hospitalServiceId}
              renderItem={renderRow}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ padding: 12, paddingBottom: 24 }}
              ListEmptyComponent={
                <View style={s.centerState}>
                  <Ionicons name="pricetags-outline" size={40} color={isDark ? "#334155" : "#CBD5E1"} />
                  <Text style={s.centerText}>No services found</Text>
                </View>
              }
            />

            {showPagination && (
              <View style={s.paginationRow}>
                <Text style={s.paginationInfo}>
                  {rows.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
                </Text>
                <View style={s.pageBtns}>
                  <TouchableOpacity
                    style={[s.pageBtn, page === 1 && s.pageBtnDisabled]}
                    disabled={page === 1}
                    onPress={() => setPage(1)}
                  >
                    <Ionicons name="play-back" size={13} color={colors.text ?? "#111827"} style={{ transform: [{ scaleX: -1 }] }} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.pageBtn, page === 1 && s.pageBtnDisabled]}
                    disabled={page === 1}
                    onPress={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <Ionicons name="chevron-back" size={15} color={colors.text ?? "#111827"} />
                  </TouchableOpacity>
                  <View style={[s.pageBtn, s.pageBtnActive]}>
                    <Text style={s.pageBtnActiveTxt}>{page}</Text>
                  </View>
                  <TouchableOpacity
                    style={[s.pageBtn, page === totalPages && s.pageBtnDisabled]}
                    disabled={page === totalPages}
                    onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <Ionicons name="chevron-forward" size={15} color={colors.text ?? "#111827"} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.pageBtn, page === totalPages && s.pageBtnDisabled]}
                    disabled={page === totalPages}
                    onPress={() => setPage(totalPages)}
                  >
                    <Ionicons name="play-forward" size={13} color={colors.text ?? "#111827"} />
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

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
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      backgroundColor: SURFACE,
      borderBottomWidth: 1,
      borderBottomColor: BORDER,
    },
    backBox: {
      width: 34,
      height: 34,
      borderRadius: 8,
      backgroundColor: PRIMARY + "18",
      alignItems: "center",
      justifyContent: "center",
    },
    headerTitle: { fontSize: 15, fontWeight: "700", color: TEXT },
    headerSub: { fontSize: 11, color: MUTED, marginTop: 1 },
    toolbarRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: SURFACE,
      borderBottomWidth: 1,
      borderBottomColor: BORDER,
    },
    searchWrap: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 9,
      backgroundColor: INPUT_BG,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: BORDER,
    },
    searchInput: { flex: 1, fontSize: 13, color: TEXT, padding: 0 },
    countPill: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, flexShrink: 0 },
    countPillTxt: { color: "#fff", fontSize: 12, fontWeight: "700" },
    actionsRow: {
      flexDirection: "row",
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: SURFACE,
      borderBottomWidth: 1,
      borderBottomColor: BORDER,
    },
    actionPill: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      borderRadius: 8,
      paddingVertical: 9,
      paddingHorizontal: 12,
      flex: 1,
    },
    actionPillGhost: { backgroundColor: INPUT_BG, borderWidth: 1, borderColor: BORDER },
    actionPillTxt: { color: "#fff", fontSize: 12, fontWeight: "700" },
    card: {
      backgroundColor: SURFACE,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: BORDER,
      padding: 14,
      marginBottom: 12,
    },
    cardTopRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
    cardCode: { fontSize: 10, fontWeight: "700", color: MUTED, letterSpacing: 0.3 },
    cardName: { fontSize: 14, fontWeight: "700", color: TEXT, marginTop: 2 },
    cardDivider: { height: 1, backgroundColor: BORDER, marginVertical: 10 },
    cardGrid: { flexDirection: "row", flexWrap: "wrap", marginBottom: 4 },
    gridItem: { width: "33%", paddingRight: 6, marginBottom: 8 },
    gridItemWide: { width: "50%", paddingRight: 6, marginBottom: 6 },
    gridLabel: { fontSize: 9, fontWeight: "700", color: MUTED, letterSpacing: 0.3, marginBottom: 2 },
    gridValue: { fontSize: 12, fontWeight: "600", color: TEXT },
    cardBottomRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    docReqBadge: { flexDirection: "row", alignItems: "center", gap: 5, flex: 1 },
    docReqTxt: { fontSize: 10, color: MUTED, flexShrink: 1 },
    rowActions: { flexDirection: "row", gap: 6 },
    actionBtn: {
      width: 30,
      height: 30,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: INPUT_BG,
      borderWidth: 1,
      borderColor: BORDER,
    },
    statusPill: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, flexShrink: 0 },
    statusPillTxt: { fontSize: 10, fontWeight: "700" },
    paginationRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 14,
      paddingVertical: 10,
      backgroundColor: SURFACE,
      borderTopWidth: 1,
      borderTopColor: BORDER,
      gap: 8,
    },
    paginationInfo: { fontSize: 11, color: MUTED },
    pageBtns: { flexDirection: "row", alignItems: "center", gap: 6 },
    pageBtn: {
      minWidth: 32,
      height: 32,
      borderRadius: 6,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 8,
      backgroundColor: INPUT_BG,
      borderWidth: 1,
      borderColor: BORDER,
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