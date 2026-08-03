// app/system-admin/fdh-wallet-cards.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  RefreshControl,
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

const fmt = (n: number) =>
  new Intl.NumberFormat("en-IN").format(Math.round(n ?? 0));

/* ─── Types ─────────────────────────────────────────────────────────────── */
interface InsuranceCaseDto {
  caseFundId: string;
  caseType?: string;
  caseKey?: string;
  source_Ref?: string;
  allocated: number;
  consumed: number;
  available: number;
  status?: string;
}

interface FdhHoldingWalletResponse {
  walletId: string;
  available: number;
  onHold: number;
  totalHeld: number;
  cases: InsuranceCaseDto[];
}

interface WalletTransactionItem {
  transactionId: string;
  transactionType?: string;
  status?: string;
  amount: number;
  currency?: string;
  notes?: string;
  submittedByName?: string;
  submittedDate?: string;
  flowType?: string;
  direction?: string;
}

interface WalletTransactionsResponse {
  walletId: string;
  page: number;
  pageSize: number;
  total: number;
  items: WalletTransactionItem[];
}

type Tab = "holding" | "ledger";

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  PAID: { bg: "#EEF2FF", text: "#3730A3" },
  ACTIVE: { bg: "#ECFDF5", text: "#047857" },
  REFUNDED: { bg: "#F1F5F9", text: "#475569" },
};

