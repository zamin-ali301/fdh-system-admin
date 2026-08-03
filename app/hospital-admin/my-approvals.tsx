import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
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

// NOTE: keep API_BASE and helper functions same as system-admin file
const API_BASE = "http://68.178.167.169/fdh";

const getToken = async () => {
  try { return await AsyncStorage.getItem("fdh_access_token"); } catch { return null; }
};
const getApplicationId = async (): Promise<string> => {
  try { return (await AsyncStorage.getItem("fdh_application_id")) ?? "1"; } catch { return "1"; }
};
const authHeaders = async () => {
  const [t, appId] = await Promise.all([getToken(), getApplicationId()]);
  return {
    "Content-Type": "application/json",
    "ApplicationId": appId,
    ...(t ? { Authorization: `Bearer ${t}` } : {}),
  };
};

interface ApprovalItem {
  userId:   string;
  username: string;
  name:     string;
  fdhId:    string;
  role:     string;
  date:     string;
  email:    string;
  phone:    string;
}

type PagState = { page: number; pageSize: number; total: number; };

const formatDate = (d: string) => {
  if (!d || d === "—") return "—";
  try {
    return new Date(d).toLocaleDateString("en-US", {
      month: "short", day: "numeric", year: "numeric",
    });
  } catch { return d; }
};

