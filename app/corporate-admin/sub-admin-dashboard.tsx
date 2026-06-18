import React, { useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

// ── Types ─────────────────────────────────────────────────────────────────────
interface SubAdmin {
  userId: string;
  fullName: string;
  cnic: string;
  assignedCases: number;
  isActive: boolean;
  email: string;
  phoneNumber: string;
  role: string;
}

// ── Hardcoded data ────────────────────────────────────────────────────────────
const MOCK_SUB_ADMINS: SubAdmin[] = [
  { userId: "1",  fullName: "Osama Siddique",               cnic: "3740537225881", assignedCases: 0,   isActive: true, email: "osama@example.com",     phoneNumber: "+92-300-0000001", role: "Sub Admin" },
  { userId: "2",  fullName: "Mansoor Anwar",                cnic: "6110166599995", assignedCases: 0,   isActive: true, email: "mansoor@example.com",   phoneNumber: "+92-300-0000002", role: "Sub Admin" },
  { userId: "3",  fullName: "Muhammad Zeeshan Jehangir",    cnic: "3740591315663", assignedCases: 0,   isActive: true, email: "zeeshan@example.com",   phoneNumber: "+92-300-0000003", role: "Sub Admin" },
  { userId: "4",  fullName: "Ahmad Asif Jah",               cnic: "0001112223335", assignedCases: 0,   isActive: true, email: "ahmad@example.com",     phoneNumber: "+92-300-0000004", role: "Sub Admin" },
  { userId: "5",  fullName: "Ayesha Rasool",                cnic: "3740584847224", assignedCases: 0,   isActive: true, email: "ayesha@example.com",    phoneNumber: "+92-300-0000005", role: "Sub Admin" },
  { userId: "6",  fullName: "Hafiz Muhammad Fahad Dawood",  cnic: "3840186187163", assignedCases: 0,   isActive: true, email: "hafiz@example.com",     phoneNumber: "+92-300-0000006", role: "Sub Admin" },
  { userId: "7",  fullName: "Rao Khubaib",                  cnic: "3830314842079", assignedCases: 0,   isActive: true, email: "rao@example.com",       phoneNumber: "+92-300-0000007", role: "Sub Admin" },
  { userId: "8",  fullName: "ADNAN MUZAFFAR",               cnic: "3740552155911", assignedCases: 0,   isActive: true, email: "adnan@example.com",     phoneNumber: "+92-300-0000008", role: "Sub Admin" },
  { userId: "9",  fullName: "Abid Ali",                     cnic: "1234567876543", assignedCases: 0,   isActive: true, email: "abid@example.com",      phoneNumber: "+92-300-0000009", role: "Sub Admin" },
  { userId: "10", fullName: "RIMZA SEERAT",                 cnic: "3730313255692", assignedCases: 1,   isActive: true, email: "rimza@example.com",     phoneNumber: "+92-300-0000010", role: "Sub Admin" },
  { userId: "11", fullName: "Abdul Razzaq Mir",             cnic: "3740567350055", assignedCases: 2,   isActive: true, email: "razzaq@example.com",    phoneNumber: "+92-300-0000011", role: "Sub Admin" },
  { userId: "12", fullName: "Dr. Khurram Sheraz",           cnic: "3740503284735", assignedCases: 3,   isActive: true, email: "khurram@example.com",   phoneNumber: "+92-300-0000012", role: "Sub Admin" },
  { userId: "13", fullName: "Dr. Muhammad Rafiq",           cnic: "4230108399353", assignedCases: 3,   isActive: true, email: "mrafiq@example.com",    phoneNumber: "+92-300-0000013", role: "Sub Admin" },
  { userId: "14", fullName: "Urma Khalid",                  cnic: "3740511071214", assignedCases: 10,  isActive: true, email: "urma@example.com",      phoneNumber: "+92-300-0000014", role: "Sub Admin" },
  { userId: "15", fullName: "Dr. Aansa Ayub",               cnic: "3430140260820", assignedCases: 29,  isActive: true, email: "aansa@example.com",     phoneNumber: "+92-300-0000015", role: "Sub Admin" },
  { userId: "16", fullName: "Haroon R",                     cnic: "6110147305599", assignedCases: 221, isActive: true, email: "haroon1@example.com",   phoneNumber: "+92-300-0000016", role: "Sub Admin" },
  { userId: "17", fullName: "Haroon R",                     cnic: "6110147305599", assignedCases: 221, isActive: true, email: "haroon2@example.com",   phoneNumber: "+92-300-0000017", role: "Sub Admin" },
  { userId: "18", fullName: "Haroon R",                     cnic: "6110147305599", assignedCases: 221, isActive: true, email: "haroon3@example.com",   phoneNumber: "+92-300-0000018", role: "Sub Admin" },
];

// ── Palette ───────────────────────────────────────────────────────────────────
const PRIMARY  = "#1A56A4";
const SUCCESS  = "#10B981";
const DANGER   = "#EF4444";
const BORDER   = "#E5E7EB";
const MUTED    = "#9CA3AF";
const TEXT     = "#111827";
const SURF     = "#F9FAFB";
const WHITE    = "#FFFFFF";

// ── Avatar color pool ─────────────────────────────────────────────────────────
const AVATAR_COLORS = [
  "#1A56A4", "#16A34A", "#D97706", "#9333EA",
  "#DC2626", "#0891B2", "#DB2777", "#65A30D",
];

function avatarBg(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

function getInitials(name: string): string {
  if (!name) return "?";
  return name.split(" ").map((w) => w[0] ?? "").join("").slice(0, 2).toUpperCase();
}

// ── Detail Modal ──────────────────────────────────────────────────────────────
function DetailModal({
  item,
  onClose,
}: {
  item: SubAdmin | null;
  onClose: () => void;
}) {
  const [notes, setNotes] = useState("");

  if (!item) return null;

  const isActive = item.isActive !== false;
  const cases    = item.assignedCases ?? 0;
  const color    = avatarBg(item.fullName);
  const ini      = getInitials(item.fullName);

  const INFO_ROWS = [
    { label: "User ID",        value: item.userId,      full: true  },
    { label: "FDH ID / CNIC",  value: item.cnic,        full: false },
    { label: "Assigned Cases", value: String(cases),    full: false, highlight: cases > 0 },
    { label: "Email",          value: item.email,       full: true  },
    { label: "Phone",          value: item.phoneNumber, full: false },
    { label: "Role",           value: item.role,        full: false },
  ];

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={md.backdrop}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ width: "100%", maxWidth: 480 }}
        >
          <View style={md.card}>
            {/* Drag handle */}
            <View style={md.handle} />

            {/* Header */}
            <View style={md.header}>
              <Text style={md.title}>Team Member Details</Text>
              <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={md.closeIcon}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              contentContainerStyle={md.body}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Avatar row */}
              <View style={md.avatarRow}>
                <View style={[md.avatar, { backgroundColor: color + "22", borderColor: color + "55" }]}>
                  <Text style={[md.avatarTxt, { color }]}>{ini}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={md.name}>{item.fullName}</Text>
                  <Text style={md.roleLabel}>{item.role}</Text>
                </View>
                <View style={[md.badge, { backgroundColor: isActive ? SUCCESS + "22" : DANGER + "22" }]}>
                  <Text style={[md.badgeTxt, { color: isActive ? SUCCESS : DANGER }]}>
                    {isActive ? "Active" : "Inactive"}
                  </Text>
                </View>
              </View>

              <View style={md.divider} />

              {/* Info grid */}
              <View style={md.grid}>
                {INFO_ROWS.map(({ label, value, full, highlight }) => (
                  <View key={label} style={[md.gridCell, full && md.gridCellFull]}>
                    <Text style={md.cellLabel}>{label}</Text>
                    <Text
                      style={[md.cellValue, highlight && { color: PRIMARY, fontWeight: "700" }]}
                      numberOfLines={2}
                      selectable
                    >
                      {value}
                    </Text>
                  </View>
                ))}
              </View>

              <View style={md.divider} />

              {/* Notes */}
              <Text style={md.notesLabel}>Notes</Text>
              <TextInput
                style={md.notesInput}
                value={notes}
                onChangeText={setNotes}
                placeholder="Add notes about this team member"
                placeholderTextColor={MUTED}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />

              {/* Buttons */}
              <View style={md.actions}>
                <TouchableOpacity style={md.btnClose} onPress={onClose} activeOpacity={0.7}>
                  <Text style={md.btnCloseTxt}>Close</Text>
                </TouchableOpacity>
                <TouchableOpacity style={md.btnSave} activeOpacity={0.85}>
                  <Text style={md.btnSaveTxt}>Save Note</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const md = StyleSheet.create({
  backdrop:     { flex: 1, backgroundColor: "rgba(0,0,0,0.52)", justifyContent: "flex-end", alignItems: "center" },
  card:         { width: "100%", backgroundColor: WHITE, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: "hidden" },
  handle:       { width: 40, height: 4, borderRadius: 2, backgroundColor: BORDER, alignSelf: "center", marginTop: 12, marginBottom: 4 },
  header:       { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: BORDER },
  title:        { fontSize: 15, fontWeight: "700", color: TEXT },
  closeIcon:    { fontSize: 16, color: MUTED, paddingHorizontal: 4 },
  body:         { padding: 20, paddingBottom: 36 },
  avatarRow:    { flexDirection: "row", alignItems: "center", marginBottom: 16 },
  avatar:       { width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, alignItems: "center", justifyContent: "center", marginRight: 12 },
  avatarTxt:    { fontSize: 16, fontWeight: "800" },
  name:         { fontSize: 15, fontWeight: "700", color: TEXT },
  roleLabel:    { fontSize: 12, color: MUTED, marginTop: 2 },
  badge:        { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  badgeTxt:     { fontSize: 11, fontWeight: "700" },
  divider:      { height: StyleSheet.hairlineWidth, backgroundColor: BORDER, marginVertical: 14 },
  grid:         { flexDirection: "row", flexWrap: "wrap" },
  gridCell:     { width: "50%", padding: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: BORDER, backgroundColor: SURF, marginBottom: -StyleSheet.hairlineWidth, marginRight: -StyleSheet.hairlineWidth },
  gridCellFull: { width: "100%" },
  cellLabel:    { fontSize: 10, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, color: MUTED, marginBottom: 3 },
  cellValue:    { fontSize: 12, fontWeight: "600", color: TEXT },
  notesLabel:   { fontSize: 11, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.5, color: MUTED, marginBottom: 6 },
  notesInput:   { borderWidth: 1, borderColor: BORDER, borderRadius: 8, padding: 10, fontSize: 13, minHeight: 80, color: TEXT, backgroundColor: SURF },
  actions:      { flexDirection: "row", marginTop: 16, gap: 8 },
  btnClose:     { flex: 1, borderWidth: 1, borderColor: BORDER, borderRadius: 8, paddingVertical: 11, alignItems: "center" },
  btnCloseTxt:  { fontWeight: "600", fontSize: 14, color: TEXT },
  btnSave:      { flex: 2, borderRadius: 8, paddingVertical: 11, alignItems: "center", backgroundColor: PRIMARY },
  btnSaveTxt:   { color: WHITE, fontWeight: "700", fontSize: 14 },
});

// ── Sub Admin Card ─────────────────────────────────────────────────────────────
function SubAdminCard({
  item,
  onPress,
}: {
  item:    SubAdmin;
  onPress: () => void;
}) {
  const isActive = item.isActive !== false;
  const cases    = item.assignedCases ?? 0;
  const color    = avatarBg(item.fullName);
  const ini      = getInitials(item.fullName);

  return (
    <TouchableOpacity style={card.container} onPress={onPress} activeOpacity={0.75}>
      {/* Card header */}
      <View style={card.header}>
        <View style={[card.avatar, { backgroundColor: color + "22", borderColor: color + "55" }]}>
          <Text style={[card.avatarTxt, { color }]}>{ini}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={card.name} numberOfLines={1}>{item.fullName}</Text>
          <Text style={card.role}>{item.role}</Text>
        </View>
        <View style={[card.statusBadge, {
          backgroundColor: isActive ? SUCCESS + "18" : DANGER + "18",
          borderColor:     isActive ? SUCCESS + "44" : DANGER + "44",
        }]}>
          <Text style={[card.statusTxt, { color: isActive ? SUCCESS : DANGER }]}>
            {isActive ? "Active" : "Inactive"}
          </Text>
        </View>
      </View>

      {/* Divider */}
      <View style={card.divider} />

      {/* Metadata grid — 2 col, matching image layout */}
      <View style={card.metaGrid}>
        <View style={card.metaCell}>
          <Text style={card.metaLabel}>FDH ID</Text>
          <Text style={card.metaValue} numberOfLines={1}>{item.cnic}</Text>
        </View>
        <View style={card.metaCell}>
          <Text style={card.metaLabel}>USER ID</Text>
          <Text style={card.metaValue} numberOfLines={1}>{item.userId}</Text>
        </View>
        <View style={card.metaCell}>
          <Text style={card.metaLabel}>ASSIGNED CASES</Text>
          <Text style={[card.metaValue, cases > 0 && { color: PRIMARY, fontWeight: "700" }]}>
            {cases}
          </Text>
        </View>
        <View style={card.metaCell}>
          <Text style={card.metaLabel}>PHONE</Text>
          <Text style={card.metaValue} numberOfLines={1}>{item.phoneNumber}</Text>
        </View>
      </View>

      {/* Action buttons */}
      <View style={card.actionRow}>
        <TouchableOpacity style={[card.actionBtn, card.actionBtnLeft]} onPress={onPress} activeOpacity={0.8}>
          <Text style={[card.actionBtnTxt, { color: PRIMARY }]}>👤 Admins (0)</Text>
        </TouchableOpacity>
        <TouchableOpacity style={card.actionBtn} onPress={onPress} activeOpacity={0.8}>
          <Text style={[card.actionBtnTxt, { color: SUCCESS }]}>🏢 Cases ({cases})</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

const card = StyleSheet.create({
  container: {
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: WHITE,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: "hidden",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 4,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 10,
  },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    borderWidth: 1.5, alignItems: "center", justifyContent: "center",
  },
  avatarTxt:   { fontSize: 15, fontWeight: "800" },
  name:        { fontSize: 15, fontWeight: "700", color: TEXT },
  role:        { fontSize: 12, color: MUTED, marginTop: 2 },
  statusBadge: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1 },
  statusTxt:   { fontSize: 10, fontWeight: "700" },
  divider:     { height: StyleSheet.hairlineWidth, backgroundColor: BORDER },
  metaGrid:    { flexDirection: "row", flexWrap: "wrap" },
  metaCell: {
    width: "50%",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(0,0,0,0.05)",
  },
  metaLabel: {
    fontSize: 9, fontWeight: "700", letterSpacing: 0.5,
    textTransform: "uppercase", color: MUTED, marginBottom: 2,
  },
  metaValue:  { fontSize: 12, fontWeight: "600", color: TEXT },
  actionRow: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0,0,0,0.06)",
  },
  actionBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 11,
  },
  actionBtnLeft: {
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: "rgba(0,0,0,0.08)",
    backgroundColor: PRIMARY + "08",
  },
  actionBtnTxt: { fontSize: 12, fontWeight: "700" },
});

