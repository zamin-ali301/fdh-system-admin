// app/corporate-admin/sub-admin-dashboard.tsx
import Ionicons from "react-native-vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useThemeLanguage } from "../../context/LangContext";

const API_BASE = "http://68.178.167.169/fdh";

// ── Auth helpers ───────────────────────────────────────────────────────────────
const getToken = async () => {
  try { return await AsyncStorage.getItem("fdh_access_token"); } catch { return null; }
};
const authHeaders = async () => {
  const t = await getToken();
  return { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) };
};
const readErr = async (res: Response) => {
  try {
    const text = await res.text();
    try { const j = JSON.parse(text); return j?.message ?? j?.error ?? JSON.stringify(j); }
    catch { return text || `HTTP ${res.status}`; }
  } catch { return `HTTP ${res.status}`; }
};

const extractList = (json: any): any[] => {
  if (Array.isArray(json?.data?.items))     return json.data.items;
  if (Array.isArray(json?.data?.subAdmins)) return json.data.subAdmins;
  if (Array.isArray(json?.data?.roles))     return json.data.roles;
  if (Array.isArray(json?.data))            return json.data;
  if (Array.isArray(json?.items))           return json.items;
  if (Array.isArray(json?.subAdmins))       return json.subAdmins;
  if (Array.isArray(json?.roles))           return json.roles;
  if (Array.isArray(json?.users))           return json.users;
  if (Array.isArray(json))                  return json;
  return [];
};

const getUserId = async (): Promise<string | null> => {
  try {
    const raw = await AsyncStorage.getItem("fdh_user");
    if (!raw) return null;
    const u = JSON.parse(raw);
    return u?.userId ?? u?.id ?? null;
  } catch { return null; }
};

// Step 1: try every plausible field name directly on the stored user object.
// Step 2: if none match, fall back to RoleSwitch/{userId}/roles, which the
// swagger spec explicitly documents as returning "FHIR/organization linkage"
// per role — we scan its entries for an org id on a Corporate Admin role.
const getCorporateOrgFhirId = async (): Promise<{ id: string | null; debug: string }> => {
  try {
    const raw = await AsyncStorage.getItem("fdh_user");
    console.log("STORED fdh_user RAW:", raw); // TEMP DEBUG — remove once confirmed

    if (raw) {
      const u = JSON.parse(raw);
      const direct =
        u?.organizationFhirId ?? u?.corporateOrgFhirId ?? u?.orgFhirId ??
        u?.fhirOrganizationId ?? u?.organizationId ?? u?.corporateId ??
        u?.fhirResourceId ?? u?.organisationFhirId ?? null;
      if (direct != null) {
        return { id: String(direct), debug: "found directly on fdh_user" };
      }
    }

    // Fallback: ask RoleSwitch for org linkage by userId
    const userId = await getUserId();
    if (!userId) {
      return { id: null, debug: "no userId available to query RoleSwitch fallback" };
    }

    const res = await fetch(`${API_BASE}/api/v1/RoleSwitch/${userId}/roles?applicationId=1`, {
      headers: await authHeaders(),
    });
    if (!res.ok) {
      return { id: null, debug: `RoleSwitch fallback failed: HTTP ${res.status}` };
    }
    const json = await res.json().catch(() => null);
    console.log("ROLESWITCH ROLES RAW:", JSON.stringify(json)); // TEMP DEBUG — remove once confirmed

    const roles = extractList(json);
    const corpRole = roles.find((r: any) => {
      const roleName = (r.roleName ?? r.role ?? "").toString().toLowerCase();
      return roleName.includes("corporate");
    }) ?? roles[0];

    const fromRole =
      corpRole?.organizationFhirId ?? corpRole?.corporateOrgFhirId ?? corpRole?.orgFhirId ??
      corpRole?.fhirOrganizationId ?? corpRole?.organizationId ?? null;

    if (fromRole != null) {
      return { id: String(fromRole), debug: "found via RoleSwitch fallback" };
    }
    return { id: null, debug: "RoleSwitch fallback returned no usable org id" };
  } catch (e: any) {
    return { id: null, debug: `lookup threw: ${e?.message}` };
  }
};

