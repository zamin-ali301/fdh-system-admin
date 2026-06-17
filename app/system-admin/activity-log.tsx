// app/system-admin/activity-log.tsx
<<<<<<< HEAD
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
=======
import Ionicons from "react-native-vector-icons/Ionicons";

import AsyncStorage from "@react-native-async-storage/async-storage";

>>>>>>> 5399326 (add new fdh admin account creation screen)
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import ProfileSwitcher from "../../components/ProfileSwitcher";
import { useLang } from "../../context/LangContext";
<<<<<<< HEAD
=======
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";
>>>>>>> 5399326 (add new fdh admin account creation screen)

interface ActivityLogEntry {
  id: string;
  userName: string;
  roleName: string;
  actionSummary: string;
  targetSummary: string;
  requestIp: string;
  dateTime: string;
  status: string;
<<<<<<< HEAD
=======
  userId?: string;
  phone?: string;
  userNumber?: string;
  actionType?: string;
  requestUrl?: string;
  userAgent?: string;
  changeTime?: string;
  submittedDate?: string;
  consentValidated?: boolean;
  isEnabled?: boolean;
  isDeleted?: boolean;
>>>>>>> 5399326 (add new fdh admin account creation screen)
}

const NAV_SIDEBAR_WIDTH    = 260;
const FILTER_SIDEBAR_WIDTH = 260;
const PAGE_SIZE            = 50;
const API_BASE             = "http://68.178.167.169/fdh";
const FDH_USERNAME         = "RetroSA12";
const FDH_PASSWORD         = "Test1234@";
const FDH_ROLE             = "System Admin";

