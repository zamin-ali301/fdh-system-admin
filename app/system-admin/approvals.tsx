// app/system-admin/approvals.tsx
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

const API_BASE = "http://68.178.167.169/fdh";

// ── Auth helpers ───────────────────────────────────────────────────────────────
const getToken = async () => {
  try { return await AsyncStorage.getItem("fdh_access_token"); } catch { return null; }
};
const getApplicationId = async (): Promise<string> => {
  try { return (await AsyncStorage.getItem("fdh_application_id")) ?? "1"; } catch { return "1"; }
};
const getCurrentUserId = async (): Promise<string> => {
  try {
    const raw = await AsyncStorage.getItem("fdh_user");
    if (!raw) return "";
    const u = JSON.parse(raw);
    return u?.userId ?? u?.id ?? "";
  } catch { return ""; }
};
const authHeaders = async () => {
  const [t, appId] = await Promise.all([getToken(), getApplicationId()]);
  return {
    "Content-Type": "application/json",
    "ApplicationId": appId,
    ...(t ? { Authorization: `Bearer ${t}` } : {}),
  };
};
const readErr = async (res: Response) => {
  try {
    const text = await res.text();
    try { const j = JSON.parse(text); return j?.message ?? j?.error ?? JSON.stringify(j); }
    catch { return text || `HTTP ${res.status}`; }
  } catch { return `HTTP ${res.status}`; }
};

// ── Types ──────────────────────────────────────────────────────────────────────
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

interface DependentItem {
  id:          string;
  name:        string;
  relation:    string;
  patientName: string;
  fdhId:       string;
  date:        string;
  status:      string;
}

interface ApprovedUser {
  userId:      string;
  username:    string;
  name:        string;
  fdhId:       string;
  role:        string;
  date:        string;
  status:      string;
  email:       string;
  isEnabled:   boolean;
  isLockedOut: boolean;
}

type TabType = "pending" | "dependents" | "approved";

interface PagState {
  page: number;
  pageSize: number;
  total: number;
}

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

const PAGE_SIZES = [10, 25, 50, 100];

// ── Shared primitive components (defined OUTSIDE the screen component) ─────────
// This is the critical fix for approvals.tsx: sub-components defined inside the
// render function are recreated on every render, causing TextInput to lose focus
// after each keystroke. Moving them outside (accepting props) fixes this.

const StatusBadge = React.memo(({ status, s }: { status: string; s: any }) => {
  const lower = status.toLowerCase();
  const bg =
    lower === "active"        ? "#16A34A22" :
    lower === "locked"        ? "#EF444422" :
    lower === "blocked"       ? "#EF444422" :
    lower === "deleted"       ? "#EF444422" :
    lower === "disabled"      ? "#64748B22" :
    lower.includes("pending") ? "#D9770622" : "#64748B22";
  const fg =
    lower === "active"        ? "#16A34A" :
    lower === "locked"        ? "#EF4444" :
    lower === "blocked"       ? "#EF4444" :
    lower === "deleted"       ? "#EF4444" :
    lower === "disabled"      ? "#64748B" :
    lower.includes("pending") ? "#D97706" : "#64748B";
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      <Text style={[s.badgeTxt, { color: fg }]}>{status}</Text>
    </View>
  );
});

interface SearchBarProps {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  s: any;
  inputBg: string;
  border: string;
  muted: string;
  text: string;
}
const SearchBar = React.memo(({
  value, onChange, placeholder, s, inputBg, border, muted, text,
}: SearchBarProps) => (
  <View style={[s.searchWrap, { backgroundColor: inputBg, borderColor: border }]}>
    <Ionicons name="search-outline" size={14} color={muted} />
    <TextInput
      style={[s.searchInput, { color: text }]}
      placeholder={placeholder}
      placeholderTextColor={muted}
      value={value}
      onChangeText={onChange}
    />
    {value.length > 0 && (
      <TouchableOpacity onPress={() => onChange("")}>
        <Ionicons name="close-circle" size={14} color={muted} />
      </TouchableOpacity>
    )}
  </View>
));

interface PerPageSelectorProps {
  pag: PagState;
  onChange: (ps: number) => void;
  s: any;
  primary: string;
  muted: string;
  border: string;
}
const PerPageSelector = React.memo(({ pag, onChange, s, primary, muted, border }: PerPageSelectorProps) => (
  <View style={s.perPageRow}>
    <Text style={[s.perPageLabel, { color: muted }]}>Rows:</Text>
    {PAGE_SIZES.map(ps => (
      <TouchableOpacity
        key={ps}
        style={[
          s.perPageBtn,
          { borderColor: border, backgroundColor: pag.pageSize === ps ? primary : "transparent" },
        ]}
        onPress={() => onChange(ps)}
      >
        <Text style={[s.perPageTxt, { color: pag.pageSize === ps ? "#fff" : muted }]}>{ps}</Text>
      </TouchableOpacity>
    ))}
  </View>
));