// ── Column definitions (fixed pixel widths — same pattern as cover-letters) ──
const COLS: { label: string; key: keyof SubAdmin; width: number }[] = [
  { label: "NAME",           key: "fullName",      width: 180 },
  { label: "FDH ID",         key: "cnic",          width: 140 },
  { label: "ASSIGNED CASES", key: "assignedCases", width: 140 },
  { label: "STATUS",         key: "isActive",      width: 100 },
];

interface SubAdmin {
  userId:        string;
  fullName:      string;
  cnic:          string;
  assignedCases: number;
  isActive:      boolean;
  email:         string;
  phoneNumber:   string;
  role:          string;
}

// ── Detail Modal (centered popup) ─────────────────────────────────────────────
function DetailModal({ item, colors, onClose }: {
  item: SubAdmin | null; colors: any; onClose: () => void;
}) {
  const [notes, setNotes] = useState("");
  const isActive = item?.isActive !== false;
  const cases    = item?.assignedCases ?? 0;
  const primary  = colors.primary || "#1A56A4";

  return (
    <Modal
      visible={!!item}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={md.backdrop}>
        <View style={[md.card, { backgroundColor: colors.card || "#fff" }]}>

          {/* Modal header */}
          <View style={[md.modalHeader, { borderBottomColor: colors.border || "#e5e7eb" }]}>
            <Text style={[md.modalTitle, { color: colors.text || "#111" }]}>
              Team Member Details
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close" size={20} color={colors.textMuted || "#888"} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={md.body}>

            {item && (
              <>
                {/* Avatar + name */}
                <View style={md.avatarRow}>
                  <View style={[md.avatar, { backgroundColor: primary + "18", borderColor: primary + "40" }]}>
                    <Text style={[md.avatarTxt, { color: primary }]}>
                      {item.fullName.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[md.nameText, { color: colors.text || "#111" }]}>{item.fullName}</Text>
                    <Text style={[md.roleText, { color: colors.textMuted || "#888" }]}>{item.role}</Text>
                  </View>
                  <View style={[md.statusBadge, { backgroundColor: isActive ? "#10B98118" : "#EF444418" }]}>
                    <Text style={[md.statusTxt, { color: isActive ? "#10B981" : "#EF4444" }]}>
                      {isActive ? "Active" : "Inactive"}
                    </Text>
                  </View>
                </View>

                <View style={[md.divider, { backgroundColor: colors.border || "#e5e7eb" }]} />

                {/* Info grid */}
                <View style={md.grid}>
                  {[
                    { label: "User ID",        value: item.userId,        full: true  },
                    { label: "FDH ID / CNIC",  value: item.cnic,          full: false },
                    { label: "Assigned Cases", value: String(cases),      full: false, highlight: cases > 0 },
                    { label: "Email",          value: item.email,         full: true  },
                    { label: "Phone",          value: item.phoneNumber,   full: false },
                    { label: "Role",           value: item.role,          full: false },
                  ].map(({ label, value, full, highlight }) => (
                    <View
                      key={label}
                      style={[
                        md.gridItem,
                        full && md.gridItemFull,
                        { borderColor: colors.border || "#e5e7eb", backgroundColor: colors.background || "#f9fafb" },
                      ]}
                    >
                      <Text style={[md.gridLabel, { color: colors.textMuted || "#888" }]}>{label}</Text>
                      <Text
                        style={[
                          md.gridValue,
                          { color: highlight ? primary : (colors.text || "#111") },
                          highlight && { fontWeight: "800" },
                        ]}
                        numberOfLines={label === "User ID" ? 2 : 1}
                        selectable
                      >
                        {value}
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={[md.divider, { backgroundColor: colors.border || "#e5e7eb" }]} />

                {/* Notes */}
                <Text style={[md.notesLabel, { color: colors.textMuted || "#888" }]}>Notes</Text>
                <TextInput
                  style={[md.notesInput, {
                    borderColor: colors.border || "#e5e7eb",
                    color: colors.text || "#111",
                    backgroundColor: colors.surface || colors.background || "#f9fafb",
                  }]}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Add notes about this team member"
                  placeholderTextColor={colors.textMuted || "#aaa"}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                />

                {/* Actions */}
                <View style={md.actions}>
                  <TouchableOpacity
                    style={[md.btnSecondary, { borderColor: colors.border || "#e5e7eb" }]}
                    onPress={onClose}
                    activeOpacity={0.7}
                  >
                    <Text style={[md.btnSecondaryTxt, { color: colors.text || "#111" }]}>Close</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[md.btnPrimary, { backgroundColor: primary }]}
                    activeOpacity={0.85}
                  >
                    <Text style={md.btnPrimaryTxt}>Save Note</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const md = StyleSheet.create({
  backdrop:      { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center", padding: 20 },
  card:          { width: "100%", maxWidth: 480, borderRadius: 16, overflow: "hidden", elevation: 12, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 20, shadowOffset: { width: 0, height: 8 } },
  modalHeader:   { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  modalTitle:    { fontSize: 15, fontWeight: "700" },
  body:          { padding: 20, paddingBottom: 24 },
  avatarRow:     { flexDirection: "row", alignItems: "center", marginBottom: 16 },
  avatar:        { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", borderWidth: 1.5, marginRight: 12 },
  avatarTxt:     { fontSize: 16, fontWeight: "800" },
  nameText:      { fontSize: 15, fontWeight: "700" },
  roleText:      { fontSize: 12, marginTop: 2 },
  statusBadge:   { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  statusTxt:     { fontSize: 11, fontWeight: "700" },
  divider:       { height: StyleSheet.hairlineWidth, marginVertical: 14 },
  grid:          { flexDirection: "row", flexWrap: "wrap" },
  gridItem:      { width: "50%", padding: 10, borderWidth: StyleSheet.hairlineWidth, marginBottom: -StyleSheet.hairlineWidth, marginRight: -StyleSheet.hairlineWidth },
  gridItemFull:  { width: "100%" },
  gridLabel:     { fontSize: 10, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 3 },
  gridValue:     { fontSize: 12, fontWeight: "600" },
  notesLabel:    { fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 },
  notesInput:    { borderWidth: 1, borderRadius: 8, padding: 10, fontSize: 13, minHeight: 80 },
  actions:       { flexDirection: "row", marginTop: 16 },
  btnSecondary:  { flex: 1, borderWidth: 1, borderRadius: 8, paddingVertical: 11, alignItems: "center", marginRight: 8 },
  btnSecondaryTxt: { fontWeight: "600", fontSize: 14 },
  btnPrimary:    { flex: 2, borderRadius: 8, paddingVertical: 11, alignItems: "center" },
  btnPrimaryTxt: { color: "#fff", fontWeight: "700", fontSize: 14 },
});

// ── Main Screen ───────────────────────────────────────────────────────────────
export default function SubAdminDashboardScreen() {
  const navigation  = useNavigation<any>();
  const { colors }  = useThemeLanguage();

  const [search, setSearch]       = useState("");
  const [selected, setSelected]   = useState<SubAdmin | null>(null);
  const [subAdmins, setSubAdmins] = useState<SubAdmin[]>([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState<string | null>(null);

  // GET /api/v1/Corporate/{corporateOrgFhirId}/sub-admins
  const fetchSubAdmins = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const { id: corpId, debug } = await getCorporateOrgFhirId();
      if (!corpId) {
        throw new Error(`Corporate organization ID not found (${debug}). Check console logs for raw stored data.`);
      }

      const res = await fetch(`${API_BASE}/api/v1/Corporate/${corpId}/sub-admins`, {
        headers: await authHeaders(),
      });
      if (!res.ok) throw new Error(await readErr(res));

      const json = await res.json().catch(() => null);
      console.log("SUB-ADMINS RAW:", JSON.stringify(json)); // TEMP DEBUG — remove once confirmed
      const raw  = extractList(json);

      setSubAdmins(raw.map((u: any) => ({
        userId: String(u.userId ?? u.id ?? Math.random()),
        fullName: u.fullName
          ?? (u.firstName ? `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim() : null)
          ?? u.name ?? "—",
        cnic:          u.cnic ?? u.fdhId ?? u.userName ?? "—",
        assignedCases: u.assignedCases ?? u.assignedCasesCount ?? 0,
        isActive:      u.isActive ?? u.isEnabled ?? true,
        email:         u.email ?? "—",
        phoneNumber:   u.phoneNumber ?? u.mobile ?? u.phone ?? "—",
        role:          u.role ?? u.roleName ?? "Sub Admin",
      })));
    } catch (e: any) {
      setError(e?.message ?? "Failed to load sub admins");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchSubAdmins(); }, [fetchSubAdmins]);

  const filtered = subAdmins.filter((x) => {
    const q = search.toLowerCase();
    return (
      x.fullName.toLowerCase().includes(q) ||
      x.cnic.toLowerCase().includes(q)
    );
  });

  const primary = colors.primary  || "#1A56A4";
  const border  = colors.border   || "#e5e7eb";
  const muted   = colors.textMuted || "#888";
  const txt     = colors.text     || "#111";
  const surf    = colors.surfaceSecondary || colors.surface || "#f9fafb";
  const bg      = colors.background || "#fff";
  const card    = colors.card    || "#fff";
  const topBar  = colors.topBar  || card;

  const renderRow = ({ item, index }: { item: SubAdmin; index: number }) => {
    const isActive = item.isActive !== false;
    const cases    = item.assignedCases ?? 0;

    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => setSelected(item)}
        style={[
          tbl.row,
          { borderBottomColor: colors.borderLight || border },
          index % 2 === 1 && { backgroundColor: surf },
        ]}
      >
        {/* NAME */}
        <Text style={[tbl.cell, { width: COLS[0].width, color: txt }]} numberOfLines={1}>
          {item.fullName}
        </Text>

        {/* FDH ID */}
        <Text style={[tbl.cell, { width: COLS[1].width, color: muted }]} numberOfLines={1}>
          {item.cnic}
        </Text>

        {/* ASSIGNED CASES */}
        <Text style={[tbl.cell, {
          width: COLS[2].width,
          color: cases > 0 ? primary : muted,
          fontWeight: cases > 0 ? "700" : "400",
        }]}>
          {cases}
        </Text>

        {/* STATUS */}
        <View style={[tbl.cell, { width: COLS[3].width, alignItems: "flex-start" as const }]}>
          <View style={[tbl.badge, { backgroundColor: isActive ? "#10B98118" : "#EF444418" }]}>
            <Text style={[tbl.badgeTxt, { color: isActive ? "#10B981" : "#EF4444" }]}>
              {isActive ? "Active" : "Inactive"}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>

      {/* ── Header — identical to cover-letters ── */}
      <View style={[hdr.wrapper, { backgroundColor: topBar, borderBottomColor: border }]}>
        <TouchableOpacity
          style={[hdr.backBtn, { borderColor: border, backgroundColor: colors.primaryLight || surf }]}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={20} color={primary} />
        </TouchableOpacity>
        <View style={hdr.textBox}>
          <Text style={[hdr.title, { color: txt }]}>Sub-Admin Dashboard</Text>
          <Text style={[hdr.subtitle, { color: muted }]} numberOfLines={1} ellipsizeMode="tail">
            View and manage all sub-admins registered under your corporate account
          </Text>
        </View>
        <TouchableOpacity
          style={[hdr.iconBtn, { borderColor: border, backgroundColor: colors.primaryLight || surf }]}
          onPress={() => navigation.navigate("AddSubAdmin")}
          activeOpacity={0.85}
        >
          <Ionicons name="person-add-outline" size={20} color={primary} />
        </TouchableOpacity>
      </View>

      {/* ── Search ── */}
      <View style={[s.searchRow, { borderBottomColor: border }]}>
        <View style={[s.searchBox, { backgroundColor: card, borderColor: border }]}>
          <Ionicons name="search-outline" size={14} color={muted} />
          <TextInput
            style={[s.searchInput, { color: txt }]}
            value={search}
            onChangeText={setSearch}
            placeholder="Search by Name or FDH ID"
            placeholderTextColor={muted}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
              <Ionicons name="close-circle" size={14} color={muted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* ── Body: loading / error / table ── */}
      {loading ? (
        <View style={s.centerBox}>
          <ActivityIndicator size="large" color={primary} />
          <Text style={[s.emptyTxt, { color: muted }]}>Loading sub admins…</Text>
        </View>
      ) : error ? (
        <View style={s.centerBox}>
          <Ionicons name="cloud-offline-outline" size={40} color="#EF4444" />
          <Text style={[s.emptyTxt, { color: "#EF4444", marginTop: 8, textAlign: "center", paddingHorizontal: 20 }]}>
            {error}
          </Text>
          <TouchableOpacity
            style={[s.retryBtn, { backgroundColor: primary }]}
            onPress={fetchSubAdmins}
          >
            <Text style={s.retryTxt}>Try Again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View>
              {/* Table header row */}
              <View style={[tbl.headerRow, {
                backgroundColor: colors.surfaceSecondary || surf,
                borderBottomColor: border,
              }]}>
                {COLS.map((col) => (
                  <Text
                    key={col.label}
                    style={[tbl.headerCell, { width: col.width, color: muted }]}
                    numberOfLines={1}
                  >
                    {col.label}
                  </Text>
                ))}
              </View>

              {/* Data rows */}
              <FlatList
                data={filtered}
                keyExtractor={(item, i) => item.userId + String(i)}
                renderItem={renderRow}
                scrollEnabled={false}
                ListEmptyComponent={
                  <View style={s.emptyBox}>
                    <Ionicons name="people-outline" size={40} color={muted} />
                    <Text style={[s.emptyTxt, { color: muted }]}>No sub admins found.</Text>
                  </View>
                }
              />

              {/* Footer */}
              {filtered.length > 0 && (
                <View style={[tbl.footer, { borderTopColor: border, backgroundColor: card }]}>
                  <Text style={[tbl.footerTxt, { color: muted }]}>
                    {filtered.length} team member{filtered.length !== 1 ? "s" : ""}
                  </Text>
                </View>
              )}
            </View>
          </ScrollView>
        </View>
      )}

      {/* ── Centered detail modal ── */}
      <DetailModal item={selected} colors={colors} onClose={() => setSelected(null)} />
    </SafeAreaView>
  );
}

// ── Header styles (exact match to cover-letters) ──────────────────────────────
const hdr = StyleSheet.create({
  wrapper: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: Platform.OS === "android" ? 44 : 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 8,
    borderWidth: 1,
    alignItems: "center", justifyContent: "center",
    marginRight: 12,
  },
  textBox:  { flex: 1, overflow: "hidden" },
  title:    { fontSize: 16, fontWeight: "700" },
  subtitle: { fontSize: 11, marginTop: 1 },
  iconBtn: {
    width: 36, height: 36, borderRadius: 8,
    borderWidth: 1,
    alignItems: "center", justifyContent: "center",
    marginLeft: 10,
  },
});

// ── Table styles (pixel widths like cover-letters) ────────────────────────────
const tbl = StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 2,
  },
  headerCell: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.3,
    paddingRight: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cell:     { paddingRight: 8, fontSize: 13, justifyContent: "center" as const },
  badge:    { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 },
  badgeTxt: { fontSize: 11, fontWeight: "700" as const },
  footer: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: "center" as const,
  },
  footerTxt: { fontSize: 12 },
});

// ── Search / state styles ──────────────────────────────────────────────────────
const s = StyleSheet.create({
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, fontSize: 13, padding: 0, marginLeft: 6 },
  emptyBox:    { alignItems: "center", paddingVertical: 60, minWidth: 400 },
  emptyTxt:    { fontSize: 14, marginTop: 12 },
  centerBox:   { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  retryBtn:    { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8, marginTop: 12 },
  retryTxt:    { color: "#fff", fontWeight: "700", fontSize: 13 },
});