// ── Main Screen ───────────────────────────────────────────────────────────────
export default function SubAdminDashboardScreen() {
  const [search,   setSearch]   = useState("");
  const [selected, setSelected] = useState<SubAdmin | null>(null);

  let navigation: any = null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    navigation = require("@react-navigation/native").useNavigation();
  } catch (_) {}

  const filtered = MOCK_SUB_ADMINS.filter((x) => {
    const q = search.toLowerCase();
    return x.fullName.toLowerCase().includes(q) || x.cnic.includes(q);
  });

  const totalActive   = MOCK_SUB_ADMINS.filter((x) => x.isActive).length;
  const totalInactive = MOCK_SUB_ADMINS.filter((x) => !x.isActive).length;

  return (
    <SafeAreaView style={s.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={WHITE} />

      {/* ── Header — matches InsuranceScreen style ── */}
      <View style={s.headerBar}>
        <TouchableOpacity
          style={s.iconBtn}
          onPress={() => navigation?.goBack()}
          activeOpacity={0.7}
        >
          <Text style={s.iconBtnTxt}>←</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.headerTitle}>Sub-Admin Dashboard</Text>
          <Text style={s.headerSub} numberOfLines={1}>
            View and manage all sub-admins under your corporate account
          </Text>
        </View>
        <TouchableOpacity
          style={s.iconBtn}
          onPress={() => navigation?.navigate("AddSubAdmin")}
          activeOpacity={0.85}
        >
          <Text style={s.iconBtnTxt}>＋</Text>
        </TouchableOpacity>
      </View>

      {/* ── Summary cards ── */}
      <View style={s.summaryRow}>
        <View style={[s.summaryCard, { borderLeftColor: PRIMARY }]}>
          <Text style={s.summaryNum}>{MOCK_SUB_ADMINS.length}</Text>
          <Text style={s.summaryLabel}>Total</Text>
        </View>
        <View style={[s.summaryCard, { borderLeftColor: SUCCESS }]}>
          <Text style={[s.summaryNum, { color: SUCCESS }]}>{totalActive}</Text>
          <Text style={s.summaryLabel}>Active</Text>
        </View>
        <View style={[s.summaryCard, { borderLeftColor: DANGER }]}>
          <Text style={[s.summaryNum, { color: DANGER }]}>{totalInactive}</Text>
          <Text style={s.summaryLabel}>Inactive</Text>
        </View>
      </View>

      {/* ── Search ── */}
      <View style={s.searchRow}>
        <View style={s.searchBox}>
          <Text style={s.searchIcon}>⌕</Text>
          <TextInput
            style={s.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search by Name or FDH ID"
            placeholderTextColor={MUTED}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={{ color: MUTED, fontSize: 16 }}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* ── Cards list ── */}
      <FlatList
        data={filtered}
        keyExtractor={(item, i) => item.userId + i}
        contentContainerStyle={{ paddingTop: 10, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <SubAdminCard item={item} onPress={() => setSelected(item)} />
        )}
        ListEmptyComponent={
          <View style={s.emptyBox}>
            <Text style={s.emptyTxt}>No sub admins found.</Text>
          </View>
        }
        ListFooterComponent={
          filtered.length > 0 ? (
            <View style={s.footer}>
              <Text style={s.footerTxt}>
                {filtered.length} team member{filtered.length !== 1 ? "s" : ""}
              </Text>
            </View>
          ) : null
        }
      />

      {/* ── Detail modal ── */}
      <DetailModal item={selected} onClose={() => setSelected(null)} />
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: WHITE },

  // Header — Insurance-style
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: Platform.OS === "android" ? 44 : 12,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    backgroundColor: WHITE,
  },
  headerTitle: { fontSize: 16, fontWeight: "700", color: TEXT },
  headerSub:   { fontSize: 11, color: MUTED, marginTop: 1 },
  iconBtn: {
    width: 36, height: 36, borderRadius: 8,
    borderWidth: 1, borderColor: BORDER,
    backgroundColor: SURF,
    alignItems: "center", justifyContent: "center",
  },
  iconBtnTxt: { fontSize: 18, color: PRIMARY, fontWeight: "600" },

  // Summary cards
  summaryRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 4,
    gap: 10,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: SURF,
    borderRadius: 12,
    padding: 14,
    borderLeftWidth: 4,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
  summaryNum:   { fontSize: 22, fontWeight: "800", color: TEXT },
  summaryLabel: { fontSize: 11, color: MUTED, marginTop: 2 },

  // Search
  searchRow: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: WHITE,
  },
  searchIcon:  { fontSize: 16, color: MUTED, marginRight: 6 },
  searchInput: { flex: 1, fontSize: 13, color: TEXT, padding: 0 },

  // Footer / empty
  footer: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
    alignItems: "center",
    marginTop: 4,
    backgroundColor: SURF,
  },
  footerTxt: { fontSize: 12, color: MUTED },
  emptyBox:  { alignItems: "center", paddingVertical: 60 },
  emptyTxt:  { fontSize: 14, color: MUTED, marginTop: 12 },
});