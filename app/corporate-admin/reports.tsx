// app/corporate/ReportsScreen.tsx
import Ionicons from "react-native-vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useLang } from "../../context/LangContext";

const API_BASE = "http://68.178.167.169/fdh";

interface Document {
  uploadedFileId: string;
  fileName:       string;
  folderName:     string;
  fileType:       string;
  fileSize:       number;
  uploadedAt:     string;
  uploadedBy:     string;
  description:    string;
}

const FILE_ICON: Record<string, string> = {
  pdf:  "document-text",
  doc:  "document",
  docx: "document",
  xls:  "grid",
  xlsx: "grid",
  png:  "image",
  jpg:  "image",
  jpeg: "image",
};

function getFileIcon(fileName: string): string {
  const ext = fileName?.split(".").pop()?.toLowerCase() ?? "";
  return FILE_ICON[ext] ?? "document-outline";
}

function formatBytes(bytes: number): string {
  if (!bytes) return "—";
  if (bytes < 1024)       return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ─── Header ───────────────────────────────────────────────────────────────────
function ScreenHeader({ title, subtitle, onBack, colors }: {
  title: string; subtitle: string; onBack: () => void; colors: any;
}) {
  return (
    <View style={[hdr.wrapper, { backgroundColor: colors.background, borderBottomColor: colors.border }]}>
      <TouchableOpacity onPress={onBack} style={[hdr.backBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        <Ionicons name="arrow-back" size={20} color={colors.primary} />
      </TouchableOpacity>
      <View style={hdr.textBox}>
        <Text style={[hdr.title, { color: colors.text }]}>{title}</Text>
        <Text style={[hdr.subtitle, { color: colors.textMuted }]}>{subtitle}</Text>
      </View>
    </View>
  );
}
const hdr = StyleSheet.create({
  wrapper:  { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, paddingTop: Platform.OS === "android" ? 44 : 14 },
  backBtn:  { width: 38, height: 38, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center", marginRight: 12 },
  textBox:  { flex: 1 },
  title:    { fontSize: 18, fontWeight: "800" },
  subtitle: { fontSize: 12, marginTop: 1 },
});

// ─── Document Card ────────────────────────────────────────────────────────────
function DocumentCard({ item, colors, onPress }: { item: Document; colors: any; onPress: () => void }) {
  const iconName = getFileIcon(item.fileName);
  return (
    <TouchableOpacity
      style={[card.wrapper, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <View style={card.row}>
        <View style={[card.iconBox, { backgroundColor: colors.primary + "18" }]}>
          <Ionicons name={iconName as any} size={24} color={colors.primary} />
        </View>
        <View style={card.info}>
          <Text style={[card.name, { color: colors.text }]} numberOfLines={1}>{item.fileName ?? "—"}</Text>
          <Text style={[card.folder, { color: colors.textMuted }]}>{item.folderName ?? "Corporate"}</Text>
          {item.description ? (
            <Text style={[card.desc, { color: colors.textMuted }]} numberOfLines={1}>{item.description}</Text>
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </View>
      <View style={[card.divider, { backgroundColor: colors.border }]} />
      <View style={card.footer}>
        <Text style={[card.footerTxt, { color: colors.textMuted }]}>
          {formatBytes(item.fileSize)}
        </Text>
        <Text style={[card.footerTxt, { color: colors.textMuted }]}>
          {item.uploadedAt?.slice(0, 10) ?? "—"}
        </Text>
        <Text style={[card.footerTxt, { color: colors.textMuted }]}>
          by {item.uploadedBy ?? "—"}
        </Text>
      </View>
    </TouchableOpacity>
  );
}
const card = StyleSheet.create({
  wrapper:   { borderRadius: 14, borderWidth: 1, marginBottom: 12, padding: 14 },
  row:       { flexDirection: "row", alignItems: "center", gap: 12 },
  iconBox:   { width: 48, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  info:      { flex: 1 },
  name:      { fontSize: 14, fontWeight: "700" },
  folder:    { fontSize: 12, marginTop: 2 },
  desc:      { fontSize: 11, marginTop: 2 },
  divider:   { height: StyleSheet.hairlineWidth, marginVertical: 10 },
  footer:    { flexDirection: "row", justifyContent: "space-between" },
  footerTxt: { fontSize: 11 },
});

// ─── Detail Modal ─────────────────────────────────────────────────────────────
function DetailModal({ visible, item, colors, onClose }: {
  visible: boolean; item: Document | null; colors: any; onClose: () => void;
}) {
  if (!item) return null;
  const rows = [
    ["File Name",    item.fileName],
    ["Folder",       item.folderName],
    ["File Type",    item.fileType],
    ["File Size",    formatBytes(item.fileSize)],
    ["Uploaded At",  item.uploadedAt?.slice(0, 10)],
    ["Uploaded By",  item.uploadedBy],
    ["Description",  item.description],
    ["File ID",      item.uploadedFileId],
  ];
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={dm.backdrop}>
        <View style={[dm.sheet, { backgroundColor: colors.card }]}>
          <View style={[dm.handle, { backgroundColor: colors.border }]} />
          <Text style={[dm.title, { color: colors.text }]}>Document Detail</Text>
          {rows.map(([label, val]) => (
            <View key={label} style={[dm.row, { borderBottomColor: colors.border }]}>
              <Text style={[dm.label, { color: colors.textMuted }]}>{label}</Text>
              <Text style={[dm.val, { color: colors.text }]} numberOfLines={2}>{val ?? "—"}</Text>
            </View>
          ))}
          <TouchableOpacity style={[dm.closeBtn, { backgroundColor: colors.primary }]} onPress={onClose}>
            <Text style={dm.closeTxt}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
const dm = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheet:    { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 36 },
  handle:   { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  title:    { fontSize: 18, fontWeight: "800", marginBottom: 16 },
  row:      { flexDirection: "row", justifyContent: "space-between", paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  label:    { fontSize: 13, fontWeight: "600" },
  val:      { fontSize: 13, fontWeight: "700", maxWidth: "55%", textAlign: "right" },
  closeBtn: { marginTop: 20, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
  closeTxt: { color: "#fff", fontWeight: "700", fontSize: 15 },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function ReportsScreen() {
  const navigation = useNavigation<any>();
  const { colors } = useLang();
  const [list, setList]             = useState<Document[]>([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected]     = useState<Document | null>(null);
  const [error, setError]           = useState("");
  const [orgFhirId, setOrgFhirId]   = useState<string | null>(null);

  const fetchData = useCallback(async (isRefresh = false) => {
    try {
      isRefresh ? setRefreshing(true) : setLoading(true);
      setError("");
      const token = await AsyncStorage.getItem("fdh_access_token");

      let fhirId = orgFhirId;
      if (!fhirId) {
        const empRes  = await fetch(`${API_BASE}/api/v1/Corporate/me/employee-details`, {
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        });
        const empJson = await empRes.json();
        fhirId = empJson?.data?.fhirOrganizationId ?? empJson?.data?.organizationFhirId ?? null;
        if (fhirId) setOrgFhirId(fhirId);
      }

      if (!fhirId) { setError("Could not determine organization ID."); return; }

      const res  = await fetch(`${API_BASE}/api/v1/Corporate/${fhirId}/documents`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      });
      const json = await res.json();
      if (res.ok) {
        setList(Array.isArray(json?.data) ? json.data : []);
      } else {
        setError(json?.message ?? "Failed to load documents.");
      }
    } catch (e: any) {
      setError(e?.message ?? "Network error.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [orgFhirId]);

  useEffect(() => { fetchData(); }, []);

  const s = styles(colors);

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="Reports"
        subtitle={`${list.length} document${list.length !== 1 ? "s" : ""} found`}
        onBack={() => navigation.goBack()}
        colors={colors}
      />

      {loading ? (
        <ActivityIndicator color={colors.primary} size="large" style={s.loader} />
      ) : error ? (
        <View style={s.errorBox}>
          <Ionicons name="alert-circle-outline" size={40} color="#EF4444" />
          <Text style={[s.errorText, { color: colors.text }]}>{error}</Text>
          <TouchableOpacity style={[s.retryBtn, { backgroundColor: colors.primary }]} onPress={() => fetchData()}>
            <Text style={s.retryTxt}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : list.length === 0 ? (
        <View style={s.emptyBox}>
          <Ionicons name="folder-open-outline" size={48} color={colors.textMuted} />
          <Text style={[s.emptyText, { color: colors.textMuted }]}>No documents found.</Text>
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(item) => item.uploadedFileId ?? Math.random().toString()}
          contentContainerStyle={s.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchData(true)} colors={[colors.primary]} />}
          renderItem={({ item }) => (
            <DocumentCard item={item} colors={colors} onPress={() => setSelected(item)} />
          )}
        />
      )}

      <DetailModal visible={!!selected} item={selected} colors={colors} onClose={() => setSelected(null)} />
    </SafeAreaView>
  );
}

function styles(colors: any) {
  return StyleSheet.create({
    safe:      { flex: 1 },
    loader:    { flex: 1, justifyContent: "center" },
    list:      { padding: 16 },
    errorBox:  { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
    errorText: { fontSize: 14, textAlign: "center", paddingHorizontal: 32 },
    retryBtn:  { borderRadius: 10, paddingHorizontal: 28, paddingVertical: 12 },
    retryTxt:  { color: "#fff", fontWeight: "700" },
    emptyBox:  { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
    emptyText: { fontSize: 14 },
  });
}