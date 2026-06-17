// screens/InsuranceScreen.tsx  — fix imports only

<<<<<<< HEAD
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
=======
import Ionicons from "react-native-vector-icons/Ionicons";
import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";


>>>>>>> 5399326 (add new fdh admin account creation screen)
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors, useThemeLanguage } from "../context/LangContext";
import { getCorporatePanelInvoices } from "../services/insuranceApi";
import { InsuranceRecord, mapPanelInvoiceToRecord } from "../utils/insuranceMapper";
<<<<<<< HEAD
=======
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
>>>>>>> 5399326 (add new fdh admin account creation screen)


// Local form shape (for the Add modal — still manual entry)
type InsuranceForm = {
  policyNo: string; holderName: string; fdhId: string; company: string;
  planType: string; premium: string; coverage: string;
  startDate: string; endDate: string; status: string; relation: string;
};

const EMPTY_FORM: InsuranceForm = {
  policyNo: "", holderName: "", fdhId: "", company: "",
  planType: "Individual", premium: "", coverage: "",
  startDate: "", endDate: "", status: "Active", relation: "Self",
};

export default function InsuranceScreen() {
<<<<<<< HEAD
  const router = useRouter();
=======
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
>>>>>>> 5399326 (add new fdh admin account creation screen)
  const { t, colors } = useThemeLanguage();

  // ── State ────────────────────────────────────────────────────────────────────
  const [records, setRecords]           = useState<InsuranceRecord[]>([]);
  const [loading, setLoading]           = useState(true);
  const [refreshing, setRefreshing]     = useState(false);
  const [error, setError]               = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [detailVisible, setDetailVisible] = useState(false);
  const [selectedCase, setSelectedCase] = useState<InsuranceRecord | null>(null);
  const [activeTab, setActiveTab]       = useState<"Active" | "Expired" | "All">("All");
  const [searchText, setSearchText]     = useState("");
  const [form, setForm]                 = useState<InsuranceForm>(EMPTY_FORM);

  // ── Fetch from API ────────────────────────────────────────────────────────────
  const fetchRecords = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      setError(null);
      const invoices = await getCorporatePanelInvoices();
      const mapped = invoices.map(mapPanelInvoiceToRecord);
      setRecords(mapped);
    } catch (err: any) {
      setError(err.message ?? "Failed to load insurance records");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchRecords(); }, [fetchRecords]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchRecords(true);
  }, [fetchRecords]);

  // ── View case detail from API ─────────────────────────────────────────────────
  // ✅ Replace the entire openCaseDetail function with this:
  const openCaseDetail = (caseId: string) => {
    const found = records.find((r) => r.caseId === caseId) ?? null;
    setSelectedCase(found);
    setDetailVisible(true);
  };

  // ── Local add (manual entry) ──────────────────────────────────────────────────
  const handleAdd = () => {
    if (!form.holderName || !form.policyNo) {
      Alert.alert(t.validation, "Please fill Policy No. and Holder Name");
      return;
    }
    const newRecord: InsuranceRecord = {
      id: Date.now().toString(),
      caseId: "",
      ...form,
    };
    setRecords((prev) => [newRecord, ...prev]);
    setModalVisible(false);
    setForm(EMPTY_FORM);
  };

  // ── Delete (local only — add DELETE API call here if endpoint exists) ─────────
  const handleDelete = (id: string) => {
    Alert.alert(t.delete, "Remove this policy?", [
      { text: t.cancel, style: "cancel" },
      {
        text: t.delete, style: "destructive",
        onPress: () => setRecords((p) => p.filter((r) => r.id !== id)),
      },
    ]);
  };

  // ── Filter ────────────────────────────────────────────────────────────────────
  const filtered = records.filter((r) => {
    const matchTab    = activeTab === "All" || r.status === activeTab;
    const q           = searchText.toLowerCase();
    const matchSearch =
      r.holderName.toLowerCase().includes(q) ||
      r.policyNo.toLowerCase().includes(q)   ||
      r.company.toLowerCase().includes(q);
    return matchTab && matchSearch;
  });

  const statusColor = (status: string) => {
    switch (status) {
      case "Active":  return { bg: colors.successLight, text: "#065F46" };
      case "Expired": return { bg: colors.dangerLight,  text: "#991B1B" };
      case "Pending": return { bg: colors.warningLight, text: "#92400E" };
      default:        return { bg: colors.primaryLight, text: colors.primary };
    }
  };

  const s = createStyles(colors);

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={s.container}>

      {/* Top Bar */}
      <View style={s.topBar}>
