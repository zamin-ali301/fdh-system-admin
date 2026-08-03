// app/system-admin/hospital-group.tsx
import Ionicons from "react-native-vector-icons/Ionicons";

import AsyncStorage from "@react-native-async-storage/async-storage";

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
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
import { useLang } from "../../context/LangContext";
import type { RootStackParamList } from "../../navigation/types";

const API_BASE = "http://68.178.167.169/fdh";
const API_VER  = "1";
const SCREEN_W = Dimensions.get("window").width;

// ── Group type tabs ─────────────────────────────────────────────────────────
type GroupType = "Hospital" | "Lab" | "Pharmacy";
const GROUP_TABS: GroupType[] = ["Hospital", "Lab", "Pharmacy"];

interface GroupAdmin  { userId: number; fullName: string; fdhId?: string; }
interface Branch { organizationId: string; name: string; addedAt?: string; }
interface HospitalGroup {
  groupId: string; name: string; info?: string; remarks?: string;
  groupType: GroupType;
  createdAt: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
  admins: GroupAdmin[]; branches: Branch[];
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmtDate = (iso: string) => {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "—";
    return new Intl.DateTimeFormat("en-GB", { day:"2-digit", month:"short", year:"numeric" }).format(d);
  } catch { return iso; }
};
const getToken    = async () => { try { return await AsyncStorage.getItem("fdh_access_token"); } catch { return null; } };
const authHeaders = async (extra: Record<string,string> = {}) => {
  const t = await getToken();
  return { "Content-Type":"application/json", ...(t ? { Authorization:`Bearer ${t}` } : {}), ...extra };
};
const avatarColor = (name: string) => {
  const p = ["#DBEAFE","#E0E7FF","#D1FAE5","#FCE7F3","#FEF3C7","#F3E8FF","#FFE4E6","#CCFBF1"];
  let h = 0; for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return p[Math.abs(h) % p.length];
};
const initials = (name: string) => name.split(" ").map(w => w[0]).join("").slice(0,2).toUpperCase();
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

// Normalise whatever the API sends (type / groupType / category …) into our GroupType union
const normaliseGroupType = (raw: any): GroupType => {
  const v = String(raw ?? "").trim().toLowerCase();
  if (v.startsWith("lab")) return "Lab";
  if (v.startsWith("pharm")) return "Pharmacy";
  return "Hospital"; // default / fallback
};

const PER_PAGE_OPTIONS = [10, 20, 50];

// ── Add-search dropdown panel (OUTSIDE main component to prevent remount glitch) ──
interface AddPanelProps {
  query: string;
  onChangeQuery: (q: string) => void;
  results: any[];
  onAdd: (item: any) => void;
  loading: boolean;
  placeholder: string;
  colors: any;
  isDark: boolean;
  s: any;
}

const AddPanel = ({
  query, onChangeQuery, results, onAdd, loading: panelLoading, placeholder,
  colors, isDark, s,
}: AddPanelProps) => (
  <View style={s.addPanel}>
    <View style={s.addSearchRow}>
      <Ionicons name="search-outline" size={14} color={isDark ? "#64748B" : "#9CA3AF"} />
      <TextInput
        style={s.addSearchInput}
        placeholder={placeholder}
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
    {panelLoading && <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 4 }} />}
    {results.map((item, i) => (
      <TouchableOpacity key={i} style={s.suggRow} onPress={() => onAdd(item)}>
        <View style={[s.suggAvatar, { backgroundColor: avatarColor(item.fullName ?? item.name ?? "?") }]}>
          <Text style={s.suggAvatarTxt}>{initials(item.fullName ?? item.name ?? "?")}</Text>
        </View>
        <Text style={s.suggName} numberOfLines={1}>{item.fullName ?? item.name ?? item.organizationName}</Text>
        <View style={[s.suggAddBtn, { backgroundColor: colors.primary + "20" }]}>
          <Ionicons name="add" size={14} color={colors.primary} />
        </View>
      </TouchableOpacity>
    ))}
  </View>
);

