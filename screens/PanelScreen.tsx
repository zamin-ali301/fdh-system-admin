import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  FlatList,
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

type CaseEntry = {
  id: string; caseId: string; patientName: string; employee: string;
  relation: string; folioNo: string; policyNo: string; caseHospital: string;
  company: string; gop: string; assignedTo: string; status: string; date: string;
};

export default function PanelScreen() {
  const router = useRouter();
  const { t, colors } = useThemeLanguage();

  const [activeTab, setActiveTab]       = useState<"GOPs" | "Settlements">("GOPs");
  const [entries, setEntries]           = useState<CaseEntry[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [searchText, setSearchText]     = useState("");

  const emptyForm = {
    caseId: "", patientName: "", employee: "", relation: "Self",
    folioNo: "", policyNo: "", caseHospital: "", company: "",
    gop: "", assignedTo: "", status: "GOP Issued",
    date: new Date().toLocaleDateString(),
  };
  const [form, setForm] = useState(emptyForm);

  const handleAdd = () => {
    if (!form.patientName || !form.caseId) {
      Alert.alert(t.error, "Please fill at least Case ID and Patient Name");
      return;
    }
    setEntries((prev) => [{ id: Date.now().toString(), ...form }, ...prev]);
    setModalVisible(false);
    setForm(emptyForm);
  };

  const filtered = entries.filter(
    (e) =>
      e.patientName.toLowerCase().includes(searchText.toLowerCase())  ||
      e.caseId.toLowerCase().includes(searchText.toLowerCase())       ||
      e.caseHospital.toLowerCase().includes(searchText.toLowerCase())
  );

  const s = makeStyles(colors);

  const HEADERS = [
    { label: t.caseId,        style: s.cellWide },
    { label: t.patientName,   style: s.cellMed  },
    { label: t.employee,      style: s.cellMed  },
    { label: t.relation,      style: s.cellSm   },
    { label: t.folioNo,       style: s.cellSm   },
    { label: t.policyNoLabel, style: s.cellWide },
    { label: t.caseHospital,  style: s.cellMed  },
    { label: t.company,       style: s.cellMed  },
    { label: t.gop,           style: s.cellMed  },
    { label: t.assignedTo,    style: s.cellMed  },
    { label: t.status,        style: s.cellMed  },
    { label: t.joinDate,      style: s.cellMed  },
  ];

  const FORM_FIELDS = [
    { key: "caseId",       label: t.caseId        },
    { key: "patientName",  label: t.patientName   },
    { key: "employee",     label: t.employee      },
    { key: "relation",     label: t.relation      },
    { key: "folioNo",      label: t.folioNo       },
    { key: "policyNo",     label: t.policyNoLabel },
    { key: "caseHospital", label: t.caseHospital  },
    { key: "company",      label: t.company       },
    { key: "gop",          label: t.gop           },
    { key: "assignedTo",   label: t.assignedTo    },
    { key: "status",       label: t.status        },
  ];

  const renderRow = ({ item }: { item: CaseEntry }) => (
    <View style={s.tableRow}>
      <Text style={[s.cell, s.cellWide]} numberOfLines={2}>{item.caseId}</Text>
      <Text style={[s.cell, s.cellMed]}>{item.patientName}</Text>
      <Text style={[s.cell, s.cellMed]}>{item.employee}</Text>
      <Text style={[s.cell, s.cellSm]}>{item.relation}</Text>
      <Text style={[s.cell, s.cellSm]}>{item.folioNo}</Text>
      <Text style={[s.cell, s.cellWide]}>{item.policyNo}</Text>
      <Text style={[s.cell, s.cellMed]}>{item.caseHospital}</Text>
      <Text style={[s.cell, s.cellMed]}>{item.company}</Text>
      <Text style={[s.cell, s.cellMed]}>{item.gop}</Text>
      <Text style={[s.cell, s.cellMed]}>{item.assignedTo}</Text>
      <View style={[s.cell, s.cellMed]}>
        <View style={s.statusBadge}>
          <Text style={s.statusText}>{item.status}</Text>
        </View>
      </View>
      <Text style={[s.cell, s.cellMed]}>{item.date}</Text>
    </View>
  );

  return (
    <SafeAreaView style={s.container}>
      <View style={s.topBar}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.primary} />
        </TouchableOpacity>
        <Text style={s.topBarTitle}>{t.caseMgmtDashboard}</Text>
        <TouchableOpacity style={s.addBtn} onPress={() => setModalVisible(true)}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={s.tabRow}>
        {(["GOPs", "Settlements"] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[s.tab, activeTab === tab && s.activeTab]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[s.tabText, activeTab === tab && s.activeTabText]}>
              {tab === "GOPs" ? t.gops : t.settlements}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={s.searchRow}>
        <View style={s.searchBox}>
          <Ionicons name="search-outline" size={16} color={colors.textMuted} />
          <TextInput
            style={s.searchInput}
            placeholder={t.searchCase}
            placeholderTextColor={colors.placeholder}
            value={searchText}
            onChangeText={setSearchText}
          />
        </View>
      </View>

      <ScrollView horizontal>
        <View>
          <View style={s.tableHeader}>
            {HEADERS.map((h) => (
              <Text key={h.label} style={[s.headerCell, h.style]}>{h.label.toUpperCase()}</Text>
            ))}
          </View>

          {filtered.length === 0 ? (
            <View style={s.emptyState}>
              <Ionicons name="document-text-outline" size={48} color={colors.border} />
              <Text style={s.emptyText}>{t.noEntriesYet}</Text>
              <Text style={s.emptySubText}>{t.tapToAddCase}</Text>
            </View>
          ) : (
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              renderItem={renderRow}
              scrollEnabled={false}
            />
          )}
        </View>
      </ScrollView>

      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={s.modalOverlay}>
          <View style={s.modalCard}>
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>{t.addNewCase}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {FORM_FIELDS.map(({ key, label }) => (
                <View key={key} style={s.formGroup}>
                  <Text style={s.formLabel}>{label}</Text>
                  <TextInput
                    style={s.formInput}
                    value={(form as any)[key]}
                    onChangeText={(val) => setForm((prev) => ({ ...prev, [key]: val }))}
                    placeholder={label}
                    placeholderTextColor={colors.placeholder}
                  />
                </View>
              ))}
              <TouchableOpacity style={s.saveBtn} onPress={handleAdd}>
                <Text style={s.saveBtnText}>{t.saveCase}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function makeStyles(colors: Colors) {
  return StyleSheet.create({
    container:   { flex: 1, backgroundColor: colors.background },
    topBar: {
      flexDirection: "row", alignItems: "center",
      paddingHorizontal: 16, paddingVertical: 14,
      backgroundColor: colors.topBar,
      borderBottomWidth: 1, borderBottomColor: colors.border, gap: 12,
    },
    topBarTitle:    { flex: 1, fontSize: 16, fontWeight: "700", color: colors.text },
    addBtn:         { backgroundColor: colors.primary, borderRadius: 8, padding: 6 },
    tabRow:         { flexDirection: "row", paddingHorizontal: 16, paddingTop: 12, gap: 10 },
    tab:            { paddingHorizontal: 20, paddingVertical: 8, borderRadius: 6, backgroundColor: colors.primaryLight },
    activeTab:      { backgroundColor: colors.primary },
    tabText:        { fontSize: 13, fontWeight: "600", color: colors.primary },
    activeTabText:  { color: "#fff" },
    searchRow:      { paddingHorizontal: 16, paddingVertical: 10 },
    searchBox: {
      flexDirection: "row", alignItems: "center",
      backgroundColor: colors.searchBg, borderRadius: 8,
      paddingHorizontal: 12, paddingVertical: 8,
      borderWidth: 1, borderColor: colors.border, gap: 8,
    },
    searchInput:  { flex: 1, fontSize: 13, color: colors.inputText },
    tableHeader: {
      flexDirection: "row", backgroundColor: colors.surfaceSecondary,
      borderBottomWidth: 2, borderBottomColor: colors.border,
      paddingVertical: 10, paddingHorizontal: 8,
    },
    headerCell: { fontSize: 10, fontWeight: "700", color: colors.textMuted, textTransform: "uppercase" },
    tableRow: {
      flexDirection: "row", borderBottomWidth: 1, borderBottomColor: colors.borderLight,
      paddingVertical: 12, paddingHorizontal: 8, backgroundColor: colors.surface,
    },
    cell:     { fontSize: 12, color: colors.text, paddingRight: 8 },
    cellWide: { width: 140 },
    cellMed:  { width: 110 },
    cellSm:   { width: 70 },
    statusBadge: {
      backgroundColor: colors.primary, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2,
    },
    statusText:   { color: "#fff", fontSize: 10, fontWeight: "600" },
    emptyState:   { alignItems: "center", paddingVertical: 60, paddingHorizontal: 40, minWidth: 400 },
    emptyText:    { fontSize: 16, fontWeight: "600", color: colors.textMuted, marginTop: 12 },
    emptySubText: { fontSize: 13, color: colors.placeholder, marginTop: 4 },
    modalOverlay: { flex: 1, backgroundColor: colors.overlayBg, justifyContent: "flex-end" },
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
      paddingHorizontal: 12, paddingVertical: 10,
      fontSize: 14, color: colors.inputText, backgroundColor: colors.inputBg,
    },
    saveBtn:     { backgroundColor: colors.primary, borderRadius: 10, paddingVertical: 14, alignItems: "center", marginTop: 8, marginBottom: 20 },
    saveBtnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  });
}