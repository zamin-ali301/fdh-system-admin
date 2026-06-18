// app/corporate/ApiSettingsScreen.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Ionicons from "react-native-vector-icons/Ionicons";
import { useLang } from "../../context/LangContext";

const API_BASE = "http://68.178.167.169/fdh";

interface ApiSettingItem {
  id:          string;
  name:        string;
  url:         string;
  description: string;
  isActive:    boolean;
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

// ─── API Setting Card ─────────────────────────────────────────────────────────
function ApiCard({ item, colors, onEdit }: { item: ApiSettingItem; colors: any; onEdit: () => void }) {
  return (
    <View style={[card.wrapper, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={card.row}>
        <View style={[card.iconBox, { backgroundColor: colors.primary + "18" }]}>
          <Ionicons name="code-slash-outline" size={20} color={colors.primary} />
        </View>
        <View style={card.info}>
          <Text style={[card.name, { color: colors.text }]}>{item.name ?? "—"}</Text>
          {item.description ? (
            <Text style={[card.desc, { color: colors.textMuted }]} numberOfLines={1}>{item.description}</Text>
          ) : null}
        </View>
        <View style={[card.badge, { backgroundColor: item.isActive ? "#10B98120" : "#EF444420" }]}>
          <Text style={[card.badgeTxt, { color: item.isActive ? "#10B981" : "#EF4444" }]}>
            {item.isActive ? "Active" : "Inactive"}
          </Text>
        </View>
      </View>
      <View style={[card.urlBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Ionicons name="link-outline" size={14} color={colors.textMuted} />
        <Text style={[card.url, { color: colors.textMuted }]} numberOfLines={1}>{item.url ?? "—"}</Text>
      </View>
      <TouchableOpacity
        style={[card.editBtn, { borderColor: colors.primary + "50", backgroundColor: colors.primary + "10" }]}
        onPress={onEdit}
      >
        <Ionicons name="pencil-outline" size={14} color={colors.primary} />
        <Text style={[card.editTxt, { color: colors.primary }]}>Edit URL</Text>
      </TouchableOpacity>
    </View>
  );
}
const card = StyleSheet.create({
  wrapper:  { borderRadius: 14, borderWidth: 1, marginBottom: 12, padding: 14, gap: 10 },
  row:      { flexDirection: "row", alignItems: "center", gap: 12 },
  iconBox:  { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  info:     { flex: 1 },
  name:     { fontSize: 14, fontWeight: "700" },
  desc:     { fontSize: 12, marginTop: 2 },
  badge:    { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  badgeTxt: { fontSize: 11, fontWeight: "700" },
  urlBox:   { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 8, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 8 },
  url:      { fontSize: 12, flex: 1 },
  editBtn:  { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, borderRadius: 8, borderWidth: 1, paddingVertical: 8 },
  editTxt:  { fontSize: 13, fontWeight: "700" },
});

// ─── Edit Modal ───────────────────────────────────────────────────────────────
function EditModal({ visible, item, colors, onClose, onSave }: {
  visible: boolean; item: ApiSettingItem | null; colors: any;
  onClose: () => void; onSave: (url: string) => void;
}) {
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (item) setUrl(item.url ?? "");
  }, [item]);

  if (!item) return null;

  return (
    <View style={{ display: visible ? "flex" : "none" }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={[em.backdrop, { display: visible ? "flex" : "none" }]}>
          <View style={[em.sheet, { backgroundColor: colors.card }]}>
            <View style={[em.handle, { backgroundColor: colors.border }]} />
            <Text style={[em.title, { color: colors.text }]}>Edit API URL</Text>
            <Text style={[em.name, { color: colors.textMuted }]}>{item.name}</Text>
            <Text style={[em.label, { color: colors.textMuted }]}>API URL</Text>
            <TextInput
              style={[em.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.inputText }]}
              value={url}
              onChangeText={setUrl}
              placeholder="https://example.com/api"
              placeholderTextColor={colors.placeholder}
              autoCapitalize="none"
              keyboardType="url"
            />
            <View style={em.btnRow}>
              <TouchableOpacity style={[em.cancelBtn, { borderColor: colors.border }]} onPress={onClose}>
                <Text style={[em.cancelTxt, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[em.saveBtn, { backgroundColor: colors.primary }]} onPress={() => onSave(url)}>
                <Text style={em.saveTxt}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
const em = StyleSheet.create({
  backdrop:  { position: "absolute", bottom: 0, left: 0, right: 0, top: 0, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheet:     { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 36 },
  handle:    { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  title:     { fontSize: 18, fontWeight: "800", marginBottom: 4 },
  name:      { fontSize: 13, marginBottom: 16 },
  label:     { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 },
  input:     { borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 13, fontSize: 14, marginBottom: 20 },
  btnRow:    { flexDirection: "row", gap: 12 },
  cancelBtn: { flex: 1, borderRadius: 12, borderWidth: 1, paddingVertical: 14, alignItems: "center" },
  cancelTxt: { fontWeight: "700" },
  saveBtn:   { flex: 1, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
  saveTxt:   { color: "#fff", fontWeight: "700", fontSize: 15 },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function ApiSettingsScreen() {
  const navigation = useNavigation<any>();
  const { colors } = useLang();
  const [list, setList]             = useState<ApiSettingItem[]>([]);
  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [editItem, setEditItem]     = useState<ApiSettingItem | null>(null);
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

      const res  = await fetch(`${API_BASE}/api/v1/Corporate/${fhirId}/api-settings`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      });
      const json = await res.json();
      if (res.ok) {
        const data = Array.isArray(json?.data) ? json.data : json?.data ? [json.data] : [];
        setList(data);
      } else {
        setError(json?.message ?? "Failed to load API settings.");
      }
    } catch (e: any) {
      setError(e?.message ?? "Network error.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [orgFhirId]);

  useEffect(() => { fetchData(); }, []);

  const handleSave = async (url: string) => {
    if (!editItem || !orgFhirId) return;
    if (!url.trim()) { Alert.alert("Error", "URL cannot be empty."); return; }
    try {
      setSaving(true);
      const token = await AsyncStorage.getItem("fdh_access_token");
      const res   = await fetch(`${API_BASE}/api/v1/Corporate/${orgFhirId}/api-settings`, {
        method:  "POST",
        headers: {
          Authorization:  `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept:         "application/json",
        },
        body: JSON.stringify({ id: editItem.id, url: url.trim() }),
      });
      const json = await res.json();
      if (res.ok) {
        Alert.alert("Success", json?.message ?? "API URL updated successfully.");
        setEditItem(null);
        fetchData();
      } else {
        Alert.alert("Failed", json?.message ?? "Could not update API URL.");
      }
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Network error.");
    } finally {
      setSaving(false);
    }
  };

  const s = styles(colors);

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="API Settings"
        subtitle="Manage your corporate API endpoints"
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
          <Ionicons name="code-slash-outline" size={48} color={colors.textMuted} />
          <Text style={[s.emptyText, { color: colors.textMuted }]}>No API settings configured.</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={s.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchData(true)} colors={[colors.primary]} />}
        >
          {/* Info Banner */}
          <View style={[s.banner, { backgroundColor: colors.primary + "12", borderColor: colors.primary + "30" }]}>
            <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
            <Text style={[s.bannerTxt, { color: colors.primary }]}>
              These are the API endpoints used by your corporate integration. Tap "Edit URL" to update any endpoint.
            </Text>
          </View>

          {list.map((item) => (
            <ApiCard
              key={item.id}
              item={item}
              colors={colors}
              onEdit={() => setEditItem(item)}
            />
          ))}
        </ScrollView>
      )}

      {/* Edit Modal */}
      {editItem && (
        <View style={StyleSheet.absoluteFill}>
          <TouchableOpacity style={s.modalBackdrop} onPress={() => setEditItem(null)} />
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={s.modalSheet}
          >
            <View style={[s.sheet, { backgroundColor: colors.card }]}>
              <View style={[s.handle, { backgroundColor: colors.border }]} />
              <Text style={[s.sheetTitle, { color: colors.text }]}>Edit API URL</Text>
              <Text style={[s.sheetName, { color: colors.textMuted }]}>{editItem.name}</Text>
              <Text style={[s.sheetLabel, { color: colors.textMuted }]}>API URL</Text>
              <TextInput
                style={[s.sheetInput, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.inputText }]}
                defaultValue={editItem.url ?? ""}
                onChangeText={(v) => setEditItem({ ...editItem, url: v })}
                placeholder="https://example.com/api"
                placeholderTextColor={colors.placeholder}
                autoCapitalize="none"
                keyboardType="url"
                autoFocus
              />
              <View style={s.sheetBtnRow}>
                <TouchableOpacity
                  style={[s.cancelBtn, { borderColor: colors.border }]}
                  onPress={() => setEditItem(null)}
                >
                  <Text style={[s.cancelTxt, { color: colors.text }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.saveBtn, { backgroundColor: colors.primary, opacity: saving ? 0.7 : 1 }]}
                  onPress={() => handleSave(editItem.url ?? "")}
                  disabled={saving}
                >
                  {saving
                    ? <ActivityIndicator color="#fff" size="small" />
                    : <Text style={s.saveTxt}>Save</Text>
                  }
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      )}
    </SafeAreaView>
  );
}

function styles(colors: any) {
  return StyleSheet.create({
    safe:          { flex: 1 },
    loader:        { flex: 1, justifyContent: "center" },
    scroll:        { padding: 16, paddingBottom: 40 },
    banner:        { flexDirection: "row", gap: 8, alignItems: "flex-start", borderRadius: 12, padding: 12, borderWidth: 1, marginBottom: 16 },
    bannerTxt:     { fontSize: 12, flex: 1, lineHeight: 18 },
    errorBox:      { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
    errorText:     { fontSize: 14, textAlign: "center", paddingHorizontal: 32 },
    retryBtn:      { borderRadius: 10, paddingHorizontal: 28, paddingVertical: 12 },
    retryTxt:      { color: "#fff", fontWeight: "700" },
    emptyBox:      { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
    emptyText:     { fontSize: 14 },
    modalBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.5)" },
    modalSheet:    { position: "absolute", bottom: 0, left: 0, right: 0 },
    sheet:         { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 36 },
    handle:        { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
    sheetTitle:    { fontSize: 18, fontWeight: "800", marginBottom: 4 },
    sheetName:     { fontSize: 13, marginBottom: 16 },
    sheetLabel:    { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 6 },
    sheetInput:    { borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 13, fontSize: 14, marginBottom: 20 },
    sheetBtnRow:   { flexDirection: "row", gap: 12 },
    cancelBtn:     { flex: 1, borderRadius: 12, borderWidth: 1, paddingVertical: 14, alignItems: "center" },
    cancelTxt:     { fontWeight: "700" },
    saveBtn:       { flex: 1, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
    saveTxt:       { color: "#fff", fontWeight: "700", fontSize: 15 },
  });
}