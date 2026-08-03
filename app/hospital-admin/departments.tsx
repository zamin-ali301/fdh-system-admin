// app/system-admin/departments.tsx
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "react-native-vector-icons/Ionicons";
import { useLang } from "../../context/LangContext";
import type { RootStackParamList } from "../../navigation/types";

// ---------------------------------------------------------------------------
// Config — match existing FDHAdminApp conventions
// ---------------------------------------------------------------------------
const API_BASE = 'http://68.178.167.169/fdh';
const API_VER = '1';

interface Department {
  id?: string;
  organizationFhirId?: string;
  name: string;
  code: string;
  phone?: string;
  url?: string;
  city?: string;
  state?: string;
  country?: string;
  active?: boolean;
}

interface DepartmentFormState {
  name: string;
  code: string;
  phone: string;
  url: string;
  city: string;
  state: string;
  country: string;
}

const EMPTY_FORM: DepartmentFormState = {
  name: '',
  code: '',
  phone: '',
  url: '',
  city: '',
  state: '',
  country: '',
};

// Deterministic-ish color for the code badge so departments stay visually distinct
const BADGE_COLORS = ['#2F80ED', '#27AE60', '#F2994A', '#9B51E0', '#EB5757', '#2D9CDB'];
const badgeColorFor = (code: string) => {
  let hash = 0;
  for (let i = 0; i < code.length; i++) hash = code.charCodeAt(i) + ((hash << 5) - hash);
  return BADGE_COLORS[Math.abs(hash) % BADGE_COLORS.length];
};