const NAV_ITEMS = [
  { label: "Home",                icon: "home-outline",             route: "/system-admin/home" },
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

const NAV_BOTTOM = [
  { label: "Settings", icon: "settings-outline",    route: "/system-admin/settings" },
  { label: "Help",     icon: "help-circle-outline", route: "/system-admin/help" },
  { label: "Logout",   icon: "log-out-outline",     route: "/logout", danger: true },
];

const SEARCH_IN_OPTIONS   = ["All Fields", "User Name", "Role Name", "Action", "Target", "IP"];
const USER_ROLE_OPTIONS   = ["All Roles", "System Admin", "Group Admin", "Doctor", "Patient"];
const ACTION_TYPE_OPTIONS = ["All Actions", "VIEW", "CREATE", "UPDATE", "DELETE"];

const ACTION_COLORS: Record<string, { bg: string; text: string }> = {
  VIEW:   { bg: "#FEF9C3", text: "#854D0E" },
  CREATE: { bg: "#DCFCE7", text: "#166534" },
  UPDATE: { bg: "#DBEAFE", text: "#1E40AF" },
  DELETE: { bg: "#FEE2E2", text: "#991B1B" },
};

const getActionStyle = (action: string) => {
  const key = Object.keys(ACTION_COLORS).find((k) => action.toUpperCase().includes(k));
  return key ? ACTION_COLORS[key] : { bg: "#F3F4F6", text: "#374151" };
};

async function getOrFetchToken(): Promise<string | null> {
  try {
    const stored = await AsyncStorage.getItem("fdh_access_token");
    if (stored) return stored;
    const res = await fetch(`${API_BASE}/api/v1/Auth/Login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        userName: FDH_USERNAME, password: FDH_PASSWORD, role: FDH_ROLE,
        deviceType: "Android", fcmToken: "test-fcm-token-placeholder", imei: "", buildVersion: "",
      }),
    });
    const json = await res.json();
    const token = json?.data?.tokens?.accessToken ?? json?.accessToken ?? json?.token ?? null;
    if (token) await AsyncStorage.setItem("fdh_access_token", token);
    return token;
  } catch { return null; }
}

export default function ActivityLogScreen() {
<<<<<<< HEAD
  const router = useRouter();
=======
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
>>>>>>> 5399326 (add new fdh admin account creation screen)
  const { colors, theme } = useLang();
  const isDark = theme === "dark";

  const [navOpen, setNavOpen]       = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [switcherVisible, setSwitcherVisible] = useState(false);
  const [activeRoute, setActiveRoute] = useState("/system-admin/activity-log");

<<<<<<< HEAD
=======
  const [detailEntry, setDetailEntry] = useState<ActivityLogEntry | null>(null);
  const [detailOpen, setDetailOpen]   = useState(false);

>>>>>>> 5399326 (add new fdh admin account creation screen)
  const [activeTab, setActiveTab]           = useState<"system" | "fhir">("system");
  const [searchIn, setSearchIn]             = useState("All Fields");
  const [search, setSearch]                 = useState("");
  const [userRole, setUserRole]             = useState("All Roles");
  const [targetResource, setTargetResource] = useState("");
  const [actionType, setActionType]         = useState("All Actions");
  const [fromDate, setFromDate]             = useState("");
  const [toDate, setToDate]                 = useState("");
  const [includeDeleted, setIncludeDeleted] = useState(false);
  const [consentValidated, setConsentValidated] = useState(false);
  const [isEnabled, setIsEnabled]           = useState(false);

  const [data, setData]             = useState<ActivityLogEntry[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState<string | null>(null);
  const [page, setPage]             = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const s = styles(colors, isDark);

  useEffect(() => { fetchLogs(1); }, [activeTab, includeDeleted]);

  const fetchLogs = useCallback(async (pageNum: number) => {
    try {
      setLoading(true); setError(null);
      const token = await getOrFetchToken();
      if (!token) { setError("Could not authenticate."); return; }

      const params = new URLSearchParams({
        IncludeDeleted: String(includeDeleted),
        Page: String(pageNum), PageSize: String(PAGE_SIZE),
      });

      const doFetch = (tok: string) =>
        fetch(`${API_BASE}/api/v1/Log/system-activity?${params}`, {
          method: "GET",
          headers: { "Content-Type": "application/json", "Accept": "application/json", "Authorization": `Bearer ${tok}` },
        });

      let response = await doFetch(token);
      if (response.status === 401) {
        await AsyncStorage.removeItem("fdh_access_token");
        const fresh = await getOrFetchToken();
        if (!fresh) { setError("Authentication failed."); return; }
        response = await doFetch(fresh);
      }
      if (!response.ok) throw new Error(`API ${response.status}`);
      processJson(await response.json(), pageNum);
    } catch (err: any) {
      setError(err?.message ?? "Failed to fetch logs");
    } finally {
      setLoading(false);
    }
  }, [activeTab, includeDeleted]);

  const processJson = (json: any, pageNum: number) => {
    const list: any[] =
      Array.isArray(json?.data?.logs)  ? json.data.logs  :
      Array.isArray(json?.data?.items) ? json.data.items :
      Array.isArray(json?.data?.data)  ? json.data.data  :
      Array.isArray(json?.data)        ? json.data       :
      Array.isArray(json?.logs)        ? json.logs       :
      Array.isArray(json?.items)       ? json.items      :
      Array.isArray(json)              ? json            : [];

    setTotalCount(json?.data?.totalCount ?? json?.data?.total ?? json?.totalCount ?? list.length);
<<<<<<< HEAD
    setData(list.map((item: any, idx: number) => ({
      id:            item?.id?.toString() ?? idx.toString(),
      userName:      item?.userName      ?? item?.username  ?? item?.user       ?? "—",
      roleName:      item?.roleName      ?? item?.role                          ?? "—",
      actionSummary: item?.actionSummary ?? item?.action    ?? item?.actionType ?? "—",
      targetSummary: item?.targetSummary ?? item?.target    ?? item?.resource   ?? "—",
      requestIp:     item?.requestIpAddress ?? item?.ipAddress ?? item?.ip      ?? "—",
      dateTime: (() => {
        const raw = item?.submittedDate ?? item?.createdAt ?? item?.timestamp ?? item?.date;
        if (!raw) return "—";
        try { return new Date(raw).toLocaleString("en-US", { month: "numeric", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }); }
        catch { return raw; }
      })(),
      status: item?.status ?? (item?.isDeleted ? "Deleted" : "Active"),
    })));
    setPage(pageNum);
  };

=======
    setData(list.map((item: any, idx: number) => {
      const fmtDate = (raw: any, withSec = false) => {
        if (!raw) return "—";
        try {
          return new Date(raw).toLocaleString("en-US", {
            month: "numeric", day: "numeric", year: "numeric",
            hour: "numeric", minute: "2-digit",
            ...(withSec ? { second: "2-digit" } : {}),
            hour12: true,
          });
        } catch { return String(raw); }
      };
      return {
        id:            item?.id?.toString() ?? idx.toString(),
        userName:      item?.userName      ?? item?.username  ?? item?.user       ?? "—",
        roleName:      item?.roleName      ?? item?.role                          ?? "—",
        actionSummary: item?.actionSummary ?? item?.action    ?? item?.actionType ?? "—",
        targetSummary: item?.targetSummary ?? item?.target    ?? item?.resource   ?? "—",
        requestIp:     item?.requestIpAddress ?? item?.ipAddress ?? item?.ip      ?? "—",
        dateTime:      fmtDate(item?.submittedDate ?? item?.createdAt ?? item?.timestamp ?? item?.date),
        status:        item?.status ?? (item?.isDeleted ? "Deleted" : "Active"),
        userId:        item?.userId       ?? item?.userGuid   ?? "—",
        phone:         item?.phone        ?? item?.phoneNumber ?? "—",
        userNumber:    item?.userNumber   ?? item?.userNo      ?? "—",
        actionType:    item?.actionType   ?? item?.action      ?? "—",
        requestUrl:    item?.requestUrl   ?? item?.url         ?? "—",
        userAgent:     item?.userAgent    ?? item?.agent       ?? "—",
        changeTime:    fmtDate(item?.changeTime ?? item?.updatedAt ?? item?.submittedDate, true),
        submittedDate: fmtDate(item?.submittedDate ?? item?.createdAt, true),
        consentValidated: item?.consentValidated ?? false,
        isEnabled:        item?.isEnabled ?? true,
        isDeleted:        item?.isDeleted ?? false,
      };
    }));
    setPage(pageNum);
  };

  const openDetail = (entry: ActivityLogEntry) => {
    setDetailEntry({ ...entry }); // spread to ensure new object reference
    setDetailOpen(true);
  };

>>>>>>> 5399326 (add new fdh admin account creation screen)
  const handleNav = (route: string) => {
    setActiveRoute(route);
    setNavOpen(false);
    if (route === activeRoute) return;
<<<<<<< HEAD
    router.replace(route as any);
=======
    navigation.reset({ index: 0, routes: [{ name: route as any }] });
>>>>>>> 5399326 (add new fdh admin account creation screen)
  };

  const clearFilters = () => {
    setSearch(""); setSearchIn("All Fields"); setUserRole("All Roles");
    setTargetResource(""); setActionType("All Actions");
    setFromDate(""); setToDate("");
    setConsentValidated(false); setIsEnabled(false); setIncludeDeleted(false);
  };

  const filtered = data.filter((entry) => {
    const q = search.toLowerCase().trim();
    if (q) {
      const fields: Record<string, string> = {
        "User Name": entry.userName, "Role Name": entry.roleName,
        "Action": entry.actionSummary, "Target": entry.targetSummary, "IP": entry.requestIp,
      };
      const haystack = searchIn === "All Fields" ? Object.values(fields).join(" ") : fields[searchIn] ?? "";
      if (!haystack.toLowerCase().includes(q)) return false;
    }
    if (userRole !== "All Roles"     && !entry.roleName.toLowerCase().includes(userRole.toLowerCase()))            return false;
    if (actionType !== "All Actions" && !entry.actionSummary.toUpperCase().includes(actionType))                   return false;
    if (targetResource.trim()        && !entry.targetSummary.toLowerCase().includes(targetResource.toLowerCase())) return false;
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const getPageNums = () => {
    const pages: number[] = [];
    let start = Math.max(1, page - 2);
    let end   = Math.min(totalPages, start + 4);
    if (end - start < 4) start = Math.max(1, end - 4);
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  };

  const activeFilterCount = [
    search, userRole !== "All Roles" && userRole,
    actionType !== "All Actions" && actionType,
    targetResource, fromDate, toDate,
    consentValidated, isEnabled, includeDeleted,
  ].filter(Boolean).length;

  const Checkbox = ({ value, onToggle, label }: { value: boolean; onToggle: () => void; label: string }) => (
    <TouchableOpacity style={s.checkboxRow} onPress={onToggle} activeOpacity={0.7}>
      <View style={[s.checkbox, value && s.checkboxChecked]}>
        {value && <Ionicons name="checkmark" size={10} color="#fff" />}
      </View>
      <Text style={s.checkboxLabel}>{label}</Text>
    </TouchableOpacity>
  );

  const LogCard = ({ entry, isEven }: { entry: ActivityLogEntry; isEven: boolean }) => {
    const ac = getActionStyle(entry.actionSummary);
    return (
<<<<<<< HEAD
      <View style={[s.card, isEven && s.cardEven]}>
        <View style={s.cardRow1}>
          <View style={s.cardAvatarWrap}>
            <View style={s.cardAvatar}>
              <Text style={s.cardAvatarText}>{entry.userName.charAt(0).toUpperCase()}</Text>
            </View>
=======
      <TouchableOpacity
        style={[s.card, isEven && s.cardEven]}
        onPress={() => openDetail(entry)}
        activeOpacity={0.75}
      >
        <View style={s.cardRow1}>
          <View style={s.cardAvatar}>
            <Text style={s.cardAvatarText}>{entry.userName.charAt(0).toUpperCase()}</Text>
>>>>>>> 5399326 (add new fdh admin account creation screen)
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.cardName} numberOfLines={1}>{entry.userName}</Text>
            <Text style={s.cardRole} numberOfLines={1}>{entry.roleName}</Text>
          </View>
          <View style={[s.actionBadge, { backgroundColor: ac.bg }]}>
            <Text style={[s.actionBadgeText, { color: ac.text }]}>{entry.actionSummary.toUpperCase()}</Text>
          </View>
        </View>
<<<<<<< HEAD

=======
>>>>>>> 5399326 (add new fdh admin account creation screen)
        <View style={s.cardMeta}>
          <Ionicons name="layers-outline" size={13} color={isDark ? "#64748B" : "#9CA3AF"} />
          <Text style={s.cardMetaText} numberOfLines={1}>{entry.targetSummary}</Text>
          <View style={s.cardMetaDot} />
          <Ionicons name="wifi-outline" size={13} color={isDark ? "#64748B" : "#9CA3AF"} />
          <Text style={s.cardMetaText} numberOfLines={1}>{entry.requestIp}</Text>
        </View>
<<<<<<< HEAD

=======
>>>>>>> 5399326 (add new fdh admin account creation screen)
        <View style={s.cardFooter}>
          <Ionicons name="time-outline" size={12} color={isDark ? "#475569" : "#CBD5E1"} />
          <Text style={s.cardDate}>{entry.dateTime}</Text>
          <View style={{ flex: 1 }} />
          <View style={[s.statusDot, { backgroundColor: entry.status === "Active" ? "#22C55E" : "#6B7280" }]} />
          <Text style={[s.cardStatus, { color: entry.status === "Active" ? "#16A34A" : "#6B7280" }]}>
            {entry.status}
          </Text>
        </View>
<<<<<<< HEAD
      </View>
    );
  };

=======
      </TouchableOpacity>
    );
  };

  // ── Reusable detail row: left label col + right value col ──
  const PRIMARY = colors.primary ?? "#2563EB";
  const BORDER_COLOR = isDark ? "#1E293B" : "#E5E7EB";
  const TEXT_COLOR = isDark ? "#F1F5F9" : "#111827";
  const MUTED_COLOR = isDark ? "#64748B" : "#9CA3AF";
  const VALUE_COLOR = isDark ? "#CBD5E1" : "#374151";
  const CARD_BG = isDark ? "#111827" : "#FFFFFF";

  const SectionRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <View style={{
      flexDirection: "row",
      backgroundColor: CARD_BG,
      borderWidth: 1,
      borderColor: BORDER_COLOR,
      borderRadius: 8,
      marginHorizontal: 12,
      marginTop: 10,
      overflow: "hidden",
      minHeight: 52,
    }}>
      {/* Blue left accent */}
      <View style={{ width: 4, backgroundColor: PRIMARY }} />
      {/* Label column */}
      <View style={{ width: 140, paddingVertical: 14, paddingHorizontal: 10, justifyContent: "flex-start" }}>
        <Text style={{ fontSize: 13, fontWeight: "700", color: TEXT_COLOR, lineHeight: 18 }}>{label}</Text>
      </View>
      {/* Thin separator */}
      <View style={{ width: 1, backgroundColor: BORDER_COLOR, marginVertical: 10 }} />
      {/* Value column */}
      <View style={{ flex: 1, paddingVertical: 12, paddingHorizontal: 10, justifyContent: "center" }}>
        {children}
      </View>
    </View>
  );

  const InfoLine = ({ bold, value, valueColor }: { bold: string; value: string; valueColor?: string }) => (
    <Text style={{ fontSize: 13, color: TEXT_COLOR, lineHeight: 20, flexWrap: "wrap" }}>
      <Text style={{ fontWeight: "700" }}>{bold} </Text>
      <Text style={{ color: valueColor ?? VALUE_COLOR }}>{value}</Text>
    </Text>
  );

>>>>>>> 5399326 (add new fdh admin account creation screen)
  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safeArea}>

<<<<<<< HEAD
        {/* ══ HEADER with back arrow + title + description ══ */}
        <View style={s.header}>
          <TouchableOpacity style={s.backBox} onPress={() => router.back()}>
=======
        {/* ══ HEADER ══ */}
        <View style={s.header}>
          <TouchableOpacity style={s.backBox} onPress={() => navigation.goBack()}>
>>>>>>> 5399326 (add new fdh admin account creation screen)
            <Ionicons name="arrow-back" size={18} color={colors.primary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>Activity Log</Text>
            <Text style={s.headerSub}>Track system and FHIR activity</Text>
          </View>
        </View>

        {/* ══ TABS ══ */}
        <View style={s.tabSection}>
          <View style={s.tabRow}>
            {(["system", "fhir"] as const).map((tab) => (
              <TouchableOpacity
                key={tab}
                style={[s.tab, activeTab === tab && s.tabActive]}
                onPress={() => setActiveTab(tab)}
              >
                <Text style={[s.tabText, activeTab === tab && s.tabTextActive]}>
                  {tab === "system" ? "System Activity" : "FHIR Activity"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ══ SEARCH + FILTER ROW ══ */}
        <View style={s.searchRow}>
          <View style={s.searchBar}>
            <Ionicons name="search-outline" size={16} color={isDark ? "#64748B" : "#9CA3AF"} />
            <TextInput
              style={s.searchInput}
              placeholder="Search in all fields..."
              placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch("")}>
                <Ionicons name="close-circle" size={16} color={isDark ? "#64748B" : "#9CA3AF"} />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity onPress={() => setFilterOpen(true)} style={s.filterIconBtn}>
            <Ionicons name="options-outline" size={20} color={colors.primary} />
            {activeFilterCount > 0 && (
              <View style={s.filterBadge}><Text style={s.filterBadgeText}>{activeFilterCount}</Text></View>
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => fetchLogs(page)} style={s.filterIconBtn}>
            <Ionicons name="refresh-outline" size={20} color={colors.primary} />
          </TouchableOpacity>
        </View>

        {/* ══ ACTIVE FILTER CHIPS ══ */}
        {(userRole !== "All Roles" || actionType !== "All Actions" || includeDeleted) && (
<<<<<<< HEAD
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipRow} contentContainerStyle={{ paddingHorizontal: 14, gap: 8, paddingVertical: 6 }}>
=======
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipRow}
            contentContainerStyle={{ paddingHorizontal: 14, gap: 8, paddingVertical: 6 }}>
>>>>>>> 5399326 (add new fdh admin account creation screen)
            {userRole !== "All Roles" && (
              <TouchableOpacity style={s.chip} onPress={() => setUserRole("All Roles")}>
                <Text style={s.chipText}>{userRole}</Text>
                <Ionicons name="close" size={12} color={colors.primary} />
              </TouchableOpacity>
            )}
            {actionType !== "All Actions" && (
              <TouchableOpacity style={s.chip} onPress={() => setActionType("All Actions")}>
                <Text style={s.chipText}>{actionType}</Text>
                <Ionicons name="close" size={12} color={colors.primary} />
              </TouchableOpacity>
            )}
            {includeDeleted && (
              <TouchableOpacity style={s.chip} onPress={() => setIncludeDeleted(false)}>
                <Text style={s.chipText}>Include Deleted</Text>
                <Ionicons name="close" size={12} color={colors.primary} />
              </TouchableOpacity>
            )}
          </ScrollView>
        )}

        {/* ══ BODY ══ */}
        {loading ? (
          <View style={s.centerState}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={s.centerStateText}>Loading activity log…</Text>
          </View>
        ) : error ? (
          <View style={s.centerState}>
            <Ionicons name="cloud-offline-outline" size={48} color="#EF4444" />
            <Text style={s.errorTitle}>Failed to load</Text>
            <Text style={s.errorSub}>{error}</Text>
            <TouchableOpacity style={[s.retryBtn, { backgroundColor: colors.primary }]} onPress={() => fetchLogs(1)}>
              <Text style={s.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
              {filtered.length === 0 ? (
                <View style={s.centerState}>
                  <Ionicons name="document-outline" size={48} color={isDark ? "#334155" : "#CBD5E1"} />
                  <Text style={s.centerStateText}>No log entries found</Text>
                </View>
              ) : (
                filtered.map((entry, idx) => (
                  <LogCard key={`log-${entry.id}-${idx}`} entry={entry} isEven={idx % 2 !== 0} />
                ))
              )}
            </ScrollView>

            <View style={s.footer}>
              <Text style={s.footerCount}>{filtered.length} results</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={s.paginationRow}>
                  <TouchableOpacity style={[s.pageBtn, page === 1 && s.pageBtnDisabled]} onPress={() => fetchLogs(page - 1)} disabled={page === 1}>
                    <Ionicons name="chevron-back" size={14} color={isDark ? "#94A3B8" : "#374151"} />
                  </TouchableOpacity>
                  {getPageNums().map((n) => (
                    <TouchableOpacity key={`pg-${n}`} style={[s.pageBtn, n === page && s.pageBtnActive]} onPress={() => fetchLogs(n)}>
                      <Text style={[s.pageBtnText, n === page && s.pageBtnActiveText]}>{n}</Text>
                    </TouchableOpacity>
                  ))}
                  <TouchableOpacity style={[s.pageBtn, page === totalPages && s.pageBtnDisabled]} onPress={() => fetchLogs(page + 1)} disabled={page === totalPages}>
                    <Ionicons name="chevron-forward" size={14} color={isDark ? "#94A3B8" : "#374151"} />
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </View>
        )}

<<<<<<< HEAD
=======
        {/* ══ ACTIVITY LOG DETAIL MODAL ══ */}
        <Modal
          visible={detailOpen}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => setDetailOpen(false)}
        >
          {/* Full-screen dim backdrop */}
          <View style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.55)",
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: 14,
            paddingVertical: 40,
          }}>
            {/* Modal card */}
            <View style={{
              width: "100%",
              maxHeight: "92%",
              backgroundColor: isDark ? "#0F172A" : "#FFFFFF",
              borderRadius: 16,
              overflow: "hidden",
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 10 },
              shadowOpacity: 0.3,
              shadowRadius: 30,
              elevation: 24,
            }}>

              {/* ── Modal Header ── */}
              <View style={{
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 18,
                paddingVertical: 16,
                borderBottomWidth: 1,
                borderBottomColor: isDark ? "#1E293B" : "#E5E7EB",
              }}>
                <Text style={{ flex: 1, fontSize: 17, fontWeight: "700", color: TEXT_COLOR }}>
                  Activity Log Details
                </Text>
                <TouchableOpacity
                  onPress={() => setDetailOpen(false)}
                  style={{
                    width: 30, height: 30, borderRadius: 6,
                    backgroundColor: isDark ? "#1E293B" : "#F1F5F9",
                    alignItems: "center", justifyContent: "center",
                  }}
                >
                  <Text style={{ fontSize: 18, color: MUTED_COLOR, lineHeight: 20 }}>×</Text>
                </TouchableOpacity>
              </View>

              {/* ── Scrollable content ── */}
              <ScrollView
                showsVerticalScrollIndicator={true}
                bounces={false}
                contentContainerStyle={{ paddingTop: 6, paddingBottom: 20 }}
              >
                {detailEntry ? (
                  <>
                    {/* 1. Activity Log ID */}
                    <SectionRow label="Activity Log ID:">
                      <Text style={{ fontSize: 13, color: VALUE_COLOR }}>{detailEntry.id}</Text>
                    </SectionRow>

                    {/* 2. User Information */}
                    <SectionRow label="User Information:">
                      <Text style={{ fontSize: 13, color: TEXT_COLOR, lineHeight: 20, fontWeight: "700" }}>
                        {detailEntry.userName}
                        {detailEntry.userNumber && detailEntry.userNumber !== "—"
                          ? <Text style={{ fontWeight: "400", color: MUTED_COLOR }}> ({detailEntry.userNumber})</Text>
                          : null}
                      </Text>
                      {detailEntry.userId && detailEntry.userId !== "—" && (
                        <InfoLine bold="User ID:" value={detailEntry.userId} />
                      )}
                      {detailEntry.phone && detailEntry.phone !== "—" && (
                        <InfoLine bold="Phone:" value={detailEntry.phone} />
                      )}
                      <InfoLine bold="Role:" value={detailEntry.roleName} />
                    </SectionRow>

                    {/* 3. Action Details */}
                    <SectionRow label="Action Details:">
                      <InfoLine bold="Type:" value={detailEntry.actionType !== "—" ? (detailEntry.actionType ?? detailEntry.actionSummary) : detailEntry.actionSummary} />
                      <InfoLine bold="Target:" value={detailEntry.targetSummary} />
                      <InfoLine bold="Summary:" value={detailEntry.actionSummary} />
                    </SectionRow>

                    {/* 4. Request Information */}
                    <SectionRow label="Request Information:">
                      {detailEntry.requestUrl && detailEntry.requestUrl !== "—" && (
                        <InfoLine bold="URL:" value={detailEntry.requestUrl} />
                      )}
                      <InfoLine bold="IP Address:" value={detailEntry.requestIp} />
                      {detailEntry.userAgent && detailEntry.userAgent !== "—" && (
                        <InfoLine bold="User Agent:" value={detailEntry.userAgent} />
                      )}
                    </SectionRow>

                    {/* 5. Timestamps */}
                    <SectionRow label="Timestamps:">
                      {detailEntry.changeTime && detailEntry.changeTime !== "—" && (
                        <InfoLine bold="Change Time:" value={detailEntry.changeTime} />
                      )}
                      <InfoLine bold="Submitted:" value={detailEntry.submittedDate !== "—" ? (detailEntry.submittedDate ?? detailEntry.dateTime) : detailEntry.dateTime} />
                    </SectionRow>

                    {/* 6. Status Information */}
                    <SectionRow label="Status Information:">
                      <InfoLine
                        bold="Consent Validated:"
                        value={detailEntry.consentValidated ? "Yes" : "No"}
                        valueColor={detailEntry.consentValidated ? "#16A34A" : "#DC2626"}
                      />
                      <InfoLine
                        bold="Is Enabled:"
                        value={detailEntry.isEnabled !== false ? "Yes" : "No"}
                        valueColor={detailEntry.isEnabled !== false ? "#16A34A" : "#DC2626"}
                      />
                      <InfoLine
                        bold="Is Deleted:"
                        value={detailEntry.isDeleted ? "Yes" : "No"}
                        valueColor={detailEntry.isDeleted ? "#DC2626" : "#16A34A"}
                      />
                    </SectionRow>
                  </>
                ) : (
                  <View style={{ padding: 40, alignItems: "center" }}>
                    <Text style={{ color: MUTED_COLOR }}>No data available</Text>
                  </View>
                )}
              </ScrollView>

            </View>
          </View>
        </Modal>

>>>>>>> 5399326 (add new fdh admin account creation screen)
        {/* ══ LEFT FILTER DRAWER ══ */}
        <Modal visible={filterOpen} transparent animationType="fade" onRequestClose={() => setFilterOpen(false)}>
          <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={() => setFilterOpen(false)} />
          <View style={[s.filterDrawer, { backgroundColor: isDark ? "#0F172A" : "#FFFFFF" }]}>
            <View style={s.drawerHeader}>
              <Text style={s.drawerTitle}>Filters</Text>
              <TouchableOpacity onPress={clearFilters}>
                <Text style={[s.clearAllText, { color: colors.primary }]}>Clear all</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setFilterOpen(false)} style={{ marginLeft: 12 }}>
                <Ionicons name="close" size={22} color={isDark ? "#fff" : "#1E293B"} />
              </TouchableOpacity>
            </View>
<<<<<<< HEAD

=======
>>>>>>> 5399326 (add new fdh admin account creation screen)
            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
              <View style={s.filterSection}>
                <Text style={s.filterSectionTitle}>SEARCH IN</Text>
                {SEARCH_IN_OPTIONS.map((opt) => (
                  <TouchableOpacity key={opt} style={s.filterOption} onPress={() => setSearchIn(opt)}>
                    <View style={[s.radioOuter, searchIn === opt && s.radioOuterActive]}>
                      {searchIn === opt && <View style={s.radioInner} />}
                    </View>
                    <Text style={s.filterOptionText}>{opt}</Text>
                  </TouchableOpacity>
                ))}
              </View>
<<<<<<< HEAD

              <View style={s.filterDivider} />

=======
              <View style={s.filterDivider} />
>>>>>>> 5399326 (add new fdh admin account creation screen)
              <View style={s.filterSection}>
                <Text style={s.filterSectionTitle}>USER ROLE</Text>
                {USER_ROLE_OPTIONS.map((opt) => (
                  <TouchableOpacity key={opt} style={s.filterOption} onPress={() => setUserRole(opt)}>
                    <View style={[s.radioOuter, userRole === opt && s.radioOuterActive]}>
                      {userRole === opt && <View style={s.radioInner} />}
                    </View>
                    <Text style={s.filterOptionText}>{opt}</Text>
                  </TouchableOpacity>
                ))}
              </View>
<<<<<<< HEAD

              <View style={s.filterDivider} />

=======
              <View style={s.filterDivider} />
>>>>>>> 5399326 (add new fdh admin account creation screen)
              <View style={s.filterSection}>
                <Text style={s.filterSectionTitle}>ACTION TYPE</Text>
                {ACTION_TYPE_OPTIONS.map((opt) => (
                  <TouchableOpacity key={opt} style={s.filterOption} onPress={() => setActionType(opt)}>
                    <View style={[s.radioOuter, actionType === opt && s.radioOuterActive]}>
                      {actionType === opt && <View style={s.radioInner} />}
                    </View>
                    <Text style={s.filterOptionText}>{opt}</Text>
                  </TouchableOpacity>
                ))}
              </View>
<<<<<<< HEAD

              <View style={s.filterDivider} />

=======
              <View style={s.filterDivider} />
>>>>>>> 5399326 (add new fdh admin account creation screen)
              <View style={s.filterSection}>
                <Text style={s.filterSectionTitle}>TARGET RESOURCE</Text>
                <View style={s.filterInputBox}>
                  <TextInput
                    style={s.filterInputText}
                    placeholder="e.g., SystemAdmin, Patient"
                    placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                    value={targetResource}
                    onChangeText={setTargetResource}
                  />
                </View>
              </View>
<<<<<<< HEAD

              <View style={s.filterDivider} />

=======
              <View style={s.filterDivider} />
>>>>>>> 5399326 (add new fdh admin account creation screen)
              <View style={s.filterSection}>
                <Text style={s.filterSectionTitle}>DATE RANGE</Text>
                <Text style={s.filterSubLabel}>From</Text>
                <View style={s.filterInputBox}>
                  <TextInput style={s.filterInputText} placeholder="mm/dd/yyyy"
                    placeholderTextColor={isDark ? "#475569" : "#9CA3AF"} value={fromDate} onChangeText={setFromDate} />
                </View>
                <Text style={[s.filterSubLabel, { marginTop: 8 }]}>To</Text>
                <View style={s.filterInputBox}>
                  <TextInput style={s.filterInputText} placeholder="mm/dd/yyyy"
                    placeholderTextColor={isDark ? "#475569" : "#9CA3AF"} value={toDate} onChangeText={setToDate} />
                </View>
              </View>
<<<<<<< HEAD

              <View style={s.filterDivider} />

=======
              <View style={s.filterDivider} />
>>>>>>> 5399326 (add new fdh admin account creation screen)
              <View style={s.filterSection}>
                <Text style={s.filterSectionTitle}>OPTIONS</Text>
                <Checkbox value={consentValidated} onToggle={() => setConsentValidated((v) => !v)} label="Consent Validated" />
                <Checkbox value={isEnabled}        onToggle={() => setIsEnabled((v) => !v)}        label="Is Enabled" />
                <Checkbox value={includeDeleted}   onToggle={() => setIncludeDeleted((v) => !v)}   label="Include Deleted" />
              </View>
<<<<<<< HEAD

              <View style={{ height: 24 }} />
            </ScrollView>

=======
              <View style={{ height: 24 }} />
            </ScrollView>
>>>>>>> 5399326 (add new fdh admin account creation screen)
            <View style={s.drawerFooter}>
              <TouchableOpacity
                style={[s.applyBtn, { backgroundColor: colors.primary }]}
                onPress={() => { setFilterOpen(false); fetchLogs(1); }}
              >
                <Text style={s.applyBtnText}>Apply Filters</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {/* ══ RIGHT NAV DRAWER ══ */}
        <Modal visible={navOpen} transparent animationType="fade" onRequestClose={() => setNavOpen(false)}>
          <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={() => setNavOpen(false)} />
          <View style={[s.navDrawer, { backgroundColor: isDark ? "#0F172A" : "#FFFFFF" }]}>
            <View style={s.drawerHeader}>
              <Image source={require("../../assets/images/icon.png")} style={{ width: 32, height: 32 }} resizeMode="contain" />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={[s.drawerTitle, { marginBottom: 0 }]}>FDH Admin</Text>
                <Text style={s.drawerSubtitle}>System Administrator</Text>
              </View>
              <TouchableOpacity onPress={() => setNavOpen(false)}>
                <Ionicons name="close" size={22} color={isDark ? "#fff" : "#1E293B"} />
              </TouchableOpacity>
            </View>
<<<<<<< HEAD

=======
>>>>>>> 5399326 (add new fdh admin account creation screen)
            <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
              <View style={s.navSection}>
                {NAV_ITEMS.map((item, i) => {
                  const isActive = activeRoute === item.route;
                  return (
                    <TouchableOpacity
                      key={`nav-${i}`}
                      style={[s.navItem, isActive && s.navItemActive]}
                      onPress={() => handleNav(item.route)}
                      activeOpacity={0.7}
                    >
                      <Ionicons name={item.icon as any} size={19}
                        color={isActive ? colors.primary : isDark ? "#94A3B8" : "#64748B"} />
                      <Text style={[s.navLabel, isActive && s.navLabelActive]}>{item.label}</Text>
                      {item.hasChildren && <Ionicons name="chevron-down" size={13} color={isDark ? "#94A3B8" : "#64748B"} style={{ marginLeft: "auto" }} />}
                    </TouchableOpacity>
                  );
                })}
              </View>
              <View style={[s.filterDivider, { marginHorizontal: 16 }]} />
              <Text style={s.navSectionLabel}>MORE</Text>
              <View style={s.navSection}>
                {NAV_BOTTOM.map((item, i) => (
                  <TouchableOpacity key={`nav-bot-${i}`} style={s.navItem} onPress={() => handleNav(item.route)} activeOpacity={0.7}>
                    <Ionicons name={item.icon as any} size={19} color={(item as any).danger ? "#EF4444" : isDark ? "#94A3B8" : "#64748B"} />
                    <Text style={[s.navLabel, (item as any).danger && { color: "#EF4444" }]}>{item.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>
        </Modal>

        <ProfileSwitcher visible={switcherVisible} onClose={() => setSwitcherVisible(false)} currentRole="system" />

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function styles(colors: any, isDark: boolean) {
  const BORDER  = isDark ? "#1E293B" : "#E5E7EB";
  const TEXT    = colors.text       ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED   = colors.textMuted  ?? (isDark ? "#64748B" : "#9CA3AF");
  const PRIMARY = colors.primary    ?? "#2563EB";
  const BG      = colors.background ?? (isDark ? "#0D1117" : "#F8FAFC");
  const SURFACE = isDark ? "#111827" : "#FFFFFF";
  const CARD    = isDark ? "#0F172A" : "#FFFFFF";
  const CARD2   = isDark ? "#1E293B" : "#F9FAFB";

  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: BG },

<<<<<<< HEAD
    // ── UPDATED HEADER (matches hospital-group style) ──
=======
>>>>>>> 5399326 (add new fdh admin account creation screen)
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
    headerSub:   { fontSize: 11, color: MUTED, marginTop: 1 },

<<<<<<< HEAD
    // Tabs (now separated from header)
=======
>>>>>>> 5399326 (add new fdh admin account creation screen)
    tabSection: {
      backgroundColor: SURFACE,
      paddingHorizontal: 16, paddingBottom: 0,
      borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    tabRow:    { flexDirection: "row", gap: 4 },
    tab:       { paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: "transparent" },
    tabActive: { borderBottomColor: PRIMARY },
    tabText:   { fontSize: 13, color: MUTED, fontWeight: "500" },
    tabTextActive: { color: PRIMARY, fontWeight: "700" },

    searchRow: {
      flexDirection: "row", alignItems: "center", gap: 8,
      paddingHorizontal: 12, paddingVertical: 10,
      backgroundColor: SURFACE, borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    searchBar: {
      flex: 1, flexDirection: "row", alignItems: "center", gap: 8,
      borderWidth: 1, borderColor: BORDER, borderRadius: 10,
      paddingHorizontal: 10, paddingVertical: 9,
      backgroundColor: isDark ? "#1E293B" : "#F9FAFB",
    },
    searchInput: { flex: 1, fontSize: 14, color: TEXT, padding: 0 },
    filterIconBtn: {
      width: 38, height: 38, borderRadius: 10,
      backgroundColor: isDark ? "#1E293B" : "#F1F5F9",
      alignItems: "center", justifyContent: "center",
      borderWidth: 1, borderColor: BORDER,
    },
    filterBadge: {
      position: "absolute", top: -2, right: -2, width: 16, height: 16,
      borderRadius: 8, backgroundColor: PRIMARY, alignItems: "center", justifyContent: "center",
    },
    filterBadgeText: { fontSize: 9, color: "#fff", fontWeight: "700" },

    chipRow: { flexGrow: 0 },
    chip: {
      flexDirection: "row", alignItems: "center", gap: 4,
      backgroundColor: PRIMARY + "15", borderRadius: 20,
      paddingHorizontal: 10, paddingVertical: 5,
      borderWidth: 1, borderColor: PRIMARY + "30",
    },
    chipText: { fontSize: 12, color: PRIMARY, fontWeight: "600" },

    card: {
      backgroundColor: CARD, marginHorizontal: 12, marginVertical: 4,
      borderRadius: 12, padding: 12,
      shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
      shadowOpacity: isDark ? 0 : 0.06, shadowRadius: 4, elevation: 2,
      borderWidth: 1, borderColor: isDark ? "#1E293B" : "#F1F5F9",
    },
    cardEven: { backgroundColor: CARD2 },

    cardRow1: { flexDirection: "row", alignItems: "center", marginBottom: 8, gap: 10 },
<<<<<<< HEAD
    cardAvatarWrap: {},
=======
>>>>>>> 5399326 (add new fdh admin account creation screen)
    cardAvatar: {
      width: 38, height: 38, borderRadius: 19,
      backgroundColor: PRIMARY + "20", alignItems: "center", justifyContent: "center",
    },
    cardAvatarText: { fontSize: 15, fontWeight: "800", color: PRIMARY },
    cardName:       { fontSize: 14, fontWeight: "700", color: TEXT },
    cardRole:       { fontSize: 11, color: MUTED, marginTop: 1 },
    actionBadge:    { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, alignSelf: "flex-start" },
    actionBadgeText:{ fontSize: 11, fontWeight: "700" },

    cardMeta: { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 7 },
    cardMetaText: { fontSize: 12, color: MUTED, flex: 1 },
    cardMetaDot:  { width: 3, height: 3, borderRadius: 2, backgroundColor: isDark ? "#334155" : "#D1D5DB" },

    cardFooter: { flexDirection: "row", alignItems: "center", gap: 5 },
    cardDate:   { fontSize: 11, color: MUTED },
    statusDot:  { width: 6, height: 6, borderRadius: 3 },
    cardStatus: { fontSize: 11, fontWeight: "600" },

    footer: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 14, paddingVertical: 10,
      borderTopWidth: 1, borderTopColor: BORDER, backgroundColor: SURFACE,
    },
    footerCount:       { fontSize: 12, color: MUTED },
    paginationRow:     { flexDirection: "row", alignItems: "center", gap: 4 },
    pageBtn:           { minWidth: 32, height: 32, borderRadius: 6, borderWidth: 1, borderColor: BORDER, backgroundColor: SURFACE, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
    pageBtnActive:     { backgroundColor: PRIMARY, borderColor: PRIMARY },
    pageBtnDisabled:   { opacity: 0.35 },
    pageBtnText:       { fontSize: 12, color: TEXT },
    pageBtnActiveText: { color: "#fff", fontWeight: "700" },

    centerState:     { flex: 1, justifyContent: "center", alignItems: "center", gap: 10, padding: 40, minHeight: 200 },
    centerStateText: { color: MUTED, fontSize: 14 },
    errorTitle:      { fontSize: 18, fontWeight: "700", color: "#EF4444" },
    errorSub:        { color: MUTED, marginTop: 4, textAlign: "center", paddingHorizontal: 20 },
    retryBtn:        { marginTop: 12, paddingHorizontal: 24, paddingVertical: 10, borderRadius: 8 },
    retryText:       { color: "#fff", fontWeight: "600" },

    backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.45)" },

    filterDrawer: {
      position: "absolute", top: 0, right: 0, bottom: 0,
      width: FILTER_SIDEBAR_WIDTH,
      paddingTop: Platform.OS === "android" ? 40 : 54,
      shadowColor: "#000", shadowOffset: { width: 4, height: 0 },
      shadowOpacity: 0.18, shadowRadius: 16, elevation: 24,
    },
    drawerHeader: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16, paddingBottom: 14,
      borderBottomWidth: 1, borderBottomColor: isDark ? "#1E293B" : "#E5E7EB",
      marginBottom: 4, gap: 8,
    },
    drawerTitle:    { fontSize: 16, fontWeight: "800", color: isDark ? "#F1F5F9" : "#1E293B", flex: 1 },
    drawerSubtitle: { fontSize: 10, color: MUTED, marginTop: 1 },
    clearAllText:   { fontSize: 13, fontWeight: "600" },
<<<<<<< HEAD
    drawerFooter: {
      padding: 14, borderTopWidth: 1,
      borderTopColor: isDark ? "#1E293B" : "#E5E7EB",
    },
    applyBtn:     { borderRadius: 10, paddingVertical: 13, alignItems: "center" },
    applyBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },

    filterSection:     { paddingHorizontal: 16, paddingVertical: 12 },
    filterSectionTitle:{ fontSize: 10, fontWeight: "800", color: MUTED, letterSpacing: 0.8, marginBottom: 10 },
    filterSubLabel:    { fontSize: 12, color: MUTED, marginBottom: 4 },
    filterOption:      { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 7 },
    filterOptionText:  { fontSize: 14, color: TEXT },
=======
    drawerFooter:   { padding: 14, borderTopWidth: 1, borderTopColor: isDark ? "#1E293B" : "#E5E7EB" },
    applyBtn:       { borderRadius: 10, paddingVertical: 13, alignItems: "center" },
    applyBtnText:   { color: "#fff", fontSize: 15, fontWeight: "700" },

    filterSection:      { paddingHorizontal: 16, paddingVertical: 12 },
    filterSectionTitle: { fontSize: 10, fontWeight: "800", color: MUTED, letterSpacing: 0.8, marginBottom: 10 },
    filterSubLabel:     { fontSize: 12, color: MUTED, marginBottom: 4 },
    filterOption:       { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 7 },
    filterOptionText:   { fontSize: 14, color: TEXT },
>>>>>>> 5399326 (add new fdh admin account creation screen)
    radioOuter: {
      width: 18, height: 18, borderRadius: 9,
      borderWidth: 2, borderColor: isDark ? "#334155" : "#D1D5DB",
      alignItems: "center", justifyContent: "center",
    },
    radioOuterActive: { borderColor: PRIMARY },
    radioInner:       { width: 8, height: 8, borderRadius: 4, backgroundColor: PRIMARY },
    filterInputBox: {
      borderWidth: 1, borderColor: isDark ? "#334155" : "#E5E7EB",
      borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8,
      backgroundColor: isDark ? "#1E293B" : "#F9FAFB",
    },
<<<<<<< HEAD
    filterInputText:  { fontSize: 13, color: TEXT, padding: 0 },
    filterDivider:    { height: 1, backgroundColor: isDark ? "#1E293B" : "#F1F5F9" },
=======
    filterInputText: { fontSize: 13, color: TEXT, padding: 0 },
    filterDivider:   { height: 1, backgroundColor: isDark ? "#1E293B" : "#F1F5F9" },
>>>>>>> 5399326 (add new fdh admin account creation screen)

    checkboxRow:     { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 7 },
    checkbox:        { width: 18, height: 18, borderRadius: 4, borderWidth: 2, borderColor: isDark ? "#334155" : "#D1D5DB", alignItems: "center", justifyContent: "center" },
    checkboxChecked: { backgroundColor: PRIMARY, borderColor: PRIMARY },
    checkboxLabel:   { fontSize: 14, color: TEXT },

    navDrawer: {
      position: "absolute", top: 0, right: 0, bottom: 0,
      width: NAV_SIDEBAR_WIDTH,
      paddingTop: Platform.OS === "android" ? 40 : 54,
      shadowColor: "#000", shadowOffset: { width: -4, height: 0 },
      shadowOpacity: 0.18, shadowRadius: 16, elevation: 24,
    },
<<<<<<< HEAD
    navSection:      { paddingHorizontal: 10, paddingTop: 4 },
=======
    navSection:    { paddingHorizontal: 10, paddingTop: 4 },
>>>>>>> 5399326 (add new fdh admin account creation screen)
    navItem: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 12, paddingVertical: 11,
      borderRadius: 10, marginBottom: 2, gap: 12,
    },
    navItemActive:   { backgroundColor: PRIMARY + "18" },
    navLabel:        { fontSize: 13, fontWeight: "500", color: isDark ? "#94A3B8" : "#64748B", flex: 1 },
    navLabelActive:  { color: PRIMARY, fontWeight: "700" },
    navSectionLabel: {
      fontSize: 10, fontWeight: "700", letterSpacing: 1,
      color: isDark ? "#475569" : "#94A3B8",
      paddingHorizontal: 22, marginBottom: 4, marginTop: 4,
    },
  });
}