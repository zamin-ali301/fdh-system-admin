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

// ── FIX: extractList/extractTotal were only checking a short, fixed list of
// key names (data.items, data.users, items, users, result…). When the
// unapproved-users-by-role response wraps its array under a different key
// (e.g. data.unapprovedUsers, data.records, data.pendingUsers), extractTotal
// still finds the count field fine — hence the header showing "336 records"
// — but extractList silently returns [] because none of the hardcoded names
// matched, so the table (and search, which reuses the same call) always came
// back empty. This now searches nested keys generically instead of a fixed
// list, the same approach already used on the other admin screens.
const extractList = (json: any): any[] => {
  if (Array.isArray(json?.data?.items))     return json.data.items;
  if (Array.isArray(json?.data?.users))     return json.data.users;
  if (Array.isArray(json?.data?.records))   return json.data.records;
  if (Array.isArray(json?.data?.data))      return json.data.data;
  if (Array.isArray(json?.data))            return json.data;
  if (Array.isArray(json?.items))           return json.items;
  if (Array.isArray(json?.users))           return json.users;
  if (Array.isArray(json?.records))         return json.records;
  if (Array.isArray(json?.result?.items))   return json.result.items;
  if (Array.isArray(json?.result))          return json.result;
  if (Array.isArray(json?.value))           return json.value;
  if (Array.isArray(json))                  return json;

  // Generic fallback: look one level into `data` for any array key
  // (covers names like unapprovedUsers, pendingUsers, dependentsList, etc.)
  if (json?.data && typeof json.data === "object") {
    for (const k of Object.keys(json.data)) {
      if (Array.isArray((json.data as any)[k]) && (json.data as any)[k].length > 0) return (json.data as any)[k];
    }
    for (const k of Object.keys(json.data)) {
      if (Array.isArray((json.data as any)[k])) return (json.data as any)[k];
    }
  }
  // Then the same at the top level, in case there's no `data` wrapper at all
  if (json && typeof json === "object") {
    for (const k of Object.keys(json)) {
      if (Array.isArray((json as any)[k]) && (json as any)[k].length > 0) return (json as any)[k];
    }
    for (const k of Object.keys(json)) {
      if (Array.isArray((json as any)[k])) return (json as any)[k];
    }
  }
  return [];
};

const extractTotal = (json: any, fallback = 0): number =>
  json?.data?.totalCount   ?? json?.data?.TotalCount   ??
  json?.data?.total        ?? json?.data?.Total        ??
  json?.data?.totalRecords ?? json?.data?.TotalRecords ??
  json?.totalCount         ?? json?.TotalCount         ??
  json?.total              ?? json?.Total              ??
  json?.totalRecords       ?? json?.TotalRecords       ??
  json?.result?.totalCount ?? json?.result?.TotalCount ??
  json?.count              ?? json?.Count              ??
  fallback;

// Normalizes any role-ish value (string, or object like {id,name}) into a
// lowercase, letters-only string so matching is resilient to shape/casing
// differences across API responses (e.g. "Patient", "PATIENT_USER", "Patient User").
const normalizeRole = (raw: any): string => {
  if (raw == null) return "";
  const str =
    typeof raw === "string" ? raw :
    typeof raw === "object" ? (raw.name ?? raw.roleName ?? raw.title ?? JSON.stringify(raw)) :
    String(raw);
  return str.toLowerCase().replace(/[^a-z]/g, "");
};

const roleIncludes = (role: string, keyword: string) => normalizeRole(role).includes(keyword);

const PAGE_SIZES = [10, 25, 50, 100];
const SEARCH_DEBOUNCE_MS = 350;