interface PagBarProps {
  pag: PagState;
  onPage: (p: number) => void;
  s: any;
  muted: string;
  border: string;
  primary: string;
  inputBg: string;
}
const PagBar = React.memo(({ pag, onPage, s, muted, border, primary, inputBg }: PagBarProps) => {
  const totalPages = Math.max(1, Math.ceil(pag.total / pag.pageSize));
  return (
    <View style={s.pagRow}>
      <Text style={[s.pagInfo, { color: muted }]}>
        Page {pag.page} of {totalPages} ({pag.total} records)
      </Text>
      <View style={s.pagBtns}>
        {[
          { label: "First", page: 1 },
          { label: "Prev",  page: pag.page - 1 },
          { label: "Next",  page: pag.page + 1 },
          { label: "Last",  page: totalPages },
        ].map(({ label, page: p }) => {
          const disabled =
            (label === "First" || label === "Prev") ? pag.page <= 1 :
            pag.page >= totalPages;
          return (
            <TouchableOpacity
              key={label}
              style={[
                s.pagBtn,
                { borderColor: border, backgroundColor: disabled ? "transparent" : inputBg },
              ]}
              onPress={() => !disabled && onPage(p)}
              disabled={disabled}
            >
              <Text style={[s.pagBtnTxt, { color: disabled ? border : primary }]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
});

interface SectionCardProps {
  title: string;
  count: number;
  accentColor: string;
  children: React.ReactNode;
  s: any;
  text: string;
}
const SectionCard = React.memo(({ title, count, accentColor, children, s, text }: SectionCardProps) => (
  <View style={s.sectionBlock}>
    <View style={s.sectionHead}>
      <View style={{ flex: 1 }}>
        <Text style={[s.sectionTitle, { color: text }]}>{title}</Text>
      </View>
      <View style={[s.countPill, { backgroundColor: accentColor + "22" }]}>
        <Text style={[s.countPillTxt, { color: accentColor }]}>{count}</Text>
      </View>
    </View>
    {children}
  </View>
));

interface EmptyRowProps { s: any; muted: string; isDark: boolean; }
const EmptyRow = React.memo(({ s, muted, isDark }: EmptyRowProps) => (
  <View style={[s.emptyWrap, { backgroundColor: isDark ? "#1E293B" : "#FFFFFF", borderColor: isDark ? "#273449" : "#E5E7EB" }]}>
    <Ionicons name="checkmark-circle-outline" size={28} color={isDark ? "#334155" : "#CBD5E1"} />
    <Text style={[s.emptyTxt, { color: muted }]}>No records found</Text>
  </View>
));

interface ApprovalCardProps {
  avatarText: string;
  avatarColor: string;
  title: string;
  subtitle?: string;
  fields: { label: string; value: string }[];
  badge?: React.ReactNode;
  onAction?: () => void;
  actionIcon?: string;
  actionColor?: string;
  s: any;
  text: string;
  muted: string;
  border: string;
  surface: string;
}
const ApprovalCard = React.memo(({
  avatarText, avatarColor, title, subtitle, fields, badge,
  onAction, actionIcon, actionColor, s, text, muted, border, surface,
}: ApprovalCardProps) => (
  <View style={[s.card, { backgroundColor: surface, borderColor: border }]}>
    <View style={s.cardHead}>
      <View style={[s.avatar, { backgroundColor: avatarColor + "22" }]}>
        <Text style={[s.avatarTxt, { color: avatarColor }]}>{avatarText}</Text>
      </View>
      <View style={s.cardHeadText}>
        <Text style={[s.cardTitle, { color: text }]} numberOfLines={1}>{title}</Text>
        {subtitle ? (
          <Text style={[s.cardSubtitle, { color: muted }]} numberOfLines={1}>{subtitle}</Text>
        ) : null}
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
      {fields.map((f, idx) => (
        <View key={idx} style={s.cardInfoCol}>
          <Text style={[s.cardInfoLabel, { color: muted }]} numberOfLines={1}>
            {f.label.toUpperCase()}
          </Text>
          <Text style={[s.cardInfoValue, { color: text }]} numberOfLines={1}>
            {f.value || "—"}
          </Text>
        </View>
      ))}
    </View>

    {badge ? <View style={s.cardBadgeRow}>{badge}</View> : null}
  </View>
));

// ── Main Screen ────────────────────────────────────────────────────────────────
export default function ApprovalsScreen() {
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

  const PALETTE = [PRIMARY, "#7C3AED", "#EA580C", "#D97706", "#16A34A", "#DB2777"];

  const [tab, setTab] = useState<TabType>("pending");

  const [patients,   setPatients]   = useState<ApprovalItem[]>([]);
  const [doctors,    setDoctors]    = useState<ApprovalItem[]>([]);
  const [orgs,       setOrgs]       = useState<ApprovalItem[]>([]);
  const [pendPag,    setPendPag]    = useState<PagState>({ page: 1, pageSize: 10, total: 0 });
  const [patSearch,  setPatSearch]  = useState("");
  const [docSearch,  setDocSearch]  = useState("");
  const [orgSearch,  setOrgSearch]  = useState("");

  const [dependents, setDependents] = useState<DependentItem[]>([]);
  const [depPag,     setDepPag]     = useState<PagState>({ page: 1, pageSize: 10, total: 0 });
  const [depSearch,  setDepSearch]  = useState("");

  const [approvedUsers, setApprovedUsers] = useState<ApprovedUser[]>([]);
  const [appPag,        setAppPag]        = useState<PagState>({ page: 1, pageSize: 10, total: 0 });
  const [appSearch,     setAppSearch]     = useState("");
  // Local search for approved tab (submitted on Go / Enter)
  const [appLocalSearch, setAppLocalSearch] = useState("");
  // All-users list cached client-side once fetched, so search can fall back
  // to client-side filtering if the server search request keeps failing.
  const allApprovedRef = useRef<ApprovedUser[]>([]);

  // ── Caches for search across ALL pending records / dependents ──────
  // patSearch/docSearch/orgSearch/depSearch only filter the current page's
  // slice (patients/doctors/orgs/dependents state) unless a search term is
  // typed, in which case these refs + loaded-state pairs cache the FULL
  // dataset (fetched once, lazily) so filtering works against everything.
  const allPendingRef    = useRef<ApprovalItem[]>([]);
  const allDependentsRef = useRef<DependentItem[]>([]);
  const [allPendingLoaded,    setAllPendingLoaded]    = useState<ApprovalItem[]>([]);
  const [allDependentsLoaded, setAllDependentsLoaded] = useState<DependentItem[]>([]);
  const [pendingSearchLoading,    setPendingSearchLoading]    = useState(false);
  const [dependentsSearchLoading, setDependentsSearchLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string | null>(null);

  // ── My Approvals -> Pending Approvals ──────────────────────────────────
  // GET /api/v1/SystemAdmin/unapproved-users-by-role?PageNumber=&PageSize=
  const fetchUnapprovedUsers = async (page = 1, pageSize = 10): Promise<{ items: ApprovalItem[]; total: number }> => {
    const params = new URLSearchParams({ PageNumber: String(page), PageSize: String(pageSize) });
    const res = await fetch(
      `${API_BASE}/api/v1/SystemAdmin/unapproved-users-by-role?${params}`,
      { headers: await authHeaders() }
    );
    if (!res.ok) return { items: [], total: 0 };
    const json = await res.json().catch(() => null);
    const raw = extractList(json);
    const total = extractTotal(json);
    const items: ApprovalItem[] = raw.map((u: any) => ({
      userId:   String(u.userId   ?? u.id   ?? ""),
      username: u.userName ?? u.username ?? u.fdhId ?? "",
      name: u.fullName
              ?? (u.firstName ? `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() : null)
              ?? u.name ?? "—",
      fdhId:  u.fdhId    ?? u.userName ?? u.userId ?? "—",
      role:   u.roleName ?? u.role ?? u.userRole ?? "—",
      date:   u.lastActivityDate ?? u.lastLoginDate ?? u.createdAt ?? u.submittedDate ?? u.joinDate ?? "—",
      email:  u.email    ?? "—",
      phone:  u.phoneNumber ?? u.phone ?? "—",
    }));
    return { items, total: total || items.length };
  };

  // Fetch (and cache) the ENTIRE pending-users list once, for search
  const fetchAllPendingForSearch = async (): Promise<ApprovalItem[]> => {
    if (allPendingRef.current.length > 0) return allPendingRef.current;
    try {
      setPendingSearchLoading(true);
      const r = await fetchUnapprovedUsers(1, 1000);
      allPendingRef.current = r.items;
      return r.items;
    } catch {
      return [];
    } finally {
      setPendingSearchLoading(false);
    }
  };

  // ── My Approvals -> Approve Dependents ─────────────────────────────────
  // GET /api/v1/Dependent/pending?page=&pageSize=
  const fetchDependents = async (page = 1, pageSize = 10): Promise<{ items: DependentItem[]; total: number }> => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize), sortOrder: "desc" });
    const res = await fetch(
      `${API_BASE}/api/v1/Dependent/pending?${params}`,
      { headers: await authHeaders() }
    );
    if (!res.ok) return { items: [], total: 0 };
    const json = await res.json().catch(() => null);
    const raw = extractList(json);
    const total = extractTotal(json);
    const items: DependentItem[] = raw.map((d: any) => ({
      id:          String(d.id ?? d.dependentId ?? Math.random()),
      name:        d.fullName ?? d.name ?? d.dependentName ?? "—",
      relation:    d.relationship ?? d.relation ?? d.relationType ?? "—",
      patientName: d.patientName ?? d.memberName ?? d.holderName ?? "—",
      fdhId:       d.patientFdhId ?? d.memberFdhId ?? d.fdhId ?? "—",
      date:        d.createdAt ?? d.submittedDate ?? "—",
      status:      d.status ?? "Pending",
    }));
    return { items, total: total || items.length };
  };

  // Fetch (and cache) ALL dependents once, for search
  const fetchAllDependentsForSearch = async (): Promise<DependentItem[]> => {
    if (allDependentsRef.current.length > 0) return allDependentsRef.current;
    try {
      setDependentsSearchLoading(true);
      const r = await fetchDependents(1, 1000);
      allDependentsRef.current = r.items;
      return r.items;
    } catch {
      return [];
    } finally {
      setDependentsSearchLoading(false);
    }
  };

  const mapApprovedUser = (u: any): ApprovedUser => {
    const status =
      u.isPermanentlyBlocked ? "Blocked"  :
      u.isLockedOut          ? "Locked"   :
      u.isDeleted            ? "Deleted"  :
      u.isEnabled === false  ? "Disabled" :
      u.isApproved === false ? "Pending"  :
      "Active";
    return {
      userId:      String(u.userId ?? u.id ?? ""),
      username:    u.userName ?? u.username ?? "",
      name: u.fullName
              ?? (u.firstName ? `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() : null)
              ?? u.name ?? "—",
      fdhId:       u.fdhId ?? u.userName ?? "—",
      role:        u.roleName ?? u.role ?? u.userRole ?? "—",
      date:        u.lastActivityDate ?? u.lastLoginDate ?? u.createdAt ?? u.joinDate ?? "—",
      status,
      email:       u.email ?? "—",
      isEnabled:   u.isEnabled ?? true,
      isLockedOut: u.isLockedOut ?? false,
    };
  };

  // ── My Approvals -> Approved Patients (All Users) ──────────────────────
  // POST /api/v1/SystemAdmin/GetAllUsers
  //
  // Tries several search-field shapes since the backend's expected field
  // name for the "search" term isn't confirmed; only treats a shape as
  // successful if it actually returned data, and never assumes the error
  // response format. Falls back to fetching everything + filtering
  // client-side if none of the shapes return results.
  const fetchApprovedUsers = async (page = 1, pageSize = 10, search = ""): Promise<{ items: ApprovedUser[]; total: number }> => {
    const headers = await authHeaders();
    const term = search.trim();

    if (!term) {
      const res = await fetch(`${API_BASE}/api/v1/SystemAdmin/GetAllUsers`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          applicationId: 1,
          roleId: null,
          search: null,
          pageNumber: page,
          pageSize: pageSize,
        }),
      });
      if (!res.ok) return { items: [], total: 0 };
      const json = await res.json().catch(() => null);
      const raw = extractList(json);
      const total = extractTotal(json);
      const items = raw.map(mapApprovedUser);
      allApprovedRef.current = items;
      return { items, total: total || items.length };
    }

    const bodies = [
      { applicationId: 1, roleId: null, username: term,       pageNumber: page, pageSize },
      { applicationId: 1, roleId: null, userName: term,       pageNumber: page, pageSize },
      { applicationId: 1, roleId: null, search: term, username: term, searchTerm: term, pageNumber: page, pageSize },
    ];

    for (const body of bodies) {
      try {
        const res = await fetch(`${API_BASE}/api/v1/SystemAdmin/GetAllUsers`, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
        });
        if (res.ok) {
          const json = await res.json().catch(() => null);
          const raw = extractList(json);
          const total = extractTotal(json);
          const items = raw.map(mapApprovedUser);
          if (items.length > 0 || total > 0) {
            return { items, total: total || items.length };
          }
        }
      } catch {
        // network/parse error on this shape — try the next one
      }
    }

    // Fallback: fetch everything once (if not already cached) and filter
    // client-side, so the search bar never hard-fails no matter what the
    // backend expects.
    if (allApprovedRef.current.length === 0) {
      try {
        const res = await fetch(`${API_BASE}/api/v1/SystemAdmin/GetAllUsers`, {
          method: "POST",
          headers,
          body: JSON.stringify({ applicationId: 1, roleId: null, search: null, pageNumber: 1, pageSize: 1000 }),
        });
        if (res.ok) {
          const json = await res.json().catch(() => null);
          allApprovedRef.current = extractList(json).map(mapApprovedUser);
        }
      } catch {
        // leave cache empty; filtered result below will just be []
      }
    }

    const lower = term.toLowerCase();
    const filtered = allApprovedRef.current.filter(u =>
      u.name.toLowerCase().includes(lower) ||
      u.username.toLowerCase().includes(lower) ||
      u.fdhId.toLowerCase().includes(lower) ||
      u.role.toLowerCase().includes(lower) ||
      u.email.toLowerCase().includes(lower)
    );
    const start = (page - 1) * pageSize;
    return { items: filtered.slice(start, start + pageSize), total: filtered.length };
  };

  const fetchAll = useCallback(async (
    pPag = pendPag,
    dPag = depPag,
    aPag = appPag,
    aSearch = appSearch,
  ) => {
    try {
      setLoading(true); setError(null);
      const [pendResult, depResult, appResult] = await Promise.all([
        fetchUnapprovedUsers(pPag.page, pPag.pageSize),
        fetchDependents(dPag.page, dPag.pageSize),
        fetchApprovedUsers(aPag.page, aPag.pageSize, aSearch),
      ]);

      const p = pendResult.items.filter(u => u.role.toLowerCase().includes("patient"));
      const d = pendResult.items.filter(u => u.role.toLowerCase().includes("doctor"));
      const o = pendResult.items.filter(
        u => !u.role.toLowerCase().includes("patient") && !u.role.toLowerCase().includes("doctor")
      );
      setPatients(p); setDoctors(d); setOrgs(o);
      setPendPag(prev => ({ ...prev, total: pendResult.total }));
      setDependents(depResult.items);
      setDepPag(prev => ({ ...prev, total: depResult.total }));
      setApprovedUsers(appResult.items);
      setAppPag(prev => ({ ...prev, total: appResult.total }));

      // Invalidate search caches on a fresh load so they stay in sync
      allPendingRef.current = [];
      allDependentsRef.current = [];
      setAllPendingLoaded([]);
      setAllDependentsLoaded([]);
    } catch (e: any) {
      setError(e?.message ?? "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, []);

  // Load full pending dataset whenever any pending-tab search is active
  useEffect(() => {
    if (patSearch || docSearch || orgSearch) {
      fetchAllPendingForSearch().then(setAllPendingLoaded);
    }
  }, [patSearch, docSearch, orgSearch]);

  // Load full dependents dataset whenever dependents search is active
  useEffect(() => {
    if (depSearch) {
      fetchAllDependentsForSearch().then(setAllDependentsLoaded);
    }
  }, [depSearch]);

  const handleAccept = (item: ApprovalItem, type: string) => {
    Alert.alert(`Accept ${type}`, `Accept ${item.name}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Accept", onPress: async () => {
          try {
            const res = await fetch(
              `${API_BASE}/api/v1/SystemAdmin/Enable${encodeURIComponent(item.username)}`,
              { method: "PUT", headers: await authHeaders() }
            );
            if (!res.ok) throw new Error(await readErr(res));
            Alert.alert("Success", `${item.name} has been approved.`);
            fetchAll();
          } catch (e: any) { Alert.alert("Error", e?.message); }
        },
      },
    ]);
  };

  const handleApproveDependent = (dep: DependentItem) => {
    Alert.alert("Approve Dependent", `Approve ${dep.name}?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Approve", onPress: async () => {
          try {
            const headers = await authHeaders();
            const actorUserId = await getCurrentUserId();
            const body = JSON.stringify({ approved: true, actorUserId });
            const res = await fetch(
              `${API_BASE}/api/v1/Dependent/${dep.id}/admin-decision`,
              { method: "PUT", headers, body }
            );
            if (!res.ok) {
              const fallback = await fetch(
                `${API_BASE}/api/v1/Dependent/${dep.id}/decision`,
                { method: "PUT", headers, body }
              );
              if (!fallback.ok) throw new Error(await readErr(fallback));
            }
            Alert.alert("Success", `${dep.name} has been approved.`);
            fetchAll();
          } catch (e: any) { Alert.alert("Error", e?.message); }
        },
      },
    ]);
  };

  const s = styles(colors, isDark);

  // Shared style props object passed down to avoid recreating on each render
  const sharedProps = { s, text: TEXT, muted: MUTED, border: BORDER, surface: SURFACE, primary: PRIMARY, inputBg: INPUT_BG, isDark };

  // ── Client-side filtered lists search the FULL cached dataset when a
  // search term is present (falling back to the current page's data when
  // the cache hasn't loaded yet or the search box is empty).
  const pendingSearchActive = !!(patSearch || docSearch || orgSearch);
  // De-duplicate by userId (falling back to username+fdhId) so cached search
  // results and current-page data can never produce duplicate keys downstream.
  const pendingSource: ApprovalItem[] = (() => {
    const raw = pendingSearchActive && allPendingLoaded.length > 0
      ? allPendingLoaded
      : [...patients, ...doctors, ...orgs];
    const seen = new Set<string>();
    const deduped: ApprovalItem[] = [];
    for (const item of raw) {
      const k = item.userId || `${item.username}-${item.fdhId}`;
      if (seen.has(k)) continue;
      seen.add(k);
      deduped.push(item);
    }
    return deduped;
  })();

  const filteredPatients = (patSearch ? pendingSource : patients).filter(d => {
    if (patSearch && !d.role.toLowerCase().includes("patient")) return false;
    const q = patSearch.toLowerCase();
    return (
      d.name.toLowerCase().includes(q) ||
      d.fdhId.toLowerCase().includes(q) ||
      d.email.toLowerCase().includes(q)
    );
  });
  const filteredDoctors = (docSearch ? pendingSource : doctors).filter(d => {
    if (docSearch && !d.role.toLowerCase().includes("doctor")) return false;
    const q = docSearch.toLowerCase();
    return (
      d.name.toLowerCase().includes(q) ||
      d.fdhId.toLowerCase().includes(q)
    );
  });
  const filteredOrgs = (orgSearch ? pendingSource : orgs).filter(d => {
    if (orgSearch) {
      const r = d.role.toLowerCase();
      if (r.includes("patient") || r.includes("doctor")) return false;
    }
    const q = orgSearch.toLowerCase();
    return (
      d.name.toLowerCase().includes(q) ||
      d.fdhId.toLowerCase().includes(q)
    );
  });

  const dependentsSource: DependentItem[] =
    depSearch && allDependentsLoaded.length > 0 ? allDependentsLoaded : dependents;

  const filteredDependents = dependentsSource.filter(
    d =>
      d.name.toLowerCase().includes(depSearch.toLowerCase()) ||
      d.patientName.toLowerCase().includes(depSearch.toLowerCase()) ||
      d.fdhId.toLowerCase().includes(depSearch.toLowerCase())
  );

  // Approved tab server-search handler — always fetches page 1 explicitly
  // (rather than relying on async state) so a search fired while on page 3+
  // never requests page 3 of the new filtered result set.
  const doAppSearch = () => {
    const term = appLocalSearch;
    setAppSearch(term);
    setAppPag(prev => ({ ...prev, page: 1 }));
    fetchApprovedUsers(1, appPag.pageSize, term).then(r => {
      setApprovedUsers(r.items);
      setAppPag(prev => ({ ...prev, total: r.total, page: 1 }));
    });
  };

  const handlePendPageSize = (ps: number) => {
    const next = { ...pendPag, pageSize: ps, page: 1 };
    setPendPag(next);
    fetchUnapprovedUsers(1, ps).then(r => {
      const p = r.items.filter(u => u.role.toLowerCase().includes("patient"));
      const d = r.items.filter(u => u.role.toLowerCase().includes("doctor"));
      const o = r.items.filter(u => !u.role.toLowerCase().includes("patient") && !u.role.toLowerCase().includes("doctor"));
      setPatients(p); setDoctors(d); setOrgs(o);
      setPendPag(prev => ({ ...prev, total: r.total }));
    });
  };

  const handlePendPage = (p: number) => {
    setPendPag(prev => ({ ...prev, page: p }));
    fetchUnapprovedUsers(p, pendPag.pageSize).then(r => {
      const pts = r.items.filter(u => u.role.toLowerCase().includes("patient"));
      const dcs = r.items.filter(u => u.role.toLowerCase().includes("doctor"));
      const ors = r.items.filter(u => !u.role.toLowerCase().includes("patient") && !u.role.toLowerCase().includes("doctor"));
      setPatients(pts); setDoctors(dcs); setOrgs(ors);
      setPendPag(prev => ({ ...prev, total: r.total }));
    });
  };

  const pendingCount = patients.length + doctors.length + orgs.length;

  const TABS: { key: TabType; label: string; count: number }[] = [
    { key: "pending",    label: "Pending",    count: pendingCount },
    { key: "dependents", label: "Dependents", count: depPag.total },
    { key: "approved",   label: "All Users",  count: appPag.total },
  ];

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[s.safeArea, { backgroundColor: BG }]}>

        {/* Header */}
        <View style={[s.header, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
          <TouchableOpacity
            style={[s.backBox, { backgroundColor: PRIMARY + "18" }]}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={18} color={PRIMARY} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[s.headerTitle, { color: TEXT }]}>My Approvals</Text>
            <Text style={[s.headerSub, { color: MUTED }]}>Review and approve pending requests</Text>
          </View>
        </View>

        {/* Tabs */}
        <View style={[s.tabRow, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
          {TABS.map(t => {
            const active = tab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[s.tabChip, active && { backgroundColor: PRIMARY }]}
                onPress={() => setTab(t.key)}
              >
                <Text style={[s.tabChipTxt, { color: active ? "#fff" : MUTED }]}>
                  {t.label}
                </Text>
                {t.count > 0 && (
                  <View style={[
                    s.tabBadge,
                    { backgroundColor: active ? "rgba(255,255,255,0.3)" : PRIMARY + "22" },
                  ]}>
                    <Text style={[s.tabBadgeTxt, { color: active ? "#fff" : PRIMARY }]}>
                      {t.count}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Body */}
        {loading ? (
          <View style={s.center}>
            <ActivityIndicator size="large" color={PRIMARY} />
            <Text style={[s.centerTxt, { color: MUTED }]}>Loading…</Text>
          </View>
        ) : error ? (
          <View style={s.center}>
            <Ionicons name="cloud-offline-outline" size={40} color="#EF4444" />
            <Text style={[s.centerTxt, { color: "#EF4444" }]}>{error}</Text>
            <TouchableOpacity
              style={[s.retryBtn, { backgroundColor: PRIMARY }]}
              onPress={() => fetchAll()}
            >
              <Text style={s.retryTxt}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

            {/* ── PENDING TAB ── */}
            {tab === "pending" && (
              <>
                <PerPageSelector pag={pendPag} onChange={handlePendPageSize} {...sharedProps} />

                {pendingSearchActive && pendingSearchLoading && (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 }}>
                    <ActivityIndicator size="small" color={PRIMARY} />
                    <Text style={{ fontSize: 11, color: MUTED }}>Searching all records…</Text>
                  </View>
                )}

                {/* Patients */}
                <SectionCard title="Patient Approvals" count={filteredPatients.length} accentColor={PRIMARY} {...sharedProps}>
                  <SearchBar
                    value={patSearch}
                    onChange={setPatSearch}
                    placeholder="Search by name, ID or email"
                    {...sharedProps}
                  />
                  {filteredPatients.length === 0
                    ? <EmptyRow {...sharedProps} />
                    : filteredPatients.map((item, i) => (
                      <ApprovalCard
                        key={`pat-${item.userId || item.username || "unknown"}-${i}`}
                        avatarText={getInitials(item.name)}
                        avatarColor={PALETTE[i % PALETTE.length]}
                        title={item.name}
                        subtitle={item.email}
                        fields={[
                          { label: "FDH ID",   value: item.fdhId },
                          { label: "Username", value: item.username },
                          { label: "Phone",    value: item.phone },
                          { label: "Joined",   value: formatDate(item.date) },
                        ]}
                        onAction={() => handleAccept(item, "Patient")}
                        actionIcon="checkmark"
                        actionColor="#16A34A"
                        {...sharedProps}
                      />
                    ))
                  }
                </SectionCard>

                {/* Doctors */}
                <SectionCard title="Doctor Approvals" count={filteredDoctors.length} accentColor="#7C3AED" {...sharedProps}>
                  <SearchBar
                    value={docSearch}
                    onChange={setDocSearch}
                    placeholder="Search by name or ID"
                    {...sharedProps}
                  />
                  {filteredDoctors.length === 0
                    ? <EmptyRow {...sharedProps} />
                    : filteredDoctors.map((item, i) => (
                      <ApprovalCard
                        key={`doc-${item.userId || item.username || "unknown"}-${i}`}
                        avatarText={getInitials(item.name)}
                        avatarColor={PALETTE[(i + 1) % PALETTE.length]}
                        title={item.name}
                        subtitle={item.email}
                        fields={[
                          { label: "FDH ID",   value: item.fdhId },
                          { label: "Username", value: item.username },
                          { label: "Phone",    value: item.phone },
                          { label: "Joined",   value: formatDate(item.date) },
                        ]}
                        onAction={() => handleAccept(item, "Doctor")}
                        actionIcon="checkmark"
                        actionColor="#16A34A"
                        {...sharedProps}
                      />
                    ))
                  }
                </SectionCard>

                {/* Orgs */}
                <SectionCard title="Organization / Other Approvals" count={filteredOrgs.length} accentColor="#EA580C" {...sharedProps}>
                  <SearchBar
                    value={orgSearch}
                    onChange={setOrgSearch}
                    placeholder="Search by name"
                    {...sharedProps}
                  />
                  {filteredOrgs.length === 0
                    ? <EmptyRow {...sharedProps} />
                    : filteredOrgs.map((item, i) => (
                      <ApprovalCard
                        key={`org-${item.userId || item.username || "unknown"}-${i}`}
                        avatarText={getInitials(item.name)}
                        avatarColor={PALETTE[(i + 2) % PALETTE.length]}
                        title={item.name}
                        subtitle={item.username}
                        fields={[
                          { label: "FDH ID", value: item.fdhId },
                          { label: "Role",   value: item.role },
                          { label: "Email",  value: item.email },
                          { label: "Joined", value: formatDate(item.date) },
                        ]}
                        onAction={() => handleAccept(item, item.role || "User")}
                        actionIcon="checkmark"
                        actionColor="#16A34A"
                        {...sharedProps}
                      />
                    ))
                  }
                </SectionCard>

                {!pendingSearchActive && (
                  <PagBar pag={pendPag} onPage={handlePendPage} {...sharedProps} />
                )}
              </>
            )}

            {/* ── DEPENDENTS TAB ── */}
            {tab === "dependents" && (
              <SectionCard title="Dependent Approvals" count={filteredDependents.length} accentColor="#D97706" {...sharedProps}>
                <SearchBar
                  value={depSearch}
                  onChange={setDepSearch}
                  placeholder="Search dependents"
                  {...sharedProps}
                />
                {depSearch && dependentsSearchLoading && (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10 }}>
                    <ActivityIndicator size="small" color={PRIMARY} />
                    <Text style={{ fontSize: 11, color: MUTED }}>Searching all records…</Text>
                  </View>
                )}
                <PerPageSelector
                  pag={depPag}
                  onChange={ps => {
                    setDepPag(prev => ({ ...prev, pageSize: ps, page: 1 }));
                    fetchDependents(1, ps).then(r => {
                      setDependents(r.items);
                      setDepPag(prev => ({ ...prev, total: r.total }));
                    });
                  }}
                  {...sharedProps}
                />
                {filteredDependents.length === 0
                  ? <EmptyRow {...sharedProps} />
                  : filteredDependents.map((dep, i) => (
                    <ApprovalCard
                      key={`dep-${dep.id}-${i}`}
                      avatarText={getInitials(dep.name)}
                      avatarColor={PALETTE[(i + 3) % PALETTE.length]}
                      title={dep.name}
                      subtitle={dep.fdhId}
                      fields={[
                        { label: "Relation", value: dep.relation },
                        { label: "Patient",  value: dep.patientName },
                        { label: "Date",     value: formatDate(dep.date) },
                      ]}
                      badge={<StatusBadge status={dep.status} s={s} />}
                      onAction={() => handleApproveDependent(dep)}
                      actionIcon="checkmark"
                      actionColor="#16A34A"
                      {...sharedProps}
                    />
                  ))
                }
                {!depSearch && (
                  <PagBar
                    pag={depPag}
                    onPage={p => {
                      setDepPag(prev => ({ ...prev, page: p }));
                      fetchDependents(p, depPag.pageSize).then(r => {
                        setDependents(r.items);
                        setDepPag(prev => ({ ...prev, total: r.total }));
                      });
                    }}
                    {...sharedProps}
                  />
                )}
              </SectionCard>
            )}

            {/* ── APPROVED TAB ── */}
            {tab === "approved" && (
              <SectionCard title="All Users" count={appPag.total} accentColor="#16A34A" {...sharedProps}>
                {/* Server-search bar with Go button */}
                <View style={[s.searchWrap, { backgroundColor: INPUT_BG, borderColor: BORDER }]}>
                  <Ionicons name="search-outline" size={14} color={MUTED} />
                  <TextInput
                    style={[s.searchInput, { color: TEXT }]}
                    placeholder="Search by name, FDH ID, role"
                    placeholderTextColor={MUTED}
                    value={appLocalSearch}
                    onChangeText={setAppLocalSearch}
                    onSubmitEditing={doAppSearch}
                    returnKeyType="search"
                  />
                  {appLocalSearch.length > 0 && (
                    <TouchableOpacity onPress={() => {
                      setAppLocalSearch("");
                      setAppSearch("");
                      setAppPag(prev => ({ ...prev, page: 1 }));
                      fetchApprovedUsers(1, appPag.pageSize, "").then(r => {
                        setApprovedUsers(r.items);
                        setAppPag(prev => ({ ...prev, total: r.total, page: 1 }));
                      });
                    }}>
                      <Ionicons name="close-circle" size={14} color={MUTED} />
                    </TouchableOpacity>
                  )}
                </View>

                <PerPageSelector
                  pag={appPag}
                  onChange={ps => {
                    setAppPag(prev => ({ ...prev, pageSize: ps, page: 1 }));
                    fetchApprovedUsers(1, ps, appSearch).then(r => {
                      setApprovedUsers(r.items);
                      setAppPag(prev => ({ ...prev, total: r.total }));
                    });
                  }}
                  {...sharedProps}
                />

                {approvedUsers.length === 0
                  ? <EmptyRow {...sharedProps} />
                  : approvedUsers.map((u, i) => (
                    <ApprovalCard
                      key={`appr-${u.userId || u.username || "unknown"}-${i}`}
                      avatarText={getInitials(u.name)}
                      avatarColor={PALETTE[(i + 4) % PALETTE.length]}
                      title={u.name}
                      subtitle={u.email}
                      fields={[
                        { label: "FDH ID",      value: u.fdhId },
                        { label: "Username",    value: u.username },
                        { label: "Role",        value: u.role },
                        { label: "Last Active", value: formatDate(u.date) },
                      ]}
                      badge={<StatusBadge status={u.status} s={s} />}
                      {...sharedProps}
                    />
                  ))
                }

                <PagBar
                  pag={appPag}
                  onPage={p => {
                    setAppPag(prev => ({ ...prev, page: p }));
                    fetchApprovedUsers(p, appPag.pageSize, appSearch).then(r => {
                      setApprovedUsers(r.items);
                      setAppPag(prev => ({ ...prev, total: r.total }));
                    });
                  }}
                  {...sharedProps}
                />
              </SectionCard>
            )}

          </ScrollView>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────
function styles(colors: any, isDark: boolean) {
  const PRIMARY = colors.primary ?? "#2563EB";
  const TEXT    = colors.text    ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED   = isDark ? "#64748B" : "#6B7280";
  const BORDER  = isDark ? "#273449" : "#E5E7EB";

  return StyleSheet.create({
    safeArea:    { flex: 1 },
    header:      { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1 },
    backBox:     { width: 34, height: 34, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    headerTitle: { fontSize: 15, fontWeight: "700" },
    headerSub:   { fontSize: 11, marginTop: 1 },
    tabRow:      { flexDirection: "row", gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1 },
    tabChip:     { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: isDark ? "#1E293B" : "#F1F5F9" },
    tabChipTxt:  { fontSize: 12, fontWeight: "600" },
    tabBadge:    { borderRadius: 10, paddingHorizontal: 6, paddingVertical: 1, minWidth: 20, alignItems: "center" },
    tabBadgeTxt: { fontSize: 10, fontWeight: "700" },
    scroll:      { padding: 12, paddingBottom: 40 },
    center:      { alignItems: "center", justifyContent: "center", gap: 8, padding: 40, minHeight: 300 },
    centerTxt:   { fontSize: 13 },
    retryBtn:    { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 8, marginTop: 4 },
    retryTxt:    { color: "#fff", fontWeight: "600", fontSize: 13 },
    sectionBlock:{ marginBottom: 20 },
    sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
    sectionTitle:{ fontSize: 15, fontWeight: "700" },
    countPill:   { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3 },
    countPillTxt:{ fontSize: 12, fontWeight: "700" },
    searchWrap:  { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1, borderRadius: 9, paddingHorizontal: 11, marginBottom: 10 },
    searchInput: { flex: 1, paddingVertical: 9, fontSize: 13, padding: 0 },
    searchBtn:   { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
    searchBtnTxt:{ color: "#fff", fontSize: 12, fontWeight: "700" },
    perPageRow:  { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 14 },
    perPageLabel:{ fontSize: 11, fontWeight: "600" },
    perPageBtn:  { borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
    perPageTxt:  { fontSize: 11, fontWeight: "600" },
    card:        { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 12 },
    cardHead:    { flexDirection: "row", alignItems: "center" },
    avatar:      { width: 44, height: 44, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    avatarTxt:   { fontSize: 15, fontWeight: "700" },
    cardHeadText:{ flex: 1, marginLeft: 12 },
    cardTitle:   { fontSize: 15, fontWeight: "700" },
    cardSubtitle:{ fontSize: 11, marginTop: 2 },
    actionBtn:   { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center", marginLeft: 8 },
    cardInfoRow: { flexDirection: "row", flexWrap: "wrap", borderTopWidth: 1, marginTop: 12, paddingTop: 12, gap: 12 },
    cardInfoCol: { minWidth: "44%", flexGrow: 1 },
    cardInfoLabel:{ fontSize: 10, fontWeight: "700", letterSpacing: 0.4, marginBottom: 3 },
    cardInfoValue:{ fontSize: 13, fontWeight: "600" },
    cardBadgeRow:{ flexDirection: "row", gap: 8, marginTop: 12 },
    badge:       { borderRadius: 5, paddingHorizontal: 8, paddingVertical: 4, alignSelf: "flex-start" },
    badgeTxt:    { fontSize: 11, fontWeight: "600" },
    emptyWrap:   { alignItems: "center", paddingVertical: 24, gap: 8, borderRadius: 14, borderWidth: 1, marginBottom: 12 },
    emptyTxt:    { fontSize: 13 },
    pagRow:      { flexDirection: "column", gap: 6, marginTop: 4 },
    pagInfo:     { fontSize: 11, textAlign: "center" },
    pagBtns:     { flexDirection: "row", justifyContent: "center", gap: 6 },
    pagBtn:      { borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5 },
    pagBtnTxt:   { fontSize: 11, fontWeight: "600" },
  });
}