export default function FdhWalletCardsScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";

  const TEXT = colors.text ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED = isDark ? "#94A3B8" : "#6B7280";
  const BG = colors.background ?? (isDark ? "#0D1117" : "#F1F5F9");
  const SURFACE = isDark ? "#1E293B" : "#FFFFFF";
  const BORDER = isDark ? "#273449" : "#E5E7EB";

  // Light blue fill, dark blue border for summary cards
  const CARD_BLUE = "#2563EB";
  const CARD_BG_LIGHT = "#DBEAFE";
  const CARD_BORDER_DARK = "#1E3A8A";

  const s = makeStyles(TEXT, MUTED, SURFACE, BORDER);

  const [tab, setTab] = useState<Tab>("holding");
  const [holding, setHolding] = useState<FdhHoldingWalletResponse | null>(null);
  const [ledger, setLedger] = useState<WalletTransactionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  // Modal state for viewing full row details
  const [selectedCase, setSelectedCase] = useState<InsuranceCaseDto | null>(null);
  const [selectedTxn, setSelectedTxn] = useState<WalletTransactionItem | null>(null);

  const fetchHolding = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v${API_VER}/Wallet/fdh-holding`, {
        headers: await authHeaders(),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: FdhHoldingWalletResponse = await res.json();
      setHolding(json);
      return json;
    } catch {
      setHolding(null);
      return null;
    }
  }, []);

  const fetchLedger = useCallback(async (walletId: string) => {
    setLedgerLoading(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/v${API_VER}/Wallet/${walletId}/transactions?page=1&pageSize=50`,
        { headers: await authHeaders() }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: WalletTransactionsResponse = await res.json();
      setLedger(json.items ?? []);
    } catch {
      setLedger([]);
    } finally {
      setLedgerLoading(false);
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    const h = await fetchHolding();
    setLoading(false);
    if (h?.walletId && tab === "ledger") {
      fetchLedger(h.walletId);
    }
  }, [fetchHolding, fetchLedger, tab]);

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    const h = await fetchHolding();
    if (tab === "ledger" && h?.walletId) {
      await fetchLedger(h.walletId);
    }
    setRefreshing(false);
  };

  const onTabPress = (t: Tab) => {
    setTab(t);
    if (t === "ledger" && holding?.walletId && ledger.length === 0) {
      fetchLedger(holding.walletId);
    }
  };

  const renderCaseCard = ({ item }: { item: InsuranceCaseDto }) => {
    const statusKey = (item.status ?? "").toUpperCase();
    const badge = STATUS_COLORS[statusKey] ?? { bg: "#F1F5F9", text: "#475569" };

    // metadata is untyped from the API; pull a display name out of it if present
    const meta: any = (item as any).metadata;
    const displayName =
      meta?.name ??
      meta?.patientName ??
      meta?.employeeName ??
      meta?.fullName ??
      "—";

    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => setSelectedCase(item)}
        style={[s.rowCard, { backgroundColor: SURFACE, borderColor: BORDER }]}
      >
        <View style={{ flex: 1, marginRight: 8 }}>
          <View style={s.rowTopLine}>
            <Text style={[s.rowCaseId, { color: TEXT }]} numberOfLines={1}>
              {displayName}
            </Text>
            <View style={[s.statusPill, { backgroundColor: badge.bg }]}>
              <Text style={[s.statusPillTxt, { color: badge.text }]}>
                {item.status ?? "—"}
              </Text>
            </View>
          </View>

          <View style={s.rowMetaLine}>
            <Text style={[s.rowMetaLabel, { color: MUTED }]}>Case Type: </Text>
            <Text style={[s.rowMetaValue, { color: TEXT }]} numberOfLines={1}>
              {item.caseType ?? "—"}
            </Text>
          </View>

          <View style={s.rowMetaLine}>
            <Text style={[s.rowMetaLabel, { color: MUTED }]}>Case Key: </Text>
            <Text style={[s.rowMetaValue, { color: TEXT }]} numberOfLines={1}>
              {item.caseKey ?? "—"}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderLedgerCard = ({ item }: { item: WalletTransactionItem }) => {
    const statusKey = (item.status ?? "").toUpperCase();
    const badge = STATUS_COLORS[statusKey] ?? { bg: "#F1F5F9", text: "#475569" };
    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => setSelectedTxn(item)}
        style={[s.rowCard, { backgroundColor: SURFACE, borderColor: BORDER }]}
      >
        <Text style={[s.rowCaseId, { color: TEXT }]} numberOfLines={1}>
          {item.transactionId}
        </Text>
        <View style={[s.statusPill, { backgroundColor: badge.bg }]}>
          <Text style={[s.statusPillTxt, { color: badge.text }]}>
            {item.status ?? "—"}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const closeModals = () => {
    setSelectedCase(null);
    setSelectedTxn(null);
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[s.safeArea, { backgroundColor: BG }]} edges={["top"]}>
        {/* Header */}
        <View style={[s.header, { backgroundColor: SURFACE, borderBottomColor: BORDER }]}>
          <TouchableOpacity
            style={[s.backBox, { backgroundColor: CARD_BLUE + "18" }]}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={18} color={CARD_BLUE} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[s.title, { color: TEXT }]}>FDH Wallet</Text>
            <Text style={[s.sub, { color: MUTED }]}>
              View the FDH holding (escrow) wallet
            </Text>
          </View>
        </View>

        {loading ? (
          <View style={s.center}>
            <ActivityIndicator size="large" color={CARD_BLUE} />
          </View>
        ) : (
          <>
            {/* Top 3 summary cards — light blue fill, dark blue border, scrollable in one line */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.summaryRow}
            >
              <View
                style={[
                  s.summaryCard,
                  { backgroundColor: CARD_BG_LIGHT, borderColor: CARD_BORDER_DARK },
                ]}
              >
                <Text style={[s.summaryLabel, { color: CARD_BORDER_DARK }]}>
                  Available Cash
                </Text>
                <Text style={[s.summaryValue, { color: CARD_BORDER_DARK }]}>
                  {fmt(holding?.available ?? 0)}
                </Text>
              </View>
              <View
                style={[
                  s.summaryCard,
                  { backgroundColor: CARD_BG_LIGHT, borderColor: CARD_BORDER_DARK },
                ]}
              >
                <Text style={[s.summaryLabel, { color: CARD_BORDER_DARK }]}>
                  Total Held (Case-wise)
                </Text>
                <Text style={[s.summaryValue, { color: CARD_BORDER_DARK }]}>
                  {fmt(holding?.totalHeld ?? 0)}
                </Text>
              </View>
              <View
                style={[
                  s.summaryCard,
                  { backgroundColor: CARD_BG_LIGHT, borderColor: CARD_BORDER_DARK },
                ]}
              >
                <Text style={[s.summaryLabel, { color: CARD_BORDER_DARK }]}>
                  On Hold
                </Text>
                <Text style={[s.summaryValue, { color: CARD_BORDER_DARK }]}>
                  {fmt(holding?.onHold ?? 0)}
                </Text>
              </View>
            </ScrollView>

            {/* Tabs */}
            <View style={[s.tabRow, { borderBottomColor: BORDER }]}>
              <TouchableOpacity
                style={s.tabBtn}
                onPress={() => onTabPress("holding")}
              >
                <Text
                  style={[
                    s.tabTxt,
                    { color: tab === "holding" ? CARD_BLUE : MUTED },
                  ]}
                >
                  FDH Holding (Case-wise)
                </Text>
                {tab === "holding" && (
                  <View style={[s.tabUnderline, { backgroundColor: CARD_BLUE }]} />
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={s.tabBtn}
                onPress={() => onTabPress("ledger")}
              >
                <Text
                  style={[
                    s.tabTxt,
                    { color: tab === "ledger" ? CARD_BLUE : MUTED },
                  ]}
                >
                  Cash Ledger
                </Text>
                {tab === "ledger" && (
                  <View style={[s.tabUnderline, { backgroundColor: CARD_BLUE }]} />
                )}
              </TouchableOpacity>
            </View>

            {/* Content */}
            {tab === "holding" ? (
              <FlatList
                data={holding?.cases ?? []}
                keyExtractor={(c) => c.caseFundId}
                renderItem={renderCaseCard}
                contentContainerStyle={s.listContent}
                refreshControl={
                  <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                }
                ListEmptyComponent={
                  <View style={s.center}>
                    <Text style={{ color: MUTED, fontSize: 12 }}>
                      No case-wise holdings found.
                    </Text>
                  </View>
                }
              />
            ) : ledgerLoading ? (
              <View style={s.center}>
                <ActivityIndicator size="large" color={CARD_BLUE} />
              </View>
            ) : (
              <FlatList
                data={ledger}
                keyExtractor={(t) => t.transactionId}
                renderItem={renderLedgerCard}
                contentContainerStyle={s.listContent}
                refreshControl={
                  <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                }
                ListEmptyComponent={
                  <View style={s.center}>
                    <Text style={{ color: MUTED, fontSize: 12 }}>
                      No ledger transactions found.
                    </Text>
                  </View>
                }
              />
            )}
          </>
        )}

        {/* Case details modal */}
        <Modal
          visible={!!selectedCase}
          transparent
          animationType="fade"
          onRequestClose={closeModals}
        >
          <TouchableOpacity
            style={s.modalOverlay}
            activeOpacity={1}
            onPress={closeModals}
          >
            <TouchableOpacity
              activeOpacity={1}
              style={[s.modalCard, { backgroundColor: SURFACE, borderColor: BORDER }]}
            >
              {selectedCase && (
                <>
                  <View style={s.modalHeaderRow}>
                    <Text style={[s.modalTitle, { color: TEXT }]} numberOfLines={1}>
                      {selectedCase.caseFundId}
                    </Text>
                    <TouchableOpacity onPress={closeModals}>
                      <Ionicons name="close" size={20} color={MUTED} />
                    </TouchableOpacity>
                  </View>

                  <View style={s.modalRow}>
                    <Text style={[s.modalLabel, { color: MUTED }]}>Status</Text>
                    <Text style={[s.modalValue, { color: TEXT }]}>
                      {selectedCase.status ?? "—"}
                    </Text>
                  </View>
                  <View style={s.modalRow}>
                    <Text style={[s.modalLabel, { color: MUTED }]}>Case Type</Text>
                    <Text style={[s.modalValue, { color: TEXT }]}>
                      {selectedCase.caseType ?? "—"}
                    </Text>
                  </View>
                  <View style={s.modalRow}>
                    <Text style={[s.modalLabel, { color: MUTED }]}>Case Key</Text>
                    <Text style={[s.modalValue, { color: TEXT }]}>
                      {selectedCase.caseKey ?? "—"}
                    </Text>
                  </View>
                  <View style={s.modalRow}>
                    <Text style={[s.modalLabel, { color: MUTED }]}>Source Ref</Text>
                    <Text style={[s.modalValue, { color: TEXT }]}>
                      {selectedCase.source_Ref ?? "—"}
                    </Text>
                  </View>
                  <View style={s.modalRow}>
                    <Text style={[s.modalLabel, { color: MUTED }]}>Allocated</Text>
                    <Text style={[s.modalValue, { color: TEXT }]}>
                      {fmt(selectedCase.allocated)}
                    </Text>
                  </View>
                  <View style={s.modalRow}>
                    <Text style={[s.modalLabel, { color: MUTED }]}>Consumed</Text>
                    <Text style={[s.modalValue, { color: TEXT }]}>
                      {fmt(selectedCase.consumed)}
                    </Text>
                  </View>
                  <View style={s.modalRow}>
                    <Text style={[s.modalLabel, { color: MUTED }]}>Available</Text>
                    <Text style={[s.modalValue, { color: TEXT }]}>
                      {fmt(selectedCase.available)}
                    </Text>
                  </View>
                </>
              )}
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>

        {/* Ledger transaction details modal */}
        <Modal
          visible={!!selectedTxn}
          transparent
          animationType="fade"
          onRequestClose={closeModals}
        >
          <TouchableOpacity
            style={s.modalOverlay}
            activeOpacity={1}
            onPress={closeModals}
          >
            <TouchableOpacity
              activeOpacity={1}
              style={[s.modalCard, { backgroundColor: SURFACE, borderColor: BORDER }]}
            >
              {selectedTxn && (
                <>
                  <View style={s.modalHeaderRow}>
                    <Text style={[s.modalTitle, { color: TEXT }]} numberOfLines={1}>
                      {selectedTxn.transactionId}
                    </Text>
                    <TouchableOpacity onPress={closeModals}>
                      <Ionicons name="close" size={20} color={MUTED} />
                    </TouchableOpacity>
                  </View>

                  <View style={s.modalRow}>
                    <Text style={[s.modalLabel, { color: MUTED }]}>Status</Text>
                    <Text style={[s.modalValue, { color: TEXT }]}>
                      {selectedTxn.status ?? "—"}
                    </Text>
                  </View>
                  <View style={s.modalRow}>
                    <Text style={[s.modalLabel, { color: MUTED }]}>Type</Text>
                    <Text style={[s.modalValue, { color: TEXT }]}>
                      {selectedTxn.transactionType ?? selectedTxn.flowType ?? "—"}
                    </Text>
                  </View>
                  <View style={s.modalRow}>
                    <Text style={[s.modalLabel, { color: MUTED }]}>Amount</Text>
                    <Text
                      style={[
                        s.modalValue,
                        {
                          color:
                            (selectedTxn.direction ?? "").toLowerCase() === "credit"
                              ? "#059669"
                              : "#DC2626",
                        },
                      ]}
                    >
                      {(selectedTxn.direction ?? "").toLowerCase() === "credit" ? "+" : "-"}
                      {fmt(selectedTxn.amount)} {selectedTxn.currency ?? ""}
                    </Text>
                  </View>
                  <View style={s.modalRow}>
                    <Text style={[s.modalLabel, { color: MUTED }]}>Direction</Text>
                    <Text style={[s.modalValue, { color: TEXT }]}>
                      {selectedTxn.direction ?? "—"}
                    </Text>
                  </View>
                  <View style={s.modalRow}>
                    <Text style={[s.modalLabel, { color: MUTED }]}>Submitted By</Text>
                    <Text style={[s.modalValue, { color: TEXT }]}>
                      {selectedTxn.submittedByName ?? "—"}
                    </Text>
                  </View>
                  <View style={s.modalRow}>
                    <Text style={[s.modalLabel, { color: MUTED }]}>Date</Text>
                    <Text style={[s.modalValue, { color: TEXT }]}>
                      {selectedTxn.submittedDate
                        ? new Date(selectedTxn.submittedDate).toLocaleString()
                        : "—"}
                    </Text>
                  </View>
                  <View style={s.modalRow}>
                    <Text style={[s.modalLabel, { color: MUTED }]}>Notes</Text>
                    <Text style={[s.modalValue, { color: TEXT }]}>
                      {selectedTxn.notes ?? "—"}
                    </Text>
                  </View>
                </>
              )}
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function makeStyles(TEXT: string, MUTED: string, SURFACE: string, BORDER: string) {
  return StyleSheet.create({
    safeArea: { flex: 1 },

    header: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderBottomWidth: 1,
    },
    backBox: { width: 34, height: 34, borderRadius: 8, alignItems: "center", justifyContent: "center" },
    title: { fontSize: 15, fontWeight: "700" },
    sub: { fontSize: 11, marginTop: 2, lineHeight: 15 },

    center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },

    summaryRow: {
      flexDirection: "row",
      gap: 12,
      paddingHorizontal: 12,
      paddingTop: 12,
    },
    summaryCard: {
      width: 150,
      borderRadius: 12,
      borderWidth: 0.5,
      padding: 12,
      minHeight: 74,
      justifyContent: "space-between",
      marginBottom: 40,
    },
    summaryLabel: { fontSize: 10, fontWeight: "700" },
    summaryValue: { fontSize: 16, fontWeight: "800", marginTop: 6 },

    tabRow: { flexDirection: "row", marginTop: 14, paddingHorizontal: 12, borderBottomWidth: 1 },
    tabBtn: { paddingVertical: 10, marginRight: 20 },
    tabTxt: { fontSize: 12, fontWeight: "700" },
    tabUnderline: { height: 2, borderRadius: 1, marginTop: 8 },

    listContent: { padding: 12, gap: 10 },

    rowCard: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 14,
      marginBottom: 10,
    },
    rowTopLine: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 6,
    },
    rowMetaLine: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 2,
    },
    rowMetaLabel: { fontSize: 11, fontWeight: "600" },
    rowMetaValue: { fontSize: 11, fontWeight: "500", flexShrink: 1 },
    rowCaseId: { fontSize: 12, fontWeight: "600", flex: 1, marginRight: 8 },
    statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
    statusPillTxt: { fontSize: 9, fontWeight: "800", letterSpacing: 0.4 },

    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.4)",
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
    },
    modalCard: {
      width: "100%",
      maxWidth: 380,
      borderWidth: 1,
      borderRadius: 14,
      padding: 16,
    },
    modalHeaderRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 12,
    },
    modalTitle: { fontSize: 14, fontWeight: "700", flex: 1, marginRight: 8 },
    modalRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      paddingVertical: 6,
    },
    modalLabel: { fontSize: 11, fontWeight: "600", flex: 1 },
    modalValue: { fontSize: 12, fontWeight: "600", flex: 1.4, textAlign: "right" },
  });
}