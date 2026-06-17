// app/system-admin/roles-and-rights.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "react-native-vector-icons/Ionicons";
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

// Best-effort resolution of the acting admin's userId for submittedBy/updatedBy.
const getActingUserId = async (): Promise<string | null> => {
  const directKeys = ["fdh_user_id", "userId", "fdh_userId"];
  for (const k of directKeys) {
    const v = await AsyncStorage.getItem(k);
    if (v) return v;
  }
  // fallback: decode the JWT payload for a sub/userId/nameid claim
  try {
    const token = await getToken();
    if (!token) return null;
    const payload = token.split(".")[1];
    const decoded = JSON.parse(
      global.atob
        ? global.atob(payload.replace(/-/g, "+").replace(/_/g, "/"))
        : Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8")
    );
    return (
      (decoded &&
        (decoded.sub ||
          decoded.userId ||
          decoded.nameid ||
          decoded["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier"])) ??
      null
    );
  } catch {
    return null;
  }
};

/* ─── Types ─────────────────────────────────────────────────────────────── */
interface RolePermissionDto {
  roleId: number;
  roleName: string;
  roleDescription?: string;
  featureId: number;
  featureName: string;
  permissionId: number;
  permissionAction: string;
  applicationId: number;
  hasPermission: boolean;
}

interface FeatureRow {
  featureId: number;
  featureName: string;
  // permissionAction -> { permissionId, hasPermission }
  actions: Record<string, { permissionId: number; hasPermission: boolean }>;
}

type RoleRightsRoute = RouteProp<RootStackParamList, "RolesAndRights">;

/* ─── Column order — matches how these usually read, extras appended ─────── */
const PREFERRED_ORDER = ["Read", "View", "Create", "Add", "Update", "Edit", "Delete", "Approve", "Manage"];

