// app/corporate/ReportsScreen.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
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
import Ionicons from "react-native-vector-icons/Ionicons";
import { useLang } from "../../context/LangContext";

const API_BASE = "http://68.178.167.169/fdh";

interface Document {
  uploadedFileId: number;
  fileName:       string;
  folderName:     string;
  fileType:       string;
  fileSize:       number;
  uploadedAt:     string;
  uploadedBy:     string;
  description:    string;
  type?:          string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const FILE_ICON: Record<string, string> = {
  pdf: "document-text",
  doc: "document",   docx: "document",
  xls: "grid",       xlsx: "grid",
  png: "image",      jpg: "image",   jpeg: "image",
};

function getFileIcon(name: string) {
  const ext = name?.split(".").pop()?.toLowerCase() ?? "";
  return FILE_ICON[ext] ?? "document-outline";
}

function formatBytes(bytes: number) {
  if (!bytes) return "—";
  if (bytes < 1024)        return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getInitials(name: string) {
  if (!name) return "?";
  const words = name.trim().split(/\s+/);
  return words.length === 1
    ? words[0].slice(0, 2).toUpperCase()
    : (words[0][0] + words[1][0]).toUpperCase();
}

const AVATAR_COLORS = [
  "#E8F0FE", "#E3F2FD", "#E8F5E9",
  "#FFF3E0", "#FCE4EC", "#EDE7F6",
];
const AVATAR_TEXT = [
  "#1A56DB", "#0288D1", "#2E7D32",
  "#E65100", "#C2185B", "#512DA8",
];

function avatarColor(name: string) {
  const i = (name?.charCodeAt(0) ?? 0) % AVATAR_COLORS.length;
  return { bg: AVATAR_COLORS[i], text: AVATAR_TEXT[i] };
}

// ─── Screen Header ────────────────────────────────────────────────────────────
function ScreenHeader({
  title, subtitle, onBack, colors,
}: {
  title: string; subtitle: string;
  onBack: () => void; colors: any;
}) {
  return (
    <View style={[hdr.wrapper, {
      backgroundColor: colors.background,
      borderBottomColor: colors.border,
    }]}>
      <TouchableOpacity
        onPress={onBack}
        style={[hdr.backBtn, {
          borderColor: colors.border,
          backgroundColor: colors.surface,
        }]}
      >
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
  wrapper: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingTop: Platform.OS === "android" ? 44 : 14,
  },
  backBtn: {
    width: 38, height: 38,
    borderRadius: 10, borderWidth: 1,
    alignItems: "center", justifyContent: "center",
    marginRight: 12,
  },
  textBox: { flex: 1 },
  title:   { fontSize: 18, fontWeight: "800" },
  subtitle:{ fontSize: 12, marginTop: 1 },
});

// ─── Document Card (matches Hospital Groups card style) ───────────────────────
function DocumentCard({
  item, colors, onPress,
}: {
  item: Document; colors: any; onPress: () => void;
}) {
  const { bg, text } = avatarColor(item.fileName ?? "");
  const iconName = getFileIcon(item.fileName);

  const metaGrid = [
    { label: "UPLOADED ON", value: item.uploadedAt?.slice(0, 10) ?? "—" },
    { label: "UPLOADED BY", value: item.uploadedBy ?? "—" },
    { label: "FILE TYPE",   value: (item.fileType ?? item.fileName?.split(".").pop() ?? "—").toUpperCase() },
    { label: "SIZE",        value: formatBytes(item.fileSize) },
  ];

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[crd.wrapper, {
        backgroundColor: colors.card ?? colors.surface,
        borderColor: colors.border,
      }]}
    >
      {/* Title row */}
      <View style={crd.titleRow}>
        <View style={[crd.avatar, { backgroundColor: bg }]}>
          <Text style={[crd.avatarTxt, { color: text }]}>
            {getInitials(item.fileName)}
          </Text>
        </View>
        <Text style={[crd.name, { color: colors.text }]} numberOfLines={1}>
          {item.fileName ?? "—"}
        </Text>
        <TouchableOpacity
          style={[crd.editBtn, { backgroundColor: colors.primary }]}
          onPress={onPress}
        >
          <Ionicons name="eye-outline" size={16} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Meta grid */}
      <View style={[crd.metaGrid, {
        borderColor: colors.border,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderBottomWidth: StyleSheet.hairlineWidth,
      }]}>
        {metaGrid.map((m, idx) => (
          <View
            key={m.label}
            style={[
              crd.metaCell,
              idx < 2 && {
                borderRightWidth: StyleSheet.hairlineWidth,
                borderRightColor: colors.border,
              },
            ]}
          >
            <Text style={[crd.metaLabel, { color: colors.textMuted }]}>
              {m.label}
            </Text>
            <Text
              style={[crd.metaValue, { color: colors.text }]}
              numberOfLines={1}
            >
              {m.value}
            </Text>
          </View>
        ))}
      </View>

      {/* Footer chips */}
      <View style={crd.footer}>
        <View style={[crd.chip, {
          backgroundColor: colors.primary + "14",
          borderColor: colors.primary + "30",
        }]}>
          <Ionicons
            name={iconName as any}
            size={14}
            color={colors.primary}
            style={{ marginRight: 4 }}
          />
          <Text style={[crd.chipTxt, { color: colors.primary }]}>
            {item.folderName ?? "Document"}
          </Text>
        </View>

        {item.description ? (
          <View style={[crd.chip, {
            backgroundColor: "#E8F5E9",
            borderColor: "#A5D6A7",
          }]}>
            <Ionicons
              name="information-circle-outline"
              size={14}
              color="#2E7D32"
              style={{ marginRight: 4 }}
            />
            <Text
              style={[crd.chipTxt, { color: "#2E7D32" }]}
              numberOfLines={1}
            >
              {item.description}
            </Text>
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

const crd = StyleSheet.create({
  wrapper:   {
    borderRadius: 14, borderWidth: 1,
    marginBottom: 14, overflow: "hidden",
  },
  titleRow:  {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 14, paddingVertical: 12, gap: 10,
  },
  avatar:    {
    width: 40, height: 40, borderRadius: 10,
    alignItems: "center", justifyContent: "center",
  },
  avatarTxt: { fontSize: 14, fontWeight: "800" },
  name:      { flex: 1, fontSize: 15, fontWeight: "800" },
  editBtn:   {
    width: 34, height: 34, borderRadius: 8,
    alignItems: "center", justifyContent: "center",
  },
  metaGrid:  {
    flexDirection: "row", flexWrap: "wrap",
  },
  metaCell:  {
    width: "50%", paddingHorizontal: 14, paddingVertical: 10,
  },
  metaLabel: { fontSize: 10, fontWeight: "700", letterSpacing: 0.4 },
  metaValue: { fontSize: 13, fontWeight: "700", marginTop: 2 },
  footer:    {
    flexDirection: "row", gap: 8,
    paddingHorizontal: 14, paddingVertical: 10, flexWrap: "wrap",
  },
  chip:      {
    flexDirection: "row", alignItems: "center",
    borderRadius: 20, borderWidth: 1,
    paddingHorizontal: 10, paddingVertical: 5,
    maxWidth: "60%",
  },
  chipTxt:   { fontSize: 12, fontWeight: "600" },
});

// ─── Detail Modal ─────────────────────────────────────────────────────────────
function DetailModal({
  visible, item, colors, onClose,
}: {
  visible: boolean; item: Document | null;
  colors: any; onClose: () => void;
}) {
  if (!item) return null;
  const rows: [string, string][] = [
    ["File Name",   item.fileName],
    ["Folder",      item.folderName],
    ["File Type",   item.fileType],
    ["File Size",   formatBytes(item.fileSize)],
    ["Uploaded On", item.uploadedAt?.slice(0, 10)],
    ["Uploaded By", item.uploadedBy],
    ["Description", item.description],
    ["File ID",     String(item.uploadedFileId)],
  ];
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={dm.backdrop}>
        <View style={[dm.sheet, { backgroundColor: colors.card ?? colors.surface }]}>
          <View style={[dm.handle, { backgroundColor: colors.border }]} />
          <Text style={[dm.title, { color: colors.text }]}>Document Detail</Text>
          {rows.map(([label, val]) => (
            <View key={label} style={[dm.row, { borderBottomColor: colors.border }]}>
              <Text style={[dm.label, { color: colors.textMuted }]}>{label}</Text>
              <Text style={[dm.val, { color: colors.text }]} numberOfLines={2}>
                {val ?? "—"}
              </Text>
            </View>
          ))}
          <TouchableOpacity
            style={[dm.closeBtn, { backgroundColor: colors.primary }]}
            onPress={onClose}
          >
            <Text style={dm.closeTxt}>Close</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const dm = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 24, paddingBottom: 36,
  },
  handle: {
    width: 40, height: 4, borderRadius: 2,
    alignSelf: "center", marginBottom: 16,
  },
  title:    { fontSize: 18, fontWeight: "800", marginBottom: 16 },
  row:      {
    flexDirection: "row", justifyContent: "space-between",
    paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth,
  },
  label:    { fontSize: 13, fontWeight: "600" },
  val:      { fontSize: 13, fontWeight: "700", maxWidth: "55%", textAlign: "right" },
  closeBtn: { marginTop: 20, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
  closeTxt: { color: "#fff", fontWeight: "700", fontSize: 15 },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function ReportsScreen() {
  const navigation         = useNavigation<any>();
  const { colors }         = useLang();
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
        const empRes  = await fetch(
          `${API_BASE}/api/v1/Corporate/me/employee-details`,
          { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } },
        );
        const empJson = await empRes.json();
        fhirId =
          empJson?.data?.fhirOrganizationId ??
          empJson?.data?.organizationFhirId ??
          null;
        if (fhirId) setOrgFhirId(fhirId);
      }

      if (!fhirId) {
        setError("Could not determine organization ID.");
        return;
      }

      // GET /api/v1/Corporate/{organizationFhirId}/documents
      const res  = await fetch(
        `${API_BASE}/api/v1/Corporate/${fhirId}/documents`,
        { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } },
      );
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

  const s = makeStyles(colors);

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
        <View style={s.centered}>
          <Ionicons name="alert-circle-outline" size={40} color="#EF4444" />
          <Text style={[s.msg, { color: colors.text }]}>{error}</Text>
          <TouchableOpacity
            style={[s.retryBtn, { backgroundColor: colors.primary }]}
            onPress={() => fetchData()}
          >
            <Text style={s.retryTxt}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : list.length === 0 ? (
        <View style={s.centered}>
          <Ionicons name="folder-open-outline" size={48} color={colors.textMuted} />
          <Text style={[s.msg, { color: colors.textMuted }]}>
            No documents found.
          </Text>
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(item) => String(item.uploadedFileId ?? Math.random())}
          contentContainerStyle={s.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchData(true)}
              colors={[colors.primary]}
            />
          }
          renderItem={({ item }) => (
            <DocumentCard
              item={item}
              colors={colors}
              onPress={() => setSelected(item)}
            />
          )}
        />
      )}

      <DetailModal
        visible={!!selected}
        item={selected}
        colors={colors}
        onClose={() => setSelected(null)}
      />
    </SafeAreaView>
  );
}

function makeStyles(colors: any) {
  return StyleSheet.create({
    safe:     { flex: 1 },
    loader:   { flex: 1, justifyContent: "center" },
    list:     { padding: 16 },
    centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
    msg:      { fontSize: 14, textAlign: "center", paddingHorizontal: 32 },
    retryBtn: { borderRadius: 10, paddingHorizontal: 28, paddingVertical: 12 },
    retryTxt: { color: "#fff", fontWeight: "700" },
  });
}