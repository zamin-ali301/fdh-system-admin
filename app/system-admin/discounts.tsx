// app/system-admin/discounts.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "react-native-vector-icons/Ionicons";
import { useLang } from "../../context/LangContext";
import type { RootStackParamList } from "../../navigation/types";

const API_BASE = "http://68.178.167.169/fdh";
const { width: SCREEN_W } = Dimensions.get("window");

// ── Types aligned with OpenAPI spec ───────────────────────────────────────────

/** GET /api/v1/discount-rules/general  →  active general rule */
interface GeneralRule {
  fdhPercentage:     number; // spec: fdhPercentage
  partnerPercentage: number; // spec: partnerPercentage
  effectiveFrom:     string;
  notes:             string | null;
}

/**
 * GET /api/v1/discount-rules/corporate?page&pageSize
 * Each item: corporate + its currently-active rule (or null = General rule applies)
 * Spec fields: corporateOrgFhirId, companyName, fdhPercentage, partnerPercentage, hasCustomRule
 */
interface CorporateAllocation {
  corporateOrgFhirId: number;
  companyName:        string;
  fdhPercentage:      number | null;   // null → falls back to General rule
  partnerPercentage:  number | null;
  hasCustomRule:      boolean;
  effectiveFrom:      string | null;
}

/**
 * GET /api/v1/discount-rules/users?username=&page&pageSize
 * Each item: user + their active user-specific rule
 * Spec fields: patientUserId, userName, fdhId / fdhPercentage / partnerPercentage
 */
interface PartnerAllocation {
  patientUserId:     string;
  userName:          string;
  fdhId:             string;
  displayName:       string;
  fdhPercentage:     number;
  partnerPercentage: number;
  effectiveFrom:     string;
  notes:             string | null;
}

/** Revision history item from GET /api/v1/discount-rules/general/revisions */
interface GeneralRevision {
  id:                string;
  fdhPercentage:     number;
  partnerPercentage: number;
  effectiveFrom:     string;
  notes:             string | null;
  isCurrent:         boolean;
}

// ── Auth helpers ───────────────────────────────────────────────────────────────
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
const readErr = async (res: Response): Promise<string> => {
  try {
    const text = await res.text();
    try {
      const j = JSON.parse(text);
      if (j?.errors && typeof j.errors === "object")
        return Object.values(j.errors).flat().join(", ");
      return j?.message ?? j?.Message ?? j?.error ?? j?.title ?? JSON.stringify(j);
    } catch { return text || `HTTP ${res.status}`; }
  } catch { return `HTTP ${res.status}`; }
};

/** Safely pick a list out of various API response shapes */
const extractList = (json: any): any[] => {
  if (Array.isArray(json?.data?.items)) return json.data.items;
  if (Array.isArray(json?.data))        return json.data;
  if (Array.isArray(json?.items))       return json.items;
  if (Array.isArray(json))              return json;
  return [];
};

const fmt = (n: number | null | undefined) =>
  n == null ? "—" : `${Number(n).toFixed(1)}%`;

