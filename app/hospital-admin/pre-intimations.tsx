// app/hospital-admin/pre-intimations.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "react-native-vector-icons/Ionicons";
import { useLang } from "../../context/LangContext";
import type { RootStackParamList } from "../../navigation/types";

const API_BASE = "http://68.178.167.169/fdh";
const DOUBLE_TAP_MS = 280;

const STATUS_OPTIONS = [
  "All",
  "New",
  "Gop Issued",
  "Gop Rejected",
  "Ready For Settlement",
  "Settled",
  "Settlement Rejected",
];
const CASE_OPTIONS = ["All", "OPD", "IPD"];
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

const getToken = async () => {
  try { return await AsyncStorage.getItem("fdh_access_token"); } catch { return null; }
};

const authHeaders = async (): Promise<Record<string, string>> => {
  const token = await getToken();
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

// ── Defensive field picking — the panel endpoints return loosely-typed
// objects, so we try several likely key spellings for each field. ──
const pick = (obj: any, keys: string[]): any => {
  if (!obj) return undefined;
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null) return obj[k];
  }
  return undefined;
};

interface CaseCardData {
  caseId: string;
  patientName: string;
  patientFdhId: string;
  employeeName: string;
  employeeFdhId: string;
  relation: string;
  corporate: string;
  company: string;
  folioNo: string;
  policyNo: string;
  type: string;
  caseType: string;
  status: string;
  gopNo: string;
  requestedAmount: number | null;
  approvedAmount: number | null;
}

const normalizeCase = (raw: any): CaseCardData => {
  const caseId = String(pick(raw, ["caseId", "CaseId", "id", "Id"]) ?? "");
  return {
    caseId,
    patientName: pick(raw, ["patientName", "PatientName", "patient", "Patient"]) ?? "—",
    patientFdhId: pick(raw, ["patientFdhId", "PatientFdhId", "patientId", "PatientId"]) ?? "",
    employeeName: pick(raw, ["employeeName", "EmployeeName", "employee", "Employee"]) ?? "—",
    employeeFdhId: pick(raw, ["employeeFdhId", "EmployeeFdhId", "employeeId", "EmployeeId"]) ?? "",
    relation: pick(raw, ["relation", "Relation", "relationship", "Relationship"]) ?? "Self",
    corporate: pick(raw, ["corporate", "Corporate", "corporateName", "CorporateName"]) ?? "—",
    company: pick(raw, ["company", "Company", "companyName", "CompanyName"]) ?? "—",
    folioNo: pick(raw, ["folioNo", "FolioNo", "folioNumber"]) ?? "—",
    policyNo: pick(raw, ["policyNo", "PolicyNo", "policyNumber"]) ?? "—",
    type: pick(raw, ["type", "Type", "caseKind"]) ?? "Insurance",
    caseType: pick(raw, ["caseType", "CaseType", "case", "Case"]) ?? "—",
    status: pick(raw, ["status", "Status"]) ?? "New",
    gopNo: pick(raw, ["gopNo", "GopNo", "gopNumber", "GopNumber", "gopId", "GopId"]) ?? "",
    requestedAmount: numOrNull(pick(raw, ["requestedAmount", "RequestedAmount"])),
    approvedAmount: numOrNull(pick(raw, ["approvedAmount", "ApprovedAmount"])),
  };
};

const numOrNull = (v: any): number | null => {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
};

