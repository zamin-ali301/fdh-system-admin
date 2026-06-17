// app/corporate-admin/ApiSettingsScreen.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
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

interface ApiSettings {
  baseUrl:                  string;
  dashboardPath:            string;
  dependentsPath:           string;
  policyPath:               string;
  tokenUrl:                 string;
  startSettlementPath:      string;
  requestGopPath:           string;
  requestEnhancementPath:   string;
  authType:                 number; // 0=None,1=ApiKey,2=Basic,3=OAuth,4=Bearer
  apiKeyName:               string;
  apiKeyValue:              string;
  basicUsername:            string;
  basicPassword:            string;
  oAuthClientId:            string;
  oAuthClientSecret:        string;
  oAuthScope:               string;
}

const AUTH_TYPE_LABELS: Record<number, string> = {
  0: "None",
  1: "API Key",
  2: "Basic",
  3: "OAuth",
  4: "Bearer",
};

const EMPTY_SETTINGS: ApiSettings = {
  baseUrl: "", dashboardPath: "", dependentsPath: "",
  policyPath: "", tokenUrl: "", startSettlementPath: "",
  requestGopPath: "", requestEnhancementPath: "",
  authType: 0, apiKeyName: "", apiKeyValue: "",
  basicUsername: "", basicPassword: "",
  oAuthClientId: "", oAuthClientSecret: "", oAuthScope: "",
};

const DISPLAY_FIELDS = [
  { key: "baseUrl",                label: "BASE URL" },
  { key: "dashboardPath",          label: "DASHBOARD PATH" },
  { key: "dependentsPath",         label: "DEPENDENTS PATH" },
  { key: "startSettlementPath",    label: "SETTLEMENT PATH" },
  { key: "requestGopPath",         label: "GOP PATH" },
  { key: "requestEnhancementPath", label: "ENHANCEMENT PATH" },
  { key: "authType",               label: "AUTH TYPE" },
];

// ─── Header (Kept Same Structure, Button Removed) ───────────────────────────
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
        style={[hdr.backBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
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
  wrapper:  {
    flexDirection: "row", alignItems: "center",
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingTop: Platform.OS === "android" ? 44 : 14,
    gap: 10,
  },
  backBtn:  {
    width: 38, height: 38, borderRadius: 10, borderWidth: 1,
    alignItems: "center", justifyContent: "center",
  },
  textBox:  { flex: 1 },
  title:    { fontSize: 18, fontWeight: "800" },
  subtitle: { fontSize: 12, marginTop: 1 },
});

// ─── Form Field ───────────────────────────────────────────────────────────────
function FormField({
  label, value, onChange, placeholder, colors, secureTextEntry,
}: {
  label: string; value: string;
  onChange: (v: string) => void;
  placeholder?: string; colors: any; secureTextEntry?: boolean;
}) {
  return (
    <View style={fm.field}>
      <Text style={[fm.label, { color: colors.textMuted }]}>{label}</Text>
      <TextInput
        style={[fm.input, {
          backgroundColor: colors.inputBg ?? colors.surface,
          borderColor: colors.border,
          color: colors.inputText ?? colors.text,
        }]}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder ?? ""}
        placeholderTextColor={colors.placeholder ?? colors.textMuted}
        autoCapitalize="none"
        secureTextEntry={secureTextEntry}
      />
    </View>
  );
}
const fm = StyleSheet.create({
  field: { marginBottom: 14 },
  label: { fontSize: 11, fontWeight: "700", letterSpacing: 0.4, marginBottom: 5 },
  input: {
    borderRadius: 10, borderWidth: 1,
    paddingHorizontal: 12, paddingVertical: 11, fontSize: 13,
  },
});

// ─── Upsert Modal ─────────────────────────────────────────────────────────────
function UpsertModal({
  visible, initial, colors, saving, onClose, onSave,
}: {
  visible: boolean; initial: ApiSettings | null;
  colors: any; saving: boolean;
  onClose: () => void;
  onSave: (data: ApiSettings) => void;
}) {
  const [form, setForm] = useState<ApiSettings>(EMPTY_SETTINGS);

  useEffect(() => {
    setForm(initial ?? EMPTY_SETTINGS);
  }, [initial, visible]);

  const set = (key: keyof ApiSettings) => (val: string) =>
    setForm((f) => ({ ...f, [key]: val }));

  const AUTH_TYPES = [
    { val: 0, label: "None" }, { val: 1, label: "API Key" },
    { val: 2, label: "Basic" }, { val: 3, label: "OAuth" }, { val: 4, label: "Bearer" },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={md.backdrop}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={md.kav}
        >
          <View style={[md.sheet, { backgroundColor: colors.card ?? colors.surface }]}>
            <View style={[md.handle, { backgroundColor: colors.border }]} />
            <Text style={[md.title, { color: colors.text }]}>
              {initial ? "Edit API Settings" : "Add New API"}
            </Text>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 440 }}>
              <FormField label="BASE URL" value={form.baseUrl}
                onChange={set("baseUrl")} placeholder="https://api.example.com/" colors={colors} />
              <FormField label="DASHBOARD PATH" value={form.dashboardPath}
                onChange={set("dashboardPath")} placeholder="GetDashboard" colors={colors} />
              <FormField label="DEPENDENTS PATH" value={form.dependentsPath}
                onChange={set("dependentsPath")} placeholder="GetDependents" colors={colors} />
              <FormField label="POLICY PATH" value={form.policyPath}
                onChange={set("policyPath")} placeholder="GetPolicy" colors={colors} />
              <FormField label="TOKEN URL" value={form.tokenUrl}
                onChange={set("tokenUrl")} placeholder="https://auth.example.com/token" colors={colors} />
              <FormField label="SETTLEMENT PATH" value={form.startSettlementPath}
                onChange={set("startSettlementPath")} placeholder="ReviewIntimation" colors={colors} />
              <FormField label="GOP PATH" value={form.requestGopPath}
                onChange={set("requestGopPath")} placeholder="RequestGop" colors={colors} />
              <FormField label="ENHANCEMENT PATH" value={form.requestEnhancementPath}
                onChange={set("requestEnhancementPath")} placeholder="ReviewIntimation" colors={colors} />

              <Text style={[fm.label, { color: colors.textMuted, marginBottom: 8 }]}>AUTH TYPE</Text>
              <View style={md.authRow}>
                {AUTH_TYPES.map((a) => (
                  <TouchableOpacity
                    key={a.val}
                    style={[md.authChip, {
                      backgroundColor:
                        form.authType === a.val ? colors.primary : colors.surface,
                      borderColor:
                        form.authType === a.val ? colors.primary : colors.border,
                    }]}
                    onPress={() => setForm((f) => ({ ...f, authType: a.val }))}
                  >
                    <Text style={[md.authChipTxt, {
                      color: form.authType === a.val ? "#fff" : colors.text,
                    }]}>{a.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {form.authType === 1 && (
                <>
                  <FormField label="API KEY NAME" value={form.apiKeyName}
                    onChange={set("apiKeyName")} colors={colors} />
                  <FormField label="API KEY VALUE" value={form.apiKeyValue}
                    onChange={set("apiKeyValue")} colors={colors} secureTextEntry />
                </>
              )}
              {form.authType === 2 && (
                <>
                  <FormField label="USERNAME" value={form.basicUsername}
                    onChange={set("basicUsername")} colors={colors} />
                  <FormField label="PASSWORD" value={form.basicPassword}
                    onChange={set("basicPassword")} colors={colors} secureTextEntry />
                </>
              )}
              {form.authType === 3 && (
                <>
                  <FormField label="CLIENT ID" value={form.oAuthClientId}
                    onChange={set("oAuthClientId")} colors={colors} />
                  <FormField label="CLIENT SECRET" value={form.oAuthClientSecret}
                    onChange={set("oAuthClientSecret")} colors={colors} secureTextEntry />
                  <FormField label="SCOPE" value={form.oAuthScope}
                    onChange={set("oAuthScope")} colors={colors} />
                </>
              )}
            </ScrollView>

            <View style={md.btnRow}>
              <TouchableOpacity
                style={[md.cancelBtn, { borderColor: colors.border }]}
                onPress={onClose}
              >
                <Text style={[md.cancelTxt, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[md.saveBtn, { backgroundColor: colors.primary, opacity: saving ? 0.7 : 1 }]}
                onPress={() => onSave(form)}
                disabled={saving}
              >
                {saving
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={md.saveTxt}>Save</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
const md = StyleSheet.create({
  backdrop:    { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  kav:         { justifyContent: "flex-end" },
  sheet:       { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 36 },
  handle:      { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 16 },
  title:       { fontSize: 18, fontWeight: "800", marginBottom: 16 },
  authRow:     { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  authChip:    { borderRadius: 20, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  authChipTxt: { fontSize: 12, fontWeight: "700" },
  btnRow:      { flexDirection: "row", gap: 12, marginTop: 8 },
  cancelBtn:   { flex: 1, borderRadius: 12, borderWidth: 1, paddingVertical: 14, alignItems: "center" },
  cancelTxt:   { fontWeight: "700" },
  saveBtn:     { flex: 1, borderRadius: 12, paddingVertical: 14, alignItems: "center" },
  saveTxt:     { color: "#fff", fontWeight: "700", fontSize: 15 },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function ApiSettingsScreen() {
  const navigation = useNavigation<any>();
  const { colors } = useLang();

  const [settings, setSettings]     = useState<ApiSettings | null>(null);
  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModal]    = useState(false);
  const [error, setError]           = useState("");
  const [orgFhirId, setOrgFhirId]   = useState<string | null>(null);

  const getOrgFhirId = async (): Promise<string | null> => {
    if (orgFhirId) return orgFhirId;
    const keys = ["fdh_org_fhir_id", "organizationFhirId", "orgFhirId", "corporate_fhir_id"];
    for (const k of keys) {
      const v = await AsyncStorage.getItem(k);
      if (v) { setOrgFhirId(v); return v; }
    }
    const profile = await AsyncStorage.getItem("fdh_user_profile");
    if (profile) {
      try {
        const parsed = JSON.parse(profile);
        const id = parsed?.organizationFhirId ?? parsed?.fhirOrganizationId ?? parsed?.orgFhirId ?? null;
        if (id) { setOrgFhirId(String(id)); return String(id); }
      } catch { /* ignore */ }
    }
    return null;
  };

  const fetchData = useCallback(async (isRefresh = false) => {
    try {
      isRefresh ? setRefreshing(true) : setLoading(true);
      setError("");

      const token  = await AsyncStorage.getItem("fdh_access_token");
      const fhirId = await getOrgFhirId();

      if (!fhirId) {
        setSettings(null);
        return;
      }

      const res  = await fetch(
        `${API_BASE}/api/v1/Corporate/${fhirId}/api-settings`,
        { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } },
      );
      const json = await res.json();

      if (res.ok) {
        setSettings(json?.data ?? json ?? null);
      } else {
        if (res.status === 404) { 
          setSettings(null); 
        } else { 
          setError(json?.message ?? "Failed to load API settings."); 
        }
      }
    } catch (e: any) {
      setError(e?.message ?? "Network error.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [orgFhirId]);

  useEffect(() => { fetchData(); }, []);

  const handleSave = async (form: ApiSettings) => {
    const fhirId = await getOrgFhirId();
    if (!fhirId) { Alert.alert("Error", "Organization ID missing."); return; }
    if (!form.baseUrl.trim()) { Alert.alert("Validation", "Base URL is required."); return; }

    try {
      setSaving(true);
      const token = await AsyncStorage.getItem("fdh_access_token");

      const res  = await fetch(
        `${API_BASE}/api/v1/Corporate/${fhirId}/api-settings`,
        {
          method:  "POST",
          headers: {
            Authorization:  `Bearer ${token}`,
            "Content-Type": "application/json",
            Accept:         "application/json",
          },
          body: JSON.stringify(form),
        },
      );
      const json = await res.json();

      if (res.ok) {
        Alert.alert("Success", json?.message ?? "API settings saved successfully.");
        setModal(false);
        fetchData();
      } else {
        Alert.alert("Failed", json?.message ?? "Could not save settings.");
      }
    } catch (e: any) {
      Alert.alert("Error", e?.message ?? "Network error.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      "Remove Settings",
      "Are you sure you want to clear these API settings?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Remove", style: "destructive", onPress: () => handleSave(EMPTY_SETTINGS) },
      ],
    );
  };

  const s = makeStyles(colors);

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="API Configuration"
        subtitle="Manage corporate API endpoints"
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
      ) : (
        <ScrollView
          contentContainerStyle={s.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchData(true)}
              colors={[colors.primary]}
            />
          }
        >
          {!settings ? (
            <View style={s.emptyCard}>
              <Ionicons name="code-slash-outline" size={48} color={colors.textMuted} />
              <Text style={[s.emptyTxt, { color: colors.textMuted }]}>
                No API settings configured yet.
              </Text>
              
              {/* Native empty state positioning */}
              <TouchableOpacity
                style={[s.inlineAddBtn, { backgroundColor: colors.primary }]}
                onPress={() => setModal(true)}
              >
                <Ionicons name="add" size={18} color="#fff" />
                <Text style={s.inlineAddTxt}>Add New API</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={[s.configCard, { backgroundColor: colors.card ?? colors.surface, borderColor: colors.border }]}>
              <View style={s.cardHeader}>
                <Text style={[s.cardTitle, { color: colors.text }]}>Active Endpoints</Text>
                <View style={s.actionRow}>
                  <TouchableOpacity
                    style={[s.iconBtn, { backgroundColor: colors.primary + "1A" }]}
                    onPress={() => setModal(true)}
                  >
                    <Ionicons name="pencil" size={16} color={colors.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.iconBtn, { backgroundColor: "#FEE2E2" }]}
                    onPress={handleDelete}
                  >
                    <Ionicons name="trash" size={16} color="#DC2626" />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={s.gridContainer}>
                {DISPLAY_FIELDS.map((field) => {
                  const raw = (settings as any)[field.key];
                  const val = field.key === "authType"
                    ? (AUTH_TYPE_LABELS[raw as number] ?? "None")
                    : (raw || "—");

                  return (
                    <View key={field.key} style={s.gridItem}>
                      <Text style={[s.fieldLabel, { color: colors.textMuted }]}>{field.label}</Text>
                      <Text style={[s.fieldValue, { color: colors.text }]} numberOfLines={3}>
                        {val}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          )}
        </ScrollView>
      )}

      <UpsertModal
        visible={modalVisible}
        initial={settings}
        colors={colors}
        saving={saving}
        onClose={() => setModal(false)}
        onSave={handleSave}
      />
    </SafeAreaView>
  );
}

function makeStyles(colors: any) {
  return StyleSheet.create({
    safe:          { flex: 1 },
    loader:        { flex: 1, justifyContent: "center" },
    centered:      { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
    msg:           { fontSize: 14, textAlign: "center", paddingHorizontal: 32 },
    retryBtn:      { borderRadius: 10, paddingHorizontal: 28, paddingVertical: 12 },
    retryTxt:      { color: "#fff", fontWeight: "700" },
    scrollContent: { padding: 16, paddingBottom: 32 },
    emptyCard:     {
      alignItems: "center", justifyContent: "center",
      paddingVertical: 60, gap: 14,
    },
    emptyTxt:      { fontSize: 14, textAlign: "center", lineHeight: 22, marginBottom: 8 },
    inlineAddBtn:  {
      flexDirection: "row", alignItems: "center", gap: 6,
      borderRadius: 10, paddingHorizontal: 20, paddingVertical: 11,
      elevation: 2, shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.2, shadowRadius: 1.41,
    },
    inlineAddTxt:  { color: "#fff", fontWeight: "700", fontSize: 14 },
    configCard:    {
      borderRadius: 16, borderWidth: 1, padding: 16,
      elevation: 2,
      shadowColor: "#000", shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.1, shadowRadius: 3,
    },
    cardHeader:    {
      flexDirection: "row", justifyContent: "space-between",
      alignItems: "center", marginBottom: 16, paddingBottom: 12,
      borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
    },
    cardTitle:     { fontSize: 15, fontWeight: "700" },
    actionRow:     { flexDirection: "row", gap: 10 },
    iconBtn:       {
      width: 34, height: 34, borderRadius: 8,
      alignItems: "center", justifyContent: "center",
    },
    gridContainer: { flexDirection: "row", flexWrap: "wrap", rowGap: 16 },
    gridItem:      { width: "50%", paddingRight: 8 },
    fieldLabel:    { fontSize: 10, fontWeight: "700", letterSpacing: 0.4, marginBottom: 4 },
    fieldValue:    { fontSize: 13, fontWeight: "500", lineHeight: 18 },
  });
}