const fmtDate = (d: string | null | undefined) => {
  if (!d) return "—";
  try { return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
  catch { return d; }
};

// Converts an mm/dd/yyyy (or m/d/yyyy) user-entered string, or a blank
// string, into a valid ISO 8601 date string. Sending the raw "mm/dd/yyyy"
// placeholder-format text (or an empty string coerced by `formDate ||
// new Date().toISOString()`) as `effectiveFrom` was being rejected by the
// backend — this was the root cause of "Add New Entry" failing.
const toIsoDate = (input: string): string => {
  const trimmed = input.trim();
  if (!trimmed) return new Date().toISOString();

  const parts = trimmed.split("/");
  if (parts.length === 3) {
    const mm = parseInt(parts[0], 10);
    const dd = parseInt(parts[1], 10);
    const yyyy = parseInt(parts[2], 10);
    if (!isNaN(mm) && !isNaN(dd) && !isNaN(yyyy)) {
      const d = new Date(yyyy, mm - 1, dd);
      if (!isNaN(d.getTime())) return d.toISOString();
    }
  }

  // Fallback: try parsing directly (handles already-ISO input)
  const direct = new Date(trimmed);
  if (!isNaN(direct.getTime())) return direct.toISOString();

  // Last resort: today, so save never silently fails purely on date parsing
  return new Date().toISOString();
};

// Returns true if a non-empty date string can't be parsed at all, so the
// caller can stop and tell the user instead of quietly defaulting to today.
const isUnparseableDate = (input: string): boolean => {
  const trimmed = input.trim();
  if (!trimmed) return false; // blank is allowed — defaults to now
  const parts = trimmed.split("/");
  if (parts.length === 3) {
    const mm = parseInt(parts[0], 10);
    const dd = parseInt(parts[1], 10);
    const yyyy = parseInt(parts[2], 10);
    if (!isNaN(mm) && !isNaN(dd) && !isNaN(yyyy)) {
      const d = new Date(yyyy, mm - 1, dd);
      if (!isNaN(d.getTime())) return false;
    }
  }
  const direct = new Date(trimmed);
  return isNaN(direct.getTime());
};

// ─── TAB DEFINITIONS ──────────────────────────────────────────────────────────
const TABS = ["General Rule", "Corporate", "Partners"];

export default function DiscountsScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";
  const s      = styles(colors, isDark);

  // ── Tab ──
  const [activeTab, setActiveTab] = useState(0);
  const scrollRef  = useRef<ScrollView>(null);

  const goToTab = (idx: number) => {
    setActiveTab(idx);
    scrollRef.current?.scrollTo({ x: idx * SCREEN_W, animated: true });
  };

  // ── General Rule state ──
  const [generalRule,   setGeneralRule]   = useState<GeneralRule | null>(null);
  const [revisions,     setRevisions]     = useState<GeneralRevision[]>([]);
  const [grLoading,     setGrLoading]     = useState(true);
  const [grError,       setGrError]       = useState<string | null>(null);

  // ── Corporate state ──
  const [allCorporate,  setAllCorporate]  = useState<CorporateAllocation[]>([]);
  const [corporate,     setCorporate]     = useState<CorporateAllocation[]>([]);
  const [corpLoading,   setCorpLoading]   = useState(true);
  const [corpError,     setCorpError]     = useState<string | null>(null);
  const [corpSearch,    setCorpSearch]    = useState("");
  const [corpPage,      setCorpPage]      = useState(1);
  const [corpTotal,     setCorpTotal]     = useState(0);

  // ── Partners state ──
  const [allPartners,   setAllPartners]   = useState<PartnerAllocation[]>([]);
  const [partners,      setPartners]      = useState<PartnerAllocation[]>([]);
  const [partLoading,   setPartLoading]   = useState(true);
  const [partError,     setPartError]     = useState<string | null>(null);
  const [partSearch,    setPartSearch]    = useState("");
  const [partPage,      setPartPage]      = useState(1);
  const [partTotal,     setPartTotal]     = useState(0);

  // ── Selected corporate for rule editing ──
  const [selectedCorp,  setSelectedCorp]  = useState<CorporateAllocation | null>(null);

  // ── Corporate per-item revisions (fetched on demand) ──
  const [corpRevisions,     setCorpRevisions]     = useState<GeneralRevision[]>([]);
  const [corpRevLoading,    setCorpRevLoading]    = useState(false);
  const [corpRevError,      setCorpRevError]      = useState<string | null>(null);

  // ── Revisions modal state (shared: general + corporate) ──
  const [revModalOpen, setRevModalOpen] = useState(false);
  const [revModalType, setRevModalType] = useState<"general" | "corporate">("general");

  // ── Edit/Add form modal state ──
  const [modalOpen,    setModalOpen]    = useState(false);
  const [modalType,    setModalType]    = useState<"general" | "corporate" | "partner">("general");
  const [modalLoading, setModalLoading] = useState(false);
  const [formFdh,      setFormFdh]      = useState("");
  const [formPartner,  setFormPartner]  = useState("");
  const [formDate,     setFormDate]     = useState("");
  const [formNotes,    setFormNotes]    = useState("");
  const [formUser,     setFormUser]     = useState(""); // userId for partner rule
  const [userSearch,   setUserSearch]   = useState(""); // search input to resolve userId

  // ══════════════════════════════════════════════════════════════════════════════
  // ── API: GET /api/v1/discount-rules/general
  // ══════════════════════════════════════════════════════════════════════════════
  const fetchGeneralRule = useCallback(async () => {
    setGrLoading(true); setGrError(null);
    try {
      const [activeRes, histRes] = await Promise.all([
        fetch(`${API_BASE}/api/v1/discount-rules/general`, { headers: await authHeaders() }),
        fetch(`${API_BASE}/api/v1/discount-rules/general/revisions`, { headers: await authHeaders() }),
      ]);

      const activeJson = await activeRes.json().catch(() => null);
      if (!activeRes.ok) throw new Error(activeJson?.message ?? `HTTP ${activeRes.status}`);

      setGeneralRule({
        fdhPercentage:     activeJson?.fdhPercentage     ?? activeJson?.fdhAllocation   ?? 0,
        partnerPercentage: activeJson?.partnerPercentage ?? activeJson?.endUserDiscount  ?? 0,
        effectiveFrom:     activeJson?.effectiveFrom     ?? "",
        notes:             activeJson?.notes             ?? null,
      });

      const histJson = await histRes.json().catch(() => null);
      const rawRevs  = extractList(histJson);
      setRevisions(rawRevs.map((r: any) => ({
        id:                String(r.id ?? r.revisionId ?? Math.random()),
        fdhPercentage:     r.fdhPercentage     ?? r.fdhAllocation   ?? 0,
        partnerPercentage: r.partnerPercentage ?? r.endUserDiscount  ?? 0,
        effectiveFrom:     r.effectiveFrom     ?? "",
        notes:             r.notes             ?? null,
        isCurrent:         r.isCurrent         ?? false,
      })));
    } catch (e: any) {
      setGrError(e?.message ?? "Could not load general rule");
    } finally {
      setGrLoading(false);
    }
  }, []);

  // ══════════════════════════════════════════════════════════════════════════════
  // ── API: GET /api/v1/discount-rules/corporate
  // ══════════════════════════════════════════════════════════════════════════════
  const fetchCorporate = useCallback(async (page = 1, search = "") => {
    setCorpLoading(true); setCorpError(null);
    try {
      const params = new URLSearchParams({
        page:     String(page),
        pageSize: "25",
        ...(search ? { search } : {}),
      });
      const res  = await fetch(
        `${API_BASE}/api/v1/discount-rules/corporate?${params}`,
        { headers: await authHeaders() }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.message ?? `HTTP ${res.status}`);

      const raw   = extractList(json);
      const total = json?.totalCount ?? json?.total ?? json?.count ?? raw.length;
      setCorpTotal(total);
      setCorpPage(page);

      const mapped: CorporateAllocation[] = raw.map((c: any) => ({
        corporateOrgFhirId: c.corporateOrgFhirId ?? c.organizationFhirId ?? c.fhirId ?? 0,
        companyName:        c.companyName ?? c.corporateName ?? c.name ?? "—",
        fdhPercentage:      c.fdhPercentage     ?? c.fdhAllocation   ?? null,
        partnerPercentage:  c.partnerPercentage ?? c.partnerDiscount  ?? null,
        hasCustomRule:      c.hasCustomRule      ?? (c.fdhPercentage != null),
        effectiveFrom:      c.effectiveFrom      ?? null,
      }));

      if (page === 1) setAllCorporate(mapped);
      else setAllCorporate((prev) => [...prev, ...mapped]);
    } catch (e: any) {
      setCorpError(e?.message ?? "Could not load corporate allocations");
    } finally {
      setCorpLoading(false);
    }
  }, []);

  // ══════════════════════════════════════════════════════════════════════════════
  // ── API: GET /api/v1/discount-rules/corporate/{id}/revisions
  // ══════════════════════════════════════════════════════════════════════════════
  const fetchCorpRevisions = useCallback(async (corporateOrgFhirId: number) => {
    setCorpRevLoading(true); setCorpRevError(null);
    try {
      const res  = await fetch(
        `${API_BASE}/api/v1/discount-rules/corporate/${corporateOrgFhirId}/revisions`,
        { headers: await authHeaders() }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.message ?? `HTTP ${res.status}`);

      const raw = extractList(json);
      setCorpRevisions(raw.map((r: any) => ({
        id:                String(r.id ?? r.revisionId ?? Math.random()),
        fdhPercentage:     r.fdhPercentage     ?? r.fdhAllocation   ?? 0,
        partnerPercentage: r.partnerPercentage ?? r.endUserDiscount  ?? 0,
        effectiveFrom:     r.effectiveFrom     ?? "",
        notes:             r.notes             ?? null,
        isCurrent:         r.isCurrent         ?? false,
      })));
    } catch (e: any) {
      setCorpRevError(e?.message ?? "Could not load revision history");
      setCorpRevisions([]);
    } finally {
      setCorpRevLoading(false);
    }
  }, []);

  // ══════════════════════════════════════════════════════════════════════════════
  // ── API: GET /api/v1/discount-rules/users
  // ══════════════════════════════════════════════════════════════════════════════
  const fetchPartners = useCallback(async (page = 1, username = "") => {
    setPartLoading(true); setPartError(null);
    try {
      const params = new URLSearchParams({
        page:     String(page),
        pageSize: "25",
        ...(username ? { username } : {}),
      });
      const res  = await fetch(
        `${API_BASE}/api/v1/discount-rules/users?${params}`,
        { headers: await authHeaders() }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.message ?? `HTTP ${res.status}`);

      const raw   = extractList(json);
      const total = json?.totalCount ?? json?.total ?? json?.count ?? raw.length;
      setPartTotal(total);
      setPartPage(page);

      const mapped: PartnerAllocation[] = raw.map((p: any) => ({
        patientUserId:     String(p.patientUserId ?? p.userId ?? ""),
        userName:          p.userName ?? p.fdhId ?? "—",
        fdhId:             p.fdhId    ?? p.userName ?? "—",
        displayName:       p.fullName ?? p.name ?? p.userName ?? "—",
        fdhPercentage:     p.fdhPercentage     ?? p.fdhAllocation   ?? 0,
        partnerPercentage: p.partnerPercentage ?? p.partnerDiscount  ?? 0,
        effectiveFrom:     p.effectiveFrom     ?? "",
        notes:             p.notes             ?? null,
      }));

      if (page === 1) setAllPartners(mapped);
      else setAllPartners((prev) => [...prev, ...mapped]);
    } catch (e: any) {
      setPartError(e?.message ?? "Could not load partner allocations");
    } finally {
      setPartLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGeneralRule();
    fetchCorporate(1);
    fetchPartners(1);
  }, []);

  // Client-side filtering
  useEffect(() => {
    const q = corpSearch.toLowerCase();
    setCorporate(
      q ? allCorporate.filter((c) => c.companyName.toLowerCase().includes(q)) : allCorporate
    );
  }, [allCorporate, corpSearch]);

  useEffect(() => {
    const q = partSearch.toLowerCase();
    setPartners(
      q
        ? allPartners.filter(
            (p) =>
              p.userName.toLowerCase().includes(q) ||
              p.displayName.toLowerCase().includes(q) ||
              p.fdhId.toLowerCase().includes(q)
          )
        : allPartners
    );
  }, [allPartners, partSearch]);

  // ══════════════════════════════════════════════════════════════════════════════
  // ── API: POST /api/v1/discount-rules/general
  // ══════════════════════════════════════════════════════════════════════════════
  const saveGeneralRule = async () => {
    const fdh     = Number(formFdh);
    const partner = Number(formPartner);
    if (isNaN(fdh) || isNaN(partner) || fdh < 0 || fdh > 100 || partner < 0 || partner > 100) {
      Alert.alert("Validation", "Percentages must be numbers between 0 and 100.");
      return;
    }
    if (isUnparseableDate(formDate)) {
      Alert.alert("Validation", "Please enter a valid date in mm/dd/yyyy format.");
      return;
    }
    try {
      setModalLoading(true);
      const body = {
        fdhPercentage:     fdh,
        partnerPercentage: partner,
        effectiveFrom:     toIsoDate(formDate),
        notes:             formNotes || null,
      };
      const res = await fetch(`${API_BASE}/api/v1/discount-rules/general`, {
        method:  "POST",
        headers: await authHeaders(),
        body:    JSON.stringify(body),
      });
      if (!res.ok) throw new Error(await readErr(res));
      setModalOpen(false);
      fetchGeneralRule();
      // Return to revisions list to show the new entry
      setRevModalType("general");
      setRevModalOpen(true);
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Save failed");
    } finally {
      setModalLoading(false);
    }
  };

  // ══════════════════════════════════════════════════════════════════════════════
  // ── API: POST /api/v1/discount-rules/corporate/{corporateOrgFhirId}
  // ══════════════════════════════════════════════════════════════════════════════
  const saveCorporateRule = async () => {
    if (!selectedCorp) return;
    const fdh     = Number(formFdh);
    const partner = Number(formPartner);
    if (isNaN(fdh) || isNaN(partner) || fdh < 0 || fdh > 100 || partner < 0 || partner > 100) {
      Alert.alert("Validation", "Percentages must be numbers between 0 and 100.");
      return;
    }
    if (isUnparseableDate(formDate)) {
      Alert.alert("Validation", "Please enter a valid date in mm/dd/yyyy format.");
      return;
    }
    try {
      setModalLoading(true);
      const body = {
        fdhPercentage:     fdh,
        partnerPercentage: partner,
        effectiveFrom:     toIsoDate(formDate),
        notes:             formNotes || null,
      };
      const res = await fetch(
        `${API_BASE}/api/v1/discount-rules/corporate/${selectedCorp.corporateOrgFhirId}`,
        { method: "POST", headers: await authHeaders(), body: JSON.stringify(body) }
      );
      if (!res.ok) throw new Error(await readErr(res));
      setModalOpen(false);
      fetchCorporate(1, corpSearch);
      // Refresh + return to that corporate's revisions list
      fetchCorpRevisions(selectedCorp.corporateOrgFhirId);
      setRevModalType("corporate");
      setRevModalOpen(true);
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Save failed");
    } finally {
      setModalLoading(false);
    }
  };

  // ══════════════════════════════════════════════════════════════════════════════
  // ── API: POST /api/v1/discount-rules/user/{patientUserId}
  // ══════════════════════════════════════════════════════════════════════════════
  const resolveUserId = async (username: string): Promise<string> => {
    const res  = await fetch(
      `${API_BASE}/api/v1/Notification/Search-By-FDH-Id?username=${encodeURIComponent(username)}`,
      { headers: await authHeaders() }
    );
    const json = await res.json().catch(() => null);
    const uid  = json?.userId ?? json?.data?.userId ?? json?.id;
    if (!uid) throw new Error(`User "${username}" not found. Please enter a valid FDH ID or username.`);
    return String(uid);
  };

  const savePartnerAllocation = async () => {
    if (!userSearch.trim()) {
      Alert.alert("Validation", "Please enter a username or FDH ID.");
      return;
    }
    const fdh     = Number(formFdh);
    const partner = Number(formPartner);
    if (isNaN(fdh) || isNaN(partner) || fdh < 0 || fdh > 100 || partner < 0 || partner > 100) {
      Alert.alert("Validation", "Percentages must be numbers between 0 and 100.");
      return;
    }
    if (isUnparseableDate(formDate)) {
      Alert.alert("Validation", "Please enter a valid date in mm/dd/yyyy format.");
      return;
    }
    try {
      setModalLoading(true);
      const userId = await resolveUserId(userSearch.trim());
      const body = {
        fdhPercentage:     fdh,
        partnerPercentage: partner,
        effectiveFrom:     toIsoDate(formDate),
        notes:             formNotes || null,
      };
      const res = await fetch(
        `${API_BASE}/api/v1/discount-rules/user/${userId}`,
        { method: "POST", headers: await authHeaders(), body: JSON.stringify(body) }
      );
      if (!res.ok) throw new Error(await readErr(res));
      setModalOpen(false);
      fetchPartners(1, partSearch);
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Save failed");
    } finally {
      setModalLoading(false);
    }
  };

  const handleSave = () => {
    if (modalType === "general")    return saveGeneralRule();
    if (modalType === "corporate")  return saveCorporateRule();
    return savePartnerAllocation();
  };

  // ── Open Revisions modal (Step 1) ───────────────────────────────────────────
  const openGeneralRevisions = () => {
    setRevModalType("general");
    setRevModalOpen(true);
  };

  const openCorporateRevisions = (c: CorporateAllocation) => {
    setSelectedCorp(c);
    setRevModalType("corporate");
    setRevModalOpen(true);
    fetchCorpRevisions(c.corporateOrgFhirId);
  };

  // ── Open Add/Edit form modal (Step 2 — from inside Revisions modal) ────────
  const openGeneralModal = () => {
    setFormFdh(String(generalRule?.fdhPercentage     ?? 100));
    setFormPartner(String(generalRule?.partnerPercentage ?? 0));
    setFormDate("");
    setFormNotes(generalRule?.notes ?? "");
    setModalType("general");
    setRevModalOpen(false);
    setModalOpen(true);
  };

  const openCorporateModal = (c: CorporateAllocation) => {
    setSelectedCorp(c);
    setFormFdh(String(c.fdhPercentage     ?? generalRule?.fdhPercentage     ?? 100));
    setFormPartner(String(c.partnerPercentage ?? generalRule?.partnerPercentage ?? 0));
    setFormDate("");
    setFormNotes("");
    setModalType("corporate");
    setRevModalOpen(false);
    setModalOpen(true);
  };

  const openPartnerModal = () => {
    setUserSearch("");
    setFormFdh("");
    setFormPartner("");
    setFormDate("");
    setFormNotes("");
    setModalType("partner");
    setModalOpen(true);
  };

  // ── Shared UI pieces ───────────────────────────────────────────────────────
  const MUTED   = isDark ? "#64748B" : "#6B7280";
  const CARD    = isDark ? "#131C2E" : "#FFFFFF";
  const BORDER  = isDark ? "#1E293B" : "#E5E7EB";
  const INPUT   = isDark ? "#0F172A" : "#F8FAFC";
  const PRI     = colors.primary ?? "#2563EB";
  const TEXT    = colors.text    ?? (isDark ? "#F1F5F9" : "#111827");

  const SearchBar = ({
    value, onChange, placeholder,
  }: { value: string; onChange: (v: string) => void; placeholder: string }) => (
    <View style={s.searchBar}>
      <Ionicons name="search-outline" size={15} color={MUTED} />
      <TextInput
        style={s.searchInput}
        placeholder={placeholder}
        placeholderTextColor={MUTED}
        value={value}
        onChangeText={onChange}
      />
      {value.length > 0 && (
        <TouchableOpacity onPress={() => onChange("")}>
          <Ionicons name="close-circle" size={15} color={MUTED} />
        </TouchableOpacity>
      )}
    </View>
  );

  const ErrorCard = ({ msg, onRetry }: { msg: string; onRetry: () => void }) => (
    <View style={s.errorCard}>
      <View style={s.errorIconWrap}>
        <Ionicons name="wifi-outline" size={28} color="#EF4444" />
      </View>
      <Text style={s.errorTitle}>Failed to Load</Text>
      <Text style={s.errorMsg}>{msg}</Text>
      <TouchableOpacity style={[s.retryBtn, { backgroundColor: PRI }]} onPress={onRetry}>
        <Ionicons name="refresh-outline" size={14} color="#fff" />
        <Text style={s.retryBtnTxt}>Try Again</Text>
      </TouchableOpacity>
    </View>
  );

  const EmptyState = ({ icon, title, desc }: { icon: string; title: string; desc: string }) => (
    <View style={s.emptyWrap}>
      <View style={[s.emptyIcon, { backgroundColor: isDark ? "#1E293B" : "#F8FAFC" }]}>
        <Ionicons name={icon as any} size={28} color={isDark ? "#334155" : "#CBD5E1"} />
      </View>
      <Text style={s.emptyTitle}>{title}</Text>
      <Text style={s.emptyDesc}>{desc}</Text>
    </View>
  );

  // ── Load-more helpers ──────────────────────────────────────────────────────
  const corpHasMore  = allCorporate.length < corpTotal;
  const partHasMore  = allPartners.length < partTotal;

  // Which revision list + loading/error state is active in the Revisions modal
  const activeRevisions  = revModalType === "general" ? revisions     : corpRevisions;
  const activeRevLoading = revModalType === "general" ? grLoading     : corpRevLoading;
  const activeRevError   = revModalType === "general" ? grError       : corpRevError;
  const activeRevTitle   = revModalType === "general"
    ? "Revisions: General Rule"
    : `Revisions: ${selectedCorp?.companyName ?? "Corporate"}`;

  // ─── RENDER ────────────────────────────────────────────────────────────────
  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safe}>

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <View style={s.header}>
          <TouchableOpacity style={s.backBox} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={18} color={PRI} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.titleTxt}>Discounts</Text>
            <Text style={s.subtitleTxt}>Transparency in financial distribution</Text>
          </View>
        </View>

        {/* ── Tab Bar ────────────────────────────────────────────────────── */}
        <View style={[s.tabBar, { backgroundColor: CARD, borderBottomColor: BORDER }]}>
          {TABS.map((tab, idx) => (
            <TouchableOpacity
              key={tab}
              style={[s.tabItem, activeTab === idx && s.tabItemActive]}
              onPress={() => goToTab(idx)}
              activeOpacity={0.7}
            >
              <Text style={[s.tabLabel, activeTab === idx && { color: PRI, fontWeight: "700" }]}>
                {tab}
              </Text>
              {activeTab === idx && (
                <View style={[s.tabIndicator, { backgroundColor: PRI }]} />
              )}
            </TouchableOpacity>
          ))}
        </View>

        {/* ── Swipeable Pages ────────────────────────────────────────────── */}
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onMomentumScrollEnd={(e) => {
            const idx = Math.round(e.nativeEvent.contentOffset.x / SCREEN_W);
            setActiveTab(idx);
          }}
          style={{ flex: 1 }}
        >

          {/* ══════════════════════════════════════════════════════════════
              PAGE 1 — General Rule
          ══════════════════════════════════════════════════════════════ */}
          <ScrollView
            style={{ width: SCREEN_W }}
            contentContainerStyle={s.pageContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={s.pageTopRow}>
              <View>
                <Text style={s.pageHeading}>General Rule</Text>
                <Text style={s.pageDesc}>Default distribution policy for all users</Text>
              </View>
              <TouchableOpacity
                style={[s.actionBtn, { backgroundColor: PRI }]}
                onPress={openGeneralRevisions}
              >
                <Text style={s.actionBtnTxt}>Edit</Text>
              </TouchableOpacity>
            </View>

            {grLoading ? (
              <View style={s.centered}><ActivityIndicator color={PRI} size="large" /></View>
            ) : grError ? (
              <ErrorCard msg={grError} onRetry={fetchGeneralRule} />
            ) : (
              <>
                {/* ── Stat cards (compact) ── */}
                <View style={s.bigStatRow}>
                  <View style={[s.bigStat, {
                    backgroundColor: isDark ? "#1E3A5F" : "#EFF6FF",
                    borderColor:     isDark ? "#1D4ED840" : "#BFDBFE",
                  }]}>
                    <View style={[s.bigStatIcon, { backgroundColor: isDark ? "#1D4ED820" : "#DBEAFE" }]}>
                      <Ionicons name="wallet-outline" size={16} color={isDark ? "#93C5FD" : "#2563EB"} />
                    </View>
                    <Text style={[s.bigStatLabel, { color: isDark ? "#93C5FD" : "#1D4ED8" }]}>
                      FDH Allocation
                    </Text>
                    <Text style={[s.bigStatValue, { color: isDark ? "#93C5FD" : "#1D4ED8" }]}>
                      {fmt(generalRule?.fdhPercentage)}
                    </Text>
                  </View>
                  <View style={[s.bigStat, {
                    backgroundColor: isDark ? "#14532D40" : "#F0FDF4",
                    borderColor:     isDark ? "#16A34A40" : "#BBF7D0",
                  }]}>
                    <View style={[s.bigStatIcon, { backgroundColor: isDark ? "#16A34A20" : "#DCFCE7" }]}>
                      <Ionicons name="pricetag-outline" size={16} color={isDark ? "#86EFAC" : "#16A34A"} />
                    </View>
                    <Text style={[s.bigStatLabel, { color: isDark ? "#86EFAC" : "#15803D" }]}>
                      Partner Percentage
                    </Text>
                    <Text style={[s.bigStatValue, { color: isDark ? "#86EFAC" : "#15803D" }]}>
                      {fmt(generalRule?.partnerPercentage)}
                    </Text>
                  </View>
                </View>

                {/* Effective from */}
                {generalRule?.effectiveFrom && (
                  <View style={[s.metaRow, { backgroundColor: isDark ? "#1E293B" : "#F8FAFC", borderColor: BORDER }]}>
                    <Ionicons name="calendar-outline" size={14} color={MUTED} />
                    <Text style={[s.metaTxt, { color: MUTED }]}>
                      Effective from {fmtDate(generalRule.effectiveFrom)}
                    </Text>
                  </View>
                )}

                {generalRule?.notes ? (
                  <View style={[s.infoBox, { backgroundColor: PRI + "10", borderColor: PRI + "30" }]}>
                    <Ionicons name="information-circle-outline" size={16} color={PRI} />
                    <Text style={[s.infoTxt, { color: PRI }]}>{generalRule.notes}</Text>
                  </View>
                ) : null}

                <View style={[s.infoBox, { backgroundColor: PRI + "08", borderColor: PRI + "20" }]}>
                  <Ionicons name="information-circle-outline" size={16} color={PRI} />
                  <Text style={[s.infoTxt, { color: PRI }]}>
                    This is the default allocation applied when no corporate or user-specific rule exists.
                    Corporate rules override this; user-specific rules take highest priority.
                  </Text>
                </View>

                {/* ── Revision History ── */}
                {revisions.length > 0 && (
                  <TouchableOpacity
                    style={[s.listCard, { marginTop: 4 }]}
                    activeOpacity={0.7}
                    onPress={openGeneralRevisions}
                  >
                    <View style={[s.listSectionHead, { borderBottomColor: BORDER }]}>
                      <Ionicons name="time-outline" size={14} color={MUTED} />
                      <Text style={[s.listSectionTitle, { color: MUTED }]}>Revision History</Text>
                    </View>
                    {revisions.slice(0, 5).map((rev, i) => (
                      <View
                        key={rev.id}
                        style={[s.listRow, i < Math.min(revisions.length, 5) - 1 && s.listRowBorder,
                          { borderBottomColor: BORDER }]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={[s.listName, { color: TEXT }]}>
                            FDH {fmt(rev.fdhPercentage)} · Partner {fmt(rev.partnerPercentage)}
                          </Text>
                          <Text style={[s.listSub, { color: MUTED }]}>
                            From {fmtDate(rev.effectiveFrom)}
                          </Text>
                        </View>
                        {rev.isCurrent && (
                          <View style={[s.currentBadge, { backgroundColor: "#16A34A22" }]}>
                            <Text style={[s.currentBadgeTxt, { color: "#16A34A" }]}>Current</Text>
                          </View>
                        )}
                      </View>
                    ))}
                  </TouchableOpacity>
                )}
              </>
            )}
          </ScrollView>

          {/* ══════════════════════════════════════════════════════════════
              PAGE 2 — Corporate Allocations
          ══════════════════════════════════════════════════════════════ */}
          <ScrollView
            style={{ width: SCREEN_W }}
            contentContainerStyle={s.pageContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={s.pageTopRow}>
              <View>
                <Text style={s.pageHeading}>Corporate Allocations</Text>
                <Text style={s.pageDesc}>
                  {corpTotal > 0 ? `${corpTotal} corporate partners` : "Enterprise partner rules"}
                </Text>
              </View>
              <TouchableOpacity
                style={[s.actionBtn, { backgroundColor: isDark ? "#1E293B" : "#F1F5F9" }]}
                onPress={() => fetchCorporate(1, corpSearch)}
              >
              </TouchableOpacity>
            </View>

            <SearchBar
              value={corpSearch}
              onChange={(v) => {
                setCorpSearch(v);
                if (!v) fetchCorporate(1, "");
              }}
              placeholder="Search corporate partner"
            />

            {corpLoading && allCorporate.length === 0 ? (
              <View style={s.centered}><ActivityIndicator color={PRI} size="large" /></View>
            ) : corpError ? (
              <ErrorCard msg={corpError} onRetry={() => fetchCorporate(1)} />
            ) : corporate.length === 0 ? (
              <EmptyState
                icon="business-outline"
                title="No Corporate Allocations"
                desc="No corporate partners have been configured yet."
              />
            ) : (
              <>
                {/* Legend */}
                <View style={[s.legendRow, { borderColor: BORDER }]}>
                  <View style={[s.legendDot, { backgroundColor: PRI }]} />
                  <Text style={[s.legendTxt, { color: MUTED }]}>Custom rule</Text>
                  <View style={[s.legendDot, { backgroundColor: BORDER, marginLeft: 12 }]} />
                  <Text style={[s.legendTxt, { color: MUTED }]}>General rule (default)</Text>
                </View>

                {/* ── Card list ── */}
                <View style={{ gap: 10 }}>
                  {corporate.map((c) => {
                    const initials = c.companyName
                      .split(" ")
                      .slice(0, 2)
                      .map((w) => w.charAt(0).toUpperCase())
                      .join("");
                    const avatarColor = c.hasCustomRule
                      ? PRI
                      : (isDark ? "#334155" : "#94A3B8");
                    return (
                      <View
                        key={c.corporateOrgFhirId}
                        style={[s.corpCard, { backgroundColor: CARD, borderColor: BORDER }]}
                      >
                        {/* Top row: avatar + name + badge + edit */}
                        <View style={s.corpCardTop}>
                          <View style={[s.corpAvatar, { backgroundColor: avatarColor + "22" }]}>
                            <Text style={[s.corpAvatarTxt, { color: avatarColor }]}>
                              {initials}
                            </Text>
                          </View>
                          <Text
                            style={[s.corpCardName, { color: TEXT, flex: 1 }]}
                            numberOfLines={1}
                          >
                            {c.companyName}
                          </Text>
                          {c.hasCustomRule ? (
                            <View style={[s.badge, { backgroundColor: PRI + "18" }]}>
                              <Text style={[s.badgeTxt, { color: PRI }]}>Custom</Text>
                            </View>
                          ) : (
                            <View style={[s.badge, { backgroundColor: isDark ? "#1E293B" : "#F1F5F9" }]}>
                              <Text style={[s.badgeTxt, { color: MUTED }]}>Default</Text>
                            </View>
                          )}
                          <TouchableOpacity
                            style={[s.corpEditBtnTxt, { backgroundColor: PRI }]}
                            onPress={() => openCorporateRevisions(c)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            <Text style={s.corpEditBtnLabel}>Edit</Text>
                          </TouchableOpacity>
                        </View>

                        {/* Divider */}
                        <View style={[s.corpDivider, { backgroundColor: BORDER }]} />

                        {/* Meta grid: 4 cells */}
                        <View style={s.corpMeta}>
                          <View style={s.corpMetaCell}>
                            <Text style={[s.corpMetaLabel, { color: MUTED }]}>FDH %</Text>
                            <Text style={[s.corpMetaValue, { color: c.hasCustomRule ? PRI : MUTED }]}>
                              {fmt(c.fdhPercentage ?? generalRule?.fdhPercentage)}
                            </Text>
                          </View>
                          <View style={[s.corpMetaCell, s.corpMetaCellBorder, { borderColor: BORDER }]}>
                            <Text style={[s.corpMetaLabel, { color: MUTED }]}>Partner %</Text>
                            <Text style={[s.corpMetaValue, { color: c.hasCustomRule ? "#16A34A" : MUTED }]}>
                              {fmt(c.partnerPercentage ?? generalRule?.partnerPercentage)}
                            </Text>
                          </View>
                          <View style={[s.corpMetaCell, s.corpMetaCellBorder, { borderColor: BORDER }]}>
                            <Text style={[s.corpMetaLabel, { color: MUTED }]}>Effective</Text>
                            <Text style={[s.corpMetaValue, { color: TEXT }]}>
                              {c.effectiveFrom ? fmtDate(c.effectiveFrom) : "—"}
                            </Text>
                          </View>
                          <View style={[s.corpMetaCell, s.corpMetaCellBorder, { borderColor: BORDER }]}>
                            <Text style={[s.corpMetaLabel, { color: MUTED }]}>FHIR ID</Text>
                            <Text style={[s.corpMetaValue, { color: TEXT }]} numberOfLines={1}>
                              {c.corporateOrgFhirId || "—"}
                            </Text>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>

                {/* Load more */}
                {corpHasMore && (
                  <TouchableOpacity
                    style={[s.loadMoreBtn, { borderColor: BORDER }]}
                    onPress={() => fetchCorporate(corpPage + 1, corpSearch)}
                    disabled={corpLoading}
                  >
                    {corpLoading
                      ? <ActivityIndicator color={PRI} size="small" />
                      : <Text style={[s.loadMoreTxt, { color: PRI }]}>
                          Load more ({allCorporate.length} / {corpTotal})
                        </Text>}
                  </TouchableOpacity>
                )}
              </>
            )}
          </ScrollView>

          {/* ══════════════════════════════════════════════════════════════
              PAGE 3 — Partnership Allocations
          ══════════════════════════════════════════════════════════════ */}
          <ScrollView
            style={{ width: SCREEN_W }}
            contentContainerStyle={s.pageContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={s.pageTopRow}>
              <View>
                <Text style={s.pageHeading}>Partnership Allocations</Text>
                <Text style={s.pageDesc}>
                  {partTotal > 0 ? `${partTotal} user-specific rules` : "Individual user discount rules"}
                </Text>
              </View>
              <TouchableOpacity
                style={[s.actionBtn, { backgroundColor: PRI }]}
                onPress={openPartnerModal}
              >
                <Ionicons name="add" size={15} color="#fff" />
                <Text style={s.actionBtnTxt}>Add</Text>
              </TouchableOpacity>
            </View>

            <SearchBar
              value={partSearch}
              onChange={(v) => {
                setPartSearch(v);
                if (!v) fetchPartners(1, "");
              }}
              placeholder="Search by username or FDH ID"
            />

            {partLoading && allPartners.length === 0 ? (
              <View style={s.centered}><ActivityIndicator color={PRI} size="large" /></View>
            ) : partError ? (
              <ErrorCard msg={partError} onRetry={() => fetchPartners(1)} />
            ) : partners.length === 0 ? (
              <EmptyState
                icon="people-outline"
                title="No Partnership Allocations"
                desc="Tap Add to create a custom allocation for a partner."
              />
            ) : (
              <>
                {/* Table */}
                <View style={[s.listCard, { borderColor: BORDER }]}>
                  {/* Header */}
                  <View style={[s.tableHead, { backgroundColor: isDark ? "#0F172A" : "#F8FAFC", borderBottomColor: BORDER }]}>
                    <Text style={[s.thTxt, { flex: 2.5, color: MUTED }]}>User</Text>
                    <Text style={[s.thTxt, { flex: 1.2, color: MUTED, textAlign: "center" }]}>FDH %</Text>
                    <Text style={[s.thTxt, { flex: 1.2, color: MUTED, textAlign: "center" }]}>Partner %</Text>
                    <Text style={[s.thTxt, { flex: 1.4, color: MUTED, textAlign: "center" }]}>Effective</Text>
                    <View style={{ width: 32 }} />
                  </View>

                  {partners.map((p, idx) => (
                    <View
                      key={p.patientUserId || idx}
                      style={[
                        s.tableRow,
                        idx < partners.length - 1 && s.listRowBorder,
                        { borderBottomColor: BORDER },
                      ]}
                    >
                      {/* Avatar + name */}
                      <View style={{ flex: 2.5, flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <View style={[s.avatarBox, { backgroundColor: PRI + "18" }]}>
                          <Text style={[s.avatarTxt, { color: PRI }]}>
                            {(p.displayName !== "—" ? p.displayName : p.userName)
                              .charAt(0)
                              .toUpperCase()}
                          </Text>
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={[s.listName, { color: TEXT }]} numberOfLines={1}>
                            {p.userName}
                          </Text>
                          {p.fdhId !== p.userName && (
                            <Text style={[s.listSub, { color: MUTED }]} numberOfLines={1}>
                              {p.fdhId}
                            </Text>
                          )}
                        </View>
                      </View>

                      {/* FDH % */}
                      <Text style={[s.tdTxt, { flex: 1.2, color: PRI, textAlign: "center", fontWeight: "700" }]}>
                        {fmt(p.fdhPercentage)}
                      </Text>

                      {/* Partner % */}
                      <Text style={[s.tdTxt, { flex: 1.2, color: "#16A34A", textAlign: "center", fontWeight: "700" }]}>
                        {fmt(p.partnerPercentage)}
                      </Text>

                      {/* Effective date */}
                      <Text style={[s.tdTxt, { flex: 1.4, color: MUTED, textAlign: "center" }]}>
                        {fmtDate(p.effectiveFrom)}
                      </Text>

                      <TouchableOpacity
                        style={s.rowEditBtn}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        onPress={() =>
                          Alert.alert(
                            p.userName,
                            `FDH: ${fmt(p.fdhPercentage)}\nPartner: ${fmt(p.partnerPercentage)}\nEffective: ${fmtDate(p.effectiveFrom)}${p.notes ? `\nNotes: ${p.notes}` : ""}`,
                            [{ text: "OK" }]
                          )
                        }
                      >
                        <Ionicons name="information-circle-outline" size={16} color={MUTED} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>

                {/* Load more */}
                {partHasMore && (
                  <TouchableOpacity
                    style={[s.loadMoreBtn, { borderColor: BORDER }]}
                    onPress={() => fetchPartners(partPage + 1, partSearch)}
                    disabled={partLoading}
                  >
                    {partLoading
                      ? <ActivityIndicator color={PRI} size="small" />
                      : <Text style={[s.loadMoreTxt, { color: PRI }]}>
                          Load more ({allPartners.length} / {partTotal})
                        </Text>}
                  </TouchableOpacity>
                )}
              </>
            )}
          </ScrollView>

        </ScrollView>

        {/* ══════════════════════════════════════════════════════════════════
            Modal — Step 1: Revisions list (General or Corporate)
            Tapping "+ Add New Entry" opens the Edit/Add form modal (Step 2)
        ══════════════════════════════════════════════════════════════════ */}
        <Modal
          visible={revModalOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setRevModalOpen(false)}
        >
          <View style={s.overlay}>
            <View style={[s.mCard, { maxHeight: "85%" }]}>
              {/* Header */}
              <View style={[s.revTop, { borderBottomColor: BORDER }]}>
                <Text style={s.revTitle} numberOfLines={1}>{activeRevTitle}</Text>
                <TouchableOpacity
                  style={s.closeBtn}
                  onPress={() => setRevModalOpen(false)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close" size={16} color="#B91C1C" />
                </TouchableOpacity>
              </View>

              {activeRevLoading ? (
                <View style={s.centered}><ActivityIndicator color={PRI} size="large" /></View>
              ) : activeRevError ? (
                <View style={{ padding: 14 }}>
                  <ErrorCard
                    msg={activeRevError}
                    onRetry={() =>
                      revModalType === "general"
                        ? fetchGeneralRule()
                        : selectedCorp && fetchCorpRevisions(selectedCorp.corporateOrgFhirId)
                    }
                  />
                </View>
              ) : activeRevisions.length === 0 ? (
                <View style={{ padding: 14 }}>
                  <EmptyState
                    icon="time-outline"
                    title="No Revisions Yet"
                    desc="Tap Add New Entry below to create the first rule."
                  />
                </View>
              ) : (
                <ScrollView style={{ maxHeight: 380 }}>
                  {/* Table header */}
                  <View style={[s.revHeadRow, { borderBottomColor: BORDER }]}>
                    <Text style={[s.revHeadTxt, { flex: 0.5 }]}>REV</Text>
                    <Text style={[s.revHeadTxt, { flex: 1.6 }]}>EFFECTIVE</Text>
                    <Text style={[s.revHeadTxt, { flex: 1.4, textAlign: "right" }]}>FDH / PTR</Text>
                  </View>
                  {activeRevisions.map((rev, i) => (
                    <View
                      key={rev.id}
                      style={[
                        s.revRow,
                        i < activeRevisions.length - 1 && s.listRowBorder,
                        { borderBottomColor: BORDER },
                      ]}
                    >
                      <Text
                        style={[s.revCellTxt, { flex: 0.5, color: TEXT, fontWeight: "700" }]}
                        numberOfLines={1}
                      >
                        {activeRevisions.length - i}
                      </Text>
                      <Text
                        style={[s.revCellTxt, { flex: 1.6, color: TEXT }]}
                        numberOfLines={1}
                      >
                        {fmtDate(rev.effectiveFrom)}
                      </Text>
                      <Text
                        style={[s.revCellTxt, { flex: 1.4, color: TEXT, textAlign: "right" }]}
                        numberOfLines={1}
                      >
                        {fmt(rev.fdhPercentage)} / {fmt(rev.partnerPercentage)}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              )}

              {/* Footer: Add New Entry → opens edit form */}
              <View style={{ padding: 12 }}>
                <TouchableOpacity
                  style={[s.mBtn, { backgroundColor: PRI }]}
                  onPress={() =>
                    revModalType === "general"
                      ? openGeneralModal()
                      : selectedCorp && openCorporateModal(selectedCorp)
                  }
                >
                  <Text style={[s.mBtnTxt, { color: "#fff" }]}>Add New Entry</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* ══════════════════════════════════════════════════════════════════
            Modal — Step 2: Add/Edit form — shared for general / corporate / partner
        ══════════════════════════════════════════════════════════════════ */}
        <Modal
          visible={modalOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setModalOpen(false)}
        >
          <View style={s.overlay}>
            <View style={s.mCard}>
              {/* Modal header */}
              <View style={s.mTop}>
                {modalType !== "partner" && (
                  <TouchableOpacity
                    style={s.mBackBtn}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    onPress={() => {
                      setModalOpen(false);
                      setRevModalOpen(true);
                    }}
                  >
                    <Ionicons name="arrow-back" size={18} color={MUTED} />
                  </TouchableOpacity>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={s.mTitle}>
                    {modalType === "general"
                      ? "Add New Entry"
                      : modalType === "corporate"
                      ? `Add New Entry: ${selectedCorp?.companyName ?? "Corporate"}`
                      : "Add Partnership Allocation"}
                  </Text>
                  <Text style={s.mSubtitle}>
                    {modalType === "general"
                      ? "Creates a new revision — previous rules are preserved"
                      : modalType === "corporate"
                      ? `Corporate FHIR ID: ${selectedCorp?.corporateOrgFhirId ?? "—"}`
                      : "POST /discount-rules/user/{patientUserId}"}
                  </Text>
                </View>
                <TouchableOpacity
                  style={s.closeBtn}
                  onPress={() => setModalOpen(false)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close" size={18} color="#B91C1C" />
                </TouchableOpacity>
              </View>

              <View style={[s.mDivider, { backgroundColor: BORDER }]} />

              <View style={{ padding: 20, gap: 14 }}>
                {/* Partner only: username lookup */}
                {modalType === "partner" && (
                  <View>
                    <Text style={s.fLabel}>Username / FDH ID</Text>
                    <TextInput
                      style={s.fInput}
                      placeholder="Enter username or FDH ID"
                      placeholderTextColor={MUTED}
                      value={userSearch}
                      onChangeText={setUserSearch}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <Text style={[s.fHint, { color: MUTED }]}>
                      Will resolve to patientUserId via Notification/Search-By-FDH-Id
                    </Text>
                  </View>
                )}

                {/* Effective from */}
                <View>
                  <Text style={s.fLabel}>Effective Date</Text>
                  <TextInput
                    style={s.fInput}
                    placeholder="mm/dd/yyyy"
                    placeholderTextColor={MUTED}
                    value={formDate}
                    onChangeText={setFormDate}
                    autoCapitalize="none"
                  />
                  <Text style={[s.fHint, { color: MUTED }]}>
                    Leave blank to use today's date
                  </Text>
                </View>

                {/* Percentages */}
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.fLabel}>FDH %</Text>
                    <TextInput
                      style={s.fInput}
                      placeholder="75"
                      placeholderTextColor={MUTED}
                      value={formFdh}
                      onChangeText={setFormFdh}
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.fLabel}>Partner %</Text>
                    <TextInput
                      style={s.fInput}
                      placeholder="25"
                      placeholderTextColor={MUTED}
                      value={formPartner}
                      onChangeText={setFormPartner}
                      keyboardType="numeric"
                    />
                  </View>
                </View>

                {/* Notes */}
                <View>
                  <Text style={s.fLabel}>Notes (optional)</Text>
                  <TextInput
                    style={[s.fInput, { minHeight: 60, textAlignVertical: "top" }]}
                    placeholder="Reason for this revision…"
                    placeholderTextColor={MUTED}
                    value={formNotes}
                    onChangeText={setFormNotes}
                    multiline
                  />
                </View>

                {/* Buttons */}
                <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
                  <TouchableOpacity
                    style={[s.mBtn, { backgroundColor: isDark ? "#1E293B" : "#F1F5F9", flex: 1 }]}
                    onPress={() => setModalOpen(false)}
                  >
                    <Text style={[s.mBtnTxt, { color: MUTED }]}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.mBtn, { backgroundColor: PRI, flex: 1.4 }, modalLoading && { opacity: 0.7 }]}
                    onPress={handleSave}
                    disabled={modalLoading}
                  >
                    {modalLoading
                      ? <ActivityIndicator color="#fff" size="small" />
                      : <Text style={[s.mBtnTxt, { color: "#fff" }]}>Save Entry</Text>}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        </Modal>

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────
function styles(colors: any, isDark: boolean) {
  const TEXT   = colors.text       ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED  = colors.textMuted  ?? (isDark ? "#64748B" : "#6B7280");
  const BG     = colors.background ?? (isDark ? "#0D1117" : "#F1F5F9");
  const CARD   = isDark ? "#131C2E" : "#FFFFFF";
  const BORDER = isDark ? "#1E293B" : "#E5E7EB";
  const INPUT  = isDark ? "#0F172A" : "#F8FAFC";
  const PRI    = colors.primary ?? "#2563EB";

  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: BG },

    // Header
    header:       { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: CARD, borderBottomWidth: 1, borderBottomColor: BORDER },
    backBox:      { width: 36, height: 36, borderRadius: 10, backgroundColor: PRI + "18", alignItems: "center", justifyContent: "center" },
    titleTxt:     { fontSize: 15, fontWeight: "700", color: TEXT },
    subtitleTxt:  { fontSize: 11, color: MUTED, marginTop: 1 },

    // Tab bar
    tabBar:       { flexDirection: "row", borderBottomWidth: 1 },
    tabItem:      { flex: 1, alignItems: "center", paddingVertical: 12, position: "relative" },
    tabItemActive: {},
    tabLabel:     { fontSize: 13, fontWeight: "500", color: MUTED },
    tabIndicator: { position: "absolute", bottom: 0, left: "15%", right: "15%", height: 2, borderRadius: 2 },

    // Page
    pageContent:  { padding: 14, paddingBottom: 40, gap: 14 },
    pageTopRow:   { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 },
    pageHeading:  { fontSize: 17, fontWeight: "800", color: TEXT, marginBottom: 3 },
    pageDesc:     { fontSize: 12, color: MUTED },

    // Buttons
    actionBtn:    { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, flexShrink: 0 },
    actionBtnTxt: { fontSize: 12, fontWeight: "700", color: "#fff" },

    // General stats — compact
    bigStatRow:   { flexDirection: "row", gap: 10 },
    bigStat:      { flex: 1, borderRadius: 12, borderWidth: 1, padding: 12 },
    bigStatIcon:  { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center", marginBottom: 8 },
    bigStatLabel: { fontSize: 10, fontWeight: "600", marginBottom: 4 },
    bigStatValue: { fontSize: 26, fontWeight: "800" },

    metaRow:      { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 8, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8 },
    metaTxt:      { fontSize: 12 },

    infoBox:      { flexDirection: "row", alignItems: "flex-start", gap: 8, borderRadius: 10, borderWidth: 1, padding: 12 },
    infoTxt:      { fontSize: 12, lineHeight: 18, flex: 1 },

    // Legend
    legendRow:    { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 8, borderWidth: 1, borderColor: BORDER, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: isDark ? "#0F172A" : "#F8FAFC" },
    legendDot:    { width: 8, height: 8, borderRadius: 4 },
    legendTxt:    { fontSize: 11 },

    // List / table shared
    listCard:         { backgroundColor: CARD, borderRadius: 14, borderWidth: 1, overflow: "hidden" },
    listSectionHead:  { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1 },
    listSectionTitle: { fontSize: 12, fontWeight: "600" },
    listRow:          { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 12 },
    listRowBorder:    { borderBottomWidth: 0.5 },
    listName:         { fontSize: 13, fontWeight: "600", color: TEXT },
    listSub:          { fontSize: 10, marginTop: 1 },

    // Table (Partners)
    tableHead:    { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 9, borderBottomWidth: 1 },
    tableRow:     { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 11 },
    thTxt:        { fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },
    tdTxt:        { fontSize: 12 },

    // Search
    searchBar:    { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: CARD, borderRadius: 10, borderWidth: 1, borderColor: BORDER },
    searchInput:  { flex: 1, fontSize: 13, color: TEXT, padding: 0 },

    // Badges
    badge:        { borderRadius: 5, paddingHorizontal: 7, paddingVertical: 3, alignSelf: "center" },
    badgeTxt:     { fontSize: 10, fontWeight: "700" },
    currentBadge: { borderRadius: 5, paddingHorizontal: 8, paddingVertical: 3 },
    currentBadgeTxt: { fontSize: 10, fontWeight: "700" },

    // Avatars (Partners table)
    avatarBox:    { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    avatarTxt:    { fontSize: 12, fontWeight: "800" },

    // Row actions (Partners table)
    rowEditBtn:   { width: 28, height: 28, borderRadius: 7, backgroundColor: isDark ? "#1E293B" : "#F1F5F9", alignItems: "center", justifyContent: "center", flexShrink: 0 },

    // ── Corporate cards ──────────────────────────────────────────────────────
    corpCard:           { borderRadius: 14, borderWidth: 1, overflow: "hidden" },
    corpCardTop:        { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
    corpAvatar:         { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    corpAvatarTxt:      { fontSize: 13, fontWeight: "800" },
    corpCardName:       { fontSize: 14, fontWeight: "700" },
    corpEditBtn:        { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    corpEditBtnTxt:     { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 7, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    corpEditBtnLabel:   { fontSize: 11, fontWeight: "700", color: "#fff" },
    corpDivider:        { height: 1 },
    corpMeta:           { flexDirection: "row" },
    corpMetaCell:       { flex: 1, paddingVertical: 10, paddingHorizontal: 12, alignItems: "flex-start" },
    corpMetaCellBorder: { borderLeftWidth: 1 },
    corpMetaLabel:      { fontSize: 9, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 3 },
    corpMetaValue:      { fontSize: 13, fontWeight: "700" },

    // Load more
    loadMoreBtn:  { borderRadius: 10, borderWidth: 1, paddingVertical: 12, alignItems: "center", marginTop: 4 },
    loadMoreTxt:  { fontSize: 13, fontWeight: "600" },

    // States
    centered:     { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 60 },
    errorCard:    { backgroundColor: CARD, borderRadius: 14, borderWidth: 1, borderColor: BORDER, padding: 24, alignItems: "center", gap: 8 },
    errorIconWrap: { width: 56, height: 56, borderRadius: 14, backgroundColor: "#FEF2F2", alignItems: "center", justifyContent: "center", marginBottom: 4 },
    errorTitle:   { fontSize: 15, fontWeight: "700", color: TEXT },
    errorMsg:     { fontSize: 12, color: MUTED, textAlign: "center", lineHeight: 18 },
    retryBtn:     { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 10, marginTop: 8 },
    retryBtnTxt:  { color: "#fff", fontSize: 13, fontWeight: "700" },
    emptyWrap:    { alignItems: "center", paddingVertical: 48, gap: 10 },
    emptyIcon:    { width: 60, height: 60, borderRadius: 16, alignItems: "center", justifyContent: "center", marginBottom: 4 },
    emptyTitle:   { fontSize: 15, fontWeight: "700", color: TEXT },
    emptyDesc:    { fontSize: 13, color: MUTED, textAlign: "center" },

    // Close button — light red circular badge with dark red cross, shared by
    // both the Revisions modal (Step 1) and the Add/Edit form modal (Step 2)
    closeBtn:     { width: 28, height: 28, borderRadius: 14, backgroundColor: "#FEE2E2", alignItems: "center", justifyContent: "center" },

    // Revisions modal (Step 1)
    revTop:       { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1 },
    revTitle:     { fontSize: 15, fontWeight: "800", color: TEXT, flex: 1, marginRight: 10 },
    revHeadRow:   { flexDirection: "row", paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 1 },
    revHeadTxt:   { fontSize: 9, fontWeight: "700", color: MUTED, textTransform: "uppercase", letterSpacing: 0.3 },
    revRow:       { flexDirection: "row", paddingHorizontal: 14, paddingVertical: 10 },
    revCellTxt:   { fontSize: 12 },

    // Modal (Step 2 — Add/Edit form)
    overlay:  { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", justifyContent: "center", padding: 12 },
    mCard:    { width: "100%", backgroundColor: CARD, borderRadius: 20, overflow: "hidden" },
    mTop:     { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 20, paddingBottom: 16 },
    mBackBtn: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 2 },
    mIconWrap: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", flexShrink: 0 },
    mTitle:   { fontSize: 15, fontWeight: "800", color: TEXT, marginBottom: 2 },
    mSubtitle: { fontSize: 11, color: MUTED },
    mDivider: { height: 1 },
    fLabel:   { fontSize: 12, fontWeight: "600", color: MUTED, marginBottom: 7 },
    fHint:    { fontSize: 10, marginTop: 4 },
    fInput:   { backgroundColor: INPUT, borderRadius: 10, borderWidth: 1, borderColor: BORDER, paddingHorizontal: 12, paddingVertical: Platform.OS === "android" ? 10 : 12, fontSize: 13, color: TEXT },
    mBtn:     { borderRadius: 10, paddingVertical: 13, alignItems: "center", justifyContent: "center" },
    mBtnTxt:  { fontSize: 14, fontWeight: "700" },
  });
}