export default function RolesAndRightsScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const route = useRoute<RoleRightsRoute>();
  const { roleId, roleName } = route.params ?? {};

  const { colors, theme } = useLang();
  const isDark = theme === "dark";

  const PRIMARY = colors.primary ?? "#2563EB";
  const TEXT = colors.text ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED = isDark ? "#64748B" : "#6B7280";
  const BG = colors.background ?? (isDark ? "#0D1117" : "#F1F5F9");
  const SURFACE = isDark ? "#1E293B" : "#FFFFFF";
  const BORDER = isDark ? "#273449" : "#E5E7EB";
  const TABLE_HEADER_BG = isDark ? "#162032" : "#F8FAFC";
  const TABLE_ALT_BG = isDark ? "#172130" : "#FAFBFD";
  const CHECKBOX_BG = isDark ? "#0F172A" : "#FFFFFF";

  const s = makeStyles(TEXT, MUTED, SURFACE, BORDER, TABLE_HEADER_BG, TABLE_ALT_BG, CHECKBOX_BG);

  const [rows, setRows] = useState<FeatureRow[]>([]);
  const [columns, setColumns] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const fetchPermissions = useCallback(async () => {
    if (!roleId) return;
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/v${API_VER}/RolePermissions/role/${roleId}`,
        { headers: await authHeaders() }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: RolePermissionDto[] = await res.json();

      const featureMap = new Map<number, FeatureRow>();
      const actionSet = new Set<string>();

      for (const r of data) {
        actionSet.add(r.permissionAction);
        if (!featureMap.has(r.featureId)) {
          featureMap.set(r.featureId, {
            featureId: r.featureId,
            featureName: r.featureName,
            actions: {},
          });
        }
        featureMap.get(r.featureId)!.actions[r.permissionAction] = {
          permissionId: r.permissionId,
          hasPermission: r.hasPermission,
        };
      }

      const cols = Array.from(actionSet).sort((a, b) => {
        const ai = PREFERRED_ORDER.indexOf(a);
        const bi = PREFERRED_ORDER.indexOf(b);
        if (ai === -1 && bi === -1) return a.localeCompare(b);
        if (ai === -1) return 1;
        if (bi === -1) return -1;
        return ai - bi;
      });

      setColumns(cols);
      setRows(
        Array.from(featureMap.values()).sort((a, b) =>
          a.featureName.localeCompare(b.featureName)
        )
      );
    } catch {
      setRows([]);
      setColumns([]);
    } finally {
      setLoading(false);
    }
  }, [roleId]);

  useEffect(() => {
    fetchPermissions();
  }, [fetchPermissions]);

  const toggle = async (featureId: number, action: string) => {
    if (!roleId) return;
    const key = `${featureId}-${action}`;
    const feature = rows.find((r) => r.featureId === featureId);
    const cell = feature?.actions[action];
    if (!feature || !cell) return;

    const nextHasPermission = !cell.hasPermission;

    // optimistic update
    setRows((prev) =>
      prev.map((r) =>
        r.featureId === featureId
          ? {
              ...r,
              actions: {
                ...r.actions,
                [action]: { ...r.actions[action], hasPermission: nextHasPermission },
              },
            }
          : r
      )
    );
    setSavingKey(key);

    try {
      const userId = await getActingUserId();
      const endpoint = nextHasPermission
        ? "RolePermissions/assign"
        : "RolePermissions/remove";
      const body: Record<string, unknown> = {
        roleId: Number(roleId),
        featureId,
        permissionId: cell.permissionId,
      };
      if (nextHasPermission) body.submittedBy = userId;
      else body.updatedBy = userId;

      const res = await fetch(`${API_BASE}/api/v${API_VER}/${endpoint}`, {
        method: "POST",
        headers: await authHeaders(),
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch {
      // revert on failure
      setRows((prev) =>
        prev.map((r) =>
          r.featureId === featureId
            ? {
                ...r,
                actions: {
                  ...r.actions,
                  [action]: { ...r.actions[action], hasPermission: cell.hasPermission },
                },
              }
            : r
        )
      );
    } finally {
      setSavingKey(null);
    }
  };

  const emptyState = useMemo(
    () => (
      <View style={s.emptyWrap}>
        <Text style={[s.emptyTitle, { color: TEXT }]}>Access Rights Management</Text>
        <Text style={[s.emptySub, { color: MUTED }]}>
          Please navigate here from the Access Rights page by selecting a role.
        </Text>
      </View>
    ),
    [TEXT, MUTED]
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[s.safeArea, { backgroundColor: BG }]} edges={["top"]}>
        {!roleId ? (
          emptyState
        ) : (
          <>
            <View style={[s.header, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
              <TouchableOpacity
                style={[s.backBox, { backgroundColor: PRIMARY + "18" }]}
                onPress={() => navigation.goBack()}
              >
                <Ionicons name="arrow-back" size={18} color={PRIMARY} />
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={[s.title, { color: TEXT }]} numberOfLines={1}>
                  {roleName ?? "Access Rights Management"}
                </Text>
                <Text style={[s.sub, { color: MUTED }]}>Access Rights Management</Text>
              </View>
            </View>

            {loading ? (
              <View style={s.center}>
                <ActivityIndicator size="large" color={PRIMARY} />
              </View>
            ) : rows.length === 0 ? (
              <View style={s.center}>
                <Text style={{ color: MUTED, fontSize: 12 }}>
                  No feature permissions found for this role.
                </Text>
              </View>
            ) : (
              <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={{ minWidth: "100%" }}>
                    <View
                      style={[
                        s.colHeaderRow,
                        { backgroundColor: TABLE_HEADER_BG, borderBottomColor: BORDER },
                      ]}
                    >
                      <View style={s.nameCol}>
                        <Text style={[s.colHdrTxt, { color: MUTED }]}>Access Rights</Text>
                      </View>
                      {columns.map((col) => (
                        <View key={col} style={s.checkCell}>
                          <Text style={[s.colHdrTxt, { color: MUTED }]} numberOfLines={1}>
                            {col}
                          </Text>
                        </View>
                      ))}
                    </View>

                    {rows.map((row, idx) => (
                      <View
                        key={row.featureId}
                        style={[
                          s.row,
                          idx % 2 === 1 && { backgroundColor: TABLE_ALT_BG },
                        ]}
                      >
                        <View style={s.nameCol}>
                          <Text style={[s.rowNameTxt, { color: TEXT }]} numberOfLines={1}>
                            {row.featureName}
                          </Text>
                        </View>
                        {columns.map((col) => {
                          const cell = row.actions[col];
                          const key = `${row.featureId}-${col}`;
                          if (!cell) {
                            return <View key={col} style={s.checkCell} />;
                          }
                          const busy = savingKey === key;
                          return (
                            <TouchableOpacity
                              key={col}
                              style={s.checkCell}
                              disabled={busy}
                              onPress={() => toggle(row.featureId, col)}
                              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                            >
                              {busy ? (
                                <ActivityIndicator size="small" color={PRIMARY} />
                              ) : (
                                <View
                                  style={[
                                    s.checkbox,
                                    {
                                      backgroundColor: cell.hasPermission ? PRIMARY : CHECKBOX_BG,
                                      borderColor: cell.hasPermission ? PRIMARY : BORDER,
                                    },
                                  ]}
                                >
                                  {cell.hasPermission && (
                                    <Ionicons name="checkmark" size={10} color="#fff" />
                                  )}
                                </View>
                              )}
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    ))}
                  </View>
                </ScrollView>
              </ScrollView>
            )}
          </>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function makeStyles(
  TEXT: string,
  MUTED: string,
  SURFACE: string,
  BORDER: string,
  TABLE_HEADER_BG: string,
  TABLE_ALT_BG: string,
  CHECKBOX_BG: string
) {
  return StyleSheet.create({
    safeArea: { flex: 1 },
    emptyWrap: { padding: 18 },
    emptyTitle: { fontSize: 18, fontWeight: "700", marginBottom: 8 },
    emptySub: { fontSize: 13, lineHeight: 19 },

    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderBottomWidth: 1,
    },
    backBox: { width: 34, height: 34, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    title: { fontSize: 15, fontWeight: "700" },
    sub: { fontSize: 11, marginTop: 1 },

    center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },

    colHeaderRow: { flexDirection: "row", alignItems: "center", paddingVertical: 9, borderBottomWidth: 1 },
    nameCol: { width: 220, paddingLeft: 14, paddingRight: 6 },
    colHdrTxt: { fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.4 },

    row: { flexDirection: "row", alignItems: "center", minHeight: 42, borderBottomWidth: 0.5, borderBottomColor: BORDER },
    rowNameTxt: { fontSize: 12, fontWeight: "500" },

    checkCell: { width: 78, alignItems: "center", justifyContent: "center", paddingVertical: 10 },
    checkbox: { width: 18, height: 18, borderRadius: 4, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  });
}