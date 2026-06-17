// app/system-admin/block-users.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Alert, FlatList, Modal,
  StyleSheet, Text, TextInput, TouchableOpacity, View
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "react-native-vector-icons/Ionicons";
import { useLang } from "../../context/LangContext";
import type { RootStackParamList } from "../../navigation/types";

const API_BASE = "http://68.178.167.169/fdh";

const getToken = async () => {
  try { return await AsyncStorage.getItem("fdh_access_token"); } catch { return null; }
};
const getAppId = async () => {
  try { return (await AsyncStorage.getItem("fdh_application_id")) ?? "1"; } catch { return "1"; }
};
const authHeaders = async () => {
  const [t, appId] = await Promise.all([getToken(), getAppId()]);
  return {
    "Content-Type": "application/json",
    "ApplicationId": appId,
    ...(t ? { Authorization: `Bearer ${t}` } : {}),
  };
};
const readErr = async (res: Response) => {
  try {
    const text = await res.text();
    try {
      const j = JSON.parse(text);
      if (j?.errors) return Object.values(j.errors).flat().join(", ");
      return j?.message ?? j?.Message ?? j?.error ?? j?.title ?? JSON.stringify(j);
    } catch { return text || `HTTP ${res.status}`; }
  } catch { return `HTTP ${res.status}`; }
};

const extractList = (json: any): any[] => {
  if (Array.isArray(json?.data?.items))   return json.data.items;
  if (Array.isArray(json?.data?.users))   return json.data.users;
  if (Array.isArray(json?.data?.records)) return json.data.records;
  if (Array.isArray(json?.data?.data))    return json.data.data;
  if (Array.isArray(json?.data))          return json.data;
  if (Array.isArray(json?.items))         return json.items;
  if (Array.isArray(json?.users))         return json.users;
  if (Array.isArray(json?.result?.items)) return json.result.items;
  if (Array.isArray(json?.result))        return json.result;
  if (Array.isArray(json?.value))         return json.value;
  if (Array.isArray(json))                return json;
  if (json && typeof json === "object") {
    for (const k of Object.keys(json)) {
      if (Array.isArray((json as any)[k]) && (json as any)[k].length > 0) return (json as any)[k];
    }
  }
  return [];
};

const extractTotal = (json: any, fallback: number): number =>
  json?.data?.totalCount  ?? json?.data?.TotalCount  ??
  json?.data?.total       ?? json?.data?.Total       ??
  json?.totalCount        ?? json?.TotalCount        ??
  json?.total             ?? json?.Total             ??
  json?.result?.totalCount ?? json?.result?.TotalCount ??
  json?.count             ?? json?.Count             ??
  fallback;

const deduplicateUsers = (users: UserRecord[]): UserRecord[] => {
  const map = new Map<string, UserRecord>();
  for (const u of users) {
    const key = u.userId || u.username || u.fdhId;
    if (!key) continue;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, u);
    } else {
      map.set(key, {
        ...existing,
        isBlocked: existing.isBlocked || u.isBlocked,
        role: existing.role !== "Patient" ? existing.role : u.role,
      });
    }
  }
  return Array.from(map.values());
};

const buildName = (u: any): string => {
  const full =
    u.fullName    ?? u.FullName    ??
    u.full_name   ?? u.name       ?? u.Name ?? "";
  if (full.trim()) return full.trim();
  const first = u.firstName ?? u.FirstName ?? u.first_name ?? "";
  const last  = u.lastName  ?? u.LastName  ?? u.last_name  ?? "";
  const joined = [first, last].filter(Boolean).join(" ").trim();
  if (joined) return joined;
  return u.displayName ?? u.DisplayName ?? u.userName ?? u.UserName ?? u.username ?? u.fdhId ?? u.FdhId ?? "—";
};

interface UserRecord {
  userId: string;
  username: string;
  name: string;
  fdhId: string;
  role: string;
  email: string;
  isBlocked: boolean;
}

const PER_PAGE_OPTIONS = [10, 20, 50];
type NavProp = NativeStackNavigationProp<RootStackParamList>;