// ── Shared primitive components (defined OUTSIDE the screen component) ─────────
// Sub-components defined inside the render function are recreated on every
// render, causing TextInput to lose focus after each keystroke. Keeping them
// outside (accepting props) avoids that.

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
  loading?: boolean;
}
const SearchBar = React.memo(({
  value, onChange, placeholder, s, inputBg, border, muted, text, loading,
}: SearchBarProps) => (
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
  actionLabel?: string;
  s: any;
  text: string;
  muted: string;
  border: string;
  surface: string;
}
const ApprovalCard = React.memo(({
  avatarText, avatarColor, title, subtitle, fields, badge,
  onAction, actionIcon, actionColor, actionLabel, s, text, muted, border, surface,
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
      {onAction && actionLabel ? (
        <TouchableOpacity
          style={[s.actionBtnLabeled, { backgroundColor: actionColor ?? "#16A34A" }]}
          onPress={onAction}
        >
          <Ionicons name={actionIcon ?? "checkmark"} size={14} color="#fff" />
          <Text style={s.actionBtnLabeledTxt}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : onAction ? (
        <TouchableOpacity
          style={[s.actionBtn, { backgroundColor: actionColor ?? "#16A34A" }]}
          onPress={onAction}
        >
          <Ionicons name={actionIcon ?? "checkmark"} size={18} color="#fff" />
        </TouchableOpacity>
      ) : null}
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

  // ── Pending tab: server-driven search + pagination ──────────────────────
  const [patients,   setPatients]   = useState<ApprovalItem[]>([]);
  const [doctors,    setDoctors]    = useState<ApprovalItem[]>([]);
  const [orgs,       setOrgs]       = useState<ApprovalItem[]>([]);
  const [pendPag,    setPendPag]    = useState<PagState>({ page: 1, pageSize: 10, total: 0 });

  const [pendingSearch,           setPendingSearch]           = useState("");
  const [debouncedPendingSearch,  setDebouncedPendingSearch]  = useState("");
  const [pendingSearchLoading,    setPendingSearchLoading]    = useState(false);
  const pendingFetchSeq = useRef(0);

  const [dependents, setDependents] = useState<DependentItem[]>([]);
  const [depPag,     setDepPag]     = useState<PagState>({ page: 1, pageSize: 10, total: 0 });
  const [depSearch,          setDepSearch]          = useState("");
  const [debouncedDepSearch, setDebouncedDepSearch]  = useState("");
  const [depSearchLoading,   setDepSearchLoading]    = useState(false);
  const depFetchSeq = useRef(0);

  const [approvedUsers, setApprovedUsers] = useState<ApprovedUser[]>([]);
  const [appPag,        setAppPag]        = useState<PagState>({ page: 1, pageSize: 10, total: 0 });
  const [appSearch,          setAppSearch]          = useState("");
  const [debouncedAppSearch, setDebouncedAppSearch]  = useState("");
  const [appSearchLoading,   setAppSearchLoading]    = useState(false);
  const appFetchSeq = useRef(0);
  const allApprovedRef = useRef<ApprovedUser[]>([]);

  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState<string | null>(null);

  // ── My Approvals -> Pending Approvals ──────────────────────────────────
  // GET /api/v1/SystemAdmin/unapproved-users-by-role?PageNumber=&PageSize=&Search=
  const fetchUnapprovedUsers = async (
    page = 1,
    pageSize = 10,
    search = ""
  ): Promise<{ items: ApprovalItem[]; total: number }> => {
    const params = new URLSearchParams({
      PageNumber: String(page),
      PageSize: String(pageSize),
    });
    const term = search.trim();
    if (term) params.set("Search", term);

    const res = await fetch(
      `${API_BASE}/api/v1/SystemAdmin/unapproved-users-by-role?${params}`,
      { headers: await authHeaders() }
    );
    if (!res.ok) return { items: [], total: 0 };
    const json = await res.json().catch(() => null);
    const raw = extractList(json);
    const total = extractTotal(json, raw.length);

    if (__DEV__) {
      if (raw.length > 0) {
        console.log("[approvals] raw unapproved-user sample:", JSON.stringify(raw[0]));
      } else if (total > 0) {
        // This is exactly the "336 records but empty table" symptom — log the
        // full response shape so the real array key can be added above.
        console.log(
          "[approvals] unapproved-users-by-role: total =", total,
          "but extractList found 0 items. Response keys:", json ? Object.keys(json) : json,
          "data keys:", json?.data ? Object.keys(json.data) : null
        );
      }
    }

    const items: ApprovalItem[] = raw.map((u: any) => {
      const roleRaw = u.roleName ?? u.role ?? u.userRole ?? u.roleTitle ?? u.userRoleName ?? "—";
      const roleStr = typeof roleRaw === "object" ? (roleRaw?.name ?? roleRaw?.roleName ?? "—") : roleRaw;
      return {
        userId:   String(u.userId   ?? u.id   ?? ""),
        username: u.userName ?? u.username ?? u.fdhId ?? "",
        name: u.fullName
                ?? (u.firstName ? `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() : null)
                ?? u.name ?? "—",
        fdhId:  u.fdhId    ?? u.userName ?? u.userId ?? "—",
        role:   roleStr,
        date:   u.lastActivityDate ?? u.lastLoginDate ?? u.createdAt ?? u.submittedDate ?? u.joinDate ?? "—",
        email:  u.email    ?? "—",
        phone:  u.phoneNumber ?? u.phone ?? "—",
      };
    });
    return { items, total: total || items.length };
  };

  // ── My Approvals -> Approve Dependents ─────────────────────────────────
  // GET /api/v1/Dependent/pending?page=&pageSize=&searchFdhId=
  const fetchDependents = async (
    page = 1,
    pageSize = 10,
    search = ""
  ): Promise<{ items: DependentItem[]; total: number }> => {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      sortOrder: "desc",
    });
    const term = search.trim();
    if (term) params.set("searchFdhId", term);

    const res = await fetch(
      `${API_BASE}/api/v1/Dependent/pending?${params}`,
      { headers: await authHeaders() }
    );
    if (!res.ok) return { items: [], total: 0 };
    const json = await res.json().catch(() => null);
    const raw = extractList(json);
    const total = extractTotal(json, raw.length);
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

  const mapApprovedUser = (u: any): ApprovedUser => {
    const status =
      u.isPermanentlyBlocked ? "Blocked"  :
      u.isLockedOut          ? "Locked"   :
      u.isDeleted            ? "Deleted"  :
      u.isEnabled === false  ? "Disabled" :
      u.isApproved === false ? "Pending"  :
      "Active";
    const roleRaw = u.roleName ?? u.role ?? u.userRole ?? "—";
    const roleStr = typeof roleRaw === "object" ? (roleRaw?.name ?? roleRaw?.roleName ?? "—") : roleRaw;
    return {
      userId:      String(u.userId ?? u.id ?? ""),
      username:    u.userName ?? u.username ?? "",
      name: u.fullName
              ?? (u.firstName ? `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() : null)
              ?? u.name ?? "—",
      fdhId:       u.fdhId ?? u.userName ?? "—",
      role:        roleStr,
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
  // FIX: the previous version guessed at server-side search field names
  // (username / userName / search+searchTerm) by trying each body shape and
  // trusting whichever call returned res.ok with items.length > 0. The bug:
  // the backend silently ignores unrecognized fields and just returns the
  // full, UNFILTERED page — so the "search" would frequently succeed but
  // show every user instead of matching ones. On top of that, the no-term
  // branch was overwriting the client-side cache (`allApprovedRef.current`)
  // with only the current page's ~10 items on every load, so by the time a
  // search ran, the "cache is empty, fetch everything" fallback never
  // triggered (the cache wasn't empty, just incomplete) and filtering
  // happened over a handful of rows instead of the full user list.
  //
  // Fix: never trust server-side "search" from this endpoint. Fetch the
  // full user list once (paginated in the background, cached in
  // allApprovedRef), and always filter client-side against that complete
  // list — this is deterministic and doesn't depend on unverifiable API
  // field names.
  const fetchAllApprovedUsersFlat = async (): Promise<ApprovedUser[]> => {
    const headers = await authHeaders();
    const FETCH_PAGE_SIZE = 200;
    const MAX_PAGES = 50; // safety cap (10,000 users)
    let all: ApprovedUser[] = [];
    let page = 1;

    while (page <= MAX_PAGES) {
      const res = await fetch(`${API_BASE}/api/v1/SystemAdmin/GetAllUsers`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          applicationId: 1,
          roleId: null,
          search: null,
          pageNumber: page,
          pageSize: FETCH_PAGE_SIZE,
        }),
      });
      if (!res.ok) break;
      const json = await res.json().catch(() => null);
      const raw = extractList(json);
      if (raw.length === 0) break;
      all = all.concat(raw.map(mapApprovedUser));
      const total = extractTotal(json, all.length);
      if (all.length >= total || raw.length < FETCH_PAGE_SIZE) break;
      page++;
    }
    return all;
  };

  const fetchApprovedUsers = async (page = 1, pageSize = 10, search = ""): Promise<{ items: ApprovedUser[]; total: number }> => {
    const term = search.trim();

    if (!term) {
      const headers = await authHeaders();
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
      const total = extractTotal(json, raw.length);
      const items = raw.map(mapApprovedUser);
      return { items, total: total || items.length };
    }

    // Search: always filter client-side against the fully-fetched cache.
    if (allApprovedRef.current.length === 0) {
      allApprovedRef.current = await fetchAllApprovedUsersFlat();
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

  // Splits a batch of unapproved-user items into patients/doctors/orgs using
  // the tolerant roleIncludes() matcher, and applies the results to state.
  const applyPendingSplit = (items: ApprovalItem[], total: number, resetPage?: number) => {
    const p = items.filter(u => roleIncludes(u.role, "patient"));
    const d = items.filter(u => roleIncludes(u.role, "doctor") || roleIncludes(u.role, "physician"));
    const o = items.filter(
      u => !roleIncludes(u.role, "patient") &&
           !roleIncludes(u.role, "doctor") &&
           !roleIncludes(u.role, "physician")
    );
    setPatients(p); setDoctors(d); setOrgs(o);
    setPendPag(prev => ({ ...prev, total, ...(resetPage ? { page: resetPage } : {}) }));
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
        fetchUnapprovedUsers(pPag.page, pPag.pageSize, ""),
        fetchDependents(dPag.page, dPag.pageSize, ""),
        fetchApprovedUsers(aPag.page, aPag.pageSize, aSearch),
      ]);

      applyPendingSplit(pendResult.items, pendResult.total);
      setDependents(depResult.items);
      setDepPag(prev => ({ ...prev, total: depResult.total }));
      setApprovedUsers(appResult.items);
      setAppPag(prev => ({ ...prev, total: appResult.total }));

      // Reset search state on a fresh full load
      setPendingSearch(""); setDebouncedPendingSearch("");
      setDepSearch(""); setDebouncedDepSearch("");
    } catch (e: any) {
      setError(e?.message ?? "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, []);

  // ── Debounce: Pending tab search ────────────────────────────────────────
  useEffect(() => {
    const t = setTimeout(() => setDebouncedPendingSearch(pendingSearch), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [pendingSearch]);

  useEffect(() => {
    const mySeq = ++pendingFetchSeq.current;
    setPendingSearchLoading(true);
    fetchUnapprovedUsers(1, pendPag.pageSize, debouncedPendingSearch)
      .then(r => {
        if (mySeq !== pendingFetchSeq.current) return; // stale response, ignore
        applyPendingSplit(r.items, r.total, 1);
      })
      .finally(() => {
        if (mySeq === pendingFetchSeq.current) setPendingSearchLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedPendingSearch]);

  // ── Debounce: Dependents tab search ─────────────────────────────────────
  useEffect(() => {
    const t = setTimeout(() => setDebouncedDepSearch(depSearch), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [depSearch]);

  useEffect(() => {
    const mySeq = ++depFetchSeq.current;
    setDepSearchLoading(true);
    fetchDependents(1, depPag.pageSize, debouncedDepSearch)
      .then(r => {
        if (mySeq !== depFetchSeq.current) return;
        setDependents(r.items);
        setDepPag(prev => ({ ...prev, total: r.total, page: 1 }));
      })
      .finally(() => {
        if (mySeq === depFetchSeq.current) setDepSearchLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedDepSearch]);

  // ── Debounce: Approved/All Users tab search ─────────────────────────────
  useEffect(() => {
    const t = setTimeout(() => setDebouncedAppSearch(appSearch), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [appSearch]);

  useEffect(() => {
    const mySeq = ++appFetchSeq.current;
    setAppSearchLoading(true);
    fetchApprovedUsers(1, appPag.pageSize, debouncedAppSearch)
      .then(r => {
        if (mySeq !== appFetchSeq.current) return;
        setApprovedUsers(r.items);
        setAppPag(prev => ({ ...prev, total: r.total, page: 1 }));
      })
      .finally(() => {
        if (mySeq === appFetchSeq.current) setAppSearchLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedAppSearch]);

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
            fetchUnapprovedUsers(pendPag.page, pendPag.pageSize, debouncedPendingSearch).then(r => {
              applyPendingSplit(r.items, r.total);
            });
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
            fetchDependents(depPag.page, depPag.pageSize, debouncedDepSearch).then(r => {
              setDependents(r.items);
              setDepPag(prev => ({ ...prev, total: r.total }));
            });
          } catch (e: any) { Alert.alert("Error", e?.message); }
        },
      },
    ]);
  };

  const s = styles(colors, isDark);

  const sharedProps = { s, text: TEXT, muted: MUTED, border: BORDER, surface: SURFACE, primary: PRIMARY, inputBg: INPUT_BG, isDark };

  const filteredPatients = patients;
  const filteredDoctors  = doctors;
  const filteredOrgs     = orgs;
  const filteredDependents = dependents;

  const handlePendPageSize = (ps: number) => {
    setPendPag(prev => ({ ...prev, pageSize: ps, page: 1 }));
    fetchUnapprovedUsers(1, ps, debouncedPendingSearch).then(r => {
      applyPendingSplit(r.items, r.total, 1);
    });
  };

  const handlePendPage = (p: number) => {
    setPendPag(prev => ({ ...prev, page: p }));
    fetchUnapprovedUsers(p, pendPag.pageSize, debouncedPendingSearch).then(r => {
      applyPendingSplit(r.items, r.total);
    });
  };

  const pendingCount = pendPag.total;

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
                <SearchBar
                  value={pendingSearch}
                  onChange={setPendingSearch}
                  placeholder="Search by name, FDH ID, username or email"
                  loading={pendingSearchLoading}
                  {...sharedProps}
                />
                <PerPageSelector pag={pendPag} onChange={handlePendPageSize} {...sharedProps} />

                {/* Patients */}
                <SectionCard title="Patient Approvals" count={filteredPatients.length} accentColor={PRIMARY} {...sharedProps}>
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
                        actionColor="#16A34A"
                        actionLabel="Accept"
                        {...sharedProps}
                      />
                    ))
                  }
                </SectionCard>

                {/* Doctors */}
                <SectionCard title="Doctor Approvals" count={filteredDoctors.length} accentColor="#7C3AED" {...sharedProps}>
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

                <PagBar pag={pendPag} onPage={handlePendPage} {...sharedProps} />
              </>
            )}

            {/* ── DEPENDENTS TAB ── */}
            {tab === "dependents" && (
              <SectionCard title="Dependent Approvals" count={filteredDependents.length} accentColor="#D97706" {...sharedProps}>
                <SearchBar
                  value={depSearch}
                  onChange={setDepSearch}
                  placeholder="Search dependents by FDH ID"
                  loading={depSearchLoading}
                  {...sharedProps}
                />
                <PerPageSelector
                  pag={depPag}
                  onChange={ps => {
                    setDepPag(prev => ({ ...prev, pageSize: ps, page: 1 }));
                    fetchDependents(1, ps, debouncedDepSearch).then(r => {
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
                <PagBar
                  pag={depPag}
                  onPage={p => {
                    setDepPag(prev => ({ ...prev, page: p }));
                    fetchDependents(p, depPag.pageSize, debouncedDepSearch).then(r => {
                      setDependents(r.items);
                      setDepPag(prev => ({ ...prev, total: r.total }));
                    });
                  }}
                  {...sharedProps}
                />
              </SectionCard>
            )}

            {/* ── APPROVED TAB ── */}
            {tab === "approved" && (
              <SectionCard title="All Users" count={appPag.total} accentColor="#16A34A" {...sharedProps}>
                <SearchBar
                  value={appSearch}
                  onChange={setAppSearch}
                  placeholder="Search by name, FDH ID, role"
                  loading={appSearchLoading}
                  {...sharedProps}
                />

                <PerPageSelector
                  pag={appPag}
                  onChange={ps => {
                    setAppPag(prev => ({ ...prev, pageSize: ps, page: 1 }));
                    fetchApprovedUsers(1, ps, debouncedAppSearch).then(r => {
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
                    fetchApprovedUsers(p, appPag.pageSize, debouncedAppSearch).then(r => {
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
    searchInput: { flex: 1, paddingVertical: 9, fontSize: 13 },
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
    actionBtnLabeled: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, height: 38, borderRadius: 10, marginLeft: 8 },
    actionBtnLabeledTxt: { color: "#fff", fontSize: 13, fontWeight: "700" },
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