const formatAmount = (v: number | null) => {
  if (v === null) return "—";
  return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatPKR = (v: number | null) => {
  if (v === null) return "PKR 0";
  return `PKR ${v.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
};

// ── Badge color mapping ──
const typeBadgeStyle = (type: string) => {
  if (/self/i.test(type)) return { bg: "#DCFCE7", fg: "#16A34A", bd: "#16A34A40" };
  return { bg: "#DBEAFE", fg: "#2563EB", bd: "#2563EB40" };
};
const caseBadgeStyle = (c: string) => {
  if (/ipd/i.test(c)) return { bg: "#F3E8FF", fg: "#7C3AED", bd: "#7C3AED40" };
  return { bg: "#DBEAFE", fg: "#2563EB", bd: "#2563EB40" };
};
const statusBadgeStyle = (status: string) => {
  const s = status.toLowerCase();
  if (s.includes("rejected")) return { bg: "#FEE2E2", fg: "#DC2626", bd: "#DC262640" };
  if (s.includes("ready for settlement")) return { bg: "#DBEAFE", fg: "#2563EB", bd: "#2563EB40" };
  if (s.includes("settled")) return { bg: "#DCFCE7", fg: "#16A34A", bd: "#16A34A40" };
  if (s.includes("issued")) return { bg: "#DCFCE7", fg: "#16A34A", bd: "#16A34A40" };
  if (s.includes("new")) return { bg: "#DBEAFE", fg: "#2563EB", bd: "#2563EB40" };
  return { bg: "#E5E7EB", fg: "#374151", bd: "#37415140" };
};

function Badge({ label, kind }: { label: string; kind: { bg: string; fg: string; bd: string } }) {
  return (
    <View style={[bs.badge, { backgroundColor: kind.bg, borderColor: kind.bd }]}>
      <Text style={[bs.badgeText, { color: kind.fg }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}
const bs = StyleSheet.create({
  badge: {
    borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3,
    alignSelf: "flex-start",
  },
  badgeText: { fontSize: 11, fontWeight: "700" },
});

// ── Reusable dark-red close button (see reference screenshots) ──
function CloseButton({ onPress, dark }: { onPress: () => void; dark?: boolean }) {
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
// E-Health Services modal (single tap)
// ═══════════════════════════════════════════════════════════════
function EHealthServicesModal({
  visible, caseId, onClose, onOpenChat, colors, isDark,
}: {
  visible: boolean;
  caseId: string | null;
  onClose: () => void;
  onOpenChat: (caseId: string) => void;
  colors: any; isDark: boolean;
}) {
  const s = ehsStyles(colors, isDark);
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<any>(null);
  const [hasInvoice, setHasInvoice] = useState(false);

  useEffect(() => {
    if (!visible || !caseId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setDetail(null);
      setHasInvoice(false);
      try {
        const headers = await authHeaders();
        const res = await fetch(`${API_BASE}/api/v1/InsuranceCase/${caseId}`, { headers });
        const text = await res.text();
        const json = text.trim() ? JSON.parse(text) : null;
        if (!cancelled) setDetail(json);
      } catch {
        if (!cancelled) setDetail(null);
      }
      try {
        const headers = await authHeaders();
        const invRes = await fetch(`${API_BASE}/api/v1/InsuranceCase/${caseId}/invoice`, { headers });
        if (!cancelled) setHasInvoice(invRes.ok);
      } catch {
        if (!cancelled) setHasInvoice(false);
      }
      if (!cancelled) setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [visible, caseId]);

  const gopNo = pick(detail, ["gopId", "GopId", "gopNo", "GopNo"]) ?? "N/A";
  const type = pick(detail, ["caseType", "CaseType", "case", "Case"]) ?? "—";
  const status = pick(detail, ["status", "Status"]) ?? "—";
  const amount = numOrNull(pick(detail, ["requestedAmount", "RequestedAmount"]));
  const approved = numOrNull(pick(detail, ["approvedAmount", "ApprovedAmount"]));
  const startDate = pick(detail, ["createdAt", "CreatedAt", "startDate", "StartDate", "submittedDate"]);
  const reason = pick(detail, ["reason", "Reason", "remarks", "Remarks"]) ?? "—";

  const startDateFormatted = (() => {
    if (!startDate) return "—";
    const d = new Date(startDate);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString(undefined, { month: "short", day: "2-digit", year: "numeric" });
  })();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={s.card}>
          <View style={s.header}>
            <Text style={s.title}>E-Health Services</Text>
            <CloseButton onPress={onClose} />
          </View>

          {loading ? (
            <View style={{ paddingVertical: 30, alignItems: "center" }}>
              <ActivityIndicator color={colors.primary ?? "#2563EB"} />
            </View>
          ) : (
            <View style={s.body}>
              <View style={s.gopPill}>
                <Text style={s.gopPillText}>GOP # {gopNo}</Text>
              </View>

              <Row label="Type:" value={String(type)} />
              <Row label="Status:" value={String(status)} valueColor="#16A34A" bold />
              <Row label="Amount:" value={`${formatAmount(amount)} PKR`} valueColor={colors.primary ?? "#2563EB"} bold />
              <Row label="Approved:" value={`${formatAmount(approved)} PKR`} valueColor={colors.primary ?? "#2563EB"} bold />
              <Row label="Start Date:" value={startDateFormatted} />
              <Row label="Reason:" value={String(reason)} last />

              <View style={s.actions}>
                <View style={[s.actionBtn, !hasInvoice && s.actionBtnDisabled]}>
                  <Text style={[s.actionBtnText, !hasInvoice && s.actionBtnTextDisabled]}>
                    Invoice Exists
                  </Text>
                </View>
                <TouchableOpacity
                  style={[s.actionBtn, s.actionBtnPrimary]}
                  activeOpacity={0.85}
                  onPress={() => caseId && onOpenChat(caseId)}
                >
                  <Text style={s.actionBtnPrimaryText}>Open Chat</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

function Row({ label, value, valueColor, bold, last }: {
  label: string; value: string; valueColor?: string; bold?: boolean; last?: boolean;
}) {
  return (
    <View style={[rowStyles.row, last && rowStyles.rowLast]}>
      <Text style={rowStyles.label}>{label}</Text>
      <Text style={[rowStyles.value, valueColor ? { color: valueColor } : null, bold && rowStyles.bold]} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}
const rowStyles = StyleSheet.create({
  row: { flexDirection: "row", paddingVertical: 6 },
  rowLast: { paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: "#E5E7EB", marginBottom: 12 },
  label: { width: 90, fontSize: 13, color: "#6B7280" },
  value: { flex: 1, fontSize: 13, color: "#111827" },
  bold: { fontWeight: "700" },
});

function ehsStyles(colors: any, isDark: boolean) {
  const TEXT = colors.text ?? (isDark ? "#F1F5F9" : "#111827");
  const SURFACE = isDark ? "#111827" : "#FFFFFF";
  const PRIMARY = colors.primary ?? "#2563EB";
  return StyleSheet.create({
    overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center", padding: 20 },
    card: {
      width: "100%", maxWidth: 420, backgroundColor: SURFACE, borderRadius: 12,
      shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.18, shadowRadius: 24, elevation: 24,
    },
    header: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 18, paddingVertical: 16,
      borderBottomWidth: 1, borderBottomColor: isDark ? "#1E293B" : "#E5E7EB",
    },
    title: { fontSize: 17, fontWeight: "800", color: TEXT },
    body: { padding: 18 },
    gopPill: {
      alignSelf: "flex-start", backgroundColor: PRIMARY, borderRadius: 14,
      paddingHorizontal: 12, paddingVertical: 5, marginBottom: 12,
    },
    gopPillText: { color: "#fff", fontSize: 12, fontWeight: "700" },
    actions: { flexDirection: "row", gap: 10 },
    actionBtn: {
      flex: 1, borderRadius: 6, paddingVertical: 12, alignItems: "center",
      backgroundColor: isDark ? "#1E293B" : "#E5E7EB",
    },
    actionBtnDisabled: { opacity: 0.7 },
    actionBtnText: { fontSize: 13, fontWeight: "700", color: isDark ? "#94A3B8" : "#6B7280" },
    actionBtnTextDisabled: { color: isDark ? "#475569" : "#9CA3AF" },
    actionBtnPrimary: { backgroundColor: PRIMARY },
    actionBtnPrimaryText: { fontSize: 13, fontWeight: "700", color: "#fff" },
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
    if (visible) {
      setAmount("");
      setReason("");
      setNotes("");
    }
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
// Case Discussion modal (double tap)
// ═══════════════════════════════════════════════════════════════
type ChatTab = "chat" | "documents" | "invoice";

interface ChatMessage {
  id: string;
  message: string;
  submittedDate?: string;
  isSelf?: boolean;
}

interface InvoiceLine {
  id: string;
  serviceName: string;
  serviceCode: string;
  qty: number;
  unitPrice: number;
  total: number;
  wallet: number;
  cash: number;
}

interface DocSection {
  key: string;
  title: string;
  subtitle: string;
  docs: any[];
  expandable: boolean;
}

function CaseDiscussionModal({
  visible, caseId, onClose, colors, isDark, onOpenGopEnhancement,
}: {
  visible: boolean; caseId: string | null; onClose: () => void; colors: any; isDark: boolean;
  onOpenGopEnhancement: () => void;
}) {
  const s = chatStyles(colors, isDark);
  const [tab, setTab] = useState<ChatTab>("chat");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [invoice, setInvoice] = useState<any>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string>("all");

  const loadChat = useCallback(async () => {
    if (!caseId) return;
    setLoading(true);
    try {
      const headers = await authHeaders();
      const res = await fetch(`${API_BASE}/api/v1/InsuranceCase/${caseId}/chat`, { headers });
      const text = await res.text();
      const json = text.trim() ? JSON.parse(text) : [];
      const list: any[] = Array.isArray(json) ? json : json?.messages ?? json?.data ?? [];
      setMessages(
        list.map((m, idx) => ({
          id: String(pick(m, ["id", "Id", "messageId"]) ?? idx),
          message: pick(m, ["message", "Message"]) ?? "",
          submittedDate: pick(m, ["submittedDate", "SubmittedDate", "createdAt", "CreatedAt"]),
        }))
      );
    } catch {
      setMessages([]);
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  const loadDocuments = useCallback(async () => {
    if (!caseId) return;
    try {
      const headers = await authHeaders();
      const res = await fetch(`${API_BASE}/api/v1/InsuranceCase/${caseId}/documents`, { headers });
      const text = await res.text();
      const json = text.trim() ? JSON.parse(text) : [];
      setDocuments(Array.isArray(json) ? json : json?.data ?? []);
    } catch {
      setDocuments([]);
    }
  }, [caseId]);

  const loadInvoice = useCallback(async () => {
    if (!caseId) return;
    try {
      const headers = await authHeaders();
      const res = await fetch(`${API_BASE}/api/v1/InsuranceCase/${caseId}/invoice`, { headers });
      if (!res.ok) { setInvoice(null); return; }
      const text = await res.text();
      setInvoice(text.trim() ? JSON.parse(text) : null);
    } catch {
      setInvoice(null);
    }
  }, [caseId]);

  useEffect(() => {
    if (!visible || !caseId) return;
    setTab("chat");
    loadChat();
    loadDocuments();
    loadInvoice();
  }, [visible, caseId, loadChat, loadDocuments, loadInvoice]);

  const handleSend = async () => {
    if (!draft.trim() || !caseId) return;
    const text = draft.trim();
    setDraft("");
    setSending(true);
    try {
      const headers = await authHeaders();
      await fetch(`${API_BASE}/api/v1/InsuranceCase/${caseId}/chat/messages`, {
        method: "POST",
        headers,
        body: JSON.stringify({ message: text }),
      });
      await loadChat();
    } catch {
      // best-effort — keep the composer usable even if send failed
    } finally {
      setSending(false);
    }
  };

  const formatTime = (d?: string) => {
    if (!d) return "";
    const date = new Date(d);
    if (isNaN(date.getTime())) return "";
    return date.toLocaleString(undefined, {
      day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit",
    });
  };

  // ── Invoice normalization ──
  const invoiceId = pick(invoice, ["id", "Id", "invoiceId"]);
  const invoiceIdShort = invoiceId ? `${String(invoiceId).slice(0, 8)}…` : "—";
  const invoiceStatus = pick(invoice, ["status", "Status"]) ?? "—";
  const invoiceType = pick(invoice, ["type", "Type", "paymentType", "PaymentType"]) ?? "—";
  const invoicePatient = pick(invoice, ["patientName", "PatientName", "patient", "Patient"]) ?? "—";
  const invoiceLines: InvoiceLine[] = useMemo(() => {
    const rawLines: any[] = pick(invoice, ["lines", "Lines", "items", "Items", "services", "Services"]) ?? [];
    return rawLines.map((l, idx) => ({
      id: String(pick(l, ["id", "Id"]) ?? idx),
      serviceName: pick(l, ["serviceName", "ServiceName", "name", "Name"]) ?? "—",
      serviceCode: pick(l, ["serviceCode", "ServiceCode", "code", "Code"]) ?? "",
      qty: Number(pick(l, ["qty", "Qty", "quantity", "Quantity"]) ?? 1),
      unitPrice: Number(pick(l, ["unitPrice", "UnitPrice"]) ?? 0),
      total: Number(pick(l, ["total", "Total"]) ?? 0),
      wallet: Number(pick(l, ["wallet", "Wallet"]) ?? 0),
      cash: Number(pick(l, ["cash", "Cash"]) ?? 0),
    }));
  }, [invoice]);
  const invoiceTotal = numOrNull(pick(invoice, ["totalAmount", "TotalAmount", "total", "Total"]));
  const invoicePayable = numOrNull(pick(invoice, ["patientPayable", "PatientPayable"]));

  // ── Documents normalization into sections ──
  const docSections: DocSection[] = useMemo(() => {
    const grouped: Record<string, any[]> = {};
    documents.forEach((d) => {
      const section = pick(d, ["section", "Section", "category", "Category"]) ?? "All Case Documents";
      if (!grouped[section]) grouped[section] = [];
      grouped[section].push(d);
    });
    const order = ["All Case Documents", "Pre/Post Documents", "Cover Letter", "GOP Document"];
    return order
      .filter((k) => grouped[k] || k === "All Case Documents")
      .map((k) => ({
        key: k,
        title: k,
        subtitle:
          k === "All Case Documents" ? "Upload documents via chat to see them here" :
          k === "GOP Document" ? "Official GOP documents for this case" :
          (grouped[k]?.[0] ? (pick(grouped[k][0], ["documentType", "DocumentType", "fileName", "FileName"]) ?? "") : ""),
        docs: grouped[k] ?? [],
        expandable: k !== "All Case Documents",
      }));
  }, [documents]);

  const formatDocDate = (d?: string) => {
    if (!d) return "";
    const date = new Date(d);
    if (isNaN(date.getTime())) return "";
    return date.toLocaleString(undefined, { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={s.card}>
          <View style={s.header}>
            <Text style={s.title}>Case Discussion</Text>
            <View style={s.headerActions}>
              <TouchableOpacity style={s.gopEnhBtn} onPress={onOpenGopEnhancement} activeOpacity={0.85}>
                <Text style={s.gopEnhBtnText}>GOP Enhancement</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} style={{ marginLeft: 10 }}>
                <Ionicons name="close" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>

          <View style={s.tabBar}>
            {(["chat", "documents", "invoice"] as ChatTab[]).map(t => (
              <TouchableOpacity key={t} style={s.tabBtn} onPress={() => setTab(t)}>
                <Ionicons
                  name={t === "chat" ? "chatbubble-outline" : t === "documents" ? "attach-outline" : "document-text-outline"}
                  size={14}
                  color={tab === t ? (colors.primary ?? "#2563EB") : (isDark ? "#64748B" : "#9CA3AF")}
                />
                <Text style={[s.tabText, tab === t && s.tabTextActive]}>
                  {t === "chat" ? "Chat" : t === "documents" ? "Documents" : "Invoice"}
                </Text>
                {tab === t && <View style={s.tabUnderline} />}
              </TouchableOpacity>
            ))}
          </View>

          <View style={s.body}>
            {tab === "chat" && (
              <>
                {loading ? (
                  <View style={{ paddingVertical: 30, alignItems: "center" }}>
                    <ActivityIndicator color={colors.primary ?? "#2563EB"} />
                  </View>
                ) : (
                  <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 10 }}>
                    {messages.length === 0 ? (
                      <Text style={s.emptyText}>No messages yet.</Text>
                    ) : (
                      messages.map(m => (
                        <View key={m.id} style={s.bubble}>
                          <Text style={s.bubbleText}>{m.message}</Text>
                          <Text style={s.bubbleTime}>{formatTime(m.submittedDate)}</Text>
                        </View>
                      ))
                    )}
                  </ScrollView>
                )}
                <View style={s.composerRow}>
                  <TextInput
                    style={s.composerInput}
                    placeholder="Type your message..."
                    placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                    value={draft}
                    onChangeText={setDraft}
                    multiline
                  />
                  <TouchableOpacity
                    style={s.sendBtn}
                    onPress={handleSend}
                    disabled={sending || !draft.trim()}
                    activeOpacity={0.85}
                  >
                    {sending
                      ? <ActivityIndicator color="#fff" size="small" />
                      : <Ionicons name="send" size={16} color="#fff" />
                    }
                  </TouchableOpacity>
                </View>
              </>
            )}

            {tab === "documents" && (
              <ScrollView contentContainerStyle={{ paddingVertical: 10, paddingBottom: 20 }}>
                <View style={s.docHintBox}>
                  <Ionicons name="information-circle" size={16} color={colors.primary ?? "#2563EB"} />
                  <Text style={s.docHintText}>Click on a section below to expand and view its documents.</Text>
                </View>

                {docSections.map((section) => {
                  const isOpen = expandedSection === section.key;
                  if (!section.expandable) {
                    return (
                      <TouchableOpacity
                        key={section.key}
                        style={s.docSectionHeaderPrimary}
                        activeOpacity={0.85}
                        onPress={() => setExpandedSection(isOpen ? "" : section.key)}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={s.docSectionTitlePrimary}>{section.title}</Text>
                          <Text style={s.docSectionSubtitlePrimary}>{section.subtitle}</Text>
                        </View>
                        <Ionicons name={isOpen ? "chevron-up" : "chevron-down"} size={16} color="#fff" />
                      </TouchableOpacity>
                    );
                  }
                  return (
                    <TouchableOpacity
                      key={section.key}
                      style={s.docSectionHeader}
                      activeOpacity={0.85}
                      onPress={() => setExpandedSection(isOpen ? "" : section.key)}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={s.docSectionTitle}>{section.title}</Text>
                        {!!section.subtitle && <Text style={s.docSectionSubtitle}>{section.subtitle}</Text>}
                      </View>
                      <Ionicons name={isOpen ? "chevron-down" : "chevron-forward"} size={14} color={isDark ? "#64748B" : "#6B7280"} />
                    </TouchableOpacity>
                  );
                })}

                {expandedSection === "all" && docSections[0] && (
                  <View style={s.docListBox}>
                    {docSections[0].docs.length === 0 ? (
                      <Text style={s.emptyText}>No documents attached.</Text>
                    ) : (
                      docSections[0].docs.map((d, idx) => (
                        <View key={idx} style={s.docRow}>
                          <View style={s.docIconBox}>
                            <Ionicons name="document-text-outline" size={16} color={colors.primary ?? "#2563EB"} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={s.docTitle} numberOfLines={1}>
                              {pick(d, ["documentType", "DocumentType", "fileName", "FileName"]) ?? `Document ${idx + 1}`}
                            </Text>
                            <Text style={s.docMeta}>
                              File ID: {pick(d, ["fileId", "FileId", "id", "Id"]) ?? "—"} · Status: ✓ {pick(d, ["status", "Status"]) ?? "Completed"} · {formatDocDate(pick(d, ["createdAt", "CreatedAt", "uploadedAt"]))}
                            </Text>
                            {!!pick(d, ["notes", "Notes"]) && (
                              <Text style={s.docNotes}>Notes: {pick(d, ["notes", "Notes"])}</Text>
                            )}
                          </View>
                          <TouchableOpacity style={s.docDownloadBtn}>
                            <Ionicons name="download-outline" size={15} color="#fff" />
                          </TouchableOpacity>
                        </View>
                      ))
                    )}
                  </View>
                )}
              </ScrollView>
            )}

            {tab === "invoice" && (
              <ScrollView contentContainerStyle={{ paddingVertical: 10, paddingBottom: 20 }}>
                {!invoice ? (
                  <Text style={s.emptyText}>No invoice found for this case.</Text>
                ) : (
                  <>
                    <View style={s.invHeaderRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={s.invHeaderLine}><Text style={s.invHeaderLabel}>Invoice: </Text>{invoiceIdShort}</Text>
                        <Text style={s.invHeaderLine}><Text style={s.invHeaderLabel}>Status: </Text>{invoiceStatus}</Text>
                      </View>
                      <View style={{ flex: 1, alignItems: "flex-end" }}>
                        <Text style={s.invHeaderLine}><Text style={s.invHeaderLabel}>Type: </Text>{invoiceType}</Text>
                        <Text style={s.invHeaderLine}><Text style={s.invHeaderLabel}>Patient: </Text>{invoicePatient}</Text>
                      </View>
                    </View>

                    <View style={s.invTable}>
                      <View style={s.invTableHeaderRow}>
                        <Text style={[s.invTh, { flex: 2.2 }]}>Service</Text>
                        <Text style={[s.invTh, s.invColCenter, { flex: 0.7 }]}>Qty</Text>
                        <Text style={[s.invTh, s.invColRight, { flex: 1 }]}>Unit Price</Text>
                        <Text style={[s.invTh, s.invColRight, { flex: 1 }]}>Total</Text>
                        <Text style={[s.invTh, s.invColRight, { flex: 0.9 }]}>Wallet</Text>
                        <Text style={[s.invTh, s.invColRight, { flex: 0.9 }]}>Cash</Text>
                      </View>
                      {invoiceLines.length === 0 ? (
                        <Text style={[s.emptyText, { paddingVertical: 16 }]}>No line items.</Text>
                      ) : (
                        invoiceLines.map((l, idx) => (
                          <View key={l.id} style={[s.invTableRow, idx === invoiceLines.length - 1 && s.invTableRowLast]}>
                            <View style={{ flex: 2.2 }}>
                              <Text style={s.invServiceName}>{l.serviceName}</Text>
                              {!!l.serviceCode && <Text style={s.invServiceCode}>{l.serviceCode}</Text>}
                            </View>
                            <Text style={[s.invTd, s.invColCenter, { flex: 0.7 }]}>{l.qty}</Text>
                            <Text style={[s.invTd, s.invColRight, { flex: 1 }]}>PKR {l.unitPrice.toLocaleString()}</Text>
                            <Text style={[s.invTd, s.invColRight, s.invTdBold, { flex: 1 }]}>PKR {l.total.toLocaleString()}</Text>
                            <Text style={[s.invTd, s.invColRight, { flex: 0.9 }]}>PKR {l.wallet.toLocaleString()}</Text>
                            <Text style={[s.invTd, s.invColRight, { flex: 0.9 }]}>PKR {l.cash.toLocaleString()}</Text>
                          </View>
                        ))
                      )}
                    </View>

                    <View style={s.invTotalsBox}>
                      <View style={s.invTotalsRow}>
                        <Text style={s.invTotalsLabel}>Total</Text>
                        <Text style={s.invTotalsValue}>{formatPKR(invoiceTotal)}</Text>
                      </View>
                      <View style={s.invTotalsRow}>
                        <Text style={s.invTotalsLabelBlue}>Patient Payable</Text>
                        <Text style={s.invTotalsValueBlue}>{formatPKR(invoicePayable)}</Text>
                      </View>
                    </View>
                  </>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

function chatStyles(colors: any, isDark: boolean) {
  const TEXT = colors.text ?? (isDark ? "#F1F5F9" : "#111827");
  const SURFACE = isDark ? "#111827" : "#FFFFFF";
  const PRIMARY = colors.primary ?? "#1E3A8A";
  const BORDER = isDark ? "#1E293B" : "#E5E7EB";
  return StyleSheet.create({
    overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center", padding: 20 },
    card: {
      width: "100%", maxWidth: 620, height: "86%", backgroundColor: SURFACE, borderRadius: 12, overflow: "hidden",
      shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.18, shadowRadius: 24, elevation: 24,
    },
    header: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingHorizontal: 18, paddingVertical: 14, backgroundColor: PRIMARY,
    },
    headerActions: { flexDirection: "row", alignItems: "center" },
    gopEnhBtn: {
      backgroundColor: "rgba(255,255,255,0.18)", borderRadius: 6,
      paddingHorizontal: 10, paddingVertical: 6,
    },
    gopEnhBtnText: { color: "#fff", fontSize: 11, fontWeight: "700" },
    title: { fontSize: 16, fontWeight: "800", color: "#fff" },
    tabBar: {
      flexDirection: "row", borderBottomWidth: 1, borderBottomColor: isDark ? "#1E293B" : "#E5E7EB",
    },
    tabBtn: {
      flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
      paddingVertical: 12,
    },
    tabText: { fontSize: 13, color: isDark ? "#64748B" : "#9CA3AF", fontWeight: "600" },
    tabTextActive: { color: PRIMARY, fontWeight: "700" },
    tabUnderline: {
      position: "absolute", bottom: -1, left: 16, right: 16, height: 2, backgroundColor: PRIMARY,
    },
    body: { flex: 1, paddingHorizontal: 14 },
    emptyText: { fontSize: 13, color: isDark ? "#64748B" : "#9CA3AF", textAlign: "center", marginTop: 20 },
    bubble: {
      alignSelf: "flex-start", maxWidth: "88%",
      backgroundColor: isDark ? "#1E293B" : "#EFF6FF",
      borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 10,
    },
    bubbleText: { fontSize: 13, color: TEXT },
    bubbleTime: { fontSize: 10, color: isDark ? "#64748B" : "#6B7280", marginTop: 6 },
    composerRow: {
      flexDirection: "row", alignItems: "flex-end", gap: 8,
      paddingVertical: 10, borderTopWidth: 1, borderTopColor: isDark ? "#1E293B" : "#E5E7EB",
    },
    composerInput: {
      flex: 1, borderWidth: 1, borderColor: isDark ? "#1E293B" : "#D1D5DB",
      borderRadius: 20, paddingHorizontal: 14, paddingVertical: Platform.OS === "android" ? 8 : 10,
      fontSize: 13, color: TEXT, maxHeight: 100,
    },
    sendBtn: {
      width: 38, height: 38, borderRadius: 19, backgroundColor: PRIMARY,
      alignItems: "center", justifyContent: "center",
    },

    // Documents tab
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
    docSectionHeader: {
      flexDirection: "row", alignItems: "center", backgroundColor: isDark ? "#111827" : "#FFFFFF",
      borderWidth: 1, borderColor: BORDER,
      borderRadius: 8, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 8,
    },
    docSectionTitle: { fontSize: 13, fontWeight: "700", color: PRIMARY },
    docSectionSubtitle: { fontSize: 11, color: isDark ? "#64748B" : "#6B7280", marginTop: 2 },
    docListBox: {
      borderWidth: 1, borderColor: PRIMARY, borderRadius: 8, padding: 10, marginBottom: 8, marginTop: -4,
    },
    docRow: {
      flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10,
      borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    docIconBox: {
      width: 34, height: 34, borderRadius: 8, backgroundColor: isDark ? "#0C1E3A" : "#DBEAFE",
      alignItems: "center", justifyContent: "center",
    },
    docTitle: { fontSize: 13, fontWeight: "700", color: TEXT },
    docMeta: { fontSize: 11, color: isDark ? "#64748B" : "#6B7280", marginTop: 2 },
    docNotes: { fontSize: 11, color: isDark ? "#64748B" : "#6B7280", marginTop: 2 },
    docDownloadBtn: {
      width: 30, height: 30, borderRadius: 6, backgroundColor: PRIMARY,
      alignItems: "center", justifyContent: "center",
    },
    docText: { fontSize: 13, color: TEXT, flex: 1 },

    // Invoice tab
    invHeaderRow: { flexDirection: "row", marginBottom: 14 },
    invHeaderLine: { fontSize: 12, color: TEXT, marginBottom: 4 },
    invHeaderLabel: { fontWeight: "700" },
    invTable: { borderWidth: 1, borderColor: BORDER, borderRadius: 8, overflow: "hidden", marginBottom: 12 },
    invTableHeaderRow: {
      flexDirection: "row", backgroundColor: isDark ? "#1E293B" : "#F3F4F6",
      paddingHorizontal: 10, paddingVertical: 8,
    },
    invTh: { fontSize: 11, fontWeight: "700", color: PRIMARY },
    invTableRow: {
      flexDirection: "row", paddingHorizontal: 10, paddingVertical: 10,
      borderTopWidth: 1, borderTopColor: BORDER, alignItems: "center",
    },
    invTableRowLast: {},
    invTd: { fontSize: 12, color: TEXT },
    invTdBold: { fontWeight: "700" },
    invColCenter: { textAlign: "center" },
    invColRight: { textAlign: "right" },
    invServiceName: { fontSize: 12, fontWeight: "700", color: PRIMARY },
    invServiceCode: { fontSize: 10, color: isDark ? "#64748B" : "#9CA3AF", marginTop: 1 },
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

// ═══════════════════════════════════════════════════════════════
// Add New Case modal
// ═══════════════════════════════════════════════════════════════
interface FoundPerson {
  fdhId: string;
  name: string;
  relation: string;
  corporate: string;
  company: string;
  cnic: string;
  raw: any;
}

const normalizePerson = (raw: any, fallbackId: string): FoundPerson => ({
  fdhId: String(pick(raw, ["fdhId", "FdhId", "patientFdhId", "PatientFdhId", "id", "Id"]) ?? fallbackId),
  name: pick(raw, ["name", "Name", "patientName", "PatientName", "fullName", "FullName"]) ?? "—",
  relation: pick(raw, ["relation", "Relation", "relationship", "Relationship"]) ?? "Self",
  corporate: pick(raw, ["corporate", "Corporate", "corporateName", "CorporateName"]) ?? "—",
  company: pick(raw, ["company", "Company", "companyName", "CompanyName"]) ?? "—",
  cnic: pick(raw, ["cnic", "Cnic", "CNIC"]) ?? "—",
  raw,
});

function AddCaseModal({
  visible, onClose, onCreated, colors, isDark,
}: { visible: boolean; onClose: () => void; onCreated: () => void; colors: any; isDark: boolean }) {
  const s = addCaseStyles(colors, isDark);
  const [caseType, setCaseType] = useState<"Insurance" | "Self">("Insurance");
  const [fdhId, setFdhId] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [foundPerson, setFoundPerson] = useState<FoundPerson | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (visible) {
      setCaseType("Insurance");
      setFdhId("");
      setSearchError(null);
      setFoundPerson(null);
    }
  }, [visible]);

  // Reset any previous search result as soon as the FDH ID is edited again,
  // so a stale "found" card can't be mistaken for a match on the new ID.
  const handleChangeFdhId = (t: string) => {
    setFdhId(t);
    if (foundPerson || searchError) {
      setFoundPerson(null);
      setSearchError(null);
    }
  };

  const handleSearch = async () => {
    const id = fdhId.trim();
    if (!id) {
      setSearchError("Please enter an FDH ID to search.");
      return;
    }
    setSearching(true);
    setSearchError(null);
    setFoundPerson(null);
    try {
      const headers = await authHeaders();
      const res = await fetch(`${API_BASE}/api/v1/InsuranceCase/patient/${encodeURIComponent(id)}`, { headers });

      if (res.status === 404) {
        setSearchError(`No record found for FDH ID "${id}".`);
        return;
      }
      if (!res.ok) {
        setSearchError("Something went wrong while searching. Please try again.");
        return;
      }

      const text = await res.text();
      const json = text.trim() ? JSON.parse(text) : null;
      const raw = json?.data ?? json;
      if (!raw || (Array.isArray(raw) && raw.length === 0)) {
        setSearchError(`No record found for FDH ID "${id}".`);
        return;
      }
      setFoundPerson(normalizePerson(Array.isArray(raw) ? raw[0] : raw, id));
    } catch {
      setSearchError("Couldn't reach the server. Check your connection and try again.");
    } finally {
      setSearching(false);
    }
  };

  const handleCreate = async () => {
    if (!foundPerson) return;
    setCreating(true);
    try {
      const headers = await authHeaders();
      await fetch(`${API_BASE}/api/v1/InsuranceCase`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          caseType,
          fdhId: foundPerson.fdhId,
        }),
      });
      onCreated();
      onClose();
    } catch {
      setSearchError("Couldn't create the case. Please try again.");
    } finally {
      setCreating(false);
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
                onChangeText={handleChangeFdhId}
                onSubmitEditing={handleSearch}
                returnKeyType="search"
                autoCapitalize="characters"
              />
              <TouchableOpacity
                style={[s.searchBtn, searching && s.searchBtnDisabled]}
                onPress={handleSearch}
                disabled={searching}
                activeOpacity={0.85}
              >
                {searching
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={s.searchBtnText}>Search</Text>
                }
              </TouchableOpacity>
            </View>

            {!!searchError && (
              <View style={s.errorBox}>
                <Ionicons name="alert-circle" size={14} color="#DC2626" />
                <Text style={s.errorText}>{searchError}</Text>
              </View>
            )}

            {!!foundPerson && (
              <View style={s.foundBox}>
                <View style={s.foundHeaderRow}>
                  <Ionicons name="checkmark-circle" size={16} color="#16A34A" />
                  <Text style={s.foundHeaderText}>Record found</Text>
                </View>
                <Row label="Name:" value={foundPerson.name} />
                <Row label="FDH ID:" value={foundPerson.fdhId} />
                <Row label="Relation:" value={foundPerson.relation} />
                <Row label="Corporate:" value={foundPerson.corporate} />
                <Row label="Company:" value={foundPerson.company} last />
              </View>
            )}

            <View style={s.divider2} />

            <View style={s.actions}>
              <TouchableOpacity style={s.cancelBtn} onPress={onClose} activeOpacity={0.85}>
                <Text style={s.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.createBtn, (!foundPerson || creating) && s.createBtnDisabled]}
                onPress={handleCreate}
                disabled={!foundPerson || creating}
                activeOpacity={0.85}
              >
                {creating
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={s.createBtnText}>Create Case</Text>
                }
              </TouchableOpacity>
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
    searchBtnDisabled: { opacity: 0.7 },
    searchBtnText: { color: "#fff", fontSize: 13, fontWeight: "700" },
    errorBox: {
      flexDirection: "row", alignItems: "flex-start", gap: 6,
      backgroundColor: isDark ? "#3F1D1D" : "#FEF2F2", borderRadius: 6,
      paddingHorizontal: 10, paddingVertical: 8, marginTop: 10,
    },
    errorText: { flex: 1, fontSize: 12, color: "#DC2626" },
    foundBox: {
      borderWidth: 1, borderColor: "#16A34A40", backgroundColor: isDark ? "#0F1F14" : "#F0FDF4",
      borderRadius: 8, padding: 12, marginTop: 10,
    },
    foundHeaderRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 },
    foundHeaderText: { fontSize: 12, fontWeight: "700", color: "#16A34A" },
    actions: { flexDirection: "row", justifyContent: "flex-end", gap: 10 },
    cancelBtn: {
      borderRadius: 6, paddingHorizontal: 18, paddingVertical: 11,
      backgroundColor: isDark ? "#1E293B" : "#4B5563",
    },
    cancelBtnText: { fontSize: 13, fontWeight: "700", color: "#fff" },
    createBtn: {
      borderRadius: 6, paddingHorizontal: 18, paddingVertical: 11,
      backgroundColor: PRIMARY, alignItems: "center", justifyContent: "center", minWidth: 120,
    },
    createBtnDisabled: { opacity: 0.5 },
    createBtnText: { fontSize: 13, fontWeight: "700", color: "#fff" },
  });
}

// ═══════════════════════════════════════════════════════════════
// Filter bottom sheet — Status / Company / Corporate / Date.
// Opens with the funnel icon; shows the caller's current selections
// pre-selected, and only commits them to the list on "Apply".
// ═══════════════════════════════════════════════════════════════
interface FilterValues {
  status: string;
  company: string;
  corporate: string;
  date: string;
}

function FilterModal({
  visible, onClose, initial, onApply, onReset, colors, isDark,
}: {
  visible: boolean;
  onClose: () => void;
  initial: FilterValues;
  onApply: (v: FilterValues) => void;
  onReset: () => void;
  colors: any; isDark: boolean;
}) {
  const s = filterModalStyles(colors, isDark);
  const [status, setStatus] = useState(initial.status);
  const [company, setCompany] = useState(initial.company);
  const [corporate, setCorporate] = useState(initial.corporate);
  const [date, setDate] = useState(initial.date);

  // Re-seed local draft values with whatever is currently active
  // every time the sheet is opened, so it always shows the real selection.
  useEffect(() => {
    if (visible) {
      setStatus(initial.status);
      setCompany(initial.company);
      setCorporate(initial.corporate);
      setDate(initial.date);
    }
  }, [visible, initial.status, initial.company, initial.corporate, initial.date]);

  const handleApply = () => {
    onApply({ status, company, corporate, date });
    onClose();
  };

  const handleReset = () => {
    setStatus("All");
    setCompany("");
    setCorporate("");
    setDate("");
    onReset();
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.overlay}>
        <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={s.sheet}>
          <View style={s.grabberRow}>
            <View style={s.grabber} />
          </View>
          <View style={s.headerRow}>
            <Text style={s.title}>Filters</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={20} color={isDark ? "#94A3B8" : "#6B7280"} />
            </TouchableOpacity>
          </View>

          <ScrollView style={s.body} contentContainerStyle={{ paddingBottom: 8 }}>
            <Text style={s.sectionLabel}>Status</Text>
            <View style={s.optionWrap}>
              {STATUS_OPTIONS.map(opt => {
                const active = status === opt;
                return (
                  <TouchableOpacity
                    key={opt}
                    style={[s.optionPill, active && s.optionPillActive]}
                    onPress={() => setStatus(opt)}
                    activeOpacity={0.8}
                  >
                    <Text style={[s.optionPillText, active && s.optionPillTextActive]}>{opt}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={s.sectionLabel}>Company</Text>
            <TextInput
              style={s.input}
              placeholder="Search by company name"
              placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
              value={company}
              onChangeText={setCompany}
            />

            <Text style={s.sectionLabel}>Corporate</Text>
            <TextInput
              style={s.input}
              placeholder="Search by corporate name"
              placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
              value={corporate}
              onChangeText={setCorporate}
            />

            <Text style={s.sectionLabel}>Date</Text>
            <TextInput
              style={s.input}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
              value={date}
              onChangeText={setDate}
            />
          </ScrollView>

          <View style={s.footerRow}>
            <TouchableOpacity style={s.resetBtn} onPress={handleReset} activeOpacity={0.85}>
              <Text style={s.resetBtnText}>Reset</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.applyBtn} onPress={handleApply} activeOpacity={0.85}>
              <Text style={s.applyBtnText}>Apply Filters</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function filterModalStyles(colors: any, isDark: boolean) {
  const TEXT = colors.text ?? (isDark ? "#F1F5F9" : "#111827");
  const SURFACE = isDark ? "#111827" : "#FFFFFF";
  const PRIMARY = colors.primary ?? "#1E3A8A";
  const BORDER = isDark ? "#1E293B" : "#D1D5DB";
  return StyleSheet.create({
    overlay: { flex: 1, justifyContent: "flex-end" },
    backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.45)" },
    sheet: {
      backgroundColor: SURFACE, borderTopLeftRadius: 16, borderTopRightRadius: 16,
      maxHeight: "80%", paddingHorizontal: 18, paddingTop: 6, paddingBottom: 16,
    },
    grabberRow: { alignItems: "center", paddingVertical: 8 },
    grabber: { width: 40, height: 4, borderRadius: 2, backgroundColor: BORDER },
    headerRow: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: BORDER, marginBottom: 12,
    },
    title: { fontSize: 16, fontWeight: "800", color: TEXT },
    body: { maxHeight: 420 },
    sectionLabel: { fontSize: 12, fontWeight: "800", color: PRIMARY, marginBottom: 8, marginTop: 14, textTransform: "uppercase", letterSpacing: 0.3 },
    optionWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    optionPill: {
      borderWidth: 1, borderColor: BORDER, borderRadius: 20,
      paddingHorizontal: 14, paddingVertical: 8,
      backgroundColor: isDark ? "#1E293B" : "#F9FAFB",
    },
    optionPillActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
    optionPillText: { fontSize: 12, color: TEXT, fontWeight: "600" },
    optionPillTextActive: { color: "#fff" },
    input: {
      borderWidth: 1, borderColor: BORDER, borderRadius: 8,
      paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, color: TEXT,
      backgroundColor: isDark ? "#0D1117" : "#FFFFFF",
    },
    footerRow: {
      flexDirection: "row", gap: 10, paddingTop: 14, borderTopWidth: 1, borderTopColor: BORDER, marginTop: 6,
    },
    resetBtn: {
      flex: 1, borderRadius: 8, paddingVertical: 12, alignItems: "center",
      borderWidth: 1, borderColor: BORDER,
    },
    resetBtnText: { fontSize: 13, fontWeight: "700", color: TEXT },
    applyBtn: {
      flex: 2, borderRadius: 8, paddingVertical: 12, alignItems: "center",
      backgroundColor: PRIMARY,
    },
    applyBtnText: { fontSize: 13, fontWeight: "700", color: "#fff" },
  });
}

// ═══════════════════════════════════════════════════════════════
// Main screen
// ═══════════════════════════════════════════════════════════════
export default function PreIntimationsScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";
  const s = styles(colors, isDark);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [caseFilter, setCaseFilter] = useState("All");
  const [companyFilter, setCompanyFilter] = useState("");
  const [corporateFilter, setCorporateFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [pageSizeOpen, setPageSizeOpen] = useState(false);

  // Filters other than status/case count as "active" once they hold a value,
  // and are what drives the badge on the funnel icon plus the chip row below.
  const activeFilterCount =
    (statusFilter !== "All" ? 1 : 0) +
    (companyFilter.trim() ? 1 : 0) +
    (corporateFilter.trim() ? 1 : 0) +
    (dateFilter.trim() ? 1 : 0);

  const handleApplyFilters = (v: { status: string; company: string; corporate: string; date: string }) => {
    setStatusFilter(v.status);
    setCompanyFilter(v.company);
    setCorporateFilter(v.corporate);
    setDateFilter(v.date);
  };

  const handleResetFilters = () => {
    setStatusFilter("All");
    setCompanyFilter("");
    setCorporateFilter("");
    setDateFilter("");
  };

  const [items, setItems] = useState<CaseCardData[]>([]);
  const [loading, setLoading]   = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);

  // ── E-Health Services modal state ──
  const [ehsVisible, setEhsVisible] = useState(false);
  const [activeCaseId, setActiveCaseId] = useState<string | null>(null);

  // ── Case Discussion modal state ──
  const [chatVisible, setChatVisible] = useState(false);

  // ── GOP Enhancement modal state ──
  const [gopEnhVisible, setGopEnhVisible] = useState(false);

  // ── Add New Case modal state ──
  const [addCaseVisible, setAddCaseVisible] = useState(false);

  const lastTapRef = useRef<{ id: string; time: number } | null>(null);

  const fetchCases = useCallback(async (targetPage: number) => {
    setLoading(true);
    try {
      const headers = await authHeaders();
      const params = new URLSearchParams();
      params.set("Page", String(targetPage));
      params.set("PageSize", String(pageSize));
      if (search.trim()) params.set("PatientSearch", search.trim());
      if (statusFilter !== "All") params.set("status", statusFilter);
      if (caseFilter !== "All") params.set("IsGop", caseFilter === "IPD" ? "true" : "false");
      if (companyFilter.trim()) params.set("CompanySearch", companyFilter.trim());
      if (corporateFilter.trim()) params.set("CorporateSearch", corporateFilter.trim());
      if (dateFilter.trim()) params.set("Date", dateFilter.trim());

      const res = await fetch(
        `${API_BASE}/api/v1/InsuranceCase/list/panel?${params.toString()}`,
        { headers }
      );
      const text = await res.text();
      const json = text.trim() ? JSON.parse(text) : null;

      const list: any[] =
        json?.items ?? json?.data ?? json?.results ?? (Array.isArray(json) ? json : []) ?? [];
      const totalCount =
        json?.total ?? json?.totalCount ?? json?.Total ?? json?.TotalCount ?? list.length;

      setItems(list.map(normalizeCase));
      setTotal(Number(totalCount) || list.length);
      setPage(targetPage);
    } catch {
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [pageSize, search, statusFilter, caseFilter, companyFilter, corporateFilter, dateFilter]);

  useEffect(() => {
    fetchCases(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageSize, statusFilter, caseFilter, companyFilter, corporateFilter, dateFilter]);

  const handleSearchSubmit = () => fetchCases(1);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchCases(page);
  };

  const handleCardPress = (caseId: string) => {
    const now = Date.now();
    const last = lastTapRef.current;
    if (last && last.id === caseId && now - last.time < DOUBLE_TAP_MS) {
      // Double tap → Case Discussion
      lastTapRef.current = null;
      setActiveCaseId(caseId);
      setChatVisible(true);
      return;
    }
    lastTapRef.current = { id: caseId, time: now };
    setTimeout(() => {
      // If no second tap arrived within the window, treat as single tap.
      if (lastTapRef.current && lastTapRef.current.id === caseId && lastTapRef.current.time === now) {
        setActiveCaseId(caseId);
        setEhsVisible(true);
        lastTapRef.current = null;
      }
    }, DOUBLE_TAP_MS);
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(page * pageSize, total);

  const pageNumbers = useMemo(() => {
    const arr: number[] = [];
    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, start + 4);
    for (let i = start; i <= end; i++) arr.push(i);
    return arr;
  }, [page, totalPages]);

  const renderCard = ({ item }: { item: CaseCardData }) => (
    <TouchableOpacity
      style={s.card}
      activeOpacity={0.85}
      onPress={() => handleCardPress(item.caseId)}
    >
      <View style={s.cardTopRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.patientName} numberOfLines={1}>{item.patientName}</Text>
          <Text style={s.patientId} numberOfLines={1}>{item.patientFdhId}</Text>
        </View>
        <Badge label={item.type} kind={typeBadgeStyle(item.type)} />
      </View>

      <View style={s.cardBadgeRow}>
        <Badge label={item.caseType} kind={caseBadgeStyle(item.caseType)} />
        <Badge label={item.status} kind={statusBadgeStyle(item.status)} />
        {!!item.gopNo && (
          <View style={s.gopChip}>
            <Text style={s.gopChipText} numberOfLines={1}>{item.gopNo}</Text>
          </View>
        )}
      </View>

      <View style={s.cardAmountsRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.amountLabel}>Requested Amount</Text>
          <Text style={s.amountValue}>{formatAmount(item.requestedAmount)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.amountLabel}>Approved Amount</Text>
          <Text style={[s.amountValue, { color: "#16A34A" }]}>{formatAmount(item.approvedAmount)}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safeArea}>

        {/* ── HEADER (unchanged) ── */}
        <View style={s.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBox}>
            <Ionicons name="arrow-back" size={18} color={colors.primary ?? "#2563EB"} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>Pre Intimations</Text>
            <Text style={s.headerSub}>
              Intimations from patients/corporate/hospitals
            </Text>
          </View>
        </View>

        {/* ── FILTER BAR — quick case-type chips, then search + funnel icon, then active-filter chips ── */}
        <View style={s.filterBar}>
          {/* Quick chips: All / OPD / IPD */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.quickChipRow}>
            {CASE_OPTIONS.map(opt => {
              const active = caseFilter === opt;
              return (
                <TouchableOpacity
                  key={opt}
                  style={[s.quickChip, active && s.quickChipActive]}
                  onPress={() => setCaseFilter(opt)}
                  activeOpacity={0.85}
                >
                  <Text style={[s.quickChipText, active && s.quickChipTextActive]}>{opt}</Text>
                </TouchableOpacity>
              );
            })}
            <View style={{ flex: 1 }} />
            <TouchableOpacity style={s.addBtn} onPress={() => setAddCaseVisible(true)} activeOpacity={0.85}>
              <Ionicons name="add" size={14} color="#fff" />
              <Text style={s.addBtnText}>Pre Intimation</Text>
            </TouchableOpacity>
          </ScrollView>

          {/* Search + filter icon */}
          <View style={s.searchFilterRow}>
            <View style={s.searchRow}>
              <Ionicons name="search-outline" size={16} color={isDark ? "#64748B" : "#9CA3AF"} />
              <TextInput
                style={s.searchInput}
                placeholder="Search by Patient…"
                placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
                value={search}
                onChangeText={setSearch}
                onSubmitEditing={handleSearchSubmit}
                returnKeyType="search"
              />
            </View>
            <TouchableOpacity
              style={s.filterIconBtn}
              onPress={() => setFilterModalVisible(true)}
              activeOpacity={0.85}
            >
              <Ionicons name="options-outline" size={18} color={colors.primary ?? "#2563EB"} />
              {activeFilterCount > 0 && (
                <View style={s.filterBadge}>
                  <Text style={s.filterBadgeText}>{activeFilterCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Active filter selections — shown so the current filters are always visible */}
          {activeFilterCount > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.activeFilterRow}>
              {statusFilter !== "All" && (
                <View style={s.activeFilterChip}>
                  <Text style={s.activeFilterChipText}>Status: {statusFilter}</Text>
                  <TouchableOpacity onPress={() => setStatusFilter("All")}>
                    <Ionicons name="close" size={12} color={colors.primary ?? "#2563EB"} />
                  </TouchableOpacity>
                </View>
              )}
              {!!companyFilter.trim() && (
                <View style={s.activeFilterChip}>
                  <Text style={s.activeFilterChipText}>Company: {companyFilter}</Text>
                  <TouchableOpacity onPress={() => setCompanyFilter("")}>
                    <Ionicons name="close" size={12} color={colors.primary ?? "#2563EB"} />
                  </TouchableOpacity>
                </View>
              )}
              {!!corporateFilter.trim() && (
                <View style={s.activeFilterChip}>
                  <Text style={s.activeFilterChipText}>Corporate: {corporateFilter}</Text>
                  <TouchableOpacity onPress={() => setCorporateFilter("")}>
                    <Ionicons name="close" size={12} color={colors.primary ?? "#2563EB"} />
                  </TouchableOpacity>
                </View>
              )}
              {!!dateFilter.trim() && (
                <View style={s.activeFilterChip}>
                  <Text style={s.activeFilterChipText}>Date: {dateFilter}</Text>
                  <TouchableOpacity onPress={() => setDateFilter("")}>
                    <Ionicons name="close" size={12} color={colors.primary ?? "#2563EB"} />
                  </TouchableOpacity>
                </View>
              )}
              <TouchableOpacity onPress={handleResetFilters}>
                <Text style={s.clearAllText}>Clear all</Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>

        <FilterModal
          visible={filterModalVisible}
          onClose={() => setFilterModalVisible(false)}
          initial={{
            status: statusFilter,
            company: companyFilter,
            corporate: corporateFilter,
            date: dateFilter,
          }}
          onApply={handleApplyFilters}
          onReset={handleResetFilters}
          colors={colors}
          isDark={isDark}
        />

        {/* ── CARD LIST ── */}
        {loading && !refreshing ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <ActivityIndicator color={colors.primary ?? "#2563EB"} size="large" />
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item, idx) => item.caseId || String(idx)}
            renderItem={renderCard}
            contentContainerStyle={s.listContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
            ListEmptyComponent={
              <View style={{ paddingVertical: 60, alignItems: "center" }}>
                <Text style={{ color: isDark ? "#64748B" : "#9CA3AF" }}>No pre intimations found.</Text>
              </View>
            }
          />
        )}

        {/* ── FOOTER / PAGINATION ── */}
        <View style={s.footer}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={s.footerText}>
              Showing {rangeStart}-{rangeEnd} of {total} records
            </Text>
          </View>

          <View style={{ position: "relative" }}>
            <TouchableOpacity style={s.pageSizeBtn} onPress={() => setPageSizeOpen(v => !v)}>
              <Text style={s.pageSizeText}>{pageSize} per page</Text>
              <Ionicons name="chevron-down" size={12} color={isDark ? "#94A3B8" : "#6B7280"} />
            </TouchableOpacity>
            {pageSizeOpen && (
              <View style={[s.chipDrop, { bottom: "100%", top: undefined }]}>
                {PAGE_SIZE_OPTIONS.map(n => (
                  <TouchableOpacity
                    key={n}
                    style={s.chipDropItem}
                    onPress={() => { setPageSize(n); setPageSizeOpen(false); }}
                  >
                    <Text style={s.chipDropText}>{n}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          <View style={s.pagerRow}>
            <TouchableOpacity disabled={page <= 1} onPress={() => fetchCases(1)} style={s.pagerBtn}>
              <Text style={[s.pagerText, page <= 1 && s.pagerTextDisabled]}>First</Text>
            </TouchableOpacity>
            <TouchableOpacity disabled={page <= 1} onPress={() => fetchCases(page - 1)} style={s.pagerBtn}>
              <Text style={[s.pagerText, page <= 1 && s.pagerTextDisabled]}>Prev</Text>
            </TouchableOpacity>
            {pageNumbers.map(n => (
              <TouchableOpacity
                key={n}
                onPress={() => fetchCases(n)}
                style={[s.pagerBtn, n === page && s.pagerBtnActive]}
              >
                <Text style={[s.pagerText, n === page && s.pagerTextActive]}>{n}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity disabled={page >= totalPages} onPress={() => fetchCases(page + 1)} style={s.pagerBtn}>
              <Text style={[s.pagerText, page >= totalPages && s.pagerTextDisabled]}>Next</Text>
            </TouchableOpacity>
            <TouchableOpacity disabled={page >= totalPages} onPress={() => fetchCases(totalPages)} style={s.pagerBtn}>
              <Text style={[s.pagerText, page >= totalPages && s.pagerTextDisabled]}>Last</Text>
            </TouchableOpacity>
          </View>
        </View>

        <EHealthServicesModal
          visible={ehsVisible}
          caseId={activeCaseId}
          onClose={() => setEhsVisible(false)}
          onOpenChat={(caseId) => { setEhsVisible(false); setActiveCaseId(caseId); setChatVisible(true); }}
          colors={colors}
          isDark={isDark}
        />

        <CaseDiscussionModal
          visible={chatVisible}
          caseId={activeCaseId}
          onClose={() => setChatVisible(false)}
          onOpenGopEnhancement={() => setGopEnhVisible(true)}
          colors={colors}
          isDark={isDark}
        />

        <GopEnhancementModal
          visible={gopEnhVisible}
          caseId={activeCaseId}
          onClose={() => setGopEnhVisible(false)}
          onSubmitted={() => fetchCases(page)}
          colors={colors}
          isDark={isDark}
        />

        <AddCaseModal
          visible={addCaseVisible}
          onClose={() => setAddCaseVisible(false)}
          onCreated={() => fetchCases(1)}
          colors={colors}
          isDark={isDark}
        />

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function GridCell({ label, value }: { label: string; value: string }) {
  return (
    <View style={gridStyles.cell}>
      <Text style={gridStyles.label}>{label}</Text>
      <Text style={gridStyles.value} numberOfLines={1}>{value}</Text>
    </View>
  );
}
const gridStyles = StyleSheet.create({
  cell: { width: "50%", paddingVertical: 4, paddingRight: 8 },
  label: { fontSize: 10, color: "#9CA3AF", textTransform: "uppercase", letterSpacing: 0.3 },
  value: { fontSize: 13, color: "#111827", fontWeight: "600", marginTop: 1 },
});

function styles(colors: any, isDark: boolean) {
  const BORDER    = isDark ? "#1E293B" : "#D1D5DB";
  const TEXT      = colors.text       ?? (isDark ? "#F1F5F9" : "#111827");
  const BG        = colors.background ?? (isDark ? "#0D1117" : "#F9FAFB");
  const SURFACE   = isDark ? "#111827" : "#FFFFFF";
  const PRIMARY   = colors.primary    ?? "#2563EB";
  const MUTED     = colors.textMuted  ?? (isDark ? "#64748B" : "#9CA3AF");

  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: BG },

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

    filterBar: {
      backgroundColor: SURFACE, borderBottomWidth: 1, borderBottomColor: BORDER,
      paddingHorizontal: 14, paddingVertical: 10, gap: 10,
    },

    // Quick case-type chips (All / OPD / IPD), styled like the reference screenshot
    quickChipRow: { flexDirection: "row", alignItems: "center", gap: 8, minWidth: "100%" },
    quickChip: {
      borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8,
      backgroundColor: isDark ? "#1E293B" : "#FFFFFF",
      borderWidth: 1, borderColor: BORDER,
    },
    quickChipActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
    quickChipText: { fontSize: 13, fontWeight: "700", color: TEXT },
    quickChipTextActive: { color: "#fff" },

    searchRow: {
      flex: 1, flexDirection: "row", alignItems: "center", gap: 8,
      borderWidth: 1, borderColor: BORDER, borderRadius: 8,
      paddingHorizontal: 12, paddingVertical: Platform.OS === "android" ? 8 : 10,
      backgroundColor: isDark ? "#1E293B" : "#F9FAFB",
    },
    searchInput: { flex: 1, fontSize: 13, color: TEXT, padding: 0 },

    // Search bar + funnel-style filter icon button, side by side
    searchFilterRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    filterIconBtn: {
      width: 42, height: 42, borderRadius: 8,
      borderWidth: 1, borderColor: PRIMARY,
      alignItems: "center", justifyContent: "center",
      backgroundColor: isDark ? "#0C1E3A" : "#EFF6FF",
    },
    filterBadge: {
      position: "absolute", top: -4, right: -4,
      minWidth: 16, height: 16, borderRadius: 8, paddingHorizontal: 3,
      backgroundColor: "#DC2626", alignItems: "center", justifyContent: "center",
    },
    filterBadgeText: { color: "#fff", fontSize: 9, fontWeight: "800" },

    // Row of removable chips showing the filters currently applied
    activeFilterRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    activeFilterChip: {
      flexDirection: "row", alignItems: "center", gap: 6,
      backgroundColor: isDark ? "#0C1E3A" : "#EFF6FF",
      borderWidth: 1, borderColor: PRIMARY + "40",
      borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6,
    },
    activeFilterChipText: { fontSize: 11, fontWeight: "600", color: PRIMARY },
    clearAllText: { fontSize: 12, fontWeight: "700", color: isDark ? "#94A3B8" : "#6B7280", paddingHorizontal: 4 },

    // Add button placed at the end of the quick-chip row
    addBtn: {
      flexDirection: "row", alignItems: "center", gap: 4,
      backgroundColor: PRIMARY, borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8,
    },
    addBtnText: { color: "#fff", fontSize: 12, fontWeight: "700" },

    // Used by the page-size dropdown in the footer
    chipDrop: {
      position: "absolute", top: "100%", left: 0, minWidth: 120,
      borderWidth: 1, borderColor: BORDER, borderRadius: 8,
      backgroundColor: SURFACE, marginTop: 4,
      shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.12, shadowRadius: 6, elevation: 10,
    },
    chipDropItem: { paddingHorizontal: 14, paddingVertical: 10 },
    chipDropText: { fontSize: 13, color: TEXT },

    applyBtn: {
      backgroundColor: PRIMARY, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 8,
    },
    applyBtnText: { color: "#fff", fontSize: 12, fontWeight: "700" },

    listContent: { padding: 14, paddingBottom: 24 },

    card: {
      backgroundColor: SURFACE, borderRadius: 12, borderWidth: 1, borderColor: BORDER,
      padding: 14, marginBottom: 12,
    },
    cardTopRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 8 },
    patientName: { fontSize: 14, fontWeight: "700", color: TEXT },
    // FDH ID directly below patient name, as requested
    patientId:   { fontSize: 11, color: MUTED, marginTop: 2 },

    cardGrid: { flexDirection: "row", flexWrap: "wrap", marginBottom: 10 },

    cardBadgeRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 10 },
    gopChip: {
      backgroundColor: isDark ? "#1E293B" : "#F3F4F6", borderRadius: 6,
      paddingHorizontal: 8, paddingVertical: 3, maxWidth: 160,
    },
    gopChipText: { fontSize: 10, color: MUTED, fontWeight: "600" },

    cardAmountsRow: {
      flexDirection: "row", gap: 10, borderTopWidth: 1, borderTopColor: BORDER, paddingTop: 10,
    },
    amountLabel: { fontSize: 10, color: MUTED, textTransform: "uppercase", letterSpacing: 0.3 },
    amountValue: { fontSize: 14, fontWeight: "800", color: TEXT, marginTop: 2 },

    footer: {
      borderTopWidth: 1, borderTopColor: BORDER, backgroundColor: SURFACE,
      paddingHorizontal: 14, paddingVertical: 10,
      flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8,
    },
    footerText: { fontSize: 12, color: MUTED },
    pageSizeBtn: {
      flexDirection: "row", alignItems: "center", gap: 6,
      borderWidth: 1, borderColor: BORDER, borderRadius: 8,
      paddingHorizontal: 10, paddingVertical: 6,
    },
    pageSizeText: { fontSize: 12, color: TEXT },

    pagerRow: { flexDirection: "row", alignItems: "center", gap: 4, flexWrap: "wrap" },
    pagerBtn: {
      paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6,
      borderWidth: 1, borderColor: BORDER,
    },
    pagerBtnActive: { backgroundColor: PRIMARY, borderColor: PRIMARY },
    pagerText: { fontSize: 12, color: TEXT },
    pagerTextActive: { color: "#fff", fontWeight: "700" },
    pagerTextDisabled: { color: MUTED },
  });
}