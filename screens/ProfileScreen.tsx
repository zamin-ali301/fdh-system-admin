<<<<<<< HEAD
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
=======
import Ionicons from "react-native-vector-icons/Ionicons";


>>>>>>> 5399326 (add new fdh admin account creation screen)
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
<<<<<<< HEAD
=======
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";
>>>>>>> 5399326 (add new fdh admin account creation screen)

type Employee = {
  id: string; empId: string; name: string; designation: string;
  department: string; email: string; phone: string; bloodGroup: string;
  fdhId: string; status: string; joinDate: string;
};

export default function ProfileScreen() {
<<<<<<< HEAD
  const router = useRouter();
=======
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
>>>>>>> 5399326 (add new fdh admin account creation screen)
  const { t, colors } = useThemeLanguage();
  const [employees, setEmployees]       = useState<Employee[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [searchText, setSearchText]     = useState("");
  const [form, setForm] = useState({
    empId: "", name: "", designation: "", department: "",
    email: "", phone: "", bloodGroup: "", fdhId: "",
    status: "Active", joinDate: new Date().toLocaleDateString(),
  });

  const handleAdd = () => {
    if (!form.name || !form.empId) {
      Alert.alert(t.validation, "Please fill Employee ID and Name");
      return;
    }
    setEmployees((prev) => [{ id: Date.now().toString(), ...form }, ...prev]);
    setModalVisible(false);
    setForm({
      empId: "", name: "", designation: "", department: "",
      email: "", phone: "", bloodGroup: "", fdhId: "",
      status: "Active", joinDate: new Date().toLocaleDateString(),
    });
  };

  const handleDelete = (id: string) => {
    Alert.alert(t.delete, "Remove this employee?", [
      { text: t.cancel, style: "cancel" },
      { text: t.delete, style: "destructive",
        onPress: () => setEmployees((p) => p.filter((e) => e.id !== id)) },
    ]);
  };

  const filtered = employees.filter(
    (e) =>
      e.name.toLowerCase().includes(searchText.toLowerCase())       ||
      e.fdhId.toLowerCase().includes(searchText.toLowerCase())      ||
      e.department.toLowerCase().includes(searchText.toLowerCase())
  );

  const styles = createStyles(colors);

  const renderRow = ({ item }: { item: Employee }) => (
    <View style={styles.tableRow}>
      <Text style={[styles.cell, styles.cellSm]}>{item.empId}</Text>
      <Text style={[styles.cell, styles.cellMed]}>{item.name}</Text>
      <Text style={[styles.cell, styles.cellMed]}>{item.designation}</Text>
      <Text style={[styles.cell, styles.cellMed]}>{item.department}</Text>
      <Text style={[styles.cell, styles.cellWide]}>{item.email}</Text>
      <Text style={[styles.cell, styles.cellMed]}>{item.phone}</Text>
      <Text style={[styles.cell, styles.cellSm]}>{item.bloodGroup}</Text>
      <Text style={[styles.cell, styles.cellMed]}>{item.fdhId}</Text>
      <View style={[styles.cell, styles.cellSm]}>
        <View style={[styles.statusBadge, item.status === "Active" ? styles.activeBadge : styles.inactiveBadge]}>
          <Text style={[styles.statusText, { color: item.status === "Active" ? "#065F46" : "#991B1B" }]}>
            {item.status === "Active" ? t.active : t.inactive}
          </Text>
        </View>
      </View>
      <Text style={[styles.cell, styles.cellMed]}>{item.joinDate}</Text>
      <TouchableOpacity style={[styles.cell, styles.cellSm]} onPress={() => handleDelete(item.id)}>
        <Ionicons name="trash-outline" size={16} color={colors.danger} />
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
<<<<<<< HEAD
        <TouchableOpacity onPress={() => router.back()}>
=======
        <TouchableOpacity onPress={() => navigation.goBack()}>
>>>>>>> 5399326 (add new fdh admin account creation screen)
          <Ionicons name="arrow-back" size={24} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>{t.employeeProfiles}</Text>
        <TouchableOpacity style={styles.addBtn} onPress={() => setModalVisible(true)}>
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{employees.length}</Text>
          <Text style={styles.statLabel}>{t.totalEmployees}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{employees.filter(e => e.status === "Active").length}</Text>
          <Text style={styles.statLabel}>{t.active}</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{employees.filter(e => e.status === "Inactive").length}</Text>
          <Text style={styles.statLabel}>{t.inactive}</Text>
        </View>
      </View>

      <View style={styles.searchRow}>
        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={16} color={colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder={`${t.search}...`}
            placeholderTextColor={colors.placeholder}
            value={searchText}
            onChangeText={setSearchText}
          />
        </View>
      </View>

      <ScrollView horizontal>
        <View>
          <View style={styles.tableHeader}>
            {["EMP ID","NAME","DESIGNATION","DEPARTMENT","EMAIL","PHONE","BLOOD GRP","FDH ID","STATUS","JOIN DATE","ACTION"].map((h) => (
              <Text
                key={h}
                style={[
                  styles.headerCell,
                  ["EMP ID","BLOOD GRP","STATUS","ACTION"].includes(h)
                    ? styles.cellSm : h === "EMAIL" ? styles.cellWide : styles.cellMed,
                ]}
              >
                {h}
              </Text>
            ))}
          </View>

          {filtered.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="people-outline" size={48} color={colors.emptyIcon} />
              <Text style={styles.emptyText}>{t.noEmployees}</Text>
              <Text style={styles.emptySubText}>{t.tapToAdd}</Text>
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
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t.addEmployee}</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {[
                { key: "empId",       label: "Employee ID" },
                { key: "name",        label: "Full Name" },
                { key: "designation", label: "Designation" },
                { key: "department",  label: "Department" },
                { key: "email",       label: "Email" },
                { key: "phone",       label: "Phone" },
                { key: "bloodGroup",  label: "Blood Group" },
                { key: "fdhId",       label: "FDH ID" },
                { key: "status",      label: "Status (Active/Inactive)" },
              ].map(({ key, label }) => (
                <View key={key} style={styles.formGroup}>
                  <Text style={styles.formLabel}>{label}</Text>
                  <TextInput
                    style={styles.formInput}
                    value={(form as any)[key]}
                    onChangeText={(val) => setForm((prev) => ({ ...prev, [key]: val }))}
                    placeholder={label}
                    placeholderTextColor={colors.placeholder}
                    keyboardType={
                      key === "email" ? "email-address" :
                      key === "phone" ? "phone-pad" : "default"
                    }
                  />
                </View>
              ))}
              <TouchableOpacity style={styles.saveBtn} onPress={handleAdd}>
                <Text style={styles.saveBtnText}>{t.saveEmployee}</Text>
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
    statsRow:     { flexDirection: "row", paddingHorizontal: 16, paddingTop: 14, gap: 10 },
    statCard: {
      flex: 1, backgroundColor: colors.card, borderRadius: 12, padding: 14, alignItems: "center",
      shadowColor: colors.shadow, shadowOffset: { width: 0, height: 2 },
      shadowOpacity: colors.shadowOpacity, shadowRadius: 6, elevation: 3,
    },
    statNumber:   { fontSize: 24, fontWeight: "800", color: colors.statNum },
    statLabel:    { fontSize: 11, color: colors.textMuted, marginTop: 2 },
    searchRow:    { paddingHorizontal: 16, paddingVertical: 10 },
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
    headerCell:    { fontSize: 10, fontWeight: "700", color: colors.textSecondary, textTransform: "uppercase" },
    tableRow: {
      flexDirection: "row", borderBottomWidth: 1, borderBottomColor: colors.divider,
      paddingVertical: 12, paddingHorizontal: 8, backgroundColor: colors.surface,
    },
    cell:          { fontSize: 12, color: colors.inputText, paddingRight: 8 },
    cellWide:      { width: 160 },
    cellMed:       { width: 110 },
    cellSm:        { width: 80 },
    statusBadge:   { borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
    activeBadge:   { backgroundColor: colors.successLight },
    inactiveBadge: { backgroundColor: colors.dangerLight },
    statusText:    { fontSize: 10, fontWeight: "600" },
    emptyState:    { alignItems: "center", paddingVertical: 60, minWidth: 400 },
    emptyText:     { fontSize: 16, fontWeight: "600", color: colors.emptyText, marginTop: 12 },
    emptySubText:  { fontSize: 13, color: colors.textHint, marginTop: 4 },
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
      paddingHorizontal: 12, paddingVertical: 10,
      fontSize: 14, color: colors.inputText, backgroundColor: colors.inputBg,
    },
    saveBtn:     { backgroundColor: colors.primary, borderRadius: 10, paddingVertical: 14, alignItems: "center", marginTop: 8, marginBottom: 20 },
    saveBtnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  });
}