// ── Screen ────────────────────────────────────────────────────────────────────
export default function HospitalGroupScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";
  const s = styles(colors, isDark);

  // Active tab — Hospital / Lab / Pharmacy
  const [activeTab, setActiveTab] = useState<GroupType>("Hospital");

  const [allGroups, setAllGroups] = useState<HospitalGroup[]>([]);
  const [groups,    setGroups]    = useState<HospitalGroup[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState<string | null>(null);
  const [search,    setSearch]    = useState("");
  const [page,      setPage]      = useState(1);
  const [perPage,   setPerPage]   = useState(10);
  const [showPPicker, setShowPPicker] = useState(false);
  const listRef = useRef<FlatList>(null);

  // debounce timer shared between both search functions
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // modal 1
  const [step1Open,    setStep1Open]    = useState(false);
  const [editingId,    setEditingId]    = useState<string | null>(null);
  const [groupName,    setGroupName]    = useState("");
  const [groupInfo,    setGroupInfo]    = useState("");
  const [groupRemarks, setGroupRemarks] = useState("");
  const [groupTypeSel, setGroupTypeSel] = useState<GroupType>("Hospital");
  const [step1Loading, setStep1Loading] = useState(false);

  // modal 2
  const [step2Open,      setStep2Open]      = useState(false);
  const [step2GroupId,   setStep2GroupId]   = useState("");
  const [step2GroupName, setStep2GroupName] = useState("");

  // admins
  const [showAdminPanel,  setShowAdminPanel]  = useState(false);
  const [adminSearch,     setAdminSearch]     = useState("");
  const [addAdminQuery,   setAddAdminQuery]   = useState("");
  const [addAdminResults, setAddAdminResults] = useState<any[]>([]);
  const [curAdmins,       setCurAdmins]       = useState<GroupAdmin[]>([]);
  const [adminLoading,    setAdminLoading]    = useState(false);

  // branches
  const [showBranchPanel,  setShowBranchPanel]  = useState(false);
  const [branchSearch,     setBranchSearch]     = useState("");
  const [addBranchQuery,   setAddBranchQuery]   = useState("");
  const [addBranchResults, setAddBranchResults] = useState<any[]>([]);
  const [curBranches,      setCurBranches]      = useState<Branch[]>([]);
  const [branchLoading,    setBranchLoading]    = useState(false);

  // ── Fetch ALL data once, then slice client-side ───────────────────
  // ── Fetch data for the active tab, then slice client-side for pagination ───
  const fetchGroups = useCallback(async () => {
    try {
      setLoading(true); setError(null);
      const params = new URLSearchParams({ pageNumber: "1", pageSize: "1000" });
      if (search.trim()) params.set("search", search.trim());
      // Hospital tab = no organizationType filter; Lab / Pharmacy pass it explicitly
      if (activeTab === "Lab") params.set("organizationType", "Lab");
      else if (activeTab === "Pharmacy") params.set("organizationType", "pharmacy");

      const res = await fetch(
        `${API_BASE}/api/v${API_VER}/HospitalGroup/List?${params}`,
        { headers: await authHeaders() }
      );
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      const json = await res.json();
      const rawItems: any[] =
        Array.isArray(json?.items)       ? json.items      :
        Array.isArray(json?.data?.items) ? json.data.items :
        Array.isArray(json?.data)        ? json.data       :
        Array.isArray(json)              ? json            : [];
      const mapped: HospitalGroup[] = rawItems.map((g: any) => ({
        groupId:   String(g.groupId ?? g.id ?? ""),
        name:      g.groupName  ?? g.name       ?? "—",
        info:      g.info       ?? g.description ?? "",
        remarks:   g.remarks    ?? g.notes       ?? "",
        groupType: normaliseGroupType(g.groupType ?? g.type ?? g.category ?? g.groupCategory ?? g.organizationType),
        createdAt: g.submittedDate ?? g.createdAt ?? g.CreatedAt ?? g.dateCreated ?? g.created_at ?? "",
        createdBy: g.createdBy  ?? g.CreatedBy   ?? g.createdByName ?? g.createdByUser?.fullName ?? "",
        updatedAt: g.updatedAt  ?? g.UpdatedAt   ?? g.modifiedAt    ?? g.lastModified   ?? "",
        updatedBy: g.updatedBy  ?? g.UpdatedBy   ?? g.updatedByName ?? g.updatedByUser?.fullName ?? "",
        admins: Array.isArray(g.admins) ? g.admins.map((a: any) => ({
          userId:   a.userId,
          fullName: a.fullName ?? a.userName ?? "—",
          fdhId:    a.userName,
        })) : [],
        branches: Array.isArray(g.hospitals) ? g.hospitals.map((h: any) => ({
          organizationId: String(h.hospitalOrgFhirId ?? h.organizationId ?? ""),
          name:           h.hospitalName ?? h.name ?? "—",
          addedAt:        h.addedAt ?? "",
        })) : Array.isArray(g.branches) ? g.branches : [],
      }));
      setAllGroups(mapped);
      setPage(1);
    } catch (e: any) {
      setError(e?.message ?? "Failed to load");
    } finally { setLoading(false); }
  }, [search, activeTab]);

  // tabGroups no longer needs to filter — allGroups is already tab-scoped
  const tabGroups = allGroups;

  useEffect(() => {
    const start = (page - 1) * perPage;
    setGroups(tabGroups.slice(start, start + perPage));
    listRef.current?.scrollToOffset?.({ offset: 0, animated: false });
  }, [allGroups, activeTab, page, perPage]);

  useEffect(() => { fetchGroups(); }, [fetchGroups]);

  // Reset to page 1 whenever the active tab changes
  useEffect(() => { setPage(1); }, [activeTab]);

  const total      = tabGroups.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  const fetchGroupDetail = async (groupId: string): Promise<Partial<HospitalGroup>> => {
    try {
      const res  = await fetch(`${API_BASE}/api/v${API_VER}/HospitalGroup/${groupId}`, { headers: await authHeaders() });
      if (!res.ok) return {};
      const json = await res.json();
      const g    = json?.data ?? json;
      return {
        createdAt: g.submittedDate ?? g.createdAt ?? g.CreatedAt ?? g.dateCreated ?? g.created_at ?? "",
        admins: Array.isArray(g.admins) ? g.admins.map((a: any) => ({
          userId:   a.userId,
          fullName: a.fullName ?? a.userName ?? "—",
          fdhId:    a.userName,
        })) : [],
        branches: Array.isArray(g.hospitals) ? g.hospitals.map((h: any) => ({
          organizationId: String(h.hospitalOrgFhirId ?? h.organizationId ?? ""),
          name:           h.hospitalName ?? h.name ?? "—",
          addedAt:        h.addedAt ?? "",
        })) : Array.isArray(g.branches) ? g.branches : [],
      };
    } catch { return {}; }
  };

  // ── CRUD ───────────────────────────────────────────────────────────────────
  const handleDelete = (groupId: string, name: string) => {
    Alert.alert("Delete Group", `Delete "${name}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => {
        try {
          const res = await fetch(`${API_BASE}/api/v${API_VER}/HospitalGroup/${groupId}`, { method:"DELETE", headers: await authHeaders() });
          if (!res.ok) throw new Error(await readErrorBody(res));
          fetchGroups();
        } catch (e: any) { Alert.alert("Error", e?.message ?? "Delete failed"); }
      }},
    ]);
  };

  const openCreate = () => {
    setEditingId(null); setGroupName(""); setGroupInfo(""); setGroupRemarks("");
    setGroupTypeSel(activeTab); // default new group to whichever tab is open
    setStep1Open(true);
  };

  const openEdit = async (g: HospitalGroup) => {
    setEditingId(g.groupId); setGroupName(g.name); setGroupInfo(g.info ?? ""); setGroupRemarks(g.remarks ?? "");
    setGroupTypeSel(g.groupType);
    const detail = await fetchGroupDetail(g.groupId);
    setCurAdmins(detail.admins ?? g.admins); setCurBranches(detail.branches ?? g.branches);
    setStep2GroupId(g.groupId); setStep2GroupName(g.name);
    setShowAdminPanel(false); setShowBranchPanel(false);
    setAddAdminQuery(""); setAddBranchQuery(""); setAddAdminResults([]); setAddBranchResults([]);
    setAdminSearch(""); setBranchSearch("");
    setStep2Open(true);
  };

  const handleStep1Save = async () => {
    if (!groupName.trim()) { Alert.alert("Validation", "Group name is required."); return; }
    try {
      setStep1Loading(true);
      const headers = await authHeaders();
      let newId = editingId ?? "";
      if (editingId) {
        const res = await fetch(`${API_BASE}/api/v${API_VER}/HospitalGroup/${editingId}`,
          { method:"PUT", headers, body: JSON.stringify({
            groupId: editingId, name: groupName.trim(), groupName: groupName.trim(),
            info: groupInfo.trim(), description: groupInfo.trim(),
            remarks: groupRemarks.trim(), notes: groupRemarks.trim(),
            groupType: groupTypeSel, type: groupTypeSel,
          })});
        if (!res.ok) throw new Error(`Update failed (${res.status}): ${await readErrorBody(res)}`);
        const existing = allGroups.find(g => g.groupId === editingId);
        setCurAdmins(existing?.admins ?? []); setCurBranches(existing?.branches ?? []);
      } else {
        const res = await fetch(`${API_BASE}/api/v${API_VER}/HospitalGroup/Create`,
          { method:"POST", headers, body: JSON.stringify({
            name: groupName.trim(), groupName: groupName.trim(),
            info: groupInfo.trim(), description: groupInfo.trim(),
            remarks: groupRemarks.trim(), notes: groupRemarks.trim(),
            groupType: groupTypeSel, type: groupTypeSel,
          })});
        if (!res.ok) throw new Error(`Create failed (${res.status}): ${await readErrorBody(res)}`);
        const json = await res.json();
        newId = String(json?.groupId ?? json?.GroupId ?? json?.id ?? json?.data?.groupId ?? json?.data?.id ?? "");
        setCurAdmins([]); setCurBranches([]);
      }
      setStep2GroupId(newId); setStep2GroupName(groupName.trim());
      setStep1Open(false);
      setShowAdminPanel(false); setShowBranchPanel(false);
      setAddAdminQuery(""); setAddBranchQuery(""); setAddAdminResults([]); setAddBranchResults([]);
      setAdminSearch(""); setBranchSearch("");
      setStep2Open(true);
    } catch (e: any) { Alert.alert("Error", e?.message ?? "Save failed"); }
    finally { setStep1Loading(false); }
  };

  // ── Admin ops ──────────────────────────────────────────────────────────────
  // FIX: debounced search + normalised result mapping
  const searchUsersToAdd = (q: string) => {
    setAddAdminQuery(q);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if (q.trim().length < 2) { setAddAdminResults([]); return; }
    searchTimer.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `${API_BASE}/api/v${API_VER}/User/Search?query=${encodeURIComponent(q)}&search=${encodeURIComponent(q)}&pageSize=10`,
          { headers: await authHeaders() }
        );
        const json = await res.json();
        const list: any[] =
          Array.isArray(json?.items)       ? json.items      :
          Array.isArray(json?.data?.items) ? json.data.items :
          Array.isArray(json?.data)        ? json.data       :
          Array.isArray(json)              ? json            : [];
        // Normalise so AddPanel always has fullName + userId
        const normalised = list.map((u: any) => ({
          ...u,
          fullName: u.fullName ?? u.name ?? u.userName ?? u.email ?? "—",
          userId:   u.userId   ?? u.id,
          fdhId:    u.fdhId    ?? u.userName,
        }));
        setAddAdminResults(normalised);
      } catch { setAddAdminResults([]); }
    }, 350);
  };

  const addAdmin = async (user: any) => {
    if (curAdmins.find(a => a.userId === (user.userId ?? user.id))) return;
    try {
      setAdminLoading(true);
      const res = await fetch(`${API_BASE}/api/v${API_VER}/HospitalGroup/PromoteUserToGroupAdmin`,
        { method:"POST", headers: await authHeaders(), body: JSON.stringify({ userId: user.userId ?? user.id, groupId: step2GroupId }) });
      if (!res.ok) throw new Error(`Add admin failed: ${await readErrorBody(res)}`);
      setCurAdmins(prev => [...prev, { userId: user.userId ?? user.id, fullName: user.fullName ?? user.name ?? "", fdhId: user.fdhId }]);
      setAddAdminQuery(""); setAddAdminResults([]); setShowAdminPanel(false);
    } catch (e: any) { Alert.alert("Error", e?.message); }
    finally { setAdminLoading(false); }
  };

  const removeAdmin = async (userId: number) => {
    try {
      setAdminLoading(true);
      const res = await fetch(`${API_BASE}/api/v${API_VER}/HospitalGroup/${step2GroupId}/RemoveAdminAssociation`,
        { method:"POST", headers: await authHeaders(), body: JSON.stringify({ userId }) });
      if (!res.ok) throw new Error(`Remove admin failed: ${await readErrorBody(res)}`);
      setCurAdmins(prev => prev.filter(a => a.userId !== userId));
    } catch (e: any) { Alert.alert("Error", e?.message); }
    finally { setAdminLoading(false); }
  };

  // ── Branch ops ─────────────────────────────────────────────────────────────
  // FIX: debounced search
  const searchOrgsToAdd = (q: string) => {
    setAddBranchQuery(q);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if (q.trim().length < 2) { setAddBranchResults([]); return; }
    searchTimer.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `${API_BASE}/api/v${API_VER}/Organization/listing?search=${encodeURIComponent(q)}&pageSize=10`,
          { headers: await authHeaders() }
        );
        const json = await res.json();
        const list: any[] =
          Array.isArray(json?.items)       ? json.items      :
          Array.isArray(json?.data?.items) ? json.data.items :
          Array.isArray(json?.data)        ? json.data       :
          Array.isArray(json)              ? json            : [];
        // "orgId" from Organisation listing IS the FHIR org ID the AddHospital API needs
        const normalised = list.map((o: any) => ({
          ...o,
          hospitalOrgFhirId: Number(o.orgId ?? o.hospitalOrgFhirId ?? o.orgFhirId ?? o.fhirId ?? o.id ?? 0),
          name: o.organizationName ?? o.name ?? o.hospitalName ?? "—",
        }));
        setAddBranchResults(normalised);
      } catch { setAddBranchResults([]); }
    }, 350);
  };

  const addBranch = async (org: any) => {
    // org.hospitalOrgFhirId is already normalised from orgId in searchOrgsToAdd
    const fhirId = Number(org.hospitalOrgFhirId);
    if (!fhirId || fhirId <= 0) { Alert.alert("Error", "Could not determine hospital FHIR ID."); return; }
    const storeKey = String(fhirId);
    if (curBranches.find(b => b.organizationId === storeKey)) return;
    try {
      setBranchLoading(true);
      const res = await fetch(`${API_BASE}/api/v${API_VER}/HospitalGroup/${step2GroupId}/AddHospital`,
        { method:"POST", headers: await authHeaders(),
          body: JSON.stringify({ hospitalOrgFhirId: fhirId }) });
      if (!res.ok) throw new Error(`Add branch failed: ${await readErrorBody(res)}`);
      setCurBranches(prev => [...prev, { organizationId: storeKey, name: org.name ?? org.organizationName ?? "" }]);
      setAddBranchQuery(""); setAddBranchResults([]); setShowBranchPanel(false);
    } catch (e: any) { Alert.alert("Error", e?.message); }
    finally { setBranchLoading(false); }
  };

  const removeBranch = async (organizationId: string) => {
    try {
      setBranchLoading(true);
      // organizationId stored as the fhirId string — send it as hospitalOrgFhirId
      const res = await fetch(`${API_BASE}/api/v${API_VER}/HospitalGroup/${step2GroupId}/RemoveHospital`,
        { method:"POST", headers: await authHeaders(),
          body: JSON.stringify({ hospitalOrgFhirId: Number(organizationId) }) });
      if (!res.ok) throw new Error(`Remove branch failed: ${await readErrorBody(res)}`);
      setCurBranches(prev => prev.filter(b => b.organizationId !== organizationId));
    } catch (e: any) { Alert.alert("Error", e?.message); }
    finally { setBranchLoading(false); }
  };

  const handleFinish = () => { setStep2Open(false); fetchGroups(); };

  // ── Popup helpers for admins / branches ──────────────────────────────────
  const showAdminsPopup = (g: HospitalGroup) => {
    if (g.admins.length === 0) {
      Alert.alert("Admins (0)", "No admins assigned to this group.", [{ text: "OK" }]);
      return;
    }
    const nameList = g.admins.map((a, i) => `${i + 1}. ${a.fullName}`).join("\n");
    Alert.alert(`Admins (${g.admins.length})`, nameList, [{ text: "Close" }]);
  };

  const showBranchesPopup = (g: HospitalGroup) => {
    if (g.branches.length === 0) {
      Alert.alert("Branches (0)", "No branches assigned to this group.", [{ text: "OK" }]);
      return;
    }
    const nameList = g.branches.map((b, i) => `${i + 1}. ${b.name}`).join("\n");
    Alert.alert(`Branches (${g.branches.length})`, nameList, [{ text: "Close" }]);
  };

  const pageNums = () => {
    const nums: number[] = [];
    const start = Math.max(1, page - 1);
    const end   = Math.min(totalPages, page + 1);
    for (let i = start; i <= end; i++) nums.push(i);
    return nums;
  };

  // ── Card row renderer ─────────────────────────────────────────────────────
  const renderRow = ({ item: g, index: idx }: { item: HospitalGroup; index: number }) => {
    return (
      <View style={[s.card, idx > 0 && { marginTop: 10 }]}>

        {/* SECTION 1 — Avatar + Name + Actions */}
        <View style={s.sec1}>
          <View style={[s.rowAvatar, { backgroundColor: avatarColor(g.name) }]}>
            <Text style={s.rowAvatarTxt}>{initials(g.name)}</Text>
          </View>
          <Text style={s.rowNameTxt} numberOfLines={1}>{g.name}</Text>
          <View style={s.actionBtns}>
            <TouchableOpacity style={s.editBtn} onPress={() => openEdit(g)}>
              <Ionicons name="pencil-outline" size={14} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity style={s.delBtn} onPress={() => handleDelete(g.groupId, g.name)}>
              <Ionicons name="trash-outline" size={14} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* SECTION 2 — Created / Edited meta (compact) */}
        <View style={s.sec2}>
          <View style={s.metaCell}>
            <Text style={s.metaLabel}>CREATED ON</Text>
            <Text style={s.metaVal} numberOfLines={1}>{fmtDate(g.createdAt)}</Text>
          </View>
          <View style={s.metaSep} />
          <View style={s.metaCell}>
            <Text style={s.metaLabel}>CREATED BY</Text>
            <Text style={s.metaVal} numberOfLines={1}>{g.createdBy || "—"}</Text>
          </View>
          <View style={s.metaSep} />
          <View style={s.metaCell}>
            <Text style={s.metaLabel}>EDITED ON</Text>
            <Text style={s.metaVal} numberOfLines={1}>{g.updatedAt ? fmtDate(g.updatedAt) : "—"}</Text>
          </View>
          <View style={s.metaSep} />
          <View style={s.metaCell}>
            <Text style={s.metaLabel}>EDITED BY</Text>
            <Text style={s.metaVal} numberOfLines={1}>{g.updatedBy || "—"}</Text>
          </View>
        </View>

        {/* SECTION 3 — Admins & Branches popup buttons */}
        <View style={s.sec3}>
          <TouchableOpacity
            style={[s.popBtn, { backgroundColor: colors.primary + "15", borderColor: colors.primary + "50" }]}
            onPress={() => showAdminsPopup(g)}
            activeOpacity={0.7}
          >
            <Ionicons name="person-outline" size={12} color={colors.primary} />
            <Text style={[s.popBtnTxt, { color: colors.primary }]}>
              Admins ({g.admins.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[s.popBtn, { backgroundColor: "#10B98115", borderColor: "#10B98150" }]}
            onPress={() => showBranchesPopup(g)}
            activeOpacity={0.7}
          >
            <Ionicons name="business-outline" size={12} color="#10B981" />
            <Text style={[s.popBtnTxt, { color: "#10B981" }]}>
              Branches ({g.branches.length})
            </Text>
          </TouchableOpacity>
        </View>

      </View>
    );
  };

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safeArea}>

        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity style={s.backBox} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={18} color={colors.primary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>Group Directories</Text>
            <Text style={s.headerSub}>Manage hospital, lab, and pharmacy group networks.</Text>
          </View>
        </View>

        {/* Tabs — Hospital / Lab / Pharmacy */}
        <View style={s.tabRow}>
          {GROUP_TABS.map(tab => (
            <TouchableOpacity
              key={tab}
              style={s.tabBtn}
              onPress={() => setActiveTab(tab)}
              activeOpacity={0.7}
            >
              <Text style={[s.tabTxt, activeTab === tab && { color: colors.primary, fontWeight: "700" }]}>
                {tab}
              </Text>
              {activeTab === tab && <View style={[s.tabIndicator, { backgroundColor: colors.primary }]} />}
            </TouchableOpacity>
          ))}
        </View>

        {/* Search + New Group button on same row */}
        <View style={s.toolbarRow}>
          <View style={s.searchWrap}>
            <Ionicons name="search-outline" size={15} color={isDark ? "#64748B" : "#9CA3AF"} />
            <TextInput
              style={s.searchInput}
              placeholder="Search groups…"
              placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
              value={search}
              onChangeText={v => { setSearch(v); setPage(1); }}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch("")}>
                <Ionicons name="close-circle" size={15} color={isDark ? "#64748B" : "#9CA3AF"} />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity style={[s.createBtn, { backgroundColor: colors.primary }]} onPress={openCreate}>
            <Ionicons name="add" size={16} color="#fff" />
            <Text style={s.createBtnTxt}>New Group</Text>
          </TouchableOpacity>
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
            <Text style={[s.centerText, { color:"#EF4444" }]}>{error}</Text>
            <TouchableOpacity style={[s.retryBtn, { backgroundColor: colors.primary }]} onPress={fetchGroups}>
              <Text style={s.retryTxt}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={groups}
            keyExtractor={g => g.groupId}
            renderItem={renderRow}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.listContent}
            ListEmptyComponent={
              <View style={s.centerState}>
                <Ionicons name="medical-outline" size={40} color={isDark ? "#334155" : "#CBD5E1"} />
                <Text style={s.centerText}>No {activeTab.toLowerCase()} groups found</Text>
              </View>
            }
            ListFooterComponent={
              total > 0 ? (
                <View style={s.footer}>
                  <Text style={s.footerCount}>
                    {(page - 1) * perPage + 1}–{Math.min(page * perPage, total)} of {total} groups
                  </Text>
                  <View style={s.pageRow}>
                    <View>
                      <TouchableOpacity style={s.ppBtn} onPress={() => setShowPPicker(v => !v)}>
                        <Text style={s.ppTxt}>{perPage}/pg</Text>
                        <Ionicons name={showPPicker ? "chevron-up" : "chevron-down"} size={10} color={isDark ? "#94A3B8" : "#6B7280"} />
                      </TouchableOpacity>
                      {showPPicker && (
                        <View style={s.ppDropdown}>
                          {PER_PAGE_OPTIONS.map(opt => (
                            <TouchableOpacity key={opt}
                              style={[s.ppOpt, perPage === opt && s.ppOptActive]}
                              onPress={() => { setPerPage(opt); setPage(1); setShowPPicker(false); }}>
                              <Text style={[s.ppOptTxt, perPage === opt && { color: colors.primary, fontWeight:"700" }]}>
                                {opt}/page
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      )}
                    </View>
                    <TouchableOpacity style={[s.pageBtn, page === 1 && s.pageDis]} disabled={page === 1}
                      onPress={() => setPage(p => Math.max(1, p - 1))}>
                      <Ionicons name="chevron-back" size={14} color={isDark ? "#94A3B8" : "#374151"} />
                    </TouchableOpacity>
                    {pageNums().map(pg => (
                      <TouchableOpacity key={pg}
                        style={[s.pageNumBtn, pg === page && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                        onPress={() => setPage(pg)}>
                        <Text style={[s.pageNumTxt, pg === page && { color:"#fff", fontWeight:"700" }]}>{pg}</Text>
                      </TouchableOpacity>
                    ))}
                    <TouchableOpacity style={[s.pageBtn, page === totalPages && s.pageDis]} disabled={page === totalPages}
                      onPress={() => setPage(p => Math.min(totalPages, p + 1))}>
                      <Ionicons name="chevron-forward" size={14} color={isDark ? "#94A3B8" : "#374151"} />
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null
            }
          />
        )}

        {/* ══ MODAL 1 — Group name / info ══ */}
        <Modal visible={step1Open} transparent animationType="fade" onRequestClose={() => setStep1Open(false)}>
          <View style={s.overlay}>
            <View style={s.mCard}>
              <View style={s.mHead}>
                <Text style={[s.mTitle, { color: colors.primary }]}>
                  {editingId ? "Edit Group" : "New group"}
                </Text>
                <TouchableOpacity
                  onPress={() => setStep1Open(false)}
                  style={s.mCloseBtn}
                >
                  <Ionicons name="close" size={20} color="#B91C1C" />
                </TouchableOpacity>
              </View>

              <Text style={s.mLabel}>Group Type <Text style={{ color:"#EF4444" }}>*</Text></Text>
              <View style={s.typeRow}>
                {GROUP_TABS.map(t => (
                  <TouchableOpacity
                    key={t}
                    style={[
                      s.typeChip,
                      groupTypeSel === t && { backgroundColor: colors.primary, borderColor: colors.primary },
                    ]}
                    onPress={() => setGroupTypeSel(t)}
                  >
                    <Text style={[s.typeChipTxt, groupTypeSel === t && { color:"#fff", fontWeight:"700" }]}>
                      {t}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={s.mLabel}>Group Name <Text style={{ color:"#EF4444" }}>*</Text></Text>
              <TextInput style={s.mInput} value={groupName} onChangeText={setGroupName}
                placeholder="Enter group name" placeholderTextColor={isDark ? "#475569" : "#9CA3AF"} />
              <Text style={s.mLabel}>Info</Text>
              <TextInput style={s.mInput} value={groupInfo} onChangeText={setGroupInfo}
                placeholder="Brief description (optional)" placeholderTextColor={isDark ? "#475569" : "#9CA3AF"} />
              <Text style={s.mLabel}>Remarks</Text>
              <TextInput style={[s.mInput, { height: 80, textAlignVertical:"top" }]}
                value={groupRemarks} onChangeText={setGroupRemarks} multiline
                placeholder="Additional remarks (optional)" placeholderTextColor={isDark ? "#475569" : "#9CA3AF"} />
              <View style={s.mBtnRow}>
                <TouchableOpacity style={s.mCancelBtn} onPress={() => setStep1Open(false)}>
                  <Text style={s.mCancelTxt}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.mSaveBtn, { backgroundColor: colors.primary }, step1Loading && { opacity:0.7 }]}
                  onPress={handleStep1Save} disabled={step1Loading}>
                  {step1Loading
                    ? <ActivityIndicator color="#fff" size="small" />
                    : <Text style={s.mSaveTxt}>Save & Continue</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* ══ MODAL 2 — Admins & Branches ══ */}
        <Modal visible={step2Open} transparent animationType="fade" onRequestClose={handleFinish}>
          <View style={s.overlay}>
            <View style={s.m2Card}>
              <View style={s.m2Head}>
                <Text style={[s.m2Title, { color: colors.primary }]} numberOfLines={1}>
                  {step2GroupName || "New group"}
                </Text>
                <TouchableOpacity onPress={handleFinish} hitSlop={{ top:10, bottom:10, left:10, right:10 }}>
                  <Ionicons name="close-circle-outline" size={24} color={isDark ? "#64748B" : "#9CA3AF"} />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                {/* Admins */}
                <View style={s.m2Section}>
                  <View style={s.m2SecHead}>
                    <Text style={s.m2SecTitle}>Group Admins</Text>
                    <TouchableOpacity
                      style={[s.m2AddBtn, { borderColor: colors.primary + "60", backgroundColor: colors.primary + "12" }]}
                      onPress={() => {
                        setShowAdminPanel(v => !v);
                        setAddAdminQuery(""); setAddAdminResults([]);
                        setShowBranchPanel(false);
                      }}
                    >
                      <Text style={[s.m2AddTxt, { color: colors.primary }]}>+ Add New</Text>
                    </TouchableOpacity>
                  </View>

                  {/* FIX: pass colors, isDark, s as props — no remount */}
                  {showAdminPanel && (
                    <AddPanel
                      query={addAdminQuery}
                      onChangeQuery={searchUsersToAdd}
                      results={addAdminResults}
                      onAdd={addAdmin}
                      loading={adminLoading}
                      placeholder="Search users…"
                      colors={colors}
                      isDark={isDark}
                      s={s}
                    />
                  )}

                  <View style={s.m2SearchBox}>
                    <TextInput style={s.m2SearchInput} placeholder="Search added admins..."
                      placeholderTextColor={isDark ? "#475569" : "#BBBDC0"}
                      value={adminSearch} onChangeText={setAdminSearch} />
                  </View>
                  {adminLoading && <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical:8 }} />}
                  {curAdmins.length === 0 ? (
                    <View style={s.m2EmptyRow}>
                      <Ionicons name="person-outline" size={18} color={isDark ? "#334155" : "#CBD5E1"} />
                      <Text style={s.m2EmptyTxt}>No admins yet</Text>
                    </View>
                  ) : (
                    (() => {
                      const q = adminSearch.trim().toLowerCase();
                      const filtered = curAdmins.filter(a =>
                        !q ||
                        a.fullName.toLowerCase().includes(q) ||
                        (a.fdhId ?? "").toLowerCase().includes(q)
                      );
                      if (filtered.length === 0) {
                        return (
                          <View style={s.m2EmptyRow}>
                            <Ionicons name="search-outline" size={18} color={isDark ? "#334155" : "#CBD5E1"} />
                            <Text style={s.m2EmptyTxt}>No admins match "{adminSearch}"</Text>
                          </View>
                        );
                      }
                      return filtered.map((a, i) => (
                        <View key={i} style={s.m2Item}>
                          <View style={[s.m2Avatar, { backgroundColor: avatarColor(a.fullName) }]}>
                            <Text style={s.m2AvatarTxt}>{initials(a.fullName)}</Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={s.m2ItemName} numberOfLines={1}>{a.fullName}</Text>
                            {!!a.fdhId && (
                              <Text style={s.m2ItemSub} numberOfLines={1}>{a.fdhId}</Text>
                            )}
                          </View>
                          <TouchableOpacity style={s.m2TrashBtn} onPress={() => removeAdmin(a.userId)}>
                            <Ionicons name="trash-outline" size={14} color="#EF4444" />
                          </TouchableOpacity>
                        </View>
                      ));
                    })()
                  )}
                </View>

                <View style={s.m2Divider} />

                {/* Branches */}
                <View style={s.m2Section}>
                  <View style={s.m2SecHead}>
                    <Text style={s.m2SecTitle}>Branches</Text>
                    <TouchableOpacity
                      style={[s.m2AddBtn, { borderColor: colors.primary + "60", backgroundColor: colors.primary + "12" }]}
                      onPress={() => {
                        setShowBranchPanel(v => !v);
                        setAddBranchQuery(""); setAddBranchResults([]);
                        setShowAdminPanel(false);
                      }}
                    >
                      <Text style={[s.m2AddTxt, { color: colors.primary }]}>+ Add New</Text>
                    </TouchableOpacity>
                  </View>

                  {/* FIX: pass colors, isDark, s as props — no remount */}
                  {showBranchPanel && (
                    <AddPanel
                      query={addBranchQuery}
                      onChangeQuery={searchOrgsToAdd}
                      results={addBranchResults}
                      onAdd={addBranch}
                      loading={branchLoading}
                      placeholder="Search hospitals…"
                      colors={colors}
                      isDark={isDark}
                      s={s}
                    />
                  )}

                  <View style={s.m2SearchBox}>
                    <TextInput style={s.m2SearchInput} placeholder="Search added branches..."
                      placeholderTextColor={isDark ? "#475569" : "#BBBDC0"}
                      value={branchSearch} onChangeText={setBranchSearch} />
                  </View>
                  {branchLoading && <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical:8 }} />}
                  {curBranches.length === 0 ? (
                    <View style={s.m2EmptyRow}>
                      <Ionicons name="business-outline" size={18} color={isDark ? "#334155" : "#CBD5E1"} />
                      <Text style={s.m2EmptyTxt}>No branches yet</Text>
                    </View>
                  ) : (
                    curBranches
                      .filter(b => !branchSearch || b.name.toLowerCase().includes(branchSearch.toLowerCase()))
                      .map((b, i) => (
                        <View key={i} style={s.m2Item}>
                          <View style={[s.m2Avatar, { backgroundColor: avatarColor(b.name) }]}>
                            <Text style={s.m2AvatarTxt}>{initials(b.name)}</Text>
                          </View>
                          <Text style={s.m2ItemName} numberOfLines={2}>{b.name}</Text>
                          <TouchableOpacity style={s.m2TrashBtn} onPress={() => removeBranch(b.organizationId)}>
                            <Ionicons name="trash-outline" size={14} color="#EF4444" />
                          </TouchableOpacity>
                        </View>
                      ))
                  )}
                </View>
              </ScrollView>

              <TouchableOpacity
                style={[s.m2FinishBtn, { backgroundColor: colors.primary }]}
                onPress={handleFinish} activeOpacity={0.85}>
                <Text style={s.m2FinishTxt}>Finish & Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
function styles(colors: any, isDark: boolean) {
  const PRIMARY  = colors.primary    ?? "#2563EB";
  const TEXT     = colors.text       ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED    = colors.textMuted  ?? (isDark ? "#64748B" : "#6B7280");
  const BG       = colors.background ?? (isDark ? "#0D1117" : "#F1F5F9");
  const SURFACE  = isDark ? "#1E293B" : "#FFFFFF";
  const BORDER   = isDark ? "#273449" : "#E5E7EB";
  const INPUT_BG = isDark ? "#0F172A" : "#F8FAFC";

  return StyleSheet.create({
    safeArea: { flex:1, backgroundColor:BG },

    // Header
    header: {
      flexDirection:"row", alignItems:"center", gap:10,
      paddingHorizontal:14, paddingVertical:12,
      backgroundColor:SURFACE, borderBottomWidth:1, borderBottomColor:BORDER,
    },
    backBox: {
      width:34, height:34, borderRadius:8,
      backgroundColor: PRIMARY+"18", alignItems:"center", justifyContent:"center",
    },
    headerTitle: { fontSize:15, fontWeight:"700", color:TEXT },
    headerSub:   { fontSize:11, color:MUTED, marginTop:1 },

    // Tabs
    tabRow: {
      flexDirection:"row", alignItems:"center",
      paddingHorizontal:14,
      backgroundColor:SURFACE, borderBottomWidth:1, borderBottomColor:BORDER,
    },
    tabBtn: {
      paddingHorizontal:14, paddingVertical:12,
      alignItems:"center",
    },
    tabTxt: { fontSize:13, fontWeight:"600", color:MUTED },
    tabIndicator: { height:2, width:"100%", borderRadius:2, marginTop:8 },

    // Toolbar
    toolbarRow: {
      flexDirection:"row", alignItems:"center", gap:10,
      paddingHorizontal:12, paddingVertical:10,
      backgroundColor:SURFACE, borderBottomWidth:1, borderBottomColor:BORDER,
    },
    searchWrap: {
      flex:1, flexDirection:"row", alignItems:"center", gap:8,
      paddingHorizontal:12, paddingVertical:9,
      backgroundColor:INPUT_BG, borderRadius:8, borderWidth:1, borderColor:BORDER,
    },
    searchInput: { flex:1, fontSize:13, color:TEXT, padding:0 },
    createBtn: {
      flexDirection:"row", alignItems:"center", gap:5,
      borderRadius:8, paddingHorizontal:14, paddingVertical:10,
      flexShrink:0,
    },
    createBtnTxt: { color:"#fff", fontSize:13, fontWeight:"700" },

    // List
    listContent: { paddingHorizontal:12, paddingBottom:16, paddingTop:8 },

    // Card
    card: {
      backgroundColor:SURFACE, borderRadius:12,
      borderWidth:1, borderColor:BORDER, overflow:"hidden",
    },

    // Section 1 — Avatar + Name + Actions
    sec1: {
      flexDirection:"row", alignItems:"center", gap:10,
      paddingHorizontal:14, paddingVertical:12,
      borderBottomWidth:1, borderBottomColor:BORDER,
    },
    rowAvatar:    { width:36, height:36, borderRadius:9, alignItems:"center", justifyContent:"center", flexShrink:0 },
    rowAvatarTxt: { fontSize:12, fontWeight:"800", color:"#1E293B" },
    rowNameTxt:   { flex:1, fontSize:14, fontWeight:"700", color:TEXT },
    actionBtns:   { flexDirection:"row", gap:6, flexShrink:0 },
    editBtn: { width:32, height:32, borderRadius:8, backgroundColor:PRIMARY, alignItems:"center", justifyContent:"center" },
    delBtn:  { width:32, height:32, borderRadius:8, backgroundColor:"#EF4444", alignItems:"center", justifyContent:"center" },

    // Section 2 — Compact meta row
    sec2: {
      flexDirection:"row", alignItems:"stretch",
      borderBottomWidth:1, borderBottomColor:BORDER,
    },
    metaCell: {
      flex:1, paddingHorizontal:7, paddingVertical:7,
      justifyContent:"center",
    },
    metaSep: { width:1, backgroundColor:BORDER },
    metaLabel: {
      fontSize:8, fontWeight:"700", color:MUTED,
      marginBottom:2, textTransform:"uppercase", letterSpacing:0.4,
    },
    metaVal: { fontSize:10, fontWeight:"600", color:TEXT },

    // Section 3 — Admin & Branch popup buttons
    sec3: {
      flexDirection:"row", alignItems:"center", justifyContent:"center",
      gap:10, paddingVertical:10, paddingHorizontal:14,
    },
    popBtn: {
      flex:1, flexDirection:"row", alignItems:"center", justifyContent:"center",
      gap:5, paddingVertical:8, borderRadius:8, borderWidth:1,
    },
    popBtnTxt: { fontSize:12, fontWeight:"700" },

    // Footer / pagination
    footer: {
      flexDirection:"row", alignItems:"center", justifyContent:"space-between",
      paddingHorizontal:12, paddingVertical:14, flexWrap:"wrap", gap:8,
      backgroundColor:SURFACE, borderTopWidth:1, borderTopColor:BORDER,
    },
    footerCount: { fontSize:12, color:MUTED },
    pageRow:     { flexDirection:"row", alignItems:"center", gap:4 },
    ppBtn: {
      flexDirection:"row", alignItems:"center", gap:3,
      borderWidth:1, borderColor:BORDER, borderRadius:6,
      paddingHorizontal:8, paddingVertical:6, backgroundColor:SURFACE,
    },
    ppTxt:      { fontSize:11, color:TEXT },
    ppDropdown: {
      position:"absolute", bottom:38, left:0, zIndex:999,
      backgroundColor:SURFACE, borderWidth:1, borderColor:BORDER, borderRadius:8,
      shadowColor:"#000", shadowOffset:{width:0,height:2}, shadowOpacity:0.12, shadowRadius:6, elevation:8,
      minWidth:100, overflow:"hidden",
    },
    ppOpt:       { paddingHorizontal:12, paddingVertical:10, borderBottomWidth:1, borderBottomColor:BORDER },
    ppOptActive: { backgroundColor: PRIMARY+"15" },
    ppOptTxt:    { fontSize:12, color:TEXT },
    pageBtn: {
      width:32, height:32, borderRadius:6, borderWidth:1, borderColor:BORDER,
      backgroundColor:SURFACE, alignItems:"center", justifyContent:"center",
    },
    pageDis:    { opacity:0.3 },
    pageNumBtn: {
      width:32, height:32, borderRadius:6, borderWidth:1, borderColor:BORDER,
      backgroundColor:SURFACE, alignItems:"center", justifyContent:"center",
    },
    pageNumTxt: { fontSize:12, color:TEXT },

    // Empty / error states
    centerState: { alignItems:"center", justifyContent:"center", gap:8, padding:40, minHeight:180 },
    centerText:  { fontSize:13, color:MUTED },
    retryBtn:    { paddingHorizontal:18, paddingVertical:8, borderRadius:8, marginTop:4 },
    retryTxt:    { color:"#fff", fontWeight:"600", fontSize:13 },

    // ── Modal 1 ──────────────────────────────────────────────────────────────
    overlay: { flex:1, backgroundColor:"rgba(0,0,0,0.5)", alignItems:"center", justifyContent:"center" },
    mCard: {
      width:"88%", backgroundColor:SURFACE, borderRadius:16, padding:20,
      shadowColor:"#000", shadowOffset:{width:0,height:4}, shadowOpacity:0.2, shadowRadius:12, elevation:12,
    },
    mHead:      { flexDirection:"row", alignItems:"center", justifyContent:"space-between", marginBottom:16 },
    mTitle:     { fontSize:18, fontWeight:"800" },
    mCloseBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: "#FCA5A5",
      alignItems: "center",
      justifyContent: "center",
    },
    mLabel:     { fontSize:13, fontWeight:"600", color:TEXT, marginBottom:6 },
    mInput: {
      borderWidth:1, borderColor:BORDER, borderRadius:8,
      paddingHorizontal:12, paddingVertical: Platform.OS==="android" ? 9 : 12,
      fontSize:14, color:TEXT, backgroundColor:INPUT_BG, marginBottom:12,
    },
    typeRow: { flexDirection:"row", gap:8, marginBottom:14 },
    typeChip: {
      flex:1, paddingVertical:9, borderRadius:8, alignItems:"center",
      borderWidth:1, borderColor:BORDER, backgroundColor:INPUT_BG,
    },
    typeChipTxt: { fontSize:12, fontWeight:"600", color:TEXT },
    mBtnRow:    { flexDirection:"row", gap:10, marginTop:4 },
    mCancelBtn: { flex:1, borderWidth:1, borderColor:"#FFE1E0", borderRadius:8, paddingVertical:12, alignItems:"center", backgroundColor:"#FFE1E0" },
    mCancelTxt: { color:"#EF4444", fontWeight:"600", fontSize:14 },
    mSaveBtn:   { flex:1.6, borderRadius:8, borderWidth:0.5, borderColor:"#BFDDFF", paddingVertical:12, alignItems:"center", backgroundColor:"#BFDDFF" },
    mSaveTxt:   { color:"#E2F0FF", fontWeight:"700", fontSize:14 },

    // ── Modal 2 ──────────────────────────────────────────────────────────────
    m2Card: {
      width: SCREEN_W - 32, maxHeight: "88%",
      backgroundColor:SURFACE, borderRadius:16, padding:20,
      shadowColor:"#000", shadowOffset:{width:0,height:6}, shadowOpacity:0.22, shadowRadius:16, elevation:16,
    },
    m2Head: { flexDirection:"row", alignItems:"center", justifyContent:"space-between", marginBottom:16 },
    m2Title: { fontSize:20, fontWeight:"800", flex:1, marginRight:12 },
    m2Section: { paddingVertical:12 },
    m2Divider: { height:1, backgroundColor:BORDER, marginVertical:4 },
    m2SecHead: { flexDirection:"row", alignItems:"center", justifyContent:"space-between", marginBottom:10 },
    m2SecTitle: { fontSize:14, fontWeight:"700", color:TEXT },
    m2AddBtn: { borderWidth:1, borderRadius:16, paddingHorizontal:10, paddingVertical:5 },
    m2AddTxt: { fontSize:12, fontWeight:"600" },
    m2SearchBox: {
      borderWidth:1, borderColor:BORDER, borderRadius:8,
      paddingHorizontal:12, paddingVertical: Platform.OS==="android" ? 8 : 10,
      backgroundColor:INPUT_BG, marginBottom:8,
    },
    m2SearchInput: { fontSize:13, color:TEXT, padding:0 },
    m2EmptyRow: { flexDirection:"row", alignItems:"center", gap:6, paddingVertical:12 },
    m2EmptyTxt: { fontSize:13, color:MUTED, fontStyle:"italic" },
    m2Item: {
      flexDirection:"row", alignItems:"center", gap:10,
      paddingVertical:10, borderBottomWidth:1, borderBottomColor:BORDER,
    },
    m2Avatar: { width:34, height:34, borderRadius:17, alignItems:"center", justifyContent:"center", flexShrink:0 },
    m2AvatarTxt: { fontSize:11, fontWeight:"800", color:"#1E293B" },
    m2ItemName:  { fontSize:13, fontWeight:"600", color:TEXT },
    m2ItemSub:   { fontSize:11, color:MUTED, marginTop:1 },
    m2TrashBtn: {
      width:30, height:30, borderRadius:8,
      backgroundColor:"#FEE2E2", alignItems:"center", justifyContent:"center", flexShrink:0,
    },

    // Add-search panel
    addPanel: {
      backgroundColor:INPUT_BG, borderRadius:8, borderWidth:1, borderColor:BORDER,
      padding:8, marginBottom:8,
    },
    addSearchRow: {
      flexDirection:"row", alignItems:"center", gap:6,
      borderWidth:1, borderColor:BORDER, borderRadius:7,
      paddingHorizontal:8, paddingVertical: Platform.OS==="android" ? 6 : 8,
      backgroundColor:SURFACE, marginBottom:6,
    },
    addSearchInput:  { flex:1, fontSize:12, color:TEXT, padding:0 },
    suggRow: {
      flexDirection:"row", alignItems:"center", gap:8, paddingVertical:6,
      borderBottomWidth:1, borderBottomColor:BORDER,
    },
    suggAvatar:    { width:26, height:26, borderRadius:13, alignItems:"center", justifyContent:"center", flexShrink:0 },
    suggAvatarTxt: { fontSize:9, fontWeight:"700", color:"#1E293B" },
    suggName:      { flex:1, fontSize:12, color:TEXT },
    suggAddBtn:    { width:24, height:24, borderRadius:6, alignItems:"center", justifyContent:"center", flexShrink:0 },

    m2FinishBtn:  { borderRadius:12, paddingVertical:16, alignItems:"center", marginTop:16 },
    m2FinishTxt:  { color:"#fff", fontWeight:"700", fontSize:15, letterSpacing:0.3 },
  });
}