<<<<<<< HEAD
        <TouchableOpacity onPress={() => router.back()}>
=======
        <TouchableOpacity onPress={() => navigation.goBack()}>
>>>>>>> 5399326 (add new fdh admin account creation screen)
          <Ionicons name="arrow-back" size={24} color={colors.primary} />
        </TouchableOpacity>
        <Text style={s.topBarTitle}>{t.insuranceMgmt}</Text>
        <TouchableOpacity style={s.addBtn} onPress={() => setModalVisible(true)}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Loading state */}
      {loading ? (
        <View style={s.centerState}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={s.loadingText}>{t.loading}</Text>
        </View>

      ) : error ? (
        /* Error state */
        <View style={s.centerState}>
          <Ionicons name="cloud-offline-outline" size={52} color={colors.danger} />
          <Text style={s.errorText}>{error}</Text>
          <TouchableOpacity style={s.retryBtn} onPress={() => fetchRecords()}>
            <Text style={s.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>

      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
        >
          {/* Summary Cards */}
          <View style={s.summaryRow}>
            <View style={[s.summaryCard, { borderLeftColor: colors.success }]}>
              <Text style={s.summaryNum}>{records.filter(r => r.status === "Active").length}</Text>
              <Text style={s.summaryLabel}>{t.activePolicies}</Text>
            </View>
            <View style={[s.summaryCard, { borderLeftColor: colors.primary }]}>
              <Text style={s.summaryNum}>{records.length}</Text>
              <Text style={s.summaryLabel}>{t.totalPolicies}</Text>
            </View>
            <View style={[s.summaryCard, { borderLeftColor: colors.danger }]}>
              <Text style={s.summaryNum}>{records.filter(r => r.status === "Expired").length}</Text>
              <Text style={s.summaryLabel}>{t.expired}</Text>
            </View>
          </View>

          {/* Tabs */}
          <View style={s.tabRow}>
            {(["All", "Active", "Expired"] as const).map((tab) => (
              <TouchableOpacity
                key={tab}
                style={[s.tab, activeTab === tab && s.activeTab]}
                onPress={() => setActiveTab(tab)}
              >
                <Text style={[s.tabText, activeTab === tab && s.activeTabText]}>
                  {tab === "All" ? "All" : tab === "Active" ? t.active : t.expired}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Search */}
          <View style={s.searchRow}>
            <View style={s.searchBox}>
              <Ionicons name="search-outline" size={16} color={colors.textMuted} />
              <TextInput
                style={s.searchInput}
                placeholder={`${t.search}...`}
                placeholderTextColor={colors.placeholder}
                value={searchText}
                onChangeText={setSearchText}
              />
              {searchText.length > 0 && (
                <TouchableOpacity onPress={() => setSearchText("")}>
                  <Ionicons name="close-circle" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Records */}
          {filtered.length === 0 ? (
            <View style={s.emptyState}>
              <MaterialCommunityIcons name="shield-off-outline" size={56} color={colors.emptyIcon} />
              <Text style={s.emptyText}>{t.noInsurance}</Text>
              <Text style={s.emptySubText}>{t.tapToAdd}</Text>
            </View>
          ) : (
            <View style={s.recordsList}>
              {filtered.map((item) => {
                const sc = statusColor(item.status);
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={s.recordCard}
                    onPress={() => item.caseId ? openCaseDetail(item.caseId) : null}
                    activeOpacity={item.caseId ? 0.75 : 1}
                  >
                    <View style={s.cardTopRow}>
                      <View style={s.iconBox}>
                        <MaterialCommunityIcons name="shield-check" size={24} color={colors.primary} />
                      </View>
                      <View style={s.cardInfo}>
                        <Text style={s.cardName}>{item.holderName}</Text>
                        <Text style={s.cardSub}>FDH ID: {item.fdhId} • {item.relation}</Text>
                      </View>
                      <View style={s.cardActions}>
                        <View style={[s.statusBadge, { backgroundColor: sc.bg }]}>
                          <Text style={[s.statusText, { color: sc.text }]}>{item.status}</Text>
                        </View>
                        <TouchableOpacity style={s.deleteBtn} onPress={() => handleDelete(item.id)}>
                          <Ionicons name="trash-outline" size={16} color={colors.danger} />
                        </TouchableOpacity>
                      </View>
                    </View>

                    <View style={s.divider} />

                    <View style={s.cardDetailsGrid}>
                      {[
                        { label: t.policyNo,  value: item.policyNo },
                        { label: t.company,   value: item.company },
                        { label: t.planType,  value: item.planType },
                        { label: t.premium,   value: `PKR ${item.premium}` },
                        { label: t.coverage,  value: `PKR ${item.coverage}` },
                        { label: "Period",    value: `${item.startDate} – ${item.endDate}` },
                      ].map(({ label, value }) => (
                        <View key={label} style={s.detailItem}>
                          <Text style={s.detailLabel}>{label}</Text>
                          <Text style={s.detailValue}>{value || "—"}</Text>
                        </View>
                      ))}
                    </View>

                    {/* Tap hint if case has ID */}
                    {item.caseId ? (
                      <View style={s.tapHint}>
                        <Ionicons name="eye-outline" size={12} color={colors.primary} />
                        <Text style={[s.tapHintText, { color: colors.primary }]}>Tap to view full case</Text>
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </ScrollView>
      )}

      {/* ── Add Policy Modal ── */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>{t.addPolicy}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {([
                { key: "policyNo",   label: t.policyNo },
                { key: "holderName", label: t.holderName },
                { key: "fdhId",      label: t.fdhId },
                { key: "company",    label: t.company },
                { key: "planType",   label: t.planType },
                { key: "premium",    label: t.premium,   keyboard: "numeric" },
                { key: "coverage",   label: t.coverage,  keyboard: "numeric" },
                { key: "startDate",  label: t.startDate },
                { key: "endDate",    label: t.endDate },
                { key: "relation",   label: t.relation },
                { key: "status",     label: t.status },
              ] as { key: keyof InsuranceForm; label: string; keyboard?: string }[]).map(({ key, label, keyboard }) => (
                <View key={key} style={s.formGroup}>
                  <Text style={s.formLabel}>{label}</Text>
                  <TextInput
                    style={s.formInput}
                    value={form[key]}
                    onChangeText={(val) => setForm((prev) => ({ ...prev, [key]: val }))}
                    placeholder={label}
                    placeholderTextColor={colors.placeholder}
                    keyboardType={(keyboard as any) || "default"}
                  />
                </View>
              ))}
              <TouchableOpacity style={s.saveBtn} onPress={handleAdd}>
                <Text style={s.saveBtnText}>{t.savePolicy}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

function createStyles(colors: Colors) {
  return StyleSheet.create({
    container:    { flex: 1, backgroundColor: colors.background },
    topBar: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16, paddingVertical: 14,
      backgroundColor: colors.topBar,
      borderBottomWidth: 1, borderBottomColor: colors.border, gap: 12,
    },
    topBarTitle:  { flex: 1, fontSize: 16, fontWeight: "700", color: colors.text },
    addBtn:       { backgroundColor: colors.primary, borderRadius: 8, padding: 6 },
    centerState:  { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 80 },
    loadingText:  { fontSize: 14, color: colors.textMuted, marginTop: 12 },
    errorText:    { fontSize: 14, color: colors.danger, marginTop: 12, textAlign: "center", paddingHorizontal: 32 },
    retryBtn:     { marginTop: 16, backgroundColor: colors.primary, borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10 },
    retryText:    { color: "#fff", fontWeight: "700" },
    summaryRow:   { flexDirection: "row", paddingHorizontal: 16, paddingTop: 16, gap: 10 },
    summaryCard: {
      flex: 1, backgroundColor: colors.card, borderRadius: 12, padding: 14, borderLeftWidth: 4,
      shadowColor: colors.shadow, shadowOffset: { width: 0, height: 2 },
      shadowOpacity: colors.shadowOpacity, shadowRadius: 6, elevation: 3,
    },
    summaryNum:    { fontSize: 22, fontWeight: "800", color: colors.text },
    summaryLabel:  { fontSize: 11, color: colors.textMuted, marginTop: 2 },
    tabRow:        { flexDirection: "row", paddingHorizontal: 16, paddingTop: 14, gap: 8 },
    tab:           { paddingHorizontal: 18, paddingVertical: 7, borderRadius: 20, backgroundColor: colors.tabInactive },
    activeTab:     { backgroundColor: colors.primary },
    tabText:       { fontSize: 13, fontWeight: "600", color: colors.tabInactiveText },
    activeTabText: { color: "#fff" },
    searchRow:     { paddingHorizontal: 16, paddingVertical: 10 },
    searchBox: {
      flexDirection: "row", alignItems: "center",
      backgroundColor: colors.searchBg, borderRadius: 8,
      paddingHorizontal: 12, paddingVertical: 8,
      borderWidth: 1, borderColor: colors.border, gap: 8,
    },
    searchInput:   { flex: 1, fontSize: 13, color: colors.inputText },
    emptyState:    { alignItems: "center", paddingVertical: 80, paddingHorizontal: 40 },
    emptyText:     { fontSize: 16, fontWeight: "600", color: colors.emptyText, marginTop: 12 },
    emptySubText:  { fontSize: 13, color: colors.textHint, marginTop: 4 },
    recordsList:   { paddingHorizontal: 16, paddingBottom: 30, gap: 14 },
    recordCard: {
      backgroundColor: colors.card, borderRadius: 16, padding: 16,
      shadowColor: colors.shadow, shadowOffset: { width: 0, height: 2 },
      shadowOpacity: colors.shadowOpacity, shadowRadius: 8, elevation: 4,
    },
    cardTopRow:    { flexDirection: "row", alignItems: "center", gap: 12 },
    iconBox: {
      width: 46, height: 46, borderRadius: 12,
      backgroundColor: colors.primaryLight, alignItems: "center", justifyContent: "center",
    },
    cardInfo:      { flex: 1 },
    cardName:      { fontSize: 15, fontWeight: "700", color: colors.text },
    cardSub:       { fontSize: 12, color: colors.textMuted, marginTop: 2 },
    cardActions:   { alignItems: "flex-end", gap: 6 },
    statusBadge:   { borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4 },
    statusText:    { fontSize: 11, fontWeight: "700" },
    deleteBtn: {
      width: 30, height: 30, borderRadius: 8,
      backgroundColor: colors.dangerLight, alignItems: "center", justifyContent: "center",
    },
    divider:          { height: 1, backgroundColor: colors.divider, marginVertical: 12 },
    cardDetailsGrid:  { flexDirection: "row", flexWrap: "wrap", gap: 12 },
    detailItem:       { width: "45%" },
    detailLabel:      { fontSize: 10, color: colors.textHint, textTransform: "uppercase", fontWeight: "600" },
    detailValue:      { fontSize: 13, fontWeight: "600", color: colors.text, marginTop: 2 },
    tapHint:          { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 10 },
    tapHintText:      { fontSize: 11 },
    detailRow: {
      flexDirection: "row", justifyContent: "space-between",
      paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    detailRowLabel: { fontSize: 13, color: colors.textMuted, fontWeight: "600", flex: 1 },
    detailRowValue: { fontSize: 13, color: colors.text, fontWeight: "600", flex: 1, textAlign: "right" },
    modalOverlay:  { flex: 1, backgroundColor: colors.overlayBg, justifyContent: "flex-end" },
    modalCard: {
      backgroundColor: colors.modalBg, borderTopLeftRadius: 20,
      borderTopRightRadius: 20, padding: 20, maxHeight: "90%",
    },
    modalHeader: {
      flexDirection: "row", justifyContent: "space-between",
      alignItems: "center", marginBottom: 16,
    },
    modalTitle:  { fontSize: 18, fontWeight: "700", color: colors.text },
    formGroup:   { marginBottom: 14 },
    formLabel:   { fontSize: 12, fontWeight: "600", color: colors.textSecondary, marginBottom: 4 },
    formInput: {
      borderWidth: 1, borderColor: colors.border, borderRadius: 8,
      paddingHorizontal: 12, paddingVertical: 10, fontSize: 14,
      color: colors.inputText, backgroundColor: colors.inputBg,
    },
    saveBtn:     { backgroundColor: colors.primary, borderRadius: 10, paddingVertical: 14, alignItems: "center", marginTop: 8, marginBottom: 20 },
    saveBtnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  });
}