const getInitials = (name: string) => {
  if (!name || name === "—") return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

const extractList = (json: any): any[] => {
  if (Array.isArray(json?.data?.items)) return json.data.items;
  if (Array.isArray(json?.data?.users)) return json.data.users;
  if (Array.isArray(json?.data))        return json.data;
  if (Array.isArray(json?.items))       return json.items;
  if (Array.isArray(json?.users))       return json.users;
  if (Array.isArray(json?.result))      return json.result;
  if (Array.isArray(json))              return json;
  return [];
};

const extractTotal = (json: any): number => {
  return json?.totalCount ?? json?.total ?? json?.data?.totalCount ?? 0;
};

// Minimal UI components reused from your system-admin file:
const EmptyRow = React.memo(({ s, muted, isDark }: { s: any; muted: string; isDark: boolean }) => (
  <View style={[s.emptyWrap, { backgroundColor: isDark ? "#1E293B" : "#FFFFFF", borderColor: isDark ? "#273449" : "#E5E7EB" }]}>
    <Ionicons name="checkmark-circle-outline" size={28} color={isDark ? "#334155" : "#CBD5E1"} />
    <Text style={[s.emptyTxt, { color: muted }]}>No records found</Text>
  </View>
));

const SearchBar = React.memo(({
  value, onChange, placeholder, s, inputBg, border, muted, text, loading,
}: any) => (
  <View style={[s.searchWrap, { backgroundColor: inputBg, borderColor: border }]}>
    <Ionicons name="search-outline" size={14} color={muted} />
    <TextInput
      style={[s.searchInput, { color: text }]}
      placeholder={placeholder}
      placeholderTextColor={muted}
      value={value}
      onChangeText={onChange}
      autoCorrect={false}
      autoCapitalize="none"
    />
    {loading ? (
      <ActivityIndicator size="small" color={muted} />
    ) : value.length > 0 ? (
      <TouchableOpacity onPress={() => onChange("")}>
        <Ionicons name="close-circle" size={14} color={muted} />
      </TouchableOpacity>
    ) : null}
  </View>
));

// Simple ApprovalCard that shows the fields similar to the original
const ApprovalCard = React.memo(({
  avatarText, avatarColor, title, subtitle, fields, onAction, actionIcon, actionColor, s, text, muted, border, surface,
}: any) => (
  <View style={[s.card, { backgroundColor: surface, borderColor: border }]}>
    <View style={s.cardHead}>
      <View style={[s.avatar, { backgroundColor: avatarColor + "22" }]}>
        <Text style={[s.avatarTxt, { color: avatarColor }]}>{avatarText}</Text>
      </View>
      <View style={s.cardHeadText}>
        <Text style={[s.cardTitle, { color: text }]} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={[s.cardSubtitle, { color: muted }]} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {onAction && (
        <TouchableOpacity
          style={[s.actionBtn, { backgroundColor: actionColor ?? "#16A34A" }]}
          onPress={onAction}
        >
          <Ionicons name={actionIcon ?? "checkmark"} size={18} color="#fff" />
        </TouchableOpacity>
      )}
    </View>

    <View style={[s.cardInfoRow, { borderTopColor: border }]}>
      {fields.map((f: any, idx: number) => (
        <View key={idx} style={s.cardInfoCol}>
          <Text style={[s.cardInfoLabel, { color: muted }]} numberOfLines={1}>{f.label.toUpperCase()}</Text>
          <Text style={[s.cardInfoValue, { color: text }]} numberOfLines={1}>{f.value || "—"}</Text>
        </View>
      ))}
    </View>
  </View>
));

// Styles (kept succinct; adapt if you use a shared styles file)
const styles = (colors: any, isDark: boolean) => StyleSheet.create({
  safeArea: { flex: 1 },
  header: { flexDirection: "row", padding: 12, alignItems: "center", borderBottomWidth: 1 , gap:12},
  backBox: { padding: 8, borderRadius: 8 },
  headerTitle: { fontSize: 18, fontWeight: "700" },
  headerSub: { fontSize: 12, marginTop: 2 },
  tabRow: { flexDirection: "row", padding: 10 },
  tabChip: { padding: 8, paddingHorizontal: 12, borderRadius: 20, marginRight: 8, flexDirection: "row", alignItems: "center" },
  tabChipTxt: { fontSize: 14 },
  tabBadge: { marginLeft: 8, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  scroll: { padding: 12, paddingBottom: 40 },
  searchWrap: { flexDirection: "row", alignItems: "center", padding: 10, borderRadius: 24, borderWidth: 0.5, marginBottom: 5 },
  searchInput: { flex: 1, marginLeft: 8 },
  perPageRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  perPageLabel: { marginRight: 8 },
  perPageBtn: { padding: 6, borderRadius: 6, borderWidth: 1, marginRight: 6 },
  sectionBlock: { marginBottom: 14 },
  sectionHead: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  sectionTitle: { fontSize: 18, fontWeight: "700" },
  countPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  countPillTxt: { fontWeight: "700" },
  emptyWrap: { padding: 28, borderWidth: 1, borderRadius: 8, alignItems: "center", justifyContent: "center", marginVertical: 8 },
  emptyTxt: { marginTop: 8 },
  card: { borderWidth: 1, borderRadius: 8, marginBottom: 10, overflow: "hidden" },
  cardHead: { flexDirection: "row", alignItems: "center", padding: 12 },
  avatar: { width: 44, height: 44, borderRadius: 8, alignItems: "center", justifyContent: "center", marginRight: 12 },
  avatarTxt: { fontWeight: "700" },
  cardHeadText: { flex: 1 },
  cardTitle: { fontWeight: "700" },
  cardSubtitle: { fontSize: 12, marginTop: 2 },
  actionBtn: { padding: 8, borderRadius: 8 },
  cardInfoRow: { flexDirection: "row", borderTopWidth: 1, padding: 12 },
  cardInfoCol: { flex: 1 },
  cardInfoLabel: { fontSize: 11 },
  cardInfoValue: { fontSize: 13, marginTop: 4 },
  center: { padding: 40, alignItems: "center" },
  centerTxt: { marginTop: 8 },
  retryBtn: { marginTop: 12, padding: 10, borderRadius: 8 },
  retryTxt: { color: "#fff" },
  pagRow: { marginTop: 8, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  pagInfo:     { fontSize: 11, textAlign: "center" },
  pagBtns: { flexDirection: "row" },
  pagBtn: { marginLeft: 6, padding: 8, borderRadius: 6, borderWidth: 1 }
});

export default function MyApprovalsScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";

  const PRIMARY   = colors.primary    ?? "#2563EB";
  const TEXT      = colors.text       ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED     = isDark ? "#64748B" : "#6B7280";
  const BG        = colors.background ?? (isDark ? "#0D1117" : "#F1F5F9");
  const SURFACE   = isDark ? "#1E293B" : "#FFFFFF";
  const BORDER    = isDark ? "#273449" : "#E5E7EB";
  const INPUT_BG  = isDark ? "#0F172A" : "#F8FAFC";

  const [patients, setPatients] = useState<ApprovalItem[]>([]);
  const [pendPag, setPendPag] = useState<PagState>({ page: 1, pageSize: 10, total: 0 });

  const [pendingSearch, setPendingSearch] = useState("");
  const [debouncedPendingSearch, setDebouncedPendingSearch] = useState("");
  const [pendingSearchLoading, setPendingSearchLoading] = useState(false);
  const pendingFetchSeq = useRef(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch unapproved users (same endpoint as system-admin)
  const fetchUnapprovedUsers = async (page = 1, pageSize = 10, search = ""): Promise<{ items: ApprovalItem[]; total: number }> => {
    const params = new URLSearchParams({
      PageNumber: String(page),
      PageSize: String(pageSize),
    });
    const term = search.trim();
    if (term) params.set("Search", term);

    try {
      const res = await fetch(`${API_BASE}/api/v1/SystemAdmin/unapproved-users-by-role?${params}`, { headers: await authHeaders() });
      if (!res.ok) return { items: [], total: 0 };
      const json = await res.json().catch(() => null);
      const raw = extractList(json);
      const total = extractTotal(json);
      const items: ApprovalItem[] = raw.map((u: any) => {
        const roleRaw = u.roleName ?? u.role ?? u.userRole ?? u.roleTitle ?? "—";
        const roleStr = typeof roleRaw === "object" ? (roleRaw?.name ?? "—") : roleRaw;
        return {
          userId:   String(u.userId ?? u.id ?? ""),
          username: u.userName ?? u.username ?? u.fdhId ?? "",
          name: u.fullName ?? (u.firstName ? `${u.firstName} ${u.lastName}`.trim() : null) ?? u.name ?? "—",
          fdhId: u.fdhId ?? u.userName ?? u.userId ?? "—",
          role: roleStr,
          date: u.lastActivityDate ?? u.lastLoginDate ?? u.createdAt ?? u.submittedDate ?? "—",
          email: u.email ?? "—",
          phone: u.phoneNumber ?? u.phone ?? "—",
        };
      });
      return { items, total: total || items.length };
    } catch {
      return { items: [], total: 0 };
    }
  };

  const applyPending = (items: ApprovalItem[], total: number) => {
    // Keep only patients for hospital admin view (as in screenshot showing Doctors/Health Staff separately).
    // For now we display all as "patients" list but you can filter by role if needed.
    setPatients(items);
    setPendPag(prev => ({ ...prev, total, page: 1 }));
  };

  const fetchPage = useCallback(async () => {
    try {
      setLoading(true); setError(null);
      const r = await fetchUnapprovedUsers(pendPag.page, pendPag.pageSize, debouncedPendingSearch);
      applyPending(r.items, r.total);
    } catch (e: any) {
      setError(e?.message ?? "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [pendPag.page, pendPag.pageSize, debouncedPendingSearch]);

  useEffect(() => { fetchPage(); }, [fetchPage]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedPendingSearch(pendingSearch), 350);
    return () => clearTimeout(t);
  }, [pendingSearch]);

  useEffect(() => {
    const mySeq = ++pendingFetchSeq.current;
    setPendingSearchLoading(true);
    fetchUnapprovedUsers(1, pendPag.pageSize, debouncedPendingSearch)
      .then(r => {
        if (mySeq !== pendingFetchSeq.current) return;
        applyPending(r.items, r.total);
      })
      .finally(() => {
        if (mySeq === pendingFetchSeq.current) setPendingSearchLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedPendingSearch]);

  const handleAccept = (item: ApprovalItem) => {
    Alert.alert("Approve user", `Approve ${item.name}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Approve", onPress: async () => {
          try {
            const res = await fetch(`${API_BASE}/api/v1/SystemAdmin/Enable${encodeURIComponent(item.username)}`, {
              method: "PUT", headers: await authHeaders(),
            });
            if (!res.ok) throw new Error("Failed to approve");
            Alert.alert("Success", `${item.name} has been approved.`);
            fetchPage();
          } catch (e: any) {
            Alert.alert("Error", e?.message ?? "Failed");
          }
        }
      }
    ]);
  };

  const s = styles(colors, isDark);
  const sharedProps = { s, text: TEXT, muted: MUTED, border: BORDER, surface: SURFACE, primary: PRIMARY, inputBg: INPUT_BG, isDark };

  const handlePageSize = (ps: number) => {
    setPendPag(prev => ({ ...prev, pageSize: ps, page: 1 }));
    fetchUnapprovedUsers(1, ps, debouncedPendingSearch).then(r => applyPending(r.items, r.total));
  };
  const handlePage = (p: number) => {
    setPendPag(prev => ({ ...prev, page: p }));
    fetchUnapprovedUsers(p, pendPag.pageSize, debouncedPendingSearch).then(r => applyPending(r.items, r.total));
  };

  const pendingCount = pendPag.total;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[s.safeArea, { backgroundColor: BG }]}>
        <View style={[s.header, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
          <TouchableOpacity style={[s.backBox, { backgroundColor: PRIMARY + "18" }]} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={18} color={PRIMARY} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[s.headerTitle, { color: TEXT }]}>Pending Approvals</Text>
            <Text style={[s.headerSub, { color: MUTED }]}>Pending approval requests</Text>
          </View>
        </View>

        {loading ? (
          <View style={s.center}>
            <ActivityIndicator size="large" color={PRIMARY} />
            <Text style={[s.centerTxt, { color: MUTED }]}>Loading…</Text>
          </View>
        ) : error ? (
          <View style={s.center}>
            <Ionicons name="cloud-offline-outline" size={40} color="#EF4444" />
            <Text style={[s.centerTxt, { color: "#EF4444" }]}>{error}</Text>
            <TouchableOpacity style={[s.retryBtn, { backgroundColor: PRIMARY }]} onPress={() => fetchPage()}>
              <Text style={s.retryTxt}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
            <SearchBar
              value={pendingSearch}
              onChange={setPendingSearch}
              placeholder="Search by name, FDH ID, username or email"
              loading={pendingSearchLoading}
              {...sharedProps}
            />
            <View style={s.sectionBlock}>
              <View style={s.sectionHead}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.sectionTitle, { color: TEXT }]}>Doctor Approvals</Text>
                </View>
                <View style={[s.countPill, { backgroundColor: PRIMARY + "22" }]}>
                  <Text style={[s.countPillTxt, { color: PRIMARY }]}>{pendingCount}</Text>
                </View>
              </View>

              {/* Show empty state when there are no items */}
              {patients.length === 0 ? (
                <EmptyRow {...sharedProps} />
              ) : (
                patients.map((item, i) => (
                  <ApprovalCard
                    key={`pat-${item.userId || item.username || i}`}
                    avatarText={getInitials(item.name)}
                    avatarColor={PRIMARY}
                    title={item.name}
                    subtitle={item.email}
                    fields={[
                      { label: "FDH ID", value: item.fdhId },
                      { label: "Username", value: item.username },
                      { label: "Phone", value: item.phone },
                      { label: "Joined", value: formatDate(item.date) },
                    ]}
                    onAction={() => handleAccept(item)}
                    actionIcon="checkmark"
                    actionColor="#16A34A"
                    {...sharedProps}
                  />
                ))
              )}
            </View>

            {/* Pagination row similar to original - basic controls */}
            <View style={s.pagRow}>
              <Text style={[s.pagInfo, { color: MUTED }]}>Showing {Math.min(pendPag.total, (pendPag.page - 1) * pendPag.pageSize + 1)}–0 of {pendPag.total} users</Text>
              <View style={s.pagBtns}>
                <TouchableOpacity style={[s.pagBtn, { borderColor: BORDER }]} onPress={() => handlePageSize(10)}><Text style={{ color: PRIMARY }}>10 per page</Text></TouchableOpacity>
                <TouchableOpacity style={[s.pagBtn, { borderColor: BORDER }]} onPress={() => handlePage(1)}><Text style={{ color: PRIMARY }}>First</Text></TouchableOpacity>
              </View>
            </View>

            {/* You can duplicate the same block for "Health Staff Approvals" if needed */}
          </ScrollView>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
