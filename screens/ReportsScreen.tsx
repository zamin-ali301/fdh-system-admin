<<<<<<< HEAD
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
=======
import Ionicons from "react-native-vector-icons/Ionicons";


>>>>>>> 5399326 (add new fdh admin account creation screen)
import React, { useState } from "react";
import {
  Alert,
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Colors, useThemeLanguage } from "../context/LangContext";
<<<<<<< HEAD
=======
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
>>>>>>> 5399326 (add new fdh admin account creation screen)

type Report = {
  id: string;
  reportId: string;
  title: string;
  category: string;
  amount: string;
  currency: string;
  period: string;
  preparedBy: string;
  status: string;
  date: string;
  notes: string;
};

export default function ReportsScreen() {
<<<<<<< HEAD
  const router = useRouter();
=======
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
>>>>>>> 5399326 (add new fdh admin account creation screen)
  const { t, colors } = useThemeLanguage();
  const [reports, setReports]               = useState<Report[]>([]);
  const [modalVisible, setModalVisible]     = useState(false);
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchText, setSearchText]         = useState("");

  const categories = ["All", "Revenue", "Expense", "Claims", "Premium", "Settlement"];

  const [form, setForm] = useState({
    reportId: "", title: "", category: "Revenue", amount: "",
    currency: "PKR", period: "", preparedBy: "", status: "Draft", notes: "",
    date: new Date().toLocaleDateString(),
  });

  const handleAdd = () => {
    if (!form.title || !form.amount) {
      Alert.alert(t.validation, "Please fill Title and Amount");
      return;
    }
    setReports((prev) => [{ id: Date.now().toString(), ...form }, ...prev]);
    setModalVisible(false);
    setForm({
      reportId: "", title: "", category: "Revenue", amount: "",
      currency: "PKR", period: "", preparedBy: "", status: "Draft", notes: "",
      date: new Date().toLocaleDateString(),
    });
  };

  const handleDelete = (id: string) => {
    Alert.alert(t.deleteReport, t.deleteReportConfirm, [
      { text: t.cancel, style: "cancel" },
      { text: t.delete, style: "destructive",
        onPress: () => setReports((prev) => prev.filter((r) => r.id !== id)) },
    ]);
  };

  const totalAmount = reports.reduce((acc, r) => acc + (parseFloat(r.amount) || 0), 0);

  const filtered = reports.filter(
    (r) =>
      (activeCategory === "All" || r.category === activeCategory) &&
      (r.title.toLowerCase().includes(searchText.toLowerCase()) ||
        r.reportId.toLowerCase().includes(searchText.toLowerCase()))
  );

  const statusColor = (status: string) => {
    switch (status) {
      case "Approved": return colors.successLight;
      case "Pending":  return colors.warningLight;
      case "Rejected": return colors.dangerLight;
      default:         return colors.primaryLight;
    }
  };

  const categoryIcon = (cat: string) => {
    switch (cat) {
      case "Revenue":    return "trending-up";
      case "Expense":    return "trending-down";
      case "Claims":     return "document-text-outline";
      case "Premium":    return "star-outline";
      case "Settlement": return "checkmark-circle-outline";
      default:           return "bar-chart-outline";
    }
  };

  const styles = createStyles(colors);

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.topBar}>
<<<<<<< HEAD
        <TouchableOpacity onPress={() => router.back()}>
=======
        <TouchableOpacity onPress={() => navigation.goBack()}>