export default function BlockUsersScreen() {
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";
  const s    = styles(colors, isDark);
  const PRI    = colors.primary ?? "#2563EB";
  const TEXT   = colors.text    ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED  = isDark ? "#64748B" : "#6B7280";
  const CARD   = isDark ? "#131C2E" : "#FFFFFF";
  const BORDER = isDark ? "#1E293B" : "#E5E7EB";

  const [users,          setUsers]          = useState<UserRecord[]>([]);
  const [loading,        setLoading]        = useState(true);
  const [error,          setError]          = useState<string | null>(null);
  const [search,         setSearch]         = useState("");
  const [page,           setPage]           = useState(1);
  const [perPage,        setPerPage]        = useState(20);
  const [totalCount,     setTotalCount]     = useState(0);
  const [showPPicker,    setShowPPicker]    = useState(false);
  const [confirmOpen,    setConfirmOpen]    = useState(false);
  const [confirmTarget,  setConfirmTarget]  = useState<UserRecord | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [clientPaging,   setClientPaging]   = useState(false);
  const allUsersRef   = useRef<UserRecord[]>([]);
  const listRef       = useRef<FlatList>(null);
  // ── FIX: track whether a search/perPage reset is pending ──────────────────
  // Without this, the fetch useEffect's clientPaging guard fires before the
  // reset effect has cleared allUsersRef, causing the search to be ignored.
  const resetPendingRef = useRef(false);

  const mapUser = (u: any): UserRecord => ({
    userId:    String(u.userId   ?? u.id       ?? u.Id       ?? ""),
    username:  u.userName ?? u.UserName ?? u.username ?? u.fdhId ?? u.FdhId ?? "",
    name:      buildName(u),
    fdhId:     u.fdhId   ?? u.FdhId   ?? u.userName ?? u.UserName ?? "—",
    role:      u.role    ?? u.Role    ?? u.roleName ?? u.RoleName ?? "Patient",
    email:     u.email   ?? u.Email   ?? u.emailAddress ?? u.EmailAddress ?? "—",
    isBlocked: u.isBlocked ?? u.IsBlocked ?? u.blocked ?? u.Blocked ?? false,
  });

  // ── FIX: dedicated search fetch with fallback strategies ───────────────────
  // The "username is required" error was coming from the backend validator on
  // the GET /users-list-search endpoint rejecting our query because it expects
  // the param under a specific key (commonly "username" or "userName" rather
  // than a generic "search"/"searchTerm"). Rather than guess a single name and
  // silently fail again, this tries the most likely param shapes for the GET
  // endpoint, and if the endpoint itself won't cooperate at all, falls back to
  // fetching everything via GetAllUsers and filtering client-side so search
  // never hard-fails for the user.
  const fetchSearchResults = useCallback(async (term: string, appId: string) => {
    const headers = await authHeaders();
    const attempts: Array<() => Promise<Response>> = [
      // Most likely: backend validates a "username" query param specifically
      () => fetch(
        `${API_BASE}/api/v1/SystemAdmin/users-list-search?${new URLSearchParams({
          username:      term,
          page:          String(page),
          pageSize:      String(perPage),
          pageNumber:    String(page),
          applicationId: appId,
        })}`,
        { headers }
      ),
      // Alternate casing some .NET APIs use
      () => fetch(
        `${API_BASE}/api/v1/SystemAdmin/users-list-search?${new URLSearchParams({
          userName:      term,
          page:          String(page),
          pageSize:      String(perPage),
          pageNumber:    String(page),
          applicationId: appId,
        })}`,
        { headers }
      ),
      // Original "search" param, kept as a fallback in case the backend
      // actually does accept it once other required params are present
      () => fetch(
        `${API_BASE}/api/v1/SystemAdmin/users-list-search?${new URLSearchParams({
          search:        term,
          username:      term,
          searchTerm:    term,
          page:          String(page),
          pageSize:      String(perPage),
          pageNumber:    String(page),
          applicationId: appId,
        })}`,
        { headers }
      ),
      // POST body variant, in case the endpoint expects a JSON body like
      // GetAllUsers does rather than query params
      () => fetch(`${API_BASE}/api/v1/SystemAdmin/users-list-search`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          username:      term,
          search:        term,
          page,
          pageNumber:    page,
          pageSize:      perPage,
          applicationId: Number(appId),
        }),
      }),
    ];

    let lastErr = "Search failed";
    for (const attempt of attempts) {
      try {
        const res = await attempt();
        if (res.ok) return await res.json();
        lastErr = await readErr(res);
        // Keep trying other shapes only if it looks like a validation issue
        if (!/required|invalid|missing/i.test(lastErr)) break;
      } catch (e: any) {
        lastErr = e?.message ?? lastErr;
      }
    }
    throw new Error(lastErr);
  }, [page, perPage]);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true); setError(null);
      const appId = await getAppId();
      let json: any;

      if (search.trim()) {
        try {
          json = await fetchSearchResults(search.trim(), appId);
        } catch (searchErr) {
          // Final fallback: pull all users and filter client-side so the
          // search bar never hard-fails even if every backend shape rejects.
          const res = await fetch(`${API_BASE}/api/v1/SystemAdmin/GetAllUsers`, {
            method: "POST",
            headers: await authHeaders(),
            body: JSON.stringify({
              page: 1,
              pageNumber: 1,
              pageIndex: 0,
              pageSize: 1000,
              recordsPerPage: 1000,
              limit: 1000,
              offset: 0,
              applicationId: Number(appId),
            }),
          });
          if (!res.ok) throw searchErr;
          const allJson = await res.json();
          const rawAll = extractList(allJson);
          const term = search.trim().toLowerCase();
          const filtered = rawAll.filter((u: any) => {
            const name = buildName(u).toLowerCase();
            const uname = String(u.userName ?? u.UserName ?? u.username ?? "").toLowerCase();
            const fdhId = String(u.fdhId ?? u.FdhId ?? "").toLowerCase();
            const email = String(u.email ?? u.Email ?? "").toLowerCase();
            return name.includes(term) || uname.includes(term) || fdhId.includes(term) || email.includes(term);
          });
          json = { data: filtered, totalCount: filtered.length };
        }
      } else {
        const res = await fetch(`${API_BASE}/api/v1/SystemAdmin/GetAllUsers`, {
          method: "POST",
          headers: await authHeaders(),
          body: JSON.stringify({
            page,
            pageNumber:     page,
            pageIndex:      page - 1,
            pageSize:       perPage,
            recordsPerPage: perPage,
            limit:          perPage,
            offset:         (page - 1) * perPage,
            applicationId:  Number(appId),
          }),
        });
        if (!res.ok) throw new Error(await readErr(res));
        json = await res.json();
      }

      if (__DEV__) {
        console.log(`[BlockUsers] page=${page} perPage=${perPage} search="${search}"`);
        console.log("[BlockUsers] response (first 600 chars):", JSON.stringify(json).slice(0, 600));
      }

      const raw     = extractList(json);
      const total   = extractTotal(json, raw.length);
      const mapped  = deduplicateUsers(raw.map(mapUser));
      const dedupedTotal = (total > raw.length / 2 && total <= raw.length)
        ? Math.ceil(total / 2)
        : mapped.length > perPage ? mapped.length : total;

      if (mapped.length > perPage || (dedupedTotal > 0 && mapped.length >= dedupedTotal)) {
        setClientPaging(true);
        allUsersRef.current = mapped;
        setTotalCount(mapped.length);
        const start = (page - 1) * perPage;
        setUsers(mapped.slice(start, start + perPage));
      } else {
        setClientPaging(false);
        setTotalCount(dedupedTotal);
        setUsers(mapped);
      }
    } catch (e: any) {
      setError(e?.message ?? "Failed to load users");
    } finally { setLoading(false); }
  }, [search, page, perPage, fetchSearchResults]);

  const handlePageChange = useCallback((newPage: number) => {
    setPage(newPage);
    if (clientPaging) {
      const start = (newPage - 1) * perPage;
      setUsers(allUsersRef.current.slice(start, start + perPage));
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    }
  }, [clientPaging, perPage]);

  // ── FIX: Reset effect — mark reset as pending, clear cached data ──────────
  // Runs when search or perPage changes. Sets resetPendingRef so the fetch
  // effect below knows to ignore the clientPaging guard this cycle.
  useEffect(() => {
    resetPendingRef.current = true;
    allUsersRef.current = [];
    setClientPaging(false);
    setPage(1);
  }, [search, perPage]);

  // ── FIX: Fetch effect — always fetch after a reset, otherwise respect guard ─
  useEffect(() => {
    if (resetPendingRef.current) {
      // A search/perPage change just happened — always fetch regardless of clientPaging
      resetPendingRef.current = false;
      fetchUsers();
      return;
    }
    // Normal page change: skip network if we already have all data client-side
    if (clientPaging && allUsersRef.current.length > 0) return;
    fetchUsers();
  }, [fetchUsers]);

  const totalPages = Math.max(1, Math.ceil(totalCount / perPage));

  const handleToggleBlock = async () => {
    if (!confirmTarget) return;
    try {
      setConfirmLoading(true);
      const appId    = await getAppId();
      const endpoint = confirmTarget.isBlocked ? "unblock-user" : "block-user";
      const res = await fetch(`${API_BASE}/api/v1/SystemAdmin/${endpoint}`, {
        method: "POST",
        headers: await authHeaders(),
        body: JSON.stringify({ username: confirmTarget.username, applicationId: Number(appId) }),
      });
      if (!res.ok) throw new Error(await readErr(res));
      setConfirmOpen(false);
      setConfirmTarget(null);
      allUsersRef.current = [];
      setClientPaging(false);
      fetchUsers();
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Action failed");
    } finally { setConfirmLoading(false); }
  };

  const pageNums = () => {
    const nums: number[] = [];
    const start = Math.max(1, page - 1);
    const end   = Math.min(totalPages, page + 1);
    for (let i = start; i <= end; i++) nums.push(i);
    return nums;
  };

  const renderRow = ({ item: r, index: idx }: { item: UserRecord; index: number }) => {
    const rowNum = (page - 1) * perPage + idx + 1;
    return (
      <View style={[s.row, idx % 2 === 0 ? s.rowEven : s.rowOdd]}>
        <View style={s.colNum}>
          <Text style={[s.numTxt, { color: MUTED }]}>{rowNum}</Text>
        </View>
        <View style={s.colMain}>
          <Text style={[s.nameText, { color: TEXT }]} numberOfLines={1}>{r.name}</Text>
          <Text style={[s.subText,  { color: MUTED }]} numberOfLines={1}>{r.fdhId}</Text>
          <Text style={[s.subText,  { color: MUTED }]} numberOfLines={1}>{r.email}</Text>
        </View>
        <View style={s.colRole}>
          <View style={[s.rolePill,
            r.role === "Patient"          ? { backgroundColor: isDark ? "#1E3A5F" : "#EFF6FF" } :
            r.role === "Sub-System Admin" ? { backgroundColor: isDark ? "#1a2e1a" : "#F0FDF4" } :
                                           { backgroundColor: PRI + "12" }
          ]}>
            <Text style={[s.roleTxt,
              r.role === "Patient"          ? { color: isDark ? "#93C5FD" : "#2563EB" } :
              r.role === "Sub-System Admin" ? { color: isDark ? "#86EFAC" : "#15803D" } :
                                             { color: PRI }
            ]} numberOfLines={1}>{r.role}</Text>
          </View>
        </View>
        <View style={s.colAction}>
          <TouchableOpacity
            style={[s.actionBtn, r.isBlocked ? s.unblockBtn : s.blockBtn]}
            onPress={() => { setConfirmTarget(r); setConfirmOpen(true); }}
            activeOpacity={0.8}
          >
            <Ionicons
              name={r.isBlocked ? "lock-open-outline" : "ban-outline"}
              size={11} color="#fff"
            />
            <Text style={s.actionTxt}>{r.isBlocked ? "Unblock" : "Block"}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const TableHeader = () => (
    <View style={[s.tableHead, { backgroundColor: isDark ? "#0F172A" : "#F8FAFC", borderBottomColor: BORDER }]}>
      <View style={s.colNum}><Text style={[s.headTxt, { color: MUTED }]}>#</Text></View>
      <View style={s.colMain}><Text style={[s.headTxt, { color: MUTED }]}>Name / FDH ID</Text></View>
      <View style={s.colRole}><Text style={[s.headTxt, { color: MUTED }]}>Role</Text></View>
      <View style={s.colAction}><Text style={[s.headTxt, { color: MUTED }]}>Action</Text></View>
    </View>
  );

  const Pagination = () => (
    <View style={[s.footer, { backgroundColor: CARD, borderTopColor: BORDER }]}>
      <Text style={[s.footCount, { color: MUTED }]}>
        Showing {Math.min((page - 1) * perPage + 1, totalCount)}–{Math.min(page * perPage, totalCount)} of {totalCount} users
      </Text>
      <View style={s.pageRow}>
        <View style={{ position: "relative" }}>
          <TouchableOpacity
            style={[s.ppBtn, { borderColor: BORDER, backgroundColor: CARD }]}
            onPress={() => setShowPPicker(v => !v)}
          >
            <Text style={[s.ppTxt, { color: TEXT }]}>{perPage}/pg</Text>
            <Ionicons name={showPPicker ? "chevron-up" : "chevron-down"} size={10} color={MUTED} />
          </TouchableOpacity>
          {showPPicker && (
            <View style={[s.ppDrop, { backgroundColor: CARD, borderColor: BORDER }]}>
              {PER_PAGE_OPTIONS.map(opt => (
                <TouchableOpacity
                  key={opt}
                  style={[s.ppOpt, { borderBottomColor: BORDER }, perPage === opt && { backgroundColor: PRI + "15" }]}
                  onPress={() => { setPerPage(opt); setShowPPicker(false); }}
                >
                  <Text style={[s.ppOptTxt, { color: TEXT }, perPage === opt && { color: PRI, fontWeight: "700" }]}>
                    {opt} / page
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
        <TouchableOpacity
          style={[s.navBtn, { borderColor: BORDER, backgroundColor: CARD }, page === 1 && s.navDis]}
          disabled={page === 1}
          onPress={() => handlePageChange(1)}
        >
          <Text style={[s.navTxt, { color: TEXT }]}>First</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.pgBtn, { borderColor: BORDER, backgroundColor: CARD }, page === 1 && s.navDis]}
          disabled={page === 1}
          onPress={() => handlePageChange(page - 1)}
        >
          <Ionicons name="chevron-back" size={13} color={MUTED} />
        </TouchableOpacity>
        {pageNums().map(pg => (
          <TouchableOpacity
            key={pg}
            style={[s.pgBtn, pg === page
              ? { backgroundColor: PRI, borderColor: PRI }
              : { borderColor: BORDER, backgroundColor: CARD }
            ]}
            onPress={() => handlePageChange(pg)}
          >
            <Text style={[s.pgTxt, { color: pg === page ? "#fff" : TEXT }, pg === page && { fontWeight: "700" }]}>
              {pg}
            </Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity
          style={[s.pgBtn, { borderColor: BORDER, backgroundColor: CARD }, page === totalPages && s.navDis]}
          disabled={page === totalPages}
          onPress={() => handlePageChange(page + 1)}
        >
          <Ionicons name="chevron-forward" size={13} color={MUTED} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.navBtn, { borderColor: BORDER, backgroundColor: CARD }, page === totalPages && s.navDis]}
          disabled={page === totalPages}
          onPress={() => handlePageChange(totalPages)}
        >
          <Text style={[s.navTxt, { color: TEXT }]}>Last</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[s.safe, { backgroundColor: colors.background ?? (isDark ? "#0D1117" : "#F1F5F9") }]}>

        {/* Header */}
        <View style={[s.header, { backgroundColor: CARD, borderBottomColor: BORDER }]}>
          <TouchableOpacity
            style={[s.backBox, { backgroundColor: PRI + "18" }]}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={18} color={PRI} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[s.title, { color: TEXT }]}>Block Users</Text>
            <Text style={[s.subtitle, { color: MUTED }]}>Block or unblock users from the system</Text>
          </View>
        </View>

        {/* Search bar */}
        <View style={[s.searchRow, { backgroundColor: CARD, borderBottomColor: BORDER }]}>
          <View style={[s.searchWrap, { backgroundColor: isDark ? "#0F172A" : "#F8FAFC", borderColor: BORDER }]}>
            <Ionicons name="search-outline" size={15} color={MUTED} />
            <TextInput
              style={[s.searchInput, { color: TEXT }]}
              placeholder="Search by Name or FDH ID"
              placeholderTextColor={MUTED}
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch("")}>
                <Ionicons name="close-circle" size={15} color={MUTED} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Table */}
        <View style={[s.tableWrap, { backgroundColor: CARD, borderColor: BORDER }]}>
          {loading ? (
            <View style={s.centered}>
              <ActivityIndicator size="large" color={PRI} />
              <Text style={[s.centeredTxt, { color: MUTED }]}>Loading users…</Text>
            </View>
          ) : error ? (
            <View style={s.centered}>
              <View style={[s.errIcon, { backgroundColor: "#FEF2F2" }]}>
                <Ionicons name="cloud-offline-outline" size={28} color="#EF4444" />
              </View>
              <Text style={[s.errTitle, { color: TEXT }]}>Failed to Load</Text>
              <Text style={[s.centeredTxt, { color: MUTED }]}>{error}</Text>
              <TouchableOpacity
                style={[s.retryBtn, { backgroundColor: PRI }]}
                onPress={() => { allUsersRef.current = []; setClientPaging(false); fetchUsers(); }}
              >
                <Ionicons name="refresh-outline" size={14} color="#fff" />
                <Text style={s.retryTxt}>Try Again</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <FlatList
              ref={listRef}
              data={users}
              keyExtractor={r => r.userId || r.username || Math.random().toString()}
              renderItem={renderRow}
              ListHeaderComponent={<TableHeader />}
              stickyHeaderIndices={[0]}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ flexGrow: 1 }}
              ListEmptyComponent={
                <View style={s.centered}>
                  <View style={[s.errIcon, { backgroundColor: isDark ? "#1E293B" : "#F8FAFC" }]}>
                    <Ionicons name="people-outline" size={28} color={isDark ? "#334155" : "#CBD5E1"} />
                  </View>
                  <Text style={[s.errTitle, { color: TEXT }]}>No Users Found</Text>
                  <Text style={[s.centeredTxt, { color: MUTED }]}>
                    {search ? "Try a different search term." : "No users available."}
                  </Text>
                </View>
              }
              ListFooterComponent={totalCount > 0 ? <Pagination /> : null}
            />
          )}
        </View>

        {/* Confirm Modal */}
        <Modal visible={confirmOpen} transparent animationType="fade" onRequestClose={() => setConfirmOpen(false)}>
          <View style={s.overlay}>
            <View style={[s.mCard, { backgroundColor: CARD }]}>
              <View style={s.mTop}>
                <View style={[s.mIconBox,
                  confirmTarget?.isBlocked
                    ? { backgroundColor: "#DCFCE7" }
                    : { backgroundColor: "#FEF2F2" }
                ]}>
                  <Ionicons
                    name={confirmTarget?.isBlocked ? "lock-open-outline" : "ban-outline"}
                    size={24}
                    color={confirmTarget?.isBlocked ? "#16A34A" : "#EF4444"}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.mTitle, { color: TEXT }]}>
                    {confirmTarget?.isBlocked ? "Unblock User" : "Block User"}
                  </Text>
                  <Text style={[s.mSubtitle, { color: MUTED }]}>
                    {confirmTarget?.isBlocked ? "Restore system access" : "Restrict system access"}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setConfirmOpen(false)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close" size={22} color={MUTED} />
                </TouchableOpacity>
              </View>
              <View style={[s.mDivider, { backgroundColor: isDark ? "#1E293B" : "#F1F5F9" }]} />
              <View style={[s.mUserCard, { backgroundColor: isDark ? "#0F172A" : "#F8FAFC", borderColor: BORDER }]}>
                <View style={[s.mAvatar, { backgroundColor: PRI + "18" }]}>
                  <Text style={[s.mAvatarTxt, { color: PRI }]}>
                    {(confirmTarget?.name ?? "?").charAt(0).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.mUserName, { color: TEXT }]} numberOfLines={1}>
                    {confirmTarget?.name}
                  </Text>
                  <Text style={[s.mUserSub, { color: MUTED }]} numberOfLines={1}>
                    {confirmTarget?.fdhId}
                  </Text>
                  <Text style={[s.mUserSub, { color: MUTED }]} numberOfLines={1}>
                    {confirmTarget?.email}
                  </Text>
                </View>
                <View style={[s.mStatusBadge,
                  confirmTarget?.isBlocked
                    ? { backgroundColor: "#FEF2F2" }
                    : { backgroundColor: "#F0FDF4" }
                ]}>
                  <Ionicons
                    name={confirmTarget?.isBlocked ? "lock-closed" : "checkmark-circle"}
                    size={11}
                    color={confirmTarget?.isBlocked ? "#EF4444" : "#16A34A"}
                  />
                  <Text style={[s.mStatusTxt,
                    { color: confirmTarget?.isBlocked ? "#EF4444" : "#16A34A" }
                  ]}>
                    {confirmTarget?.isBlocked ? "Blocked" : "Active"}
                  </Text>
                </View>
              </View>
              <Text style={[s.mBody, { color: MUTED }]}>
                {confirmTarget?.isBlocked
                  ? "This user will regain full access to the system and can log in again."
                  : "This user will be blocked and immediately lose access to the system."}
              </Text>
              <View style={s.mBtns}>
                <TouchableOpacity
                  style={[s.mCancelBtn, { borderColor: BORDER, backgroundColor: isDark ? "#1E293B" : "#F1F5F9" }]}
                  onPress={() => setConfirmOpen(false)}
                >
                  <Text style={[s.mCancelTxt, { color: TEXT }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.mActionBtn,
                    confirmTarget?.isBlocked
                      ? { backgroundColor: "#16A34A" }
                      : { backgroundColor: "#EF4444" },
                    confirmLoading && { opacity: 0.7 },
                  ]}
                  onPress={handleToggleBlock}
                  disabled={confirmLoading}
                >
                  {confirmLoading
                    ? <ActivityIndicator color="#fff" size="small" />
                    : <>
                        <Ionicons
                          name={confirmTarget?.isBlocked ? "lock-open-outline" : "ban-outline"}
                          size={14} color="#fff"
                        />
                        <Text style={s.mActionTxt}>
                          {confirmTarget?.isBlocked ? "Unblock User" : "Block User"}
                        </Text>
                      </>}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function styles(colors: any, isDark: boolean) {
  const PRI    = colors.primary ?? "#2563EB";
  const TEXT   = colors.text    ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED  = isDark ? "#64748B" : "#6B7280";
  const CARD   = isDark ? "#131C2E" : "#FFFFFF";
  const BORDER = isDark ? "#1E293B" : "#E5E7EB";

  return StyleSheet.create({
    safe: { flex: 1 },
    header: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1 },
    backBox: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    title:    { fontSize: 15, fontWeight: "700" },
    subtitle: { fontSize: 11, marginTop: 1 },
    searchRow: { paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1 },
    searchWrap: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, borderWidth: 1 },
    searchInput: { flex: 1, fontSize: 13, padding: 0 },
    tableWrap: { flex: 1, marginHorizontal: 14, marginVertical: 12, borderRadius: 14, borderWidth: 1, overflow: "hidden" },
    tableHead: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1 },
    headTxt: { fontSize: 11, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase" },
    colNum:    { width: 28 },
    colMain:   { flex: 1, paddingRight: 8 },
    colRole:   { width: 100, alignItems: "flex-start" },
    colAction: { width: 72, alignItems: "flex-end" },
    row:     { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 11 },
    rowEven: { backgroundColor: isDark ? "#131C2E" : "#FFFFFF" },
    rowOdd:  { backgroundColor: isDark ? "#0F172A" : "#F9FAFB" },
    numTxt:   { fontSize: 11, fontWeight: "600" },
    nameText: { fontSize: 13, fontWeight: "700", marginBottom: 2 },
    subText:  { fontSize: 11, lineHeight: 16 },
    rolePill: { borderRadius: 5, paddingHorizontal: 7, paddingVertical: 3, alignSelf: "flex-start" },
    roleTxt:  { fontSize: 10, fontWeight: "700" },
    actionBtn: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 6, paddingHorizontal: 9, paddingVertical: 6 },
    blockBtn:   { backgroundColor: "#EF4444" },
    unblockBtn: { backgroundColor: "#22C55E" },
    actionTxt:  { color: "#fff", fontSize: 11, fontWeight: "700" },
    footer: { paddingHorizontal: 14, paddingVertical: 12, borderTopWidth: 1, gap: 8 },
    footCount:       { fontSize: 11 },
    pageRow:         { flexDirection: "row", alignItems: "center", gap: 4, flexWrap: "wrap" },
    ppBtn: { flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 6 },
    ppTxt:  { fontSize: 11 },
    ppDrop: { position: "absolute", bottom: 38, left: 0, zIndex: 99, borderWidth: 1, borderRadius: 8, minWidth: 100, overflow: "hidden" },
    ppOpt:    { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1 },
    ppOptTxt: { fontSize: 12 },
    navBtn: { borderRadius: 6, borderWidth: 1, paddingHorizontal: 10, height: 30, alignItems: "center", justifyContent: "center" },
    navTxt: { fontSize: 11 },
    pgBtn: { width: 30, height: 30, borderRadius: 6, borderWidth: 1, alignItems: "center", justifyContent: "center" },
    pgTxt:  { fontSize: 12 },
    navDis: { opacity: 0.3 },
    centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 40, minHeight: 200 },
    centeredTxt: { fontSize: 13, textAlign: "center" },
    errIcon:     { width: 56, height: 56, borderRadius: 14, alignItems: "center", justifyContent: "center", marginBottom: 4 },
    errTitle:    { fontSize: 15, fontWeight: "700" },
    retryBtn: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 10, marginTop: 4 },
    retryTxt: { color: "#fff", fontWeight: "700", fontSize: 13 },
    overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", padding: 20 },
    mCard: { width: "100%", borderRadius: 20, overflow: "hidden", shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.25, shadowRadius: 20, elevation: 16 },
    mTop:      { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 20, paddingBottom: 16 },
    mIconBox:  { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    mTitle:    { fontSize: 15, fontWeight: "800", marginBottom: 2 },
    mSubtitle: { fontSize: 12, color: MUTED },
    mDivider:  { height: 1 },
    mUserCard: { flexDirection: "row", alignItems: "center", gap: 12, margin: 16, borderRadius: 12, borderWidth: 1, padding: 12 },
    mAvatar:    { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    mAvatarTxt: { fontSize: 16, fontWeight: "800" },
    mUserName:  { fontSize: 13, fontWeight: "700", marginBottom: 2 },
    mUserSub:   { fontSize: 11, lineHeight: 16 },
    mStatusBadge: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, flexShrink: 0 },
    mStatusTxt: { fontSize: 10, fontWeight: "700" },
    mBody:      { fontSize: 13, lineHeight: 20, color: MUTED, paddingHorizontal: 16, marginBottom: 16 },
    mBtns:      { flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingBottom: 20 },
    mCancelBtn: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 13, alignItems: "center" },
    mCancelTxt: { fontWeight: "600", fontSize: 14 },
    mActionBtn: { flex: 1.4, borderRadius: 10, paddingVertical: 13, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
    mActionTxt: { color: "#fff", fontWeight: "700", fontSize: 14 },
  });
}