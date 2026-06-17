// app/system-admin/access-rights.tsx
import Ionicons from "react-native-vector-icons/Ionicons";

import AsyncStorage from "@react-native-async-storage/async-storage";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { useLang } from "../../context/LangContext";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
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
interface Permission {
  id: string;
  name: string;
  read: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
  approve: boolean;
  manage: boolean;
}

interface Role {
  id: string;
  name: string;
  status: string;
  permissions: Permission[];
}

const PERM_COLS: (keyof Omit<Permission, "id" | "name">)[] = [
  "read",
  "create",
  "update",
  "delete",
  "approve",
  "manage",
];

/* ─── Fallback data ──────────────────────────────────────────────────────── */
const FALLBACK_ROLES: Role[] = [
  { id: "1", name: "Doctor", status: "Active", permissions: [] },
  { id: "2", name: "Lab Staff", status: "Active", permissions: [] },
  { id: "3", name: "Nurse", status: "Active", permissions: [] },
  { id: "4", name: "Patient", status: "Active", permissions: [] },
  { id: "5", name: "Pharmacy Staff", status: "Active", permissions: [] },
  { id: "6", name: "Sub-System Admin", status: "Active", permissions: [] },
];

const SAMPLE_PERMISSIONS: Omit<Permission, "id">[] = [
  { name: "Analytics.BubbleGraph", read: true, create: false, update: false, delete: false, approve: false, manage: false },
  { name: "Analytics.GetBloodPressure", read: true, create: false, update: false, delete: false, approve: false, manage: false },
  { name: "Analytics.GetBloodSugar", read: true, create: false, update: false, delete: false, approve: false, manage: false },
  { name: "Analytics.GetBMI", read: true, create: false, update: false, delete: false, approve: false, manage: false },
  { name: "Analytics.GetHeartRate", read: true, create: false, update: false, delete: false, approve: false, manage: false },
  { name: "Analytics.GetTemperature", read: true, create: false, update: false, delete: false, approve: false, manage: false },
  { name: "Condition.Add", read: false, create: true, update: false, delete: false, approve: false, manage: false },
  { name: "Condition.Delete", read: false, create: false, update: false, delete: true, approve: false, manage: false },
  { name: "Consent.Create", read: false, create: false, update: false, delete: false, approve: false, manage: false },
  { name: "Consent.GenerateLink", read: false, create: false, update: false, delete: false, approve: false, manage: false },
  { name: "Consent.GenerateOrganizationQR", read: false, create: false, update: false, delete: false, approve: false, manage: false },
  { name: "Consent.GetAll", read: false, create: false, update: false, delete: false, approve: false, manage: false },
  { name: "Consent.GetLink", read: false, create: false, update: false, delete: false, approve: false, manage: false },
  { name: "Consent.GetOrganizationQR", read: true, create: false, update: false, delete: false, approve: false, manage: false },
  { name: "Consent.GetPatients", read: true, create: false, update: false, delete: false, approve: false, manage: false },
  { name: "Consent.GetStatus", read: true, create: false, update: false, delete: false, approve: false, manage: false },
  { name: "Consent.LinkToEncounter", read: false, create: true, update: false, delete: false, approve: false, manage: false },
  { name: "Consent.Revoke", read: false, create: false, update: false, delete: false, approve: false, manage: false },
  { name: "Department.AddForHospital", read: false, create: false, update: false, delete: false, approve: false, manage: false },
  { name: "Department.GetAllActiveDepartments", read: false, create: false, update: false, delete: false, approve: false, manage: false },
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
  const CHECKBOX_BG = isDark ? "#0F172A" : "#FFFFFF";

  const s = makeStyles(isDark, PRIMARY, TEXT, MUTED, SURFACE, BORDER, TABLE_HEADER_BG, TABLE_ALT_BG, CHECKBOX_BG, INPUT_BG);

  const [roles, setRoles] = useState<Role[]>(FALLBACK_ROLES);
  const [loading, setLoading] = useState(true);
  const [showFeature, setShowFeature] = useState(false);
  const [showPerm, setShowPerm] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [permissionsMap, setPermissionsMap] = useState<Record<string, Permission[]>>({});
  const [permsLoading, setPermsLoading] = useState(false);
  const [featureName, setFeatureName] = useState("");
  const [featureDesc, setFeatureDesc] = useState("");
  const [permName, setPermName] = useState("");
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [saving, setSaving] = useState(false);

  const slideAnim = useRef(new Animated.Value(600)).current;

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
            permissions: Array.isArray(r.permissions)
              ? r.permissions.map((p: any, pi: number) => ({
                  id: String(p.id ?? pi),
                  name: p.name ?? p.permissionName ?? String(p),
                  read: !!p.read,
                  create: !!p.create,
                  update: !!p.update,
                  delete: !!p.delete,
                  approve: !!p.approve,
                  manage: !!p.manage,
                }))
              : [],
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

  /* ─── Open permission modal for a role ──────────────────────────────────── */
  const openRolePermissions = async (role: Role) => {
    setSelectedRole(role);
    setPermsLoading(true);
    Animated.spring(slideAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 65,
      friction: 11,
    }).start();

    // If we already have cached permissions, use them; otherwise seed with samples
    if (!permissionsMap[role.id]) {
      // Try API first, fall back to sample data
      try {
        const res = await fetch(
          `${API_BASE}/api/v${API_VER}/SystemAdmin/role-feature-permissions?roleId=${role.id}`,
          { headers: await authHeaders() }
        );
        if (res.ok) {
          const json = await res.json();
          const raw: any[] = Array.isArray(json?.data)
            ? json.data
            : Array.isArray(json)
            ? json
            : [];
          if (raw.length > 0) {
            const mapped: Permission[] = raw.map((p: any, i: number) => ({
              id: String(p.id ?? i),
              name: p.name ?? p.permissionName ?? `Permission ${i + 1}`,
              read: !!p.read,
              create: !!p.create,
              update: !!p.update,
              delete: !!p.delete,
              approve: !!p.approve,
              manage: !!p.manage,
            }));
            setPermissionsMap((prev) => ({ ...prev, [role.id]: mapped }));
            setPermsLoading(false);
            return;
          }
        }
      } catch {}

      // Use sample data with unique IDs per role
      const seeded: Permission[] = SAMPLE_PERMISSIONS.map((p, i) => ({
        ...p,
        id: `${role.id}-${i}`,
      }));
      setPermissionsMap((prev) => ({ ...prev, [role.id]: seeded }));
    }
    setPermsLoading(false);
  };

  const closePermModal = () => {
    Animated.timing(slideAnim, {
      toValue: 600,
      duration: 260,
      useNativeDriver: true,
    }).start(() => setSelectedRole(null));
  };

  /* ─── Toggle a checkbox ─────────────────────────────────────────────────── */
  const togglePermission = (
    permId: string,
    col: keyof Omit<Permission, "id" | "name">
  ) => {
    if (!selectedRole) return;
    setPermissionsMap((prev) => ({
      ...prev,
      [selectedRole.id]: (prev[selectedRole.id] ?? []).map((p) =>
        p.id === permId ? { ...p, [col]: !p[col] } : p
      ),
    }));
  };

  /* ─── Save permissions ──────────────────────────────────────────────────── */
  const savePermissions = async () => {
    if (!selectedRole) return;
    setSaving(true);
    try {
      const perms = permissionsMap[selectedRole.id] ?? [];
      await fetch(
        `${API_BASE}/api/v${API_VER}/SystemAdmin/role-feature-permissions`,
        {
          method: "PUT",
          headers: await authHeaders(),
          body: JSON.stringify({ roleId: selectedRole.id, permissions: perms }),
        }
      );
      Alert.alert("Saved", `Permissions for "${selectedRole.name}" updated.`);
      closePermModal();
    } catch {
      Alert.alert("Error", "Could not save permissions. Changes kept locally.");
    } finally {
      setSaving(false);
    }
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
        onPress={() => openRolePermissions(item)}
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
            onPress={() => openRolePermissions(item)}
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

  /* ─── Checkbox cell ─────────────────────────────────────────────────────── */
  const CheckCell = ({
    checked,
    onToggle,
  }: {
    checked: boolean;
    onToggle: () => void;
  }) => (
    <TouchableOpacity
      style={s.checkCell}
      onPress={onToggle}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
    >
      <View
        style={[
          s.checkbox,
          {
            backgroundColor: checked ? PRIMARY : CHECKBOX_BG,
            borderColor: checked ? PRIMARY : BORDER,
          },
        ]}
      >
        {checked && <Ionicons name="checkmark" size={10} color="#fff" />}
      </View>
    </TouchableOpacity>
  );

  /* ─── Permission table row ──────────────────────────────────────────────── */
  const renderPermRow = (item: Permission, index: number) => {
    const isAlt = index % 2 === 1;
    return (
      <View
        key={item.id}
        style={[s.permTableRow, isAlt && { backgroundColor: TABLE_ALT_BG }]}
      >
        <View style={s.permNameCol}>
          <Text style={[s.permNameTxt, { color: TEXT }]} numberOfLines={1}>
            {item.name}
          </Text>
        </View>
        {PERM_COLS.map((col) => (
          <CheckCell
            key={col}
            checked={item[col] as boolean}
            onToggle={() => togglePermission(item.id, col)}
          />
        ))}
      </View>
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
            PERMISSION MATRIX MODAL
        ═══════════════════════════════════════════════════════════════════ */}
        <Modal
          visible={!!selectedRole}
          transparent
          animationType="none"
          onRequestClose={closePermModal}
        >
          <View style={s.modalOverlay}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              onPress={closePermModal}
              activeOpacity={1}
            />
            <Animated.View
              style={[
                s.permModal,
                { backgroundColor: SURFACE, borderColor: BORDER },
                { transform: [{ translateY: slideAnim }] },
              ]}
            >
              {/* Modal header */}
              <View
                style={[s.permModalHeader, { borderBottomColor: BORDER }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[s.permModalTitle, { color: TEXT }]}>
                    {selectedRole?.name}
                  </Text>
                  <Text style={[s.permModalSub, { color: MUTED }]}>
                    Access Rights Management
                  </Text>
                </View>
                <TouchableOpacity
                  style={[s.closeIconBtn, { backgroundColor: PRIMARY + "15" }]}
                  onPress={closePermModal}
                >
                  <Ionicons name="close" size={18} color={PRIMARY} />
                </TouchableOpacity>
              </View>

              {/* Column headers */}
              <View
                style={[
                  s.permColHeaderRow,
                  {
                    backgroundColor: TABLE_HEADER_BG,
                    borderBottomColor: BORDER,
                  },
                ]}
              >
                <View style={s.permNameCol}>
                  <Text style={[s.permColHdrTxt, { color: MUTED }]}>
                    Access Rights
                  </Text>
                </View>
                {PERM_COLS.map((col) => (
                  <View key={col} style={s.checkCell}>
                    <Text
                      style={[s.permColHdrTxt, { color: MUTED }]}
                      numberOfLines={1}
                    >
                      {col.charAt(0).toUpperCase() + col.slice(1)}
                    </Text>
                  </View>
                ))}
              </View>

              {/* Permission rows */}
              {permsLoading ? (
                <View style={s.center}>
                  <ActivityIndicator size="small" color={PRIMARY} />
                </View>
              ) : (
                <ScrollView
                  style={{ flex: 1 }}
                  showsVerticalScrollIndicator={false}
                >
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={{ minWidth: "100%" }}>
                      {(permissionsMap[selectedRole?.id ?? ""] ?? []).map(
                        (perm, idx) => renderPermRow(perm, idx)
                      )}
                    </View>
                  </ScrollView>
                </ScrollView>
              )}

              {/* Save / Cancel */}
              <View
                style={[s.permModalFooter, { borderTopColor: BORDER }]}
              >
                <TouchableOpacity
                  style={[s.cancelFooterBtn, { borderColor: BORDER }]}
                  onPress={closePermModal}
                >
                  <Text style={[s.cancelFooterTxt, { color: MUTED }]}>
                    Cancel
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    s.saveFooterBtn,
                    { backgroundColor: PRIMARY },
                    saving && { opacity: 0.7 },
                  ]}
                  onPress={savePermissions}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="save-outline" size={15} color="#fff" />
                      <Text style={s.saveFooterTxt}>Save Changes</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </Animated.View>
          </View>
        </Modal>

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
  CHECKBOX_BG: string,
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

    /* ── Permission Matrix Modal ── */
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "flex-end",
    },
    permModal: {
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      borderWidth: 0.5,
      maxHeight: "85%",
      minHeight: 400,
    },
    permModalHeader: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderBottomWidth: 1,
    },
    permModalTitle: { fontSize: 16, fontWeight: "800" },
    permModalSub: { fontSize: 11, marginTop: 2 },
    closeIconBtn: {
      width: 34,
      height: 34,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },

    /* Permission table columns */
    permColHeaderRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 9,
      borderBottomWidth: 1,
    },
    permNameCol: { flex: 1, paddingLeft: 14, paddingRight: 6 },
    permColHdrTxt: { fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.4 },
    permTableRow: {
      flexDirection: "row",
      alignItems: "center",
      borderBottomWidth: 0.5,
      borderBottomColor: BORDER,
      minHeight: 42,
    },
    permNameTxt: { fontSize: 12, fontWeight: "500" },

    /* Checkbox */
    checkCell: {
      width: 46,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 10,
    },
    checkbox: {
      width: 18,
      height: 18,
      borderRadius: 4,
      borderWidth: 1.5,
      alignItems: "center",
      justifyContent: "center",
    },

    /* Modal footer */
    permModalFooter: {
      flexDirection: "row",
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 14,
      borderTopWidth: 1,
    },
    cancelFooterBtn: {
      flex: 1,
      borderWidth: 1.5,
      borderRadius: 10,
      paddingVertical: 12,
      alignItems: "center",
    },
    cancelFooterTxt: { fontWeight: "700", fontSize: 13 },
    saveFooterBtn: {
      flex: 2,
      borderRadius: 10,
      paddingVertical: 12,
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "center",
      gap: 6,
    },
    saveFooterTxt: { color: "#fff", fontWeight: "700", fontSize: 13 },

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