>>>>>>> 5399326 (add new fdh admin account creation screen)
          <Ionicons name="arrow-back" size={24} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>{t.financialReports}</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => setModalVisible(true)}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Summary Cards */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.summaryScroll}>
          <View style={styles.summaryCard}>
            <Ionicons name="wallet-outline" size={24} color={colors.primary} />
            <Text style={styles.summaryValue}>PKR {totalAmount.toLocaleString()}</Text>
            <Text style={styles.summaryLabel}>{t.totalRecorded}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Ionicons name="document-text-outline" size={24} color="#6366F1" />
            <Text style={styles.summaryValue}>{reports.length}</Text>
            <Text style={styles.summaryLabel}>{t.totalReports}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Ionicons name="checkmark-circle-outline" size={24} color={colors.success} />
            <Text style={styles.summaryValue}>{reports.filter(r => r.status === "Approved").length}</Text>
            <Text style={styles.summaryLabel}>{t.approved}</Text>
          </View>
          <View style={styles.summaryCard}>
            <Ionicons name="time-outline" size={24} color={colors.warning} />
            <Text style={styles.summaryValue}>{reports.filter(r => r.status === "Pending").length}</Text>
            <Text style={styles.summaryLabel}>{t.pending}</Text>
          </View>
        </ScrollView>

        {/* Category Filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
          {categories.map((cat) => (
            <TouchableOpacity
              key={cat}
              style={[styles.filterChip, activeCategory === cat && styles.filterChipActive]}
              onPress={() => setActiveCategory(cat)}
            >
              <Text style={[styles.filterChipText, activeCategory === cat && styles.filterChipTextActive]}>
                {cat}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Search */}
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={16} color={colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder={`${t.search} reports...`}
              placeholderTextColor={colors.placeholder}
              value={searchText}
              onChangeText={setSearchText}
            />
          </View>
        </View>

        {/* Reports List */}
        {filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="bar-chart-outline" size={56} color={colors.emptyIcon} />
            <Text style={styles.emptyText}>{t.noReportsYet}</Text>
            <Text style={styles.emptySubText}>{t.tapToAdd}</Text>
          </View>
        ) : (
          <View style={styles.reportsList}>
            {filtered.map((item) => (
              <View key={item.id} style={styles.reportCard}>
                <View style={styles.reportCardHeader}>
                  <View style={styles.reportIconBg}>
                    <Ionicons name={categoryIcon(item.category) as any} size={20} color={colors.primary} />
                  </View>
                  <View style={styles.reportInfo}>
                    <Text style={styles.reportTitle}>{item.title}</Text>
                    <Text style={styles.reportMeta}>{item.category} • {item.period}</Text>
                  </View>
                  <View style={styles.reportRightCol}>
                    <View style={[styles.reportStatusBadge, { backgroundColor: statusColor(item.status) }]}>
                      <Text style={styles.reportStatusText}>{item.status}</Text>
                    </View>
                    <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(item.id)}>
                      <Ionicons name="trash-outline" size={17} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                </View>
                <View style={styles.reportCardFooter}>
                  <Text style={styles.reportAmount}>
                    {item.currency} {parseFloat(item.amount || "0").toLocaleString()}
                  </Text>
                  <Text style={styles.reportDate}>{item.date}</Text>
                </View>
                {item.notes ? <Text style={styles.reportNotes}>{item.notes}</Text> : null}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Add Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t.addReport}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {[
                { key: "reportId",   label: "Report ID" },
                { key: "title",      label: "Report Title *" },
                { key: "category",   label: "Category (Revenue/Expense/Claims/Premium/Settlement)" },
                { key: "amount",     label: "Amount *", keyboard: "numeric" },
                { key: "currency",   label: "Currency (PKR/USD)" },
                { key: "period",     label: "Period (e.g. Q1 2026)" },
                { key: "preparedBy", label: "Prepared By" },
                { key: "status",     label: "Status (Draft/Pending/Approved/Rejected)" },
                { key: "notes",      label: "Notes" },
              ].map(({ key, label, keyboard }) => (
                <View key={key} style={styles.formGroup}>
                  <Text style={styles.formLabel}>{label}</Text>
                  <TextInput
                    style={styles.formInput}
                    value={(form as any)[key]}
                    onChangeText={(val) => setForm((prev) => ({ ...prev, [key]: val }))}
                    placeholder={label}
                    placeholderTextColor={colors.placeholder}
                    keyboardType={(keyboard as any) || "default"}
                  />
                </View>
              ))}
              <TouchableOpacity style={styles.saveBtn} onPress={handleAdd}>
                <Text style={styles.saveBtnText}>{t.saveReport}</Text>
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
    container: { flex: 1, backgroundColor: colors.background },
    topBar: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16, paddingVertical: 14,
      backgroundColor: colors.topBar,
      borderBottomWidth: 1, borderBottomColor: colors.border, gap: 12,
    },
    topBarTitle:  { flex: 1, fontSize: 16, fontWeight: "700", color: colors.text },
    addBtn:       { backgroundColor: colors.primary, borderRadius: 8, padding: 6 },
    summaryScroll:{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 },
    summaryCard: {
      backgroundColor: colors.card, borderRadius: 14, padding: 16,
      marginRight: 12, minWidth: 130, alignItems: "center", gap: 6,
      shadowColor: colors.shadow, shadowOffset: { width: 0, height: 2 },
      shadowOpacity: colors.shadowOpacity, shadowRadius: 6, elevation: 3,
    },
    summaryValue:      { fontSize: 18, fontWeight: "800", color: colors.text },
    summaryLabel:      { fontSize: 11, color: colors.textMuted },
    filterScroll:      { paddingHorizontal: 16, paddingVertical: 12 },
    filterChip: {
      paddingHorizontal: 16, paddingVertical: 7,
      borderRadius: 20, backgroundColor: colors.tabInactive, marginRight: 8,
    },
    filterChipActive:     { backgroundColor: colors.primary },
    filterChipText:       { fontSize: 13, fontWeight: "600", color: colors.tabInactiveText },
    filterChipTextActive: { color: "#fff" },
    searchRow:    { paddingHorizontal: 16, paddingBottom: 10 },
    searchBox: {
      flexDirection: "row", alignItems: "center",
      backgroundColor: colors.searchBg, borderRadius: 8,
      paddingHorizontal: 12, paddingVertical: 8,
      borderWidth: 1, borderColor: colors.border, gap: 8,
    },
    searchInput:  { flex: 1, fontSize: 13, color: colors.inputText },
    emptyState:   { alignItems: "center", paddingVertical: 80, paddingHorizontal: 40 },
    emptyText:    { fontSize: 16, fontWeight: "600", color: colors.emptyText, marginTop: 12 },
    emptySubText: { fontSize: 13, color: colors.textHint, marginTop: 4 },
    reportsList:  { paddingHorizontal: 16, paddingBottom: 30, gap: 12 },
    reportCard: {
      backgroundColor: colors.card, borderRadius: 14, padding: 16,
      shadowColor: colors.shadow, shadowOffset: { width: 0, height: 2 },
      shadowOpacity: colors.shadowOpacity, shadowRadius: 6, elevation: 3,
    },
    reportCardHeader:  { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12 },
    reportIconBg: {
      width: 42, height: 42, borderRadius: 10,
      backgroundColor: colors.primaryLight, alignItems: "center", justifyContent: "center",
    },
    reportInfo:        { flex: 1 },
    reportTitle:       { fontSize: 14, fontWeight: "700", color: colors.text },
    reportMeta:        { fontSize: 12, color: colors.textMuted, marginTop: 2 },
    reportRightCol:    { alignItems: "flex-end", gap: 6 },
    reportStatusBadge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
    reportStatusText:  { fontSize: 11, fontWeight: "600", color: colors.text },
    deleteBtn: {
      width: 30, height: 30, borderRadius: 8,
      backgroundColor: colors.dangerLight, alignItems: "center", justifyContent: "center",
    },
    reportCardFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    reportAmount:     { fontSize: 18, fontWeight: "800", color: colors.primary },
    reportDate:       { fontSize: 12, color: colors.textHint },
    reportNotes:      { fontSize: 12, color: colors.textSecondary, marginTop: 8, fontStyle: "italic" },
    modalOverlay:     { flex: 1, backgroundColor: colors.overlayBg, justifyContent: "flex-end" },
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