// NOTE: dropped the `ApplicationId` header here so this matches the header
// shape used by the working screens (e.g. pre-intimation-status.tsx). If the
// backend genuinely requires ApplicationId for Department endpoints, add it
// back — but confirm against swagger first, since a header the endpoint
// doesn't expect can cause a silent 401/400 that looks like "no data".
async function authHeaders() {
  const token = await AsyncStorage.getItem('fdh_access_token');
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token ?? ''}`,
  };
}

// ── Resolve hospitalId with visibility into WHY it failed ──────────────────
// Priority: route param -> AsyncStorage fallback. Logs which source (if any)
// supplied the id, so a missing-id bug shows up immediately in the console
// instead of silently rendering "No hospital selected."
async function resolveHospitalId(routeHospitalId?: string | number): Promise<{ id: string; source: string }> {
  if (routeHospitalId) {
    return { id: String(routeHospitalId), source: 'route param' };
  }
  const stored = await AsyncStorage.getItem('fdh_hospital_id');
  if (stored) {
    return { id: stored, source: 'AsyncStorage (fdh_hospital_id)' };
  }
  return { id: '', source: 'none' };
}

// ── Error-surfacing helper — matches the readErr() pattern used across the
// rest of the app (withdrawals.tsx, manage-fpin.tsx, etc.) so failures show
// the actual backend message instead of a generic "Failed (status)" string.
async function readErr(res: Response): Promise<string> {
  try {
    const text = await res.text();
    try {
      const j = JSON.parse(text);
      if (j?.errors) return Object.values(j.errors).flat().join(', ');
      return j?.message ?? j?.Message ?? j?.error ?? j?.title ?? JSON.stringify(j);
    } catch {
      return text || `HTTP ${res.status}`;
    }
  } catch {
    return `HTTP ${res.status}`;
  }
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------
interface Props {
  route?: { params?: { hospitalId?: string | number } };
}

export default function DepartmentsScreen({ route: routeProp }: Props) {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  // Also read from useRoute() as a fallback in case this screen is mounted
  // somewhere that doesn't pass `route` as a prop (e.g. inside a nested
  // navigator/tab where only the hook picks up params reliably).
  const routeHook = useRoute();
  const routeParams = (routeProp?.params ?? (routeHook?.params as any)) ?? {};

  const { colors, theme } = useLang();
  const isDark = theme === "dark";
  const s = styles(colors, isDark);

  const [hospitalId, setHospitalId] = useState<string>('');
  const [hospitalIdSource, setHospitalIdSource] = useState<string>('');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState<DepartmentFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deletingId, setDeletingId] = useState<string | null>(null);

  // ── Fetch departments for this hospital ──────────────────────────────────
  // GET /api/v{version}/Department/hospitals/{hospitalId}/departments
  const fetchDepartments = useCallback(async (isRefresh = false) => {
    try {
      isRefresh ? setRefreshing(true) : setLoading(true);
      setError(null);

      const { id: hId, source } = await resolveHospitalId(routeParams?.hospitalId);
      setHospitalId(hId);
      setHospitalIdSource(source);

      if (__DEV__) {
        console.log('[DepartmentsScreen] hospitalId resolved:', hId || '(empty)', 'source:', source);
      }

      if (!hId) {
        setError(
          "No hospital selected. This screen needs a hospitalId — pass it as a navigation param " +
          "(navigation.navigate('Departments', { hospitalId })) or ensure \"fdh_hospital_id\" is set in AsyncStorage."
        );
        setDepartments([]);
        return;
      }

      const headers = await authHeaders();
      const url = `${API_BASE}/api/v${API_VER}/Department/hospitals/${hId}/departments?includeInactive=false`;
      const res = await fetch(url, { method: 'GET', headers });

      if (!res.ok) {
        throw new Error(await readErr(res));
      }

      const data = await res.json();
      const list: Department[] = Array.isArray(data) ? data : data?.items ?? data?.departments ?? data?.data ?? [];
      setDepartments(list);
    } catch (err: any) {
      setError(err?.message || 'Something went wrong while loading departments.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [routeParams?.hospitalId]);

  useEffect(() => {
    fetchDepartments();
  }, [fetchDepartments]);

  const openAddModal = () => {
    setForm(EMPTY_FORM);
    setModalVisible(true);
  };

  // ── Add department ────────────────────────────────────────────────────────
  // POST /api/v{version}/Department/hospital/{hospitalId}/add  (array body)
  const handleAddDepartment = async () => {
    if (!form.name.trim() || !form.code.trim()) {
      Alert.alert('Missing info', 'Department name and code are required.');
      return;
    }
    if (!hospitalId) {
      Alert.alert('Error', 'No hospital selected.');
      return;
    }

    try {
      setSaving(true);
      const headers = await authHeaders();
      const url = `${API_BASE}/api/v${API_VER}/Department/hospital/${hospitalId}/add`;

      const payload = [
        {
          name: form.name.trim(),
          code: form.code.trim(),
          phone: form.phone.trim() || undefined,
          url: form.url.trim() || undefined,
          city: form.city.trim() || undefined,
          state: form.state.trim() || undefined,
          country: form.country.trim() || undefined,
        },
      ];

      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error(await readErr(res));
      }

      setModalVisible(false);
      setForm(EMPTY_FORM);
      fetchDepartments();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not add department.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = (dept: Department) => {
    Alert.alert(
      'Delete Department',
      `Are you sure you want to delete "${dept.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => handleDelete(dept) },
      ],
    );
  };

  // ── Delete department ─────────────────────────────────────────────────────
  // DELETE /api/v{version}/Department/hospitals/{hospitalId}/departments/{departmentId}
  const handleDelete = async (dept: Department) => {
    const deptId = dept.id ?? dept.organizationFhirId;
    if (!deptId || !hospitalId) return;

    try {
      setDeletingId(String(deptId));
      const headers = await authHeaders();
      const url = `${API_BASE}/api/v${API_VER}/Department/hospitals/${hospitalId}/departments/${deptId}`;
      const res = await fetch(url, { method: 'DELETE', headers });

      if (!res.ok) {
        throw new Error(await readErr(res));
      }

      setDepartments(prev => prev.filter(d => (d.id ?? d.organizationFhirId) !== deptId));
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not delete department.');
    } finally {
      setDeletingId(null);
    }
  };

  const renderCard = ({ item }: { item: Department }) => {
    const deptId = item.id ?? item.organizationFhirId ?? item.code;
    const isDeleting = deletingId === String(deptId);

    return (
      <View style={s.card}>
        <View style={s.cardHeader}>
          <Text style={s.cardTitle} numberOfLines={2}>
            {item.name}
          </Text>
          <View style={[s.badge, { backgroundColor: badgeColorFor(item.code || item.name) }]}>
            <Text style={s.badgeText}>{item.code}</Text>
          </View>
        </View>

        {(item.city || item.phone) && (
          <View style={s.cardMeta}>
            {item.city ? <Text style={s.metaText}>{item.city}</Text> : null}
            {item.phone ? <Text style={s.metaText}>{item.phone}</Text> : null}
          </View>
        )}

        <TouchableOpacity
          style={[s.deleteButton, isDeleting && s.deleteButtonDisabled]}
          onPress={() => confirmDelete(item)}
          disabled={isDeleting}
        >
          {isDeleting ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={s.deleteButtonText}>Delete</Text>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safeArea}>

        {/* Header — matches Hospital Group screen */}
        <View style={s.header}>
          <TouchableOpacity style={s.backBox} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={18} color={colors.primary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>Department Management</Text>
            <Text style={s.headerSub}>Manage departments for your hospital.</Text>
          </View>
          <TouchableOpacity style={[s.addBtn, { backgroundColor: colors.primary }]} onPress={openAddModal}>
            <Ionicons name="add" size={16} color="#fff" />
            <Text style={s.addBtnTxt}>Add</Text>
          </TouchableOpacity>
        </View>

        {/* Section label */}
        <View style={s.sectionLabelWrap}>
          <Text style={s.sectionLabel}>Current Departments</Text>
        </View>

        {/* Content */}
        {loading ? (
          <View style={s.centerFill}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : error ? (
          <View style={s.centerFill}>
            <Text style={s.errorText}>{error}</Text>
            <TouchableOpacity style={[s.retryButton, { backgroundColor: colors.primary }]} onPress={() => fetchDepartments()}>
              <Text style={s.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <FlatList
            data={departments}
            keyExtractor={(item, idx) => String(item.id ?? item.organizationFhirId ?? item.code ?? idx)}
            renderItem={renderCard}
            contentContainerStyle={s.listContent}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={() => fetchDepartments(true)} colors={[colors.primary]} />
            }
            ListEmptyComponent={
              <View style={s.centerFill}>
                <Text style={s.emptyText}>No departments yet. Tap "Add" to create one.</Text>
              </View>
            }
          />
        )}

        {/* Add Department Modal */}
        <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={s.modalOverlay}
          >
            <View style={s.modalCard}>
              <Text style={s.modalTitle}>Add Department</Text>

              <ScrollView showsVerticalScrollIndicator={false}>
                <Field s={s} label="Department Name *" value={form.name} onChangeText={t => setForm(f => ({ ...f, name: t }))} placeholder="e.g. Cardiology" />
                <Field s={s} label="Code *" value={form.code} onChangeText={t => setForm(f => ({ ...f, code: t.toUpperCase() }))} placeholder="e.g. CARD" autoCapitalize="characters" />
                <Field s={s} label="Phone" value={form.phone} onChangeText={t => setForm(f => ({ ...f, phone: t }))} placeholder="Optional" keyboardType="phone-pad" />
                <Field s={s} label="URL" value={form.url} onChangeText={t => setForm(f => ({ ...f, url: t }))} placeholder="Optional" />
                <Field s={s} label="City" value={form.city} onChangeText={t => setForm(f => ({ ...f, city: t }))} placeholder="Optional" />
                <Field s={s} label="State" value={form.state} onChangeText={t => setForm(f => ({ ...f, state: t }))} placeholder="Optional" />
                <Field s={s} label="Country" value={form.country} onChangeText={t => setForm(f => ({ ...f, country: t }))} placeholder="Optional" />
              </ScrollView>

              <View style={s.modalActions}>
                <TouchableOpacity
                  style={[s.modalButton, s.modalCancelButton]}
                  onPress={() => setModalVisible(false)}
                  disabled={saving}
                >
                  <Text style={s.modalCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.modalButton, s.modalSaveButton, { backgroundColor: colors.primary }]}
                  onPress={handleAddDepartment}
                  disabled={saving}
                >
                  {saving ? <ActivityIndicator size="small" color="#fff" /> : <Text style={s.modalSaveText}>Save</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

// ---------------------------------------------------------------------------
// Small reusable field
// ---------------------------------------------------------------------------
function Field(props: {
  s: any;
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  keyboardType?: 'default' | 'phone-pad';
}) {
  const { s } = props;
  return (
    <View style={s.fieldWrap}>
      <Text style={s.fieldLabel}>{props.label}</Text>
      <TextInput
        style={s.fieldInput}
        value={props.value}
        onChangeText={props.onChangeText}
        placeholder={props.placeholder}
        placeholderTextColor="#9AA1A9"
        autoCapitalize={props.autoCapitalize ?? 'sentences'}
        keyboardType={props.keyboardType ?? 'default'}
      />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------
function styles(colors: any, isDark: boolean) {
  const PRIMARY  = colors.primary    ?? "#2563EB";
  const TEXT     = colors.text       ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED    = colors.textMuted  ?? (isDark ? "#64748B" : "#6B7280");
  const BG       = colors.background ?? (isDark ? "#0D1117" : "#F1F5F9");
  const SURFACE  = isDark ? "#1E293B" : "#FFFFFF";
  const BORDER   = isDark ? "#273449" : "#E5E7EB";

  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: BG },

    // Header — matches Hospital Group screen
    header: {
      flexDirection: "row", alignItems: "center", gap: 10,
      paddingHorizontal: 14, paddingVertical: 12,
      backgroundColor: SURFACE, borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    backBox: {
      width: 34, height: 34, borderRadius: 8,
      backgroundColor: PRIMARY + "18", alignItems: "center", justifyContent: "center",
    },
    headerTitle: { fontSize: 15, fontWeight: "700", color: TEXT },
    headerSub:   { fontSize: 11, color: MUTED, marginTop: 1 },
    addBtn: {
      flexDirection: "row", alignItems: "center", gap: 5,
      borderRadius: 8, paddingHorizontal: 14, paddingVertical: 10,
      flexShrink: 0,
    },
    addBtnTxt: { color: "#fff", fontSize: 13, fontWeight: "700" },

    sectionLabelWrap: {
      paddingHorizontal: 16,
      paddingTop: 14,
      paddingBottom: 6,
    },
    sectionLabel: { fontSize: 13, fontWeight: "700", color: TEXT },

    listContent: { paddingHorizontal: 16, paddingBottom: 24, gap: 12 },

    card: {
      backgroundColor: SURFACE,
      borderRadius: 12,
      padding: 14,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: BORDER,
    },
    cardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
    },
    cardTitle: { flex: 1, fontSize: 14, fontWeight: "700", color: TEXT, marginRight: 8 },
    badge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
    },
    badgeText: { color: "#fff", fontSize: 10, fontWeight: "700" },

    cardMeta: { flexDirection: "row", marginTop: 6, gap: 12 },
    metaText: { fontSize: 12, color: MUTED },

    deleteButton: {
      marginTop: 12,
      alignSelf: "flex-start",
      backgroundColor: "#EB5757",
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 8,
      minWidth: 76,
      alignItems: "center",
    },
    deleteButtonDisabled: { opacity: 0.6 },
    deleteButtonText: { color: "#fff", fontSize: 12, fontWeight: "700" },

    centerFill: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 32, paddingTop: 60 },
    errorText: { color: "#EB5757", textAlign: "center", marginBottom: 12 },
    retryButton: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 8 },
    retryButtonText: { color: "#fff", fontWeight: "600" },
    emptyText: { color: MUTED, textAlign: "center" },

    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.4)",
      justifyContent: "flex-end",
    },
    modalCard: {
      backgroundColor: SURFACE,
      borderTopLeftRadius: 18,
      borderTopRightRadius: 18,
      padding: 20,
      maxHeight: "85%",
    },
    modalTitle: { fontSize: 16, fontWeight: "700", color: TEXT, marginBottom: 12 },

    fieldWrap: { marginBottom: 12 },
    fieldLabel: { fontSize: 12, color: MUTED, marginBottom: 6, fontWeight: "600" },
    fieldInput: {
      borderWidth: 1,
      borderColor: BORDER,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 14,
      color: TEXT,
    },

    modalActions: { flexDirection: "row", gap: 12, marginTop: 8 },
    modalButton: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: "center" },
    modalCancelButton: { backgroundColor: isDark ? "#334155" : "#F1F3F5" },
    modalCancelText: { color: TEXT, fontWeight: "600" },
    modalSaveButton: {},
    modalSaveText: { color: "#fff", fontWeight: "700" },
  });
}