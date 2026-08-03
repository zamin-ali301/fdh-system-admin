// app/hospital-admin/pre-intimation-status.tsx
import Ionicons from "react-native-vector-icons/Ionicons";

import AsyncStorage from "@react-native-async-storage/async-storage";

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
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

// ── Types ─────────────────────────────────────────────────────────────────
interface GopRow {
  caseId: string;
  patientName: string;
  patientFdhId?: string;
  employeeName?: string;
  relation?: string;
  corporateName?: string;
  companyName?: string;
  type: string; // "Insurance" | "Self Payment"
  gopNumber?: string;
  requestedAmount: number;
  approvedAmount?: number;
  requestedDate?: string;
  approvedDate?: string;
  status?: string;
}

interface CaseDetail {
  caseId: string;
  caseType?: string;
  status?: string;
  gopId?: string;
  gopType?: string;
  requestedAmount?: number;
  approvedAmount?: number;
  utilizedAmount?: number;
  stageReason?: string;
  invoiceId?: string;
  patientName?: string;
  invoiceStatus?: string;
  invoiceType?: string;
  createdAt?: string;
  fhirInvoiceId?: string;
  netTotal?: number;
  insuranceReceivable?: number;
  patientReceivable?: number;
  settlementId?: string;
  settlementType?: string;
  settlementStatus?: string;
  corporateApprovedAmount?: number;
  items?: Array<{
    serviceName?: string;
    code?: string;
    quantity?: number;
    unitPrice?: number;
    totalPrice?: number;
    coverage?: string;
    insuranceShare?: number;
    patientShare?: number;
    notes?: string;
    corporateApprovedAmount?: number;
  }>;
  documents?: Array<{
    name?: string;
    description?: string;
    uploadedAt?: string;
    status?: string;
  }>;
}

interface ChatMessage {
  id: string;
  message: string;
  timestamp?: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────
const getToken = async () => { try { return await AsyncStorage.getItem("fdh_access_token"); } catch { return null; } };
const authHeaders = async (extra: Record<string, string> = {}) => {
  const t = await getToken();
  return { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}), ...extra };
};
const readErrorBody = async (res: Response): Promise<string> => {
  try {
    const text = await res.text();
    try {
      const json = JSON.parse(text);
      return json?.message ?? json?.Message ?? json?.error ?? json?.title ?? JSON.stringify(json);
    } catch { return text || `HTTP ${res.status}`; }
  } catch { return `HTTP ${res.status}`; }
};
const formatDateTime = (iso?: string) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }).toLowerCase();
  const date = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
  return `${time} • ${date}`;
};
const formatDateOnly = (iso?: string) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return `${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
};
const formatAmount = (n?: number) => {
  if (n === undefined || n === null) return "—";
  return n.toLocaleString();
};
const formatPKR = (n?: number) => {
  if (n === undefined || n === null) return "PKR 0";
  return `PKR ${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
};

// ── Defensive field picking — panel endpoints return loosely-typed
// objects, so we try several likely key spellings for each field. ──
const pick = (obj: any, keys: string[]): any => {
  if (!obj) return undefined;
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null) return obj[k];
  }
  return undefined;
};

const statusColor = (status?: string) => {
  const s = (status ?? "").toLowerCase();
  if (s.includes("settl")) return { bg: "#DCFCE7", fg: "#15803D" };
  if (s.includes("reject") || s.includes("declin")) return { bg: "#FEE2E2", fg: "#B91C1C" };
  if (s.includes("pend") || s.includes("new") || s.includes("await")) return { bg: "#FEF3C7", fg: "#B45309" };
  return { bg: "#E0E7FF", fg: "#3730A3" };
};

const PAGE_SIZE = 10;
const DOUBLE_TAP_DELAY = 300;

const STATUS_FILTER_OPTIONS = [
  "All", "New", "Gop Issued", "Gop Rejected", "Ready For Settlement", "Settled", "Settlement Rejected",
];
const TYPE_FILTER_OPTIONS = ["All", "Insurance", "Self Payment"];

// ── Reusable dark-red close button ──
function CloseButton({ onPress }: { onPress: () => void }) {
  return (
    <TouchableOpacity style={closeBtnStyles.btn} onPress={onPress} activeOpacity={0.75}>
      <Ionicons name="close" size={16} color="#7F1D1D" />
    </TouchableOpacity>
  );
}
const closeBtnStyles = StyleSheet.create({
  btn: {
    width: 26, height: 26, borderRadius: 13,
    alignItems: "center", justifyContent: "center",
    backgroundColor: "#FEE2E2",
    borderWidth: 1, borderColor: "#FCA5A5",
  },
});

// ═══════════════════════════════════════════════════════════════
// Filters panel — opened from the filter icon beside the search bar
// ═══════════════════════════════════════════════════════════════
function FiltersPanel({
  visible, onClose,
  statusFilter, setStatusFilter,
  typeFilter, setTypeFilter,
  corporateFilter, setCorporateFilter,
  companyFilter, setCompanyFilter,
  dateFilter, setDateFilter,
  onApply, onReset,
  colors, isDark,
}: {
  visible: boolean; onClose: () => void;
  statusFilter: string; setStatusFilter: (v: string) => void;
  typeFilter: string; setTypeFilter: (v: string) => void;
  corporateFilter: string; setCorporateFilter: (v: string) => void;
  companyFilter: string; setCompanyFilter: (v: string) => void;
  dateFilter: string; setDateFilter: (v: string) => void;
  onApply: () => void; onReset: () => void;
  colors: any; isDark: boolean;
}) {
  const s = filtersPanelStyles(colors, isDark);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={s.card}>
          <View style={s.header}>
            <Text style={s.title}>Filters</Text>
            <CloseButton onPress={onClose} />
          </View>

          <ScrollView style={s.body} contentContainerStyle={{ paddingBottom: 4 }}>
            <Text style={s.sectionLabel}>Status</Text>
            <View style={s.pillWrap}>
              {STATUS_FILTER_OPTIONS.map(opt => (
                <TouchableOpacity
                  key={opt}
                  style={[s.pill, statusFilter === opt && s.pillActive]}
                  onPress={() => setStatusFilter(opt)}
                  activeOpacity={0.8}
                >
                  <Text style={[s.pillText, statusFilter === opt && s.pillTextActive]}>{opt}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.sectionLabel}>Type</Text>
            <View style={s.pillWrap}>
              {TYPE_FILTER_OPTIONS.map(opt => (
                <TouchableOpacity
                  key={opt}
                  style={[s.pill, typeFilter === opt && s.pillActive]}
                  onPress={() => setTypeFilter(opt)}
                  activeOpacity={0.8}
                >
                  <Text style={[s.pillText, typeFilter === opt && s.pillTextActive]}>{opt}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.sectionLabel}>Corporate</Text>
            <TextInput
              style={s.input}
              placeholder="Corporate name"
              placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
              value={corporateFilter}
              onChangeText={setCorporateFilter}
            />

            <Text style={s.sectionLabel}>Company</Text>
            <TextInput
              style={s.input}
              placeholder="Company name"
              placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
              value={companyFilter}
              onChangeText={setCompanyFilter}
            />

            <Text style={s.sectionLabel}>Date</Text>
            <TextInput
              style={s.input}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
              value={dateFilter}
              onChangeText={setDateFilter}
            />
          </ScrollView>

          <View style={s.actions}>
            <TouchableOpacity style={s.resetBtn} onPress={onReset} activeOpacity={0.85}>
              <Text style={s.resetBtnText}>Reset</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.applyBtn} onPress={onApply} activeOpacity={0.85}>
              <Text style={s.applyBtnText}>Apply Filters</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function filtersPanelStyles(colors: any, isDark: boolean) {
  const TEXT = colors.text ?? (isDark ? "#F1F5F9" : "#111827");
  const SURFACE = isDark ? "#111827" : "#FFFFFF";
  const PRIMARY = colors.primary ?? "#1E3A8A";
  const BORDER = isDark ? "#1E293B" : "#D1D5DB";
  return StyleSheet.create({
    overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center", padding: 20 },
    card: {
      width: "100%", maxWidth: 460, maxHeight: "84%", backgroundColor: SURFACE, borderRadius: 12,
      shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.18, shadowRadius: 24, elevation: 24,
    },
    header: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 18, paddingVertical: 16,
      borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    title: { fontSize: 17, fontWeight: "800", color: TEXT },
    body: { paddingHorizontal: 18, paddingTop: 6 },
    sectionLabel: { fontSize: 12, fontWeight: "800", color: PRIMARY, marginTop: 16, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.3 },
    pillWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    pill: {
      borderWidth: 1, borderColor: BORDER, borderRadius: 20,
      paddingHorizontal: 14, paddingVertical: 8,
      backgroundColor: isDark ? "#1E293B" : "#F9FAFB",
    },
    pillActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
    pillText: { fontSize: 12, color: isDark ? "#94A3B8" : "#374151", fontWeight: "600" },
    pillTextActive: { color: "#fff", fontWeight: "700" },
    input: {
      borderWidth: 1, borderColor: BORDER, borderRadius: 8,
      paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, color: TEXT,
      backgroundColor: isDark ? "#0D1117" : "#FFFFFF",
    },
    actions: {
      flexDirection: "row", gap: 10, padding: 18,
      borderTopWidth: 1, borderTopColor: BORDER,
    },
    resetBtn: {
      flex: 1, borderRadius: 8, paddingVertical: 12, alignItems: "center",
      backgroundColor: isDark ? "#1E293B" : "#E5E7EB",
    },
    resetBtnText: { fontSize: 13, fontWeight: "700", color: isDark ? "#94A3B8" : "#374151" },
    applyBtn: {
      flex: 1.4, borderRadius: 8, paddingVertical: 12, alignItems: "center",
      backgroundColor: PRIMARY,
    },
    applyBtnText: { fontSize: 13, fontWeight: "700", color: "#fff" },
  });
}

// ═══════════════════════════════════════════════════════════════
// GOP Enhancement modal
// ═══════════════════════════════════════════════════════════════
function GopEnhancementModal({
  visible, caseId, onClose, onSubmitted, colors, isDark,
}: {
  visible: boolean; caseId: string | null; onClose: () => void; onSubmitted: () => void;
  colors: any; isDark: boolean;
}) {
  const s = gopEnhStyles(colors, isDark);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible) { setAmount(""); setReason(""); setNotes(""); }
  }, [visible]);

  const handleSubmit = async () => {
    if (!caseId || !amount.trim() || !reason.trim()) return;
    setSubmitting(true);
    try {
      const headers = await authHeaders();
      await fetch(`${API_BASE}/api/v1/InsuranceCase/${caseId}/gop-enhancement`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          additionalAmount: Number(amount),
          reason: reason.trim(),
          notes: notes.trim() || undefined,
        }),
      });
      onSubmitted();
      onClose();
    } catch {
      // best-effort
    } finally {
      setSubmitting(false);
    }
  };

  const canSubmit = amount.trim().length > 0 && reason.trim().length > 0 && !submitting;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={s.card}>
          <View style={s.header}>
            <Text style={s.title}>GOP Enhancement</Text>
            <CloseButton onPress={onClose} />
          </View>

          <View style={s.body}>
            <Text style={s.label}>Requested Additional Amount <Text style={s.required}>*</Text></Text>
            <TextInput
              style={s.input}
              placeholder="Enter additional amount in PKR"
              placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
              value={amount}
              onChangeText={setAmount}
              keyboardType="numeric"
            />

            <Text style={s.label}>Reason <Text style={s.required}>*</Text></Text>
            <TextInput
              style={[s.input, s.textarea]}
              placeholder="Enter reason for GOP enhancement"
              placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
              value={reason}
              onChangeText={(t) => t.length <= 3000 && setReason(t)}
              multiline
              textAlignVertical="top"
            />
            <Text style={s.charCount}>{reason.length}/3000 characters</Text>

            <Text style={s.label}>Additional Notes (Optional)</Text>
            <TextInput
              style={[s.input, s.textarea]}
              placeholder="Enter any additional notes"
              placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
              value={notes}
              onChangeText={setNotes}
              multiline
              textAlignVertical="top"
            />

            <View style={s.actions}>
              <TouchableOpacity style={s.cancelBtn} onPress={onClose} activeOpacity={0.85}>
                <Text style={s.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.submitBtn, !canSubmit && s.submitBtnDisabled]}
                onPress={handleSubmit}
                disabled={!canSubmit}
                activeOpacity={0.85}
              >
                {submitting
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={s.submitBtnText}>Submit GOP Enhancement</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function gopEnhStyles(colors: any, isDark: boolean) {
  const TEXT = colors.text ?? (isDark ? "#F1F5F9" : "#111827");
  const SURFACE = isDark ? "#111827" : "#FFFFFF";
  const PRIMARY = colors.primary ?? "#1E3A8A";
  const BORDER = isDark ? "#1E293B" : "#D1D5DB";
  return StyleSheet.create({
    overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center", padding: 20 },
    card: {
      width: "100%", maxWidth: 460, backgroundColor: SURFACE, borderRadius: 12,
      shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.18, shadowRadius: 24, elevation: 24,
    },
    header: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 20, paddingVertical: 16,
      borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    title: { fontSize: 17, fontWeight: "800", color: TEXT },
    body: { padding: 20 },
    label: { fontSize: 13, fontWeight: "700", color: PRIMARY, marginBottom: 6, marginTop: 12 },
    required: { color: "#DC2626" },
    input: {
      borderWidth: 1, borderColor: BORDER, borderRadius: 8,
      paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, color: TEXT,
      backgroundColor: isDark ? "#0D1117" : "#FFFFFF",
    },
    textarea: { minHeight: 80 },
    charCount: { fontSize: 11, color: isDark ? "#64748B" : "#9CA3AF", textAlign: "right", marginTop: 4 },
    actions: { flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 20 },
    cancelBtn: {
      borderRadius: 6, paddingHorizontal: 18, paddingVertical: 11,
      backgroundColor: isDark ? "#1E293B" : "#E5E7EB",
    },
    cancelBtnText: { fontSize: 13, fontWeight: "700", color: isDark ? "#94A3B8" : "#374151" },
    submitBtn: {
      borderRadius: 6, paddingHorizontal: 18, paddingVertical: 11,
      backgroundColor: PRIMARY, alignItems: "center", justifyContent: "center", minWidth: 170,
    },
    submitBtnDisabled: { opacity: 0.5 },
    submitBtnText: { fontSize: 13, fontWeight: "700", color: "#fff" },
  });
}

// ═══════════════════════════════════════════════════════════════
// Add New Case modal — with working FDH ID search
// ═══════════════════════════════════════════════════════════════
function AddCaseModal({
  visible, onClose, colors, isDark,
}: { visible: boolean; onClose: () => void; colors: any; isDark: boolean }) {
  const s = addCaseStyles(colors, isDark);
  const [caseType, setCaseType] = useState<"Insurance" | "Self">("Insurance");
  const [fdhId, setFdhId] = useState("");
  const [searching, setSearching] = useState(false);
  const [patient, setPatient] = useState<any>(null);
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    if (visible) {
      setCaseType("Insurance");
      setFdhId("");
      setPatient(null);
      setSearchError("");
    }
  }, [visible]);

  useEffect(() => {
    setPatient(null);
    setSearchError("");
  }, [fdhId, caseType]);

  const handleSearch = async () => {
    const id = fdhId.trim();
    if (!id) return;
    setSearching(true);
    setPatient(null);
    setSearchError("");
    try {
      const headers = await authHeaders();
      const endpoint =
        caseType === "Self"
          ? `${API_BASE}/api/v1/Patient/fdh/${id}`
          : `${API_BASE}/api/v1/InsuranceCase/patient/${id}`;
      const res = await fetch(endpoint, { headers });
      const text = await res.text();
      const json = text.trim() ? JSON.parse(text) : null;

      if (!res.ok || !json) {
        setSearchError("No patient found with this FDH ID.");
        return;
      }

      const found = {
        name: pick(json, ["patientName", "PatientName", "name", "Name", "fullName", "FullName"]),
        fdhId: pick(json, ["fdhId", "FdhId", "patientFdhId", "PatientFdhId", "id", "Id"]) ?? id,
        company: pick(json, ["company", "Company", "companyName", "CompanyName"]),
        corporate: pick(json, ["corporate", "Corporate", "corporateName", "CorporateName"]),
        policyNo: pick(json, ["policyNo", "PolicyNo", "policyNumber"]),
      };

      if (!found.name) {
        setSearchError("No patient found with this FDH ID.");
        return;
      }
      setPatient(found);
    } catch {
      setSearchError("Couldn't reach the server. Please try again.");
    } finally {
      setSearching(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={s.card}>
          <View style={s.header}>
            <Text style={s.title}>Add New Case</Text>
          </View>
          <View style={s.divider} />

          <View style={s.body}>
            <Text style={s.sectionLabel}>Case Type</Text>
            <View style={s.radioRow}>
              <TouchableOpacity style={s.radioOption} onPress={() => setCaseType("Insurance")} activeOpacity={0.8}>
                <View style={[s.radioOuter, caseType === "Insurance" && s.radioOuterActive]}>
                  {caseType === "Insurance" && <View style={s.radioInner} />}
                </View>
                <Text style={[s.radioLabel, caseType === "Insurance" && s.radioLabelActive]}>Insurance</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.radioOption} onPress={() => setCaseType("Self")} activeOpacity={0.8}>
                <View style={[s.radioOuter, caseType === "Self" && s.radioOuterActive]}>
                  {caseType === "Self" && <View style={s.radioInner} />}
                </View>
                <Text style={[s.radioLabel, caseType === "Self" && s.radioLabelActive]}>Self</Text>
              </TouchableOpacity>
            </View>

            <Text style={s.sectionLabel}>
              {caseType === "Self" ? "Patient FDH ID" : "FDH ID"} <Text style={s.required}>*</Text>
            </Text>
            <View style={s.searchRow}>
              <TextInput
                style={s.searchInput}
                placeholder="Please enter FDH ID"
                placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                value={fdhId}
                onChangeText={setFdhId}
                onSubmitEditing={handleSearch}
                returnKeyType="search"
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={[s.searchBtn, (!fdhId.trim() || searching) && s.searchBtnDisabled]}
                onPress={handleSearch}
                disabled={!fdhId.trim() || searching}
                activeOpacity={0.85}
              >
                {searching
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={s.searchBtnText}>Search</Text>
                }
              </TouchableOpacity>
            </View>

            {!!searchError && (
              <View style={s.resultErrorBox}>
                <Ionicons name="alert-circle-outline" size={16} color="#DC2626" />
                <Text style={s.resultErrorText}>{searchError}</Text>
              </View>
            )}

            {!!patient && (
              <View style={s.resultCard}>
                <View style={s.resultRow}>
                  <Ionicons name="checkmark-circle" size={16} color="#16A34A" />
                  <Text style={s.resultName}>{patient.name}</Text>
                </View>
                <Text style={s.resultLine}>FDH ID: {patient.fdhId}</Text>
                {!!patient.company && <Text style={s.resultLine}>Company: {patient.company}</Text>}
                {!!patient.corporate && <Text style={s.resultLine}>Corporate: {patient.corporate}</Text>}
                {!!patient.policyNo && <Text style={s.resultLine}>Policy No: {patient.policyNo}</Text>}
              </View>
            )}

            <View style={s.divider2} />

            <View style={s.actions}>
              <TouchableOpacity style={s.cancelBtn} onPress={onClose} activeOpacity={0.85}>
                <Text style={s.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              {!!patient && (
                <TouchableOpacity style={s.continueBtn} onPress={onClose} activeOpacity={0.85}>
                  <Text style={s.continueBtnText}>Continue</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function addCaseStyles(colors: any, isDark: boolean) {
  const TEXT = colors.text ?? (isDark ? "#F1F5F9" : "#111827");
  const SURFACE = isDark ? "#111827" : "#FFFFFF";
  const PRIMARY = colors.primary ?? "#1E3A8A";
  const BORDER = isDark ? "#1E293B" : "#D1D5DB";
  return StyleSheet.create({
    overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center", padding: 20 },
    card: {
      width: "100%", maxWidth: 460, backgroundColor: SURFACE, borderRadius: 12,
      shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.18, shadowRadius: 24, elevation: 24,
    },
    header: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 12 },
    title: { fontSize: 18, fontWeight: "800", color: PRIMARY },
    divider: { height: 1, backgroundColor: BORDER },
    divider2: { height: 1, backgroundColor: BORDER, marginTop: 20 },
    body: { padding: 20 },
    sectionLabel: { fontSize: 13, fontWeight: "800", color: PRIMARY, marginBottom: 10, marginTop: 6 },
    required: { color: "#DC2626" },
    radioRow: { flexDirection: "row", gap: 24, marginBottom: 6 },
    radioOption: { flexDirection: "row", alignItems: "center", gap: 8 },
    radioOuter: {
      width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: BORDER,
      alignItems: "center", justifyContent: "center",
    },
    radioOuterActive: { borderColor: PRIMARY },
    radioInner: { width: 9, height: 9, borderRadius: 4.5, backgroundColor: PRIMARY },
    radioLabel: { fontSize: 13, color: isDark ? "#94A3B8" : "#374151", fontWeight: "600" },
    radioLabelActive: { color: PRIMARY, fontWeight: "700" },
    searchRow: { flexDirection: "row", gap: 10 },
    searchInput: {
      flex: 1, borderWidth: 1, borderColor: BORDER, borderRadius: 6,
      paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, color: TEXT,
      backgroundColor: isDark ? "#0D1117" : "#FFFFFF",
    },
    searchBtn: {
      backgroundColor: PRIMARY, borderRadius: 6, paddingHorizontal: 18,
      alignItems: "center", justifyContent: "center",
    },
    searchBtnDisabled: { opacity: 0.5 },
    searchBtnText: { color: "#fff", fontSize: 13, fontWeight: "700" },
    resultErrorBox: {
      flexDirection: "row", alignItems: "center", gap: 8,
      backgroundColor: isDark ? "#3B0D0D" : "#FEF2F2", borderWidth: 1, borderColor: "#FCA5A5",
      borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, marginTop: 12,
    },
    resultErrorText: { fontSize: 12, color: "#DC2626", flex: 1 },
    resultCard: {
      backgroundColor: isDark ? "#0C2416" : "#F0FDF4", borderWidth: 1, borderColor: "#86EFAC",
      borderRadius: 8, paddingHorizontal: 14, paddingVertical: 12, marginTop: 12, gap: 4,
    },
    resultRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 2 },
    resultName: { fontSize: 13, fontWeight: "800", color: isDark ? "#F1F5F9" : "#111827" },
    resultLine: { fontSize: 12, color: isDark ? "#94A3B8" : "#4B5563" },
    actions: { flexDirection: "row", justifyContent: "flex-end", gap: 10 },
    cancelBtn: {
      borderRadius: 6, paddingHorizontal: 18, paddingVertical: 11,
      backgroundColor: isDark ? "#1E293B" : "#4B5563",
    },
    cancelBtnText: { fontSize: 13, fontWeight: "700", color: "#fff" },
    continueBtn: {
      borderRadius: 6, paddingHorizontal: 18, paddingVertical: 11,
      backgroundColor: PRIMARY,
    },
    continueBtnText: { fontSize: 13, fontWeight: "700", color: "#fff" },
  });
}

export default function PreIntimationStatusScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";
  const s = styles(colors, isDark);

  const [rows, setRows] = useState<GopRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  // ── Filters (client-side — the backend only supports patient search + paging) ──
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [statusFilter, setStatusFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [corporateFilter, setCorporateFilter] = useState("");
  const [companyFilter, setCompanyFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  // ── Add New Case ──
  const [addCaseVisible, setAddCaseVisible] = useState(false);

  // ── GOP Enhancement ──
  const [gopEnhVisible, setGopEnhVisible] = useState(false);

  // Detail modal (single tap)
  const [detailVisible, setDetailVisible] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detail, setDetail] = useState<CaseDetail | null>(null);

  // Case Discussion modal (double tap) — Chat / Documents / Invoice tabs
  const [chatVisible, setChatVisible] = useState(false);
  const [chatCaseId, setChatCaseId] = useState<string | null>(null);
  const [chatTab, setChatTab] = useState<"chat" | "documents" | "invoice">("chat");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const [chatDetailLoading, setChatDetailLoading] = useState(false);
  const [chatDetail, setChatDetail] = useState<CaseDetail | null>(null);
  const [expandedDocSection, setExpandedDocSection] = useState<string>("all");

  const lastTapRef = useRef<{ id: string | null; time: number }>({ id: null, time: 0 });

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (statusFilter !== "All") n++;
    if (typeFilter !== "All") n++;
    if (corporateFilter.trim()) n++;
    if (companyFilter.trim()) n++;
    if (dateFilter.trim()) n++;
    return n;
  }, [statusFilter, typeFilter, corporateFilter, companyFilter, dateFilter]);

  // ── Fetch list from financial-dashboard/gop-table ──────────────────────
  const fetchData = useCallback(async (pageNum: number, searchTerm: string) => {
    try {
      setLoading(true); setError(null);
      const params = new URLSearchParams();
      params.append("page", String(pageNum));
      params.append("pageSize", String(PAGE_SIZE));
      if (searchTerm.trim()) {
        params.append("policyOrFolioSearch", searchTerm.trim());
      }

      const res = await fetch(
        `${API_BASE}/api/v1/financial-dashboard/gop-table?${params.toString()}`,
        { headers: await authHeaders() }
      );
      if (!res.ok) throw new Error(`Failed to load: ${await readErrorBody(res)}`);
      const json = await res.json();

      const rawItems: any[] =
        Array.isArray(json?.items) ? json.items :
        Array.isArray(json?.data) ? json.data :
        Array.isArray(json) ? json : [];

      const mapped: GopRow[] = rawItems.map((r: any) => ({
        caseId: String(r.caseId ?? r.id ?? ""),
        patientName: r.patientName ?? r.patient ?? "—",
        patientFdhId: pick(r, ["patientFdhId", "PatientFdhId", "fdhId", "FdhId", "patientId", "PatientId"]),
        employeeName: r.employeeName ?? r.employee,
        relation: r.relation ?? "Self",
        corporateName: r.corporateName ?? r.corporate,
        companyName: r.companyName ?? r.company,
        type: r.caseType ?? r.type ?? (r.corporateName ? "Insurance" : "Self Payment"),
        gopNumber: r.gopNumber ?? r.gopNo,
        requestedAmount: r.requestedAmount ?? r.requiredAmount ?? 0,
        approvedAmount: r.approvedAmount,
        requestedDate: r.requestedDate ?? r.createdAt ?? r.submittedDate,
        approvedDate: r.approvedDate ?? r.decisionDate,
        status: r.status,
      })).filter((r: GopRow) => r.caseId);

      setRows(mapped);
      setTotal(json?.total ?? json?.totalCount ?? mapped.length);
    } catch (e: any) {
      setError(e?.message ?? "Failed to load pre-intimation status");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(page, search); }, [page, fetchData]);

  // debounce search
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      fetchData(1, search);
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Filters applied client-side against the current page of rows, since the
  // gop-table endpoint only accepts paging + a single patient search term.
  const visibleRows = useMemo(() => {
    return rows.filter((r) => {
      if (statusFilter !== "All" && (r.status ?? "").toLowerCase() !== statusFilter.toLowerCase()) return false;
      if (typeFilter !== "All" && (r.type ?? "").toLowerCase() !== typeFilter.toLowerCase()) return false;
      if (corporateFilter.trim() && !(r.corporateName ?? "").toLowerCase().includes(corporateFilter.trim().toLowerCase())) return false;
      if (companyFilter.trim() && !(r.companyName ?? "").toLowerCase().includes(companyFilter.trim().toLowerCase())) return false;
      if (dateFilter.trim()) {
        const d = formatDateOnly(r.requestedDate);
        if (!d.includes(dateFilter.trim())) return false;
      }
      return true;
    });
  }, [rows, statusFilter, typeFilter, corporateFilter, companyFilter, dateFilter]);

  // ── Shared case-detail loader (used by both the Detail modal and the
  // Invoice/Documents tabs inside Case Discussion) ──
  const loadCaseDetail = useCallback(async (caseId: string): Promise<CaseDetail | null> => {
    try {
      const res = await fetch(
        `${API_BASE}/api/v1/InsuranceCase/cases/${caseId}/gop`,
        { headers: await authHeaders() }
      );
      let gopJson: any = null;
      if (res.ok) gopJson = await res.json();

      const invRes = await fetch(
        `${API_BASE}/api/v1/InsuranceCase/${caseId}/invoice`,
        { headers: await authHeaders() }
      );
      let invJson: any = null;
      if (invRes.ok) invJson = await invRes.json();

      const docsRes = await fetch(
        `${API_BASE}/api/v1/InsuranceCase/${caseId}/documents`,
        { headers: await authHeaders() }
      );
      let docsJson: any = null;
      if (docsRes.ok) docsJson = await docsRes.json();

      const merged: CaseDetail = {
        caseId,
        caseType: gopJson?.caseType ?? invJson?.caseType,
        status: gopJson?.status ?? invJson?.caseStatus ?? invJson?.status,
        gopId: gopJson?.gopId ?? gopJson?.gopNumber,
        gopType: gopJson?.gopType,
        requestedAmount: gopJson?.requestedAmount ?? invJson?.requestedAmount,
        approvedAmount: gopJson?.approvedAmount,
        utilizedAmount: gopJson?.utilizedAmount,
        stageReason: gopJson?.stageReason ?? gopJson?.reason,
        invoiceId: invJson?.invoiceId ?? invJson?.id,
        patientName: invJson?.patientName ?? invJson?.patient,
        invoiceStatus: invJson?.status,
        invoiceType: invJson?.invoiceType ?? invJson?.type,
        createdAt: invJson?.createdAt ?? invJson?.submittedDate,
        fhirInvoiceId: invJson?.fhirInvoiceId,
        netTotal: invJson?.netTotal ?? invJson?.total,
        insuranceReceivable: invJson?.insuranceReceivable,
        patientReceivable: invJson?.patientReceivable,
        settlementId: invJson?.settlementId,
        settlementType: invJson?.settlementType,
        settlementStatus: invJson?.settlementStatus,
        corporateApprovedAmount: invJson?.corporateApprovedAmount,
        items: (invJson?.items ?? invJson?.invoiceItems ?? []).map((it: any) => ({
          serviceName: it.serviceName ?? it.name,
          code: it.serviceCode ?? it.code,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          totalPrice: it.totalPrice ?? it.totalAmount,
          coverage: it.coverageType ?? it.coverage,
          insuranceShare: it.allocatedInsuranceAmount ?? it.insuranceShare,
          patientShare: it.allocatedCashAmount ?? it.patientShare,
          notes: it.notes,
          corporateApprovedAmount: it.corporateApprovedAmount,
        })),
        documents: (Array.isArray(docsJson) ? docsJson : docsJson?.items ?? []).map((d: any) => ({
          name: d.documentType ?? d.name,
          description: d.notes ?? d.description,
          uploadedAt: d.uploadedAt ?? d.createdAt,
          status: d.isCompleted ? "Completed" : (d.status ?? "Pending"),
        })),
      };
      return merged;
    } catch {
      return null;
    }
  }, []);

  // ── Detail (single tap) ─────────────────────────────────────────────────
  const openDetail = useCallback(async (caseId: string) => {
    setDetailVisible(true);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    const merged = await loadCaseDetail(caseId);
    if (merged) setDetail(merged);
    else setDetailError("Failed to load case details");
    setDetailLoading(false);
  }, [loadCaseDetail]);

  // ── Chat / Case Discussion (double tap) ─────────────────────────────────
  const loadChat = useCallback(async (caseId: string) => {
    setChatLoading(true);
    setChatError(null);
    try {
      const res = await fetch(
        `${API_BASE}/api/v1/InsuranceCase/${caseId}/chat`,
        { headers: await authHeaders() }
      );
      if (!res.ok) throw new Error(`Failed to load chat: ${await readErrorBody(res)}`);
      const json = await res.json();
      const rawMsgs: any[] =
        Array.isArray(json?.messages) ? json.messages :
        Array.isArray(json) ? json : [];
      const mapped: ChatMessage[] = rawMsgs.map((m: any, idx: number) => ({
        id: String(m.id ?? m.messageId ?? idx),
        message: m.message ?? m.text ?? "",
        timestamp: m.createdAt ?? m.timestamp ?? m.submittedDate,
      }));
      setChatMessages(mapped);
    } catch (e: any) {
      setChatError(e?.message ?? "Failed to load chat");
    } finally {
      setChatLoading(false);
    }
  }, []);

  const openChat = useCallback(async (caseId: string) => {
    setChatCaseId(caseId);
    setChatVisible(true);
    setChatTab("chat");
    setChatMessages([]);
    setExpandedDocSection("all");
    loadChat(caseId);

    setChatDetailLoading(true);
    setChatDetail(null);
    const merged = await loadCaseDetail(caseId);
    setChatDetail(merged);
    setChatDetailLoading(false);
  }, [loadChat, loadCaseDetail]);

  const sendChatMessage = useCallback(async () => {
    if (!chatCaseId || !chatInput.trim()) return;
    setChatSending(true);
    try {
      const res = await fetch(
        `${API_BASE}/api/v1/InsuranceCase/${chatCaseId}/chat/messages`,
        {
          method: "POST",
          headers: await authHeaders(),
          body: JSON.stringify({ message: chatInput.trim(), isMsgHiddenForPatient: false }),
        }
      );
      if (!res.ok) throw new Error(await readErrorBody(res));
      setChatInput("");
      loadChat(chatCaseId);
    } catch (e: any) {
      setChatError(e?.message ?? "Failed to send message");
    } finally {
      setChatSending(false);
    }
  }, [chatCaseId, chatInput, loadChat]);

  // ── Tap handling: single tap -> detail, double tap -> case discussion ──
  const handleCardPress = useCallback((caseId: string) => {
    const now = Date.now();
    const last = lastTapRef.current;
    if (last.id === caseId && now - last.time < DOUBLE_TAP_DELAY) {
      lastTapRef.current = { id: null, time: 0 };
      openChat(caseId);
    } else {
      lastTapRef.current = { id: caseId, time: now };
      setTimeout(() => {
        if (lastTapRef.current.id === caseId && Date.now() - lastTapRef.current.time >= DOUBLE_TAP_DELAY - 10) {
          openDetail(caseId);
        }
      }, DOUBLE_TAP_DELAY);
    }
  }, [openDetail, openChat]);

  // ── Card renderer ───────────────────────────────────────────────────────
  const renderCard = ({ item }: { item: GopRow }) => {
    const sc = statusColor(item.status);
    return (
      <TouchableOpacity
        activeOpacity={0.8}
        style={s.card}
        onPress={() => handleCardPress(item.caseId)}
      >
        <View style={s.cardTopRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.cardPatient} numberOfLines={1}>{item.patientName}</Text>
            {/* FDH ID directly below the patient name */}
            {!!item.patientFdhId && (
              <Text style={s.cardFdhId} numberOfLines={1}>{item.patientFdhId}</Text>
            )}
            {!!item.employeeName && (
              <Text style={s.cardSub} numberOfLines={1}>Employee: {item.employeeName}</Text>
            )}
          </View>
          {!!item.status && (
            <View style={[s.statusPill, { backgroundColor: sc.bg }]}>
              <Text style={[s.statusPillTxt, { color: sc.fg }]}>{item.status}</Text>
            </View>
          )}
        </View>

        <View style={s.cardDivider} />
        <View style={s.cardGrid}>

        {(!!item.corporateName || !!item.companyName) && (
          <View style={s.cardGrid}>
            <View style={s.gridItemWide}>
              <Text style={s.gridLabel}>CORPORATE</Text>
              <Text style={s.gridValue} numberOfLines={1}>{item.corporateName ?? "—"}</Text>
            </View>
            <View style={s.gridItemWide}>
              <Text style={s.gridLabel}>COMPANY</Text>
              <Text style={s.gridValue} numberOfLines={1}>{item.companyName ?? "—"}</Text>
            </View>
          </View>
        )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safeArea}>

        {/* Header */}
        <View style={s.header}>
          <TouchableOpacity style={s.backBox} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={18} color={colors.primary} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>Pre-intimation Status</Text>
            <Text style={s.headerSub}>An overview of generated invoices and their statuses</Text>
          </View>
        </View>

        {/* Toolbar — search + filter icon (opens filters panel) + add icon */}
        <View style={s.toolbarRow}>
          <View style={s.searchWrap}>
            <Ionicons name="search-outline" size={15} color={isDark ? "#64748B" : "#9CA3AF"} />
            <TextInput
              style={s.searchInput}
              placeholder="Search by Patient…"
              placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch("")}>
                <Ionicons name="close-circle" size={15} color={isDark ? "#64748B" : "#9CA3AF"} />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity style={s.filterIconBtn} onPress={() => setFiltersVisible(true)} activeOpacity={0.8}>
            <Ionicons name="options-outline" size={18} color={colors.primary ?? "#2563EB"} />
            {activeFilterCount > 0 && (
              <View style={s.filterBadge}>
                <Text style={s.filterBadgeText}>{activeFilterCount}</Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={s.addIconBtn} onPress={() => setAddCaseVisible(true)} activeOpacity={0.85}>
            <Ionicons name="add" size={20} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Cards */}
        {loading ? (
          <View style={s.centerState}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={s.centerText}>Loading…</Text>
          </View>
        ) : error ? (
          <View style={s.centerState}>
            <Ionicons name="cloud-offline-outline" size={40} color="#EF4444" />
            <Text style={[s.centerText, { color: "#EF4444" }]}>{error}</Text>
            <TouchableOpacity style={[s.retryBtn, { backgroundColor: colors.primary }]} onPress={() => fetchData(page, search)}>
              <Text style={s.retryTxt}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <FlatList
              data={visibleRows}
              keyExtractor={(r) => r.caseId}
              renderItem={renderCard}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ padding: 12, paddingBottom: 24 }}
              ListEmptyComponent={
                <View style={s.centerState}>
                  <Ionicons name="document-text-outline" size={40} color={isDark ? "#334155" : "#CBD5E1"} />
                  <Text style={s.centerText}>No records found</Text>
                </View>
              }
            />

            {/* Pagination */}
            <View style={s.paginationRow}>
              <Text style={s.paginationInfo}>
                {rows.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
              </Text>
              <View style={s.pageBtns}>
                <TouchableOpacity
                  style={[s.pageBtn, page === 1 && s.pageBtnDisabled]}
                  disabled={page === 1}
                  onPress={() => setPage(1)}
                >
                  <Ionicons name="play-back" size={13} color={colors.text ?? "#111827"} style={{ transform: [{ scaleX: -1 }] }} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.pageBtn, page === 1 && s.pageBtnDisabled]}
                  disabled={page === 1}
                  onPress={() => setPage(p => Math.max(1, p - 1))}
                >
                  <Ionicons name="chevron-back" size={15} color={colors.text ?? "#111827"} />
                </TouchableOpacity>
                <View style={[s.pageBtn, s.pageBtnActive]}>
                  <Text style={s.pageBtnActiveTxt}>{page}</Text>
                </View>
                <TouchableOpacity
                  style={[s.pageBtn, page === totalPages && s.pageBtnDisabled]}
                  disabled={page === totalPages}
                  onPress={() => setPage(p => Math.min(totalPages, p + 1))}
                >
                  <Ionicons name="chevron-forward" size={15} color={colors.text ?? "#111827"} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.pageBtn, page === totalPages && s.pageBtnDisabled]}
                  disabled={page === totalPages}
                  onPress={() => setPage(totalPages)}
                >
                  <Ionicons name="play-forward" size={13} color={colors.text ?? "#111827"} />
                </TouchableOpacity>
              </View>
            </View>
          </>
        )}

        {/* ── Detail Modal (single tap) ──────────────────────────────── */}
        <Modal
          visible={detailVisible}
          animationType="slide"
          transparent
          onRequestClose={() => setDetailVisible(false)}
        >
          <View style={s.modalBackdrop}>
            <View style={s.detailModalBox}>
              <View style={s.modalHeader}>
                <Text style={s.modalTitle}>Pre-intimation Status</Text>
                <CloseButton onPress={() => setDetailVisible(false)} />
              </View>

              {detailLoading ? (
                <View style={s.centerState}>
                  <ActivityIndicator size="large" color={colors.primary} />
                </View>
              ) : detailError ? (
                <View style={s.centerState}>
                  <Ionicons name="alert-circle-outline" size={32} color="#EF4444" />
                  <Text style={[s.centerText, { color: "#EF4444" }]}>{detailError}</Text>
                </View>
              ) : detail ? (
                <ScrollView style={{ maxHeight: "100%" }} showsVerticalScrollIndicator={false}>
                  {/* Case Summary */}
                  <Text style={s.sectionTitle}>Case Summary</Text>
                  <View style={s.detailBlock}>
                    <DetailRow label="Case ID" value={detail.caseId} mono s={s} />
                    <DetailRow label="Case Type" value={detail.caseType} s={s} />
                    <DetailRow label="Status" value={detail.status} badge s={s} />
                    <DetailRow label="GOP ID" value={detail.gopId ?? "N/A"} s={s} />
                    <DetailRow label="GOP Type" value={detail.gopType ?? "N/A"} s={s} />
                    <DetailRow label="Requested Amount" value={`PKR ${formatAmount(detail.requestedAmount)}`} s={s} />
                    <DetailRow label="Approved Amount" value={`PKR ${formatAmount(detail.approvedAmount)}`} s={s} />
                    <DetailRow label="Utilized Amount" value={`PKR ${formatAmount(detail.utilizedAmount)}`} s={s} />
                    {!!detail.stageReason && <DetailRow label="Stage Reason" value={detail.stageReason} s={s} />}
                  </View>

                  {/* Invoice Summary */}
                  <Text style={s.sectionTitle}>Invoice Summary</Text>
                  <View style={s.detailBlock}>
                    <DetailRow label="Invoice ID" value={detail.invoiceId} mono s={s} />
                    <DetailRow label="Patient" value={detail.patientName} s={s} />
                    <DetailRow label="Status" value={detail.invoiceStatus} badge s={s} />
                    <DetailRow label="Type" value={detail.invoiceType} s={s} />
                    <DetailRow label="Created" value={formatDateOnly(detail.createdAt)} s={s} />
                    <DetailRow label="FHIR Invoice ID" value={detail.fhirInvoiceId} s={s} />
                  </View>

                  {/* Financial Summary */}
                  <View style={s.highlightBlock}>
                    <Text style={s.sectionTitleInline}>Financial Summary</Text>
                    <DetailRow label="Net Total" value={`PKR ${formatAmount(detail.netTotal)}`} s={s} />
                    <DetailRow label="Insurance Receivable" value={`PKR ${formatAmount(detail.insuranceReceivable)}`} s={s} />
                    <DetailRow label="Patient Receivable" value={`PKR ${formatAmount(detail.patientReceivable)}`} s={s} />
                  </View>

                  {/* Settlement Summary */}
                  {(detail.settlementId || detail.settlementType) && (
                    <View style={[s.highlightBlock, { backgroundColor: isDark ? "#0F2540" : "#EFF6FF" }]}>
                      <Text style={s.sectionTitleInline}>Settlement Summary</Text>
                      <DetailRow label="Settlement ID" value={detail.settlementId} mono s={s} />
                      <DetailRow label="Settlement Type" value={detail.settlementType} s={s} />
                      <DetailRow label="Status" value={detail.settlementStatus} badge s={s} />
                      <DetailRow label="Corporate Approved Amount" value={`PKR ${formatAmount(detail.corporateApprovedAmount)}`} s={s} />
                    </View>
                  )}

                  {/* Invoice Items */}
                  {!!detail.items?.length && (
                    <>
                      <Text style={s.sectionTitle}>Invoice Items</Text>
                      {detail.items.map((it, idx) => (
                        <View key={idx} style={s.detailBlock}>
                          <DetailRow label="Service" value={it.serviceName} s={s} />
                          <DetailRow label="Code" value={it.code} s={s} />
                          <DetailRow label="Quantity" value={String(it.quantity ?? "—")} s={s} />
                          <DetailRow label="Unit Price" value={`PKR ${formatAmount(it.unitPrice)}`} s={s} />
                          <DetailRow label="Total Price" value={`PKR ${formatAmount(it.totalPrice)}`} s={s} />
                          <DetailRow label="Coverage" value={it.coverage} s={s} />
                          <DetailRow label="Insurance Share" value={`PKR ${formatAmount(it.insuranceShare)}`} s={s} />
                          <DetailRow label="Patient Share" value={`PKR ${formatAmount(it.patientShare)}`} s={s} />
                          {!!it.notes && <DetailRow label="Notes" value={it.notes} s={s} />}
                          <DetailRow label="Corporate Approved Amount" value={`PKR ${formatAmount(it.corporateApprovedAmount)}`} s={s} />
                        </View>
                      ))}
                    </>
                  )}

                  {/* Case Documents */}
                  {!!detail.documents?.length && (
                    <>
                      <Text style={s.sectionTitle}>Case Documents</Text>
                      {detail.documents.map((d, idx) => (
                        <View key={idx} style={s.docRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={s.docName}>{d.name ?? "Document"}</Text>
                            {!!d.description && <Text style={s.docDesc}>{d.description}</Text>}
                            <Text style={s.docDesc}>Uploaded: {formatDateOnly(d.uploadedAt)}</Text>
                          </View>
                          <View style={[s.statusPill, { backgroundColor: "#DCFCE7" }]}>
                            <Text style={[s.statusPillTxt, { color: "#15803D" }]}>{d.status ?? "Completed"}</Text>
                          </View>
                        </View>
                      ))}
                    </>
                  )}

                  <TouchableOpacity
                    style={[s.openChatBtn, { backgroundColor: colors.primary }]}
                    onPress={() => {
                      setDetailVisible(false);
                      if (detail?.caseId) openChat(detail.caseId);
                    }}
                  >
                    <Ionicons name="chatbubble-ellipses-outline" size={16} color="#fff" />
                    <Text style={s.openChatTxt}>Open Panel Chat</Text>
                  </TouchableOpacity>
                  <View style={{ height: 16 }} />
                </ScrollView>
              ) : null}
            </View>
          </View>
        </Modal>

        {/* ── Case Discussion Modal (double tap) — Chat / Documents / Invoice ── */}
        <Modal
          visible={chatVisible}
          animationType="slide"
          transparent
          onRequestClose={() => setChatVisible(false)}
        >
          <KeyboardAvoidingView
            style={s.modalBackdrop}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <View style={s.chatModalBox}>
              <View style={s.chatHeader}>
                <Text style={s.chatHeaderTitle}>Case Discussion</Text>
                <View style={{ flexDirection: "row", alignItems: "center" }}>
                  <TouchableOpacity style={s.gopEnhBtn} onPress={() => setGopEnhVisible(true)} activeOpacity={0.85}>
                    <Text style={s.gopEnhBtnText}>GOP Enhancement</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setChatVisible(false)} style={{ marginLeft: 10 }}>
                    <Ionicons name="close" size={22} color="#fff" />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={s.chatTabBar}>
                {(["chat", "documents", "invoice"] as const).map(t => (
                  <TouchableOpacity key={t} style={s.chatTabBtn} onPress={() => setChatTab(t)}>
                    <Ionicons
                      name={t === "chat" ? "chatbubble-outline" : t === "documents" ? "attach-outline" : "document-text-outline"}
                      size={14}
                      color={chatTab === t ? (colors.primary ?? "#2563EB") : (isDark ? "#64748B" : "#9CA3AF")}
                    />
                    <Text style={[s.chatTabText, chatTab === t && s.chatTabTextActive]}>
                      {t === "chat" ? "Chat" : t === "documents" ? "Documents" : "Invoice"}
                    </Text>
                    {chatTab === t && <View style={s.chatTabUnderline} />}
                  </TouchableOpacity>
                ))}
              </View>

              {chatTab === "chat" && (
                <>
                  {chatLoading ? (
                    <View style={s.centerState}>
                      <ActivityIndicator size="large" color={colors.primary} />
                    </View>
                  ) : chatError ? (
                    <View style={s.centerState}>
                      <Ionicons name="alert-circle-outline" size={32} color="#EF4444" />
                      <Text style={[s.centerText, { color: "#EF4444" }]}>{chatError}</Text>
                    </View>
                  ) : (
                    <ScrollView style={s.chatBody} contentContainerStyle={{ padding: 12 }}>
                      {chatMessages.length === 0 ? (
                        <Text style={s.centerText}>No messages yet.</Text>
                      ) : (
                        chatMessages.map((m) => (
                          <View key={m.id} style={s.chatBubble}>
                            <Text style={s.chatBubbleTxt}>{m.message}</Text>
                            <Text style={s.chatBubbleTime}>{formatDateTime(m.timestamp)}</Text>
                          </View>
                        ))
                      )}
                    </ScrollView>
                  )}

                  <View style={s.chatInputRow}>
                    <TextInput
                      style={s.chatInput}
                      placeholder="Type your message..."
                      placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                      value={chatInput}
                      onChangeText={setChatInput}
                      multiline
                    />
                    <TouchableOpacity
                      style={[s.chatSendBtn, { backgroundColor: colors.primary }]}
                      onPress={sendChatMessage}
                      disabled={chatSending || !chatInput.trim()}
                    >
                      {chatSending ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Ionicons name="send" size={16} color="#fff" />
                      )}
                    </TouchableOpacity>
                  </View>
                </>
              )}

              {chatTab === "documents" && (
                <ScrollView style={s.chatBody} contentContainerStyle={{ padding: 12, paddingBottom: 20 }}>
                  {chatDetailLoading ? (
                    <View style={s.centerState}>
                      <ActivityIndicator size="large" color={colors.primary} />
                    </View>
                  ) : (
                    <>
                      <View style={s.docHintBox}>
                        <Ionicons name="information-circle" size={16} color={colors.primary ?? "#2563EB"} />
                        <Text style={s.docHintText}>Click on a section below to expand and view its documents.</Text>
                      </View>

                      <TouchableOpacity
                        style={s.docSectionHeaderPrimary}
                        activeOpacity={0.85}
                        onPress={() => setExpandedDocSection(expandedDocSection === "all" ? "" : "all")}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={s.docSectionTitlePrimary}>All Case Documents</Text>
                          <Text style={s.docSectionSubtitlePrimary}>Upload documents via chat to see them here</Text>
                        </View>
                        <Ionicons name={expandedDocSection === "all" ? "chevron-up" : "chevron-down"} size={16} color="#fff" />
                      </TouchableOpacity>

                      {expandedDocSection === "all" && (
                        <View style={s.docListBox}>
                          {!chatDetail?.documents?.length ? (
                            <Text style={s.emptyText}>No documents attached.</Text>
                          ) : (
                            chatDetail.documents.map((d, idx) => (
                              <View key={idx} style={s.docRowChat}>
                                <View style={s.docIconBox}>
                                  <Ionicons name="document-text-outline" size={16} color={colors.primary ?? "#2563EB"} />
                                </View>
                                <View style={{ flex: 1 }}>
                                  <Text style={s.docTitleChat} numberOfLines={1}>{d.name ?? `Document ${idx + 1}`}</Text>
                                  <Text style={s.docMetaChat}>
                                    Status: ✓ {d.status ?? "Completed"} · {formatDateTime(d.uploadedAt)}
                                  </Text>
                                  {!!d.description && <Text style={s.docNotesChat}>Notes: {d.description}</Text>}
                                </View>
                                <TouchableOpacity style={s.docDownloadBtn}>
                                  <Ionicons name="download-outline" size={15} color="#fff" />
                                </TouchableOpacity>
                              </View>
                            ))
                          )}
                        </View>
                      )}
                    </>
                  )}
                </ScrollView>
              )}

              {chatTab === "invoice" && (
                <ScrollView style={s.chatBody} contentContainerStyle={{ padding: 12, paddingBottom: 20 }}>
                  {chatDetailLoading ? (
                    <View style={s.centerState}>
                      <ActivityIndicator size="large" color={colors.primary} />
                    </View>
                  ) : !chatDetail ? (
                    <Text style={s.emptyText}>No invoice found for this case.</Text>
                  ) : (
                    <>
                      <View style={s.invHeaderRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={s.invHeaderLine}><Text style={s.invHeaderLabel}>Invoice: </Text>{chatDetail.invoiceId ? `${String(chatDetail.invoiceId).slice(0, 8)}…` : "—"}</Text>
                          <Text style={s.invHeaderLine}><Text style={s.invHeaderLabel}>Status: </Text>{chatDetail.invoiceStatus ?? "—"}</Text>
                        </View>
                        <View style={{ flex: 1, alignItems: "flex-end" }}>
                          <Text style={s.invHeaderLine}><Text style={s.invHeaderLabel}>Type: </Text>{chatDetail.invoiceType ?? "—"}</Text>
                          <Text style={s.invHeaderLine}><Text style={s.invHeaderLabel}>Patient: </Text>{chatDetail.patientName ?? "—"}</Text>
                        </View>
                      </View>

                      <View style={s.invTable}>
                        <View style={s.invTableHeaderRow}>
                          <Text style={[s.invTh, { flex: 2 }]}>Service</Text>
                          <Text style={[s.invTh, s.invColCenter, { flex: 0.6 }]}>Qty</Text>
                          <Text style={[s.invTh, s.invColRight, { flex: 0.9 }]}>Unit Price</Text>
                          <Text style={[s.invTh, s.invColRight, { flex: 0.9 }]}>Total</Text>
                          <Text style={[s.invTh, s.invColRight, { flex: 1 }]}>Insurance</Text>
                          <Text style={[s.invTh, s.invColRight, { flex: 0.9 }]}>Patient</Text>
                        </View>
                        {!chatDetail.items?.length ? (
                          <Text style={[s.emptyText, { paddingVertical: 16 }]}>No line items.</Text>
                        ) : (
                          chatDetail.items.map((it, idx) => (
                            <View key={idx} style={s.invTableRow}>
                              <View style={{ flex: 2 }}>
                                <Text style={s.invServiceName}>{it.serviceName ?? "—"}</Text>
                                {!!it.code && <Text style={s.invServiceCode}>{it.code}</Text>}
                              </View>
                              <Text style={[s.invTd, s.invColCenter, { flex: 0.6 }]}>{it.quantity ?? "—"}</Text>
                              <Text style={[s.invTd, s.invColRight, { flex: 0.9 }]}>{formatPKR(it.unitPrice)}</Text>
                              <Text style={[s.invTd, s.invColRight, s.invTdBold, { flex: 0.9 }]}>{formatPKR(it.totalPrice)}</Text>
                              <Text style={[s.invTd, s.invColRight, { flex: 1 }]}>{formatPKR(it.insuranceShare)}</Text>
                              <Text style={[s.invTd, s.invColRight, { flex: 0.9 }]}>{formatPKR(it.patientShare)}</Text>
                            </View>
                          ))
                        )}
                      </View>

                      <View style={s.invTotalsBox}>
                        <View style={s.invTotalsRow}>
                          <Text style={s.invTotalsLabel}>Net Total</Text>
                          <Text style={s.invTotalsValue}>{formatPKR(chatDetail.netTotal)}</Text>
                        </View>
                        <View style={s.invTotalsRow}>
                          <Text style={s.invTotalsLabelBlue}>Patient Receivable</Text>
                          <Text style={s.invTotalsValueBlue}>{formatPKR(chatDetail.patientReceivable)}</Text>
                        </View>
                      </View>
                    </>
                  )}
                </ScrollView>
              )}
            </View>
          </KeyboardAvoidingView>
        </Modal>

        <FiltersPanel
          visible={filtersVisible}
          onClose={() => setFiltersVisible(false)}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          typeFilter={typeFilter}
          setTypeFilter={setTypeFilter}
          corporateFilter={corporateFilter}
          setCorporateFilter={setCorporateFilter}
          companyFilter={companyFilter}
          setCompanyFilter={setCompanyFilter}
          dateFilter={dateFilter}
          setDateFilter={setDateFilter}
          onApply={() => setFiltersVisible(false)}
          onReset={() => {
            setStatusFilter("All");
            setTypeFilter("All");
            setCorporateFilter("");
            setCompanyFilter("");
            setDateFilter("");
          }}
          colors={colors}
          isDark={isDark}
        />

        <AddCaseModal
          visible={addCaseVisible}
          onClose={() => setAddCaseVisible(false)}
          colors={colors}
          isDark={isDark}
        />

        <GopEnhancementModal
          visible={gopEnhVisible}
          caseId={chatCaseId}
          onClose={() => setGopEnhVisible(false)}
          onSubmitted={() => fetchData(page, search)}
          colors={colors}
          isDark={isDark}
        />

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

// ── Small subcomponent for detail rows ─────────────────────────────────────
function DetailRow({
  label,
  value,
  mono,
  badge,
  s,
}: {
  label: string;
  value?: string;
  mono?: boolean;
  badge?: boolean;
  s: any;
}) {
  if (value === undefined || value === null || value === "") return null;
  if (badge) {
    const sc = statusColor(value);
    return (
      <View style={s.detailRow}>
        <Text style={s.detailLabel}>{label}</Text>
        <View style={[s.statusPill, { backgroundColor: sc.bg }]}>
          <Text style={[s.statusPillTxt, { color: sc.fg }]}>{value}</Text>
        </View>
      </View>
    );
  }
  return (
    <View style={s.detailRow}>
      <Text style={s.detailLabel}>{label}</Text>
      <Text style={[s.detailValue, mono && s.detailValueMono]} numberOfLines={2}>{value}</Text>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────
function styles(colors: any, isDark: boolean) {
  const PRIMARY  = colors.primary    ?? "#2563EB";
  const TEXT     = colors.text       ?? (isDark ? "#F1F5F9" : "#111827");
  const MUTED    = colors.textMuted  ?? (isDark ? "#64748B" : "#6B7280");
  const BG       = colors.background ?? (isDark ? "#0D1117" : "#F1F5F9");
  const SURFACE  = isDark ? "#1E293B" : "#FFFFFF";
  const BORDER   = isDark ? "#273449" : "#E5E7EB";
  const INPUT_BG = isDark ? "#0F172A" : "#F8FAFC";

  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: BG },

    // Header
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
    headerSub: { fontSize: 11, color: MUTED, marginTop: 1 },

    // Toolbar — search + filter icon + add icon, matching the reference layout
    toolbarRow: {
      flexDirection: "row", alignItems: "center", gap: 10,
      paddingHorizontal: 12, paddingVertical: 10,
      backgroundColor: SURFACE, borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    searchWrap: {
      flex: 1, flexDirection: "row", alignItems: "center", gap: 8,
      paddingHorizontal: 12, paddingVertical: 9,
      backgroundColor: INPUT_BG, borderRadius: 10, borderWidth: 1, borderColor: BORDER,
    },
    searchInput: { flex: 1, fontSize: 13, color: TEXT, padding: 0 },
    filterIconBtn: {
      width: 40, height: 40, borderRadius: 10,
      borderWidth: 1, borderColor: PRIMARY,
      alignItems: "center", justifyContent: "center",
      backgroundColor: isDark ? "#0C1E3A" : "#EFF6FF",
    },
    filterBadge: {
      position: "absolute", top: -5, right: -5,
      minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 3,
      backgroundColor: "#DC2626", alignItems: "center", justifyContent: "center",
      borderWidth: 1.5, borderColor: SURFACE,
    },
    filterBadgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },
    addIconBtn: {
      width: 40, height: 40, borderRadius: 10,
      alignItems: "center", justifyContent: "center",
      backgroundColor: PRIMARY,
    },

    // Cards
    card: {
      backgroundColor: SURFACE,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: BORDER,
      padding: 14,
      marginBottom: 12,
    },
    cardTopRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
    cardPatient: { fontSize: 14, fontWeight: "700", color: TEXT },
    cardFdhId: { fontSize: 11, color: MUTED, marginTop: 2 },
    cardSub: { fontSize: 11, color: MUTED, marginTop: 2 },
    cardDivider: { height: 1, backgroundColor: BORDER, marginVertical: 10 },
    cardGrid: { flexDirection: "row", flexWrap: "wrap", marginBottom: 8 },
    gridItem: { width: "33%", paddingRight: 6, marginBottom: 6 },
    gridItemWide: { width: "50%", paddingRight: 6, marginBottom: 6 },
    gridLabel: { fontSize: 9, fontWeight: "700", color: MUTED, letterSpacing: 0.3, marginBottom: 2 },
    gridValue: { fontSize: 12, fontWeight: "600", color: TEXT },
    cardAmountsRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" },
    amountValue: { fontSize: 14, fontWeight: "700", color: TEXT },
    approvedTxt: { color: "#10B981" },
    cardDatesRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 10 },
    dateTxt: { fontSize: 10, color: MUTED },
    tapHint: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 10, justifyContent: "center" },
    tapHintTxt: { fontSize: 9, color: isDark ? "#475569" : "#94A3B8" },

    statusPill: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, flexShrink: 0 },
    statusPillTxt: { fontSize: 10, fontWeight: "700" },

    // Pagination
    paginationRow: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 14, paddingVertical: 10,
      backgroundColor: SURFACE, borderTopWidth: 1, borderTopColor: BORDER,
      gap: 8,
    },
    paginationInfo: { fontSize: 11, color: MUTED },
    pageBtns: { flexDirection: "row", alignItems: "center", gap: 6 },
    pageBtn: {
      minWidth: 32, height: 32, borderRadius: 6,
      alignItems: "center", justifyContent: "center",
      paddingHorizontal: 8,
      backgroundColor: INPUT_BG, borderWidth: 1, borderColor: BORDER,
    },
    pageBtnDisabled: { opacity: 0.4 },
    pageBtnActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
    pageBtnActiveTxt: { fontSize: 12, color: "#fff", fontWeight: "700" },

    // Empty / error states
    centerState: { alignItems: "center", justifyContent: "center", gap: 8, padding: 40, minHeight: 160 },
    centerText: { fontSize: 13, color: MUTED, textAlign: "center" },
    emptyText: { fontSize: 13, color: MUTED, textAlign: "center", marginTop: 20 },
    retryBtn: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 8, marginTop: 4 },
    retryTxt: { color: "#fff", fontWeight: "600", fontSize: 13 },

    // Modal shared
    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "flex-end",
    },
    modalHeader: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 16, paddingTop: 16, paddingBottom: 10,
      borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    modalTitle: { fontSize: 16, fontWeight: "700", color: TEXT },

    // Detail modal
    detailModalBox: {
      backgroundColor: SURFACE,
      borderTopLeftRadius: 18,
      borderTopRightRadius: 18,
      maxHeight: "88%",
      paddingHorizontal: 16,
      paddingBottom: 12,
    },
    sectionTitle: { fontSize: 13, fontWeight: "700", color: TEXT, marginTop: 14, marginBottom: 6 },
    sectionTitleInline: { fontSize: 13, fontWeight: "700", color: TEXT, marginBottom: 6 },
    detailBlock: {
      backgroundColor: INPUT_BG,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: BORDER,
      padding: 10,
      marginBottom: 4,
    },
    highlightBlock: {
      backgroundColor: isDark ? "#111827" : "#F8FAFC",
      borderRadius: 10,
      padding: 12,
      marginTop: 14,
    },
    detailRow: {
      flexDirection: "row", justifyContent: "space-between", alignItems: "center",
      paddingVertical: 5,
    },
    detailLabel: { fontSize: 11, color: MUTED, flex: 1 },
    detailValue: { fontSize: 12, fontWeight: "600", color: TEXT, flex: 1, textAlign: "right" },
    detailValueMono: { fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 10 },

    docRow: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      backgroundColor: isDark ? "#0F2540" : "#EFF6FF",
      borderRadius: 10, padding: 10, marginBottom: 8, gap: 8,
    },
    docName: { fontSize: 12, fontWeight: "700", color: TEXT },
    docDesc: { fontSize: 10, color: MUTED, marginTop: 2 },

    openChatBtn: {
      flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
      borderRadius: 10, paddingVertical: 12, marginTop: 16,
    },
    openChatTxt: { color: "#fff", fontWeight: "700", fontSize: 13 },

    // Case Discussion modal (chat/documents/invoice tabs)
    chatModalBox: {
      backgroundColor: SURFACE,
      borderTopLeftRadius: 18,
      borderTopRightRadius: 18,
      height: "86%",
      overflow: "hidden",
    },
    chatHeader: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      backgroundColor: PRIMARY,
      paddingHorizontal: 16, paddingVertical: 14,
    },
    chatHeaderTitle: { color: "#fff", fontSize: 15, fontWeight: "700" },
    gopEnhBtn: {
      backgroundColor: "rgba(255,255,255,0.18)", borderRadius: 6,
      paddingHorizontal: 10, paddingVertical: 6,
    },
    gopEnhBtnText: { color: "#fff", fontSize: 11, fontWeight: "700" },

    chatTabBar: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: BORDER },
    chatTabBtn: {
      flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
      paddingVertical: 12,
    },
    chatTabText: { fontSize: 13, color: isDark ? "#64748B" : "#9CA3AF", fontWeight: "600" },
    chatTabTextActive: { color: PRIMARY, fontWeight: "700" },
    chatTabUnderline: { position: "absolute", bottom: -1, left: 16, right: 16, height: 2, backgroundColor: PRIMARY },

    chatBody: { flex: 1, backgroundColor: isDark ? "#0F172A" : "#F8FAFC" },
    chatBubble: {
      backgroundColor: isDark ? "#1E3A5F" : "#DBEAFE",
      borderRadius: 10,
      padding: 10,
      marginBottom: 10,
      alignSelf: "center",
      maxWidth: "92%",
    },
    chatBubbleTxt: { fontSize: 12, color: TEXT, textAlign: "center" },
    chatBubbleTime: { fontSize: 9, color: MUTED, textAlign: "center", marginTop: 4 },
    chatInputRow: {
      flexDirection: "row", alignItems: "flex-end", gap: 8,
      padding: 10, borderTopWidth: 1, borderTopColor: BORDER, backgroundColor: SURFACE,
    },
    chatInput: {
      flex: 1, minHeight: 38, maxHeight: 90,
      backgroundColor: INPUT_BG, borderRadius: 20,
      paddingHorizontal: 14, paddingVertical: 8,
      fontSize: 13, color: TEXT,
      borderWidth: 1, borderColor: BORDER,
    },
    chatSendBtn: {
      width: 38, height: 38, borderRadius: 19,
      alignItems: "center", justifyContent: "center",
    },

    // Documents tab (inside Case Discussion)
    docHintBox: {
      flexDirection: "row", alignItems: "center", gap: 8,
      backgroundColor: isDark ? "#0C1E3A" : "#EFF6FF", borderRadius: 8,
      paddingHorizontal: 12, paddingVertical: 10, marginBottom: 12,
    },
    docHintText: { fontSize: 12, color: isDark ? "#93C5FD" : "#1D4ED8", flex: 1 },
    docSectionHeaderPrimary: {
      flexDirection: "row", alignItems: "center", backgroundColor: PRIMARY,
      borderRadius: 8, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 8,
    },
    docSectionTitlePrimary: { fontSize: 14, fontWeight: "800", color: "#fff" },
    docSectionSubtitlePrimary: { fontSize: 11, color: "rgba(255,255,255,0.75)", marginTop: 2 },
    docListBox: { borderWidth: 1, borderColor: PRIMARY, borderRadius: 8, padding: 10 },
    docRowChat: {
      flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10,
      borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    docIconBox: {
      width: 34, height: 34, borderRadius: 8, backgroundColor: isDark ? "#0C1E3A" : "#DBEAFE",
      alignItems: "center", justifyContent: "center",
    },
    docTitleChat: { fontSize: 13, fontWeight: "700", color: TEXT },
    docMetaChat: { fontSize: 11, color: MUTED, marginTop: 2 },
    docNotesChat: { fontSize: 11, color: MUTED, marginTop: 2 },
    docDownloadBtn: {
      width: 30, height: 30, borderRadius: 6, backgroundColor: PRIMARY,
      alignItems: "center", justifyContent: "center",
    },

    // Invoice tab (inside Case Discussion)
    invHeaderRow: { flexDirection: "row", marginBottom: 14 },
    invHeaderLine: { fontSize: 12, color: TEXT, marginBottom: 4 },
    invHeaderLabel: { fontWeight: "700" },
    invTable: { borderWidth: 1, borderColor: BORDER, borderRadius: 8, overflow: "hidden", marginBottom: 12, backgroundColor: SURFACE },
    invTableHeaderRow: {
      flexDirection: "row", backgroundColor: isDark ? "#1E293B" : "#F3F4F6",
      paddingHorizontal: 10, paddingVertical: 8,
    },
    invTh: { fontSize: 11, fontWeight: "700", color: PRIMARY },
    invTableRow: {
      flexDirection: "row", paddingHorizontal: 10, paddingVertical: 10,
      borderTopWidth: 1, borderTopColor: BORDER, alignItems: "center",
    },
    invTd: { fontSize: 12, color: TEXT },
    invTdBold: { fontWeight: "700" },
    invColCenter: { textAlign: "center" },
    invColRight: { textAlign: "right" },
    invServiceName: { fontSize: 12, fontWeight: "700", color: PRIMARY },
    invServiceCode: { fontSize: 10, color: MUTED, marginTop: 1 },
    invTotalsBox: {
      backgroundColor: isDark ? "#1E293B" : "#F3F4F6", borderRadius: 8, padding: 14, gap: 8,
    },
    invTotalsRow: { flexDirection: "row", justifyContent: "space-between" },
    invTotalsLabel: { fontSize: 13, fontWeight: "700", color: TEXT },
    invTotalsValue: { fontSize: 14, fontWeight: "800", color: TEXT },
    invTotalsLabelBlue: { fontSize: 13, fontWeight: "700", color: PRIMARY },
    invTotalsValueBlue: { fontSize: 14, fontWeight: "800", color: PRIMARY },
  });
}