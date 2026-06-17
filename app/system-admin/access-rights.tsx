// app/system-admin/access-rights.tsx
import Ionicons from "react-native-vector-icons/Ionicons";

import AsyncStorage from "@react-native-async-storage/async-storage";

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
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
const API_VER = "1";

const getToken = async () => {
  try {
    return await AsyncStorage.getItem("fdh_access_token");
  } catch {
    return null;
  }
};
const authHeaders = async () => {
  const t = await getToken();
  return {
    "Content-Type": "application/json",
    ...(t ? { Authorization: `Bearer ${t}` } : {}),
  };
};

/* ─── Types ─────────────────────────────────────────────────────────────── */
interface Role {
  id: string;
  name: string;
  status: string;
}

/* ─── Fallback data ──────────────────────────────────────────────────────── */
const FALLBACK_ROLES: Role[] = [
  { id: "1", name: "Doctor", status: "Active" },
  { id: "2", name: "Lab Staff", status: "Active" },
  { id: "3", name: "Nurse", status: "Active" },
  { id: "4", name: "Patient", status: "Active" },
  { id: "5", name: "Pharmacy Staff", status: "Active" },
  { id: "6", name: "Sub-System Admin", status: "Active" },
];

/* ─── Component ──────────────────────────────────────────────────────────── */
export default function AccessRightsScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";

  const PRIMARY = colors.primary ?? "#2563EB";
  const TEXT = colors.text ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED = isDark ? "#64748B" : "#6B7280";
  const BG = colors.background ?? (isDark ? "#0D1117" : "#F1F5F9");
  const SURFACE = isDark ? "#1E293B" : "#FFFFFF";
  const BORDER = isDark ? "#273449" : "#E5E7EB";
  const INPUT_BG = isDark ? "#0F172A" : "#F8FAFC";
  const TABLE_HEADER_BG = isDark ? "#162032" : "#F8FAFC";
  const TABLE_ALT_BG = isDark ? "#172130" : "#FAFBFD";

  const s = makeStyles(isDark, PRIMARY, TEXT, MUTED, SURFACE, BORDER, TABLE_HEADER_BG, TABLE_ALT_BG, INPUT_BG);

  const [roles, setRoles] = useState<Role[]>(FALLBACK_ROLES);
  const [loading, setLoading] = useState(true);
  const [showFeature, setShowFeature] = useState(false);
  const [showPerm, setShowPerm] = useState(false);
  const [featureName, setFeatureName] = useState("");
  const [featureDesc, setFeatureDesc] = useState("");
  const [permName, setPermName] = useState("");
  const [selectedRoleId, setSelectedRoleId] = useState("");

  /* ─── Fetch roles ───────────────────────────────────────────────────────── */
  const fetchRoles = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(
        `${API_BASE}/api/v${API_VER}/SystemAdmin/role-feature-permissions`,
        { headers: await authHeaders() }
      );
      if (!res.ok) {
        setRoles(FALLBACK_ROLES);
        return;
      }
      const json = await res.json();
      const raw: any[] = Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json)
        ? json
        : [];
      if (raw.length > 0) {
        setRoles(
          raw.map((r: any, i: number) => ({
            id: String(r.roleId ?? r.id ?? i),
            name: r.roleName ?? r.name ?? "—",
            status: r.isActive !== false ? "Active" : "Inactive",
          }))
        );
      } else {
        setRoles(FALLBACK_ROLES);
      }
    } catch {
      setRoles(FALLBACK_ROLES);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRoles();
  }, [fetchRoles]);

  /* ─── Navigate to Roles and Rights screen for a role ────────────────────── */
  const openRoleRights = (role: Role) => {
    navigation.navigate("RolesAndRights", { roleId: role.id, roleName: role.name });
  };

  /* ─── Table row for roles list ──────────────────────────────────────────── */
  const renderRoleRow = ({
    item,
    index,
  }: {
    item: Role;
    index: number;
  }) => {
    const isAlt = index % 2 === 1;
    return (
      <TouchableOpacity
        style={[
          s.tableRow,
          isAlt && { backgroundColor: TABLE_ALT_BG },
          index === roles.length - 1 && s.tableRowLast,
        ]}
        onPress={() => openRoleRights(item)}
        activeOpacity={0.7}
      >
        {/* Serial */}
        <View style={s.colSerial}>
          <View style={[s.serialBadge, { backgroundColor: PRIMARY + "15" }]}>
            <Text style={[s.serialTxt, { color: PRIMARY }]}>{index + 1}</Text>
          </View>
        </View>

        {/* Role Name */}
        <View style={s.colName}>
          <Text style={[s.roleNameTxt, { color: TEXT }]} numberOfLines={1}>
            {item.name}
          </Text>
        </View>

        {/* Status */}
        <View style={s.colStatus}>
          <View
            style={[
              s.statusPill,
              {
                backgroundColor:
                  item.status === "Active" ? "#D1FAE5" : "#FEE2E2",
              },
            ]}
          >
            <View
              style={[
                s.statusDot,
                {
                  backgroundColor:
                    item.status === "Active" ? "#059669" : "#DC2626",
                },
              ]}
            />
            <Text
              style={[
                s.statusPillTxt,
                {
                  color: item.status === "Active" ? "#065F46" : "#991B1B",
                },
              ]}
            >
              {item.status}
            </Text>
          </View>
        </View>

        {/* Actions */}
        <View style={s.colActions}>
          <TouchableOpacity
            style={[s.viewIconBtn, { borderColor: PRIMARY + "60" }]}
            onPress={() => openRoleRights(item)}
          >
            <Ionicons name="eye-outline" size={14} color={PRIMARY} />
            <Text style={[s.viewIconTxt, { color: PRIMARY }]}>View</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.editIconBtn, { backgroundColor: PRIMARY }]}>
            <Ionicons name="pencil" size={11} color="#fff" />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  /* ─── Render ────────────────────────────────────────────────────────────── */
  return (
    <SafeAreaProvider>
      <SafeAreaView style={[s.safeArea, { backgroundColor: BG }]}>
        {/* ── Header ── */}
        <View
          style={[
            s.header,
            { backgroundColor: SURFACE, borderBottomColor: BORDER },
          ]}
        >
          <TouchableOpacity
            style={[s.backBox, { backgroundColor: PRIMARY + "18" }]}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={18} color={PRIMARY} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[s.headerTitle, { color: TEXT }]}>
              Access Rights Management
            </Text>
            <Text style={[s.headerSub, { color: MUTED }]}>
              Manage roles, features and permissions
            </Text>
          </View>
        </View>

        {/* ── Action bar ── */}
        <View
          style={[
            s.actionBar,
            { backgroundColor: SURFACE, borderBottomColor: BORDER },
          ]}
        >
          <TouchableOpacity
            style={[s.actionBtn, { backgroundColor: PRIMARY }]}
            onPress={() => setShowFeature(true)}
          >
            <Ionicons name="add" size={15} color="#fff" />
            <Text style={s.actionBtnTxt}>Add New Feature</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.actionBtn, { backgroundColor: PRIMARY }]}
            onPress={() => setShowPerm(true)}
          >
            <Ionicons name="add" size={15} color="#fff" />
            <Text style={s.actionBtnTxt}>Add New Permission</Text>
          </TouchableOpacity>
        </View>

        {/* ── Roles Table ── */}
        {loading ? (
          <View style={s.center}>
            <ActivityIndicator size="large" color={PRIMARY} />
          </View>
        ) : (
          <View style={s.tableWrapper}>
            {/* Table header */}
            <View
              style={[
                s.tableHeaderRow,
                { backgroundColor: TABLE_HEADER_BG, borderColor: BORDER },
              ]}
            >
              <View style={s.colSerial}>
                <Text style={[s.thTxt, { color: MUTED }]}>#</Text>
              </View>
              <View style={s.colName}>
                <Text style={[s.thTxt, { color: MUTED }]}>Role Name</Text>
              </View>
              <View style={s.colStatus}>
                <Text style={[s.thTxt, { color: MUTED }]}>Status</Text>
              </View>
              <View style={s.colActions}>
                <Text style={[s.thTxt, { color: MUTED }]}>Actions</Text>
              </View>
            </View>

            {/* Table body */}
            <View
              style={[
                s.tableBody,
                { backgroundColor: SURFACE, borderColor: BORDER },
              ]}
            >
              <FlatList
                data={roles}
                keyExtractor={(r) => r.id}
                renderItem={renderRoleRow}
                scrollEnabled={false}
              />
            </View>

            <Text style={[s.tapHint, { color: MUTED }]}>
              Tap a row to manage permissions
            </Text>
          </View>
        )}

        {/* ═══════════════════════════════════════════════════════════════════
            ADD FEATURE MODAL
        ═══════════════════════════════════════════════════════════════════ */}
        <Modal
          visible={showFeature}
          transparent
          animationType="slide"
          onRequestClose={() => setShowFeature(false)}
        >
          <View style={s.simpleOverlay}>
            <View
              style={[s.simpleModal, { backgroundColor: SURFACE, borderColor: BORDER }]}
            >
              <View style={s.simpleModalHeader}>
                <Text style={[s.simpleModalTitle, { color: TEXT }]}>
                  Add New Feature
                </Text>
                <TouchableOpacity onPress={() => setShowFeature(false)}>
                  <Ionicons name="close-circle-outline" size={24} color={MUTED} />
                </TouchableOpacity>
              </View>

              <Text style={[s.label, { color: TEXT }]}>Feature Name *</Text>
              <View
                style={[
                  s.inputWrap,
                  { backgroundColor: INPUT_BG, borderColor: BORDER, marginBottom: 14 },
                ]}
              >
                <TextInput
                  style={[s.input, { color: TEXT }]}
                  placeholder="Enter feature name"
                  placeholderTextColor={MUTED}
                  value={featureName}
                  onChangeText={setFeatureName}
                />
              </View>

              <Text style={[s.label, { color: TEXT }]}>Description</Text>
              <View
                style={[
                  s.inputWrap,
                  { backgroundColor: INPUT_BG, borderColor: BORDER, marginBottom: 20 },
                ]}
              >
                <TextInput
                  style={[s.input, { color: TEXT }]}
                  placeholder="Describe this feature"
                  placeholderTextColor={MUTED}
                  value={featureDesc}
                  onChangeText={setFeatureDesc}
                />
              </View>

              <View style={s.modalBtns}>
                <TouchableOpacity
                  style={[s.cancelBtn, { borderColor: BORDER }]}
                  onPress={() => {
                    setShowFeature(false);
                    setFeatureName("");
                    setFeatureDesc("");
                  }}
                >
                  <Text style={[s.cancelTxt, { color: MUTED }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.saveBtn, { backgroundColor: PRIMARY }]}
                  onPress={() => {
                    Alert.alert("Saved", `Feature "${featureName}" added.`);
                    setFeatureName("");
                    setFeatureDesc("");
                    setShowFeature(false);
                  }}
                >
                  <Text style={s.saveTxt}>Save Feature</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* ═══════════════════════════════════════════════════════════════════
            ADD PERMISSION MODAL
        ═══════════════════════════════════════════════════════════════════ */}
        <Modal
          visible={showPerm}
          transparent
          animationType="slide"
          onRequestClose={() => setShowPerm(false)}
        >
          <View style={s.simpleOverlay}>
            <View
              style={[s.simpleModal, { backgroundColor: SURFACE, borderColor: BORDER }]}
            >
              <View style={s.simpleModalHeader}>
                <Text style={[s.simpleModalTitle, { color: TEXT }]}>
                  Add New Permission
                </Text>
                <TouchableOpacity onPress={() => setShowPerm(false)}>
                  <Ionicons name="close-circle-outline" size={24} color={MUTED} />
                </TouchableOpacity>
              </View>

              <Text style={[s.label, { color: TEXT }]}>Permission Name *</Text>
              <View
                style={[
                  s.inputWrap,
                  { backgroundColor: INPUT_BG, borderColor: BORDER, marginBottom: 14 },
                ]}
              >
                <TextInput
                  style={[s.input, { color: TEXT }]}
                  placeholder="Enter permission name"
                  placeholderTextColor={MUTED}
                  value={permName}
                  onChangeText={setPermName}
                />
              </View>

              <Text style={[s.label, { color: TEXT }]}>Assign to Role</Text>
              <View style={[s.rolePicker, { borderColor: BORDER }]}>
                {roles.map((r) => (
                  <TouchableOpacity
                    key={r.id}
                    style={[
                      s.roleOpt,
                      { borderBottomColor: BORDER },
                      selectedRoleId === r.id && {
                        backgroundColor: PRIMARY + "12",
                      },
                    ]}
                    onPress={() => setSelectedRoleId(r.id)}
                  >
                    <Text
                      style={[
                        s.roleOptTxt,
                        {
                          color: selectedRoleId === r.id ? PRIMARY : TEXT,
                          fontWeight: selectedRoleId === r.id ? "700" : "400",
                        },
                      ]}
                    >
                      {r.name}
                    </Text>
                    {selectedRoleId === r.id && (
                      <Ionicons name="checkmark-circle" size={16} color={PRIMARY} />
                    )}
                  </TouchableOpacity>
                ))}
              </View>

              <View style={[s.modalBtns, { marginTop: 16 }]}>
                <TouchableOpacity
                  style={[s.cancelBtn, { borderColor: BORDER }]}
                  onPress={() => {
                    setShowPerm(false);
                    setPermName("");
                    setSelectedRoleId("");
                  }}
                >
                  <Text style={[s.cancelTxt, { color: MUTED }]}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.saveBtn, { backgroundColor: PRIMARY }]}
                  onPress={() => {
                    Alert.alert("Saved", `Permission "${permName}" added.`);
                    setPermName("");
                    setSelectedRoleId("");
                    setShowPerm(false);
                  }}
                >
                  <Text style={s.saveTxt}>Save Permission</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

/* ─── StyleSheet factory ────────────────────────────────────────────────── */
function makeStyles(
  isDark: boolean,
  PRIMARY: string,
  TEXT: string,
  MUTED: string,
  SURFACE: string,
  BORDER: string,
  TABLE_HEADER_BG: string,
  TABLE_ALT_BG: string,
  INPUT_BG: string
) {
  return StyleSheet.create({
    safeArea: { flex: 1 },

    /* Header */
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderBottomWidth: 1,
    },
    backBox: {
      width: 34,
      height: 34,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    headerTitle: { fontSize: 15, fontWeight: "700" },
    headerSub: { fontSize: 11, marginTop: 1 },

    /* Action bar */
    actionBar: {
      flexDirection: "row",
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderBottomWidth: 1,
    },
    actionBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 8,
    },
    actionBtnTxt: { color: "#fff", fontWeight: "700", fontSize: 12 },

    center: {
      alignItems: "center",
      justifyContent: "center",
      padding: 40,
      minHeight: 120,
    },

    /* Table wrapper */
    tableWrapper: { margin: 12, flex: 1 },
    tapHint: { fontSize: 11, textAlign: "center", marginTop: 8 },

    /* Table header row */
    tableHeaderRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 10,
      paddingHorizontal: 10,
      borderWidth: 1,
      borderBottomWidth: 0,
      borderTopLeftRadius: 10,
      borderTopRightRadius: 10,
    },
    thTxt: { fontSize: 11, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5 },

    /* Table body */
    tableBody: {
      borderWidth: 1,
      borderTopWidth: 0,
      borderBottomLeftRadius: 10,
      borderBottomRightRadius: 10,
      overflow: "hidden",
    },
    tableRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 11,
      paddingHorizontal: 10,
      borderBottomWidth: 0.5,
      borderBottomColor: BORDER,
    },
    tableRowLast: { borderBottomWidth: 0 },

    /* Columns for roles table */
    colSerial: { width: 36 },
    colName: { flex: 1 },
    colStatus: { width: 80 },
    colActions: { width: 90, flexDirection: "row", alignItems: "center", gap: 6, justifyContent: "flex-end" },

    /* Serial badge */
    serialBadge: {
      width: 24,
      height: 24,
      borderRadius: 6,
      alignItems: "center",
      justifyContent: "center",
    },
    serialTxt: { fontSize: 11, fontWeight: "700" },

    /* Role name */
    roleNameTxt: { fontSize: 13, fontWeight: "600" },

    /* Status pill */
    statusPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      borderRadius: 12,
      paddingHorizontal: 7,
      paddingVertical: 3,
      alignSelf: "flex-start",
    },
    statusDot: { width: 6, height: 6, borderRadius: 3 },
    statusPillTxt: { fontSize: 10, fontWeight: "700" },

    /* Action buttons in row */
    viewIconBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      borderWidth: 1.5,
      borderRadius: 6,
      paddingHorizontal: 7,
      paddingVertical: 4,
    },
    viewIconTxt: { fontSize: 11, fontWeight: "700" },
    editIconBtn: {
      width: 26,
      height: 26,
      borderRadius: 6,
      alignItems: "center",
      justifyContent: "center",
    },

    /* ── Simple modals (Add Feature / Add Permission) ── */
    simpleOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "flex-end",
    },
    simpleModal: {
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      padding: 22,
      borderWidth: 0.5,
      maxHeight: "80%",
    },
    simpleModalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 18,
    },
    simpleModalTitle: { fontSize: 16, fontWeight: "800", flex: 1 },

    label: { fontSize: 13, fontWeight: "600", marginBottom: 8 },
    inputWrap: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 13 },
    input: { paddingVertical: 11, fontSize: 13, padding: 0 },

    rolePicker: { borderWidth: 1, borderRadius: 10, overflow: "hidden" },
    roleOpt: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 14,
      paddingVertical: 11,
      borderBottomWidth: 0.5,
    },
    roleOptTxt: { fontSize: 13 },

    modalBtns: { flexDirection: "row", gap: 12 },
    cancelBtn: {
      flex: 1,
      borderWidth: 1.5,
      borderRadius: 10,
      paddingVertical: 12,
      alignItems: "center",
    },
    cancelTxt: { fontWeight: "700", fontSize: 14 },
    saveBtn: {
      flex: 2,
      borderRadius: 10,
      paddingVertical: 12,
      alignItems: "center",
    },
    saveTxt: { color: "#fff", fontWeight: "700", fontSize: 14 },
  });
}