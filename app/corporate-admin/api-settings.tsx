import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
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
import Ionicons from "react-native-vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../../navigation/types";
import { useThemeLanguage } from "../../context/LangContext";

const STORAGE_KEY = "fdh_api_configs";

// ── Types ──────────────────────────────────────────────────────────────────────
type ApiConfig = {
  id: string;
  baseUrl: string;
  dashboardPath: string;
  dependentsPath: string;
  settlementPath: string;
  gopPath: string;
  enhancementPath: string;
  authType: string;
};

const EMPTY_FORM: Omit<ApiConfig, "id"> = {
  baseUrl:        "",
  dashboardPath:  "",
  dependentsPath: "",
  settlementPath: "",
  gopPath:        "",
  enhancementPath:"",
  authType:       "None",
};

const AUTH_TYPES = ["None", "Bearer", "Basic", "API Key"];

// ── Component ──────────────────────────────────────────────────────────────────
export default function ApiSettings() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors } = useThemeLanguage();

  const [configs,     setConfigs]     = useState<ApiConfig[]>([]);
  const [modalOpen,   setModalOpen]   = useState(false);
  const [editTarget,  setEditTarget]  = useState<ApiConfig | null>(null);
  const [form,        setForm]        = useState<Omit<ApiConfig, "id">>(EMPTY_FORM);
  const [errors,      setErrors]      = useState<Partial<Omit<ApiConfig, "id">>>({});
  const [authOpen,    setAuthOpen]    = useState(false);

  // ── Persist ────────────────────────────────────────────────────────────────
  const save = useCallback(async (list: ApiConfig[]) => {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    setConfigs(list);
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (raw) {
        try { setConfigs(JSON.parse(raw)); } catch { /* ignore */ }
      } else {
        // Seed with default from the screenshot
        const seed: ApiConfig[] = [{
          id:             "default",
          baseUrl:        "https://hapi.agico.com.pk/HealthAppServices.svc/",
          dashboardPath:  "GetDashboard",
          dependentsPath: "GetDependent",
          settlementPath: "ReviewIntimation",
          gopPath:        "",
          enhancementPath:"ReviewIntimation",
          authType:       "None",
        }];
        save(seed);
      }
    });
  }, [save]);

  // ── Form helpers ───────────────────────────────────────────────────────────
  function openAdd() {
    setEditTarget(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setModalOpen(true);
  }

  function openEdit(cfg: ApiConfig) {
    setEditTarget(cfg);
    const { id, ...rest } = cfg;
    setForm(rest);
    setErrors({});
    setModalOpen(true);
  }

  function setField(key: keyof typeof EMPTY_FORM, val: string) {
    setForm((p) => ({ ...p, [key]: val }));
    if (errors[key]) setErrors((p) => { const e = { ...p }; delete e[key]; return e; });
  }

  function validate(): boolean {
    const e: Partial<Omit<ApiConfig, "id">> = {};
    if (!form.baseUrl.trim())        e.baseUrl        = "Required";
    if (!form.dashboardPath.trim())  e.dashboardPath  = "Required";
    if (!form.dependentsPath.trim()) e.dependentsPath = "Required";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleSave() {
    if (!validate()) return;
    if (editTarget) {
      const updated = configs.map((c) =>
        c.id === editTarget.id ? { ...form, id: editTarget.id } : c
      );
      save(updated);
    } else {
      const newCfg: ApiConfig = { ...form, id: Date.now().toString() };
      save([...configs, newCfg]);
    }
    setModalOpen(false);
  }

  function handleDelete(id: string) {
    Alert.alert("Delete Config", "Are you sure you want to delete this API configuration?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete", style: "destructive",
        onPress: () => save(configs.filter((c) => c.id !== id)),
      },
    ]);
  }

  const s = makeStyles(colors);

  // ── Column headers ─────────────────────────────────────────────────────────
  const COL_HEADERS = [
    { label: "BASE URL",        flex: 2.8 },
    { label: "DASHBOARD\nPATH", flex: 1.5 },
    { label: "DEPENDENTS\nPATH",flex: 1.5 },
    { label: "SETTLEMENT\nPATH",flex: 1.6 },
    { label: "GOP\nPATH",       flex: 1   },
    { label: "ENHANCEMENT\nPATH",flex: 1.6 },
    { label: "AUTH\nTYPE",      flex: 1   },
    { label: "ACTIONS",         flex: 0.9 },
  ];

  // ── Row ────────────────────────────────────────────────────────────────────
  const renderRow = (cfg: ApiConfig, index: number) => (
    <View
      key={cfg.id}
      style={[s.tableRow, index % 2 === 1 && s.tableRowAlt]}
    >
      <Text style={[s.cell, { flex: 2.8 }]} numberOfLines={3}>{cfg.baseUrl}</Text>
      <Text style={[s.cell, { flex: 1.5 }]} numberOfLines={2}>{cfg.dashboardPath  || "—"}</Text>
      <Text style={[s.cell, { flex: 1.5 }]} numberOfLines={2}>{cfg.dependentsPath || "—"}</Text>
      <Text style={[s.cell, { flex: 1.6 }]} numberOfLines={2}>{cfg.settlementPath || "—"}</Text>
      <Text style={[s.cell, { flex: 1   }]} numberOfLines={2}>{cfg.gopPath        || "—"}</Text>
      <Text style={[s.cell, { flex: 1.6 }]} numberOfLines={2}>{cfg.enhancementPath|| "—"}</Text>
      <Text style={[s.cell, { flex: 1   }]} numberOfLines={1}>{cfg.authType}</Text>
      <View style={[s.actionsCell, { flex: 0.9 }]}>
        <TouchableOpacity style={s.editBtn}   onPress={() => openEdit(cfg)}>
          <Ionicons name="pencil-outline" size={16} color="#1D4ED8" />
        </TouchableOpacity>
        <TouchableOpacity style={s.deleteBtn} onPress={() => handleDelete(cfg.id)}>
          <Ionicons name="trash-outline"  size={16} color="#DC2626" />
        </TouchableOpacity>
      </View>
    </View>
  );

  // ── Modal form field ───────────────────────────────────────────────────────
  const FormField = ({
    label, fkey, placeholder, multiline,
  }: {
    label: string;
    fkey: keyof typeof EMPTY_FORM;
    placeholder?: string;
    multiline?: boolean;
  }) => (
    <View style={s.formField}>
      <Text style={s.formLabel}>{label}</Text>
      <TextInput
        style={[
          s.formInput,
          multiline && { height: 72, textAlignVertical: "top" },
          errors[fkey] && s.formInputError,
        ]}
        placeholder={placeholder ?? `Enter ${label.toLowerCase()}`}
        placeholderTextColor={colors.placeholder}
        value={form[fkey]}
        onChangeText={(v) => setField(fkey, v)}
        multiline={multiline}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {errors[fkey] ? <Text style={s.errorText}>{errors[fkey]}</Text> : null}
    </View>
  );

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={s.safe}>

      {/* Top Bar */}
      <View style={s.topBar}>
        <TouchableOpacity style={s.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color={colors.primary} />
        </TouchableOpacity>
        <Text style={s.topBarTitle}>API Configuration</Text>
        <View style={{ flex: 1 }} />
        <TouchableOpacity style={s.addBtn} onPress={openAdd}>
          <Ionicons name="add" size={16} color="#fff" />
          <Text style={s.addBtnText}>Add New API</Text>
        </TouchableOpacity>
      </View>

      {/* Table */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1 }}
      >
        <View style={{ minWidth: 820 }}>

          {/* Header row */}
          <View style={[s.tableHeader, { backgroundColor: colors.surfaceSecondary ?? colors.surface, borderBottomColor: colors.border }]}>
            {COL_HEADERS.map((h) => (
              <Text key={h.label} style={[s.headerCell, { flex: h.flex }]}>{h.label}</Text>
            ))}
          </View>

          {/* Data rows */}
          <ScrollView showsVerticalScrollIndicator={false}>
            {configs.length === 0 ? (
              <View style={s.emptyBox}>
                <Ionicons name="settings-outline" size={44} color={colors.border} />
                <Text style={[s.emptyText, { color: colors.textMuted }]}>No API configurations yet</Text>
                <Text style={[s.emptySubText, { color: colors.placeholder }]}>Tap "+ Add New API" to get started</Text>
              </View>
            ) : (
              configs.map((cfg, i) => renderRow(cfg, i))
            )}
          </ScrollView>
        </View>
      </ScrollView>

      {/* ── Add / Edit Modal ── */}
      <Modal
        visible={modalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={s.modalBackdrop}>
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            style={{ width: "100%" }}
          >
            <View style={[s.modalCard, { backgroundColor: colors.card ?? "#fff" }]}>

              {/* Modal header */}
              <View style={s.modalHeader}>
                <Text style={[s.modalTitle, { color: colors.text }]}>
                  {editTarget ? "Edit API Configuration" : "Add New API"}
                </Text>
                <TouchableOpacity onPress={() => setModalOpen(false)}>
                  <Ionicons name="close" size={22} color={colors.text} />
                </TouchableOpacity>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 16 }}
              >
                <FormField label="Base URL *"          fkey="baseUrl"         multiline />
                <FormField label="Dashboard Path *"    fkey="dashboardPath"   />
                <FormField label="Dependents Path *"   fkey="dependentsPath"  />
                <FormField label="Settlement Path"     fkey="settlementPath"  />
                <FormField label="GOP Path"            fkey="gopPath"         />
                <FormField label="Enhancement Path"    fkey="enhancementPath" />

                {/* Auth Type dropdown */}
                <View style={s.formField}>
                  <Text style={s.formLabel}>Auth Type</Text>
                  <TouchableOpacity
                    style={s.authDropdown}
                    onPress={() => setAuthOpen((v) => !v)}
                  >
                    <Text style={[s.authDropdownText, { color: colors.text }]}>{form.authType}</Text>
                    <Ionicons name={authOpen ? "chevron-up" : "chevron-down"} size={16} color={colors.textMuted} />
                  </TouchableOpacity>
                  {authOpen && (
                    <View style={[s.authMenu, { backgroundColor: colors.card, borderColor: colors.border }]}>
                      {AUTH_TYPES.map((a) => (
                        <TouchableOpacity
                          key={a}
                          style={[s.authItem, form.authType === a && { backgroundColor: colors.primaryLight }]}
                          onPress={() => { setField("authType", a); setAuthOpen(false); }}
                        >
                          <Text style={[s.authItemText, { color: form.authType === a ? colors.primary : colors.text }]}>{a}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>

                {/* Save button */}
                <TouchableOpacity style={[s.saveBtn, { backgroundColor: colors.primary }]} onPress={handleSave}>
                  <Text style={s.saveBtnText}>{editTarget ? "Update" : "Save Configuration"}</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────
function makeStyles(colors: any) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },

    topBar: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingVertical: 12,
      backgroundColor: colors.topBar ?? colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      gap: 8,
    },
    backBtn: {
      width: 34, height: 34, borderRadius: 8,
      backgroundColor: colors.primaryLight,
      alignItems: "center", justifyContent: "center",
    },
    topBarTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
    addBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      backgroundColor: "#1D4ED8",
      borderRadius: 8,
      paddingHorizontal: 14,
      paddingVertical: 8,
    },
    addBtnText: { color: "#fff", fontSize: 13, fontWeight: "700" },

    // Table
    tableHeader: {
      flexDirection: "row",
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderBottomWidth: 2,
    },
    headerCell: {
      fontSize: 10, fontWeight: "800",
      color: colors.textMuted,
      paddingRight: 8,
      letterSpacing: 0.2,
    },
    tableRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      paddingVertical: 14,
      paddingHorizontal: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderLight ?? colors.border,
      backgroundColor: colors.surface,
    },
    tableRowAlt: { backgroundColor: colors.background },
    cell: {
      fontSize: 12,
      color: colors.text,
      paddingRight: 8,
      lineHeight: 18,
    },
    actionsCell: {
      flexDirection: "column",
      alignItems: "center",
      gap: 6,
    },
    editBtn:   { padding: 4 },
    deleteBtn: { padding: 4 },

    emptyBox: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 60,
    },
    emptyText:    { fontSize: 15, fontWeight: "600", marginTop: 12 },
    emptySubText: { fontSize: 12, marginTop: 4 },

    // Modal
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.45)",
      justifyContent: "flex-end",
    },
    modalCard: {
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      padding: 20,
      maxHeight: "90%",
    },
    modalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 18,
    },
    modalTitle: { fontSize: 16, fontWeight: "700" },

    // Form fields
    formField: { marginBottom: 14 },
    formLabel: { fontSize: 12, fontWeight: "600", color: colors.text, marginBottom: 5 },
    formInput: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 7,
      paddingHorizontal: 12,
      paddingVertical: Platform.OS === "ios" ? 11 : 8,
      fontSize: 13,
      color: colors.text,
      backgroundColor: colors.inputBg ?? colors.surface,
    },
    formInputError: { borderColor: "#EF4444" },
    errorText: { fontSize: 11, color: "#EF4444", marginTop: 3 },

    authDropdown: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 7,
      paddingHorizontal: 12,
      paddingVertical: Platform.OS === "ios" ? 11 : 8,
      backgroundColor: colors.inputBg ?? colors.surface,
    },
    authDropdownText: { fontSize: 13 },
    authMenu: {
      borderWidth: 1,
      borderRadius: 8,
      marginTop: 4,
      overflow: "hidden",
      elevation: 4,
    },
    authItem:     { paddingHorizontal: 14, paddingVertical: 11 },
    authItemText: { fontSize: 13 },

    saveBtn: {
      borderRadius: 8,
      paddingVertical: 14,
      alignItems: "center",
      marginTop: 8,
    },
    saveBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  });
}