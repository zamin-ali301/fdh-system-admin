// app/corporate/InsuranceRequestScreen.tsx
import Ionicons from "react-native-vector-icons/Ionicons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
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
import { useNavigation } from "@react-navigation/native";
import { useLang } from "../../context/LangContext";

const API_BASE = "http://68.178.167.169/fdh";

// NOTE: all Corporate endpoints in this app are served under /api/v1, so the
// new InsuranceCase / CaseNotifications endpoints are prefixed the same way.
// If your backend exposes them without the /api/v1 prefix, just drop it below.
const API_V1 = `${API_BASE}/api/v1`;

// ─── Types ──────────────────────────────────────────────────────────────────
interface InsuranceCase {
  caseId: string;
  invoiceId: string;
  gopId: string;
  status: string;
  patientName: string;
  employeeName: string;
  employeeId: string;
  relation: string;
  corporateName: string;
  companyName: string;
  folioNo: string;
  policyNo: string;
  type: string;
  caseType: string;
  requestedAmount: number | null;
  approvedAmount: number | null;
  requestedDateTime: string;
  approvedDateTime: string;
  expiryDate: string;
  createdDate: string;
  stageReason: string;
  diagnosis: string;
  treatmentType: string;
}

// ─── Helpers ────────────────────────────────────────────────────────────────
function pick(raw: any, ...keys: string[]) {
  for (const k of keys) {
    if (raw?.[k] !== undefined && raw?.[k] !== null && raw?.[k] !== "") return raw[k];
  }
  return undefined;
}

function normalizeCase(raw: any): InsuranceCase {
  return {
    caseId:            pick(raw, "caseId", "CaseId", "id", "Id") ?? "",
    invoiceId:         pick(raw, "invoiceId", "InvoiceId") ?? "N/A",
    gopId:             pick(raw, "gopId", "GopId", "gopNo", "GopNo", "GOPId", "GOPNo") ?? "-",
    status:            pick(raw, "status", "Status", "caseStatus", "CaseStatus") ?? "-",
    patientName:       pick(raw, "patientName", "PatientName") ?? "-",
    employeeName:      pick(raw, "employeeName", "EmployeeName", "employee", "Employee") ?? pick(raw, "patientName", "PatientName") ?? "-",
    employeeId:        pick(raw, "employeeNumber", "EmployeeNumber", "employeeId", "EmployeeId", "cnic", "Cnic", "CNIC") ?? "-",
    relation:          pick(raw, "relation", "Relation") ?? "-",
    corporateName:     pick(raw, "corporateName", "CorporateName", "corporate", "Corporate") ?? "-",
    companyName:       pick(raw, "companyName", "CompanyName", "company", "Company") ?? "-",
    folioNo:           pick(raw, "folioNo", "FolioNo", "FolioNumber") ?? "-",
    policyNo:          pick(raw, "policyNo", "PolicyNo", "PolicyNumber") ?? "-",
    type:              pick(raw, "type", "Type") ?? "Insurance",
    caseType:          pick(raw, "caseType", "CaseType") ?? "-",
    requestedAmount:   pick(raw, "requestedAmount", "RequestedAmount") ?? null,
    approvedAmount:    pick(raw, "approvedAmount", "ApprovedAmount") ?? null,
    requestedDateTime: pick(raw, "requestedDateTime", "RequestedDateTime", "requestedAt", "RequestedAt") ?? "-",
    approvedDateTime:  pick(raw, "approvedDateTime", "ApprovedDateTime", "approvedAt", "ApprovedAt") ?? "-",
    expiryDate:        pick(raw, "expiryDate", "ExpiryDate") ?? "-",
    createdDate:       pick(raw, "createdDate", "CreatedDate", "created", "Created", "createdAt", "CreatedAt") ?? "-",
    stageReason:       pick(raw, "stageReason", "StageReason") ?? "-",
    diagnosis:         pick(raw, "diagnosis", "Diagnosis") ?? "-",
    treatmentType:     pick(raw, "treatmentType", "TreatmentType") ?? "-",
  };
}

function formatAmount(value: any): string {
  if (value === null || value === undefined || value === "") return "N/A";
  const num = Number(value);
  if (isNaN(num)) return String(value);
  return `Rs. ${num.toLocaleString()}`;
}

function formatDateTime(value: any): string {
  if (!value || value === "-" || value === "N/A") return "-";
  const d = new Date(value);
  if (isNaN(d.getTime())) return String(value);
  const date = d.toLocaleDateString();
  const time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return `${date}  ${time}`;
}

const STATUS_STYLES: Record<string, { bg: string; color: string }> = {
  "Enhancement Requested": { bg: "#FCE7F3", color: "#DB2777" },
  "Gop Issued":            { bg: "#D1FAE5", color: "#059669" },
  "Ready For Settlement":  { bg: "#CFFAFE", color: "#0891B2" },
  "Settled":               { bg: "#D1FAE5", color: "#059669" },
  "Settlement Rejected":   { bg: "#FFEDD5", color: "#EA580C" },
  "Gop Requested":         { bg: "#FEF3C7", color: "#D97706" },
};
const DEFAULT_STATUS_STYLE = { bg: "#E5E7EB", color: "#374151" };
function getStatusStyle(status?: string) {
  if (!status) return DEFAULT_STATUS_STYLE;
  return STATUS_STYLES[status] ?? DEFAULT_STATUS_STYLE;
}

// ─── Column definitions (fixed pixel widths — pixel-table format) ───────────
const COLS: { label: string; width: number }[] = [
  { label: "PATIENT NAME",        width: 170 },
  { label: "EMPLOYEE",            width: 150 },
  { label: "RELATION",            width: 90  },
  { label: "CORPORATE",           width: 120 },
  { label: "COMPANY",             width: 120 },
  { label: "FOLIO NO",            width: 100 },
  { label: "POLICY NO",           width: 100 },
  { label: "TYPE",                width: 100 },
  { label: "CASE",                width: 70  },
  { label: "STATUS",              width: 160 },
  { label: "GOP NO",              width: 160 },
  { label: "REQUESTED AMOUNT",    width: 140 },
  { label: "APPROVED AMOUNT",     width: 140 },
  { label: "REQUESTED DATE/TIME", width: 150 },
  { label: "APPROVED DATE/TIME",  width: 150 },
  { label: "EXPIRY DATE",         width: 110 },
  { label: "CASE ID",             width: 220 },
];

// ─── Header (matches sub-admin dashboard, no top gap) ────────────────────────
function ScreenHeader({ title, subtitle, onBack, colors }: {
  title: string; subtitle: string; onBack: () => void; colors: any;
}) {
  const primary = colors.primary || "#1A56A4";
  const border  = colors.border  || "#e5e7eb";
  return (
    <View style={[hdr.wrapper, { backgroundColor: colors.topBar || colors.card || colors.background, borderBottomColor: border }]}>
      <TouchableOpacity
        style={[hdr.backBtn, { borderColor: border, backgroundColor: colors.primaryLight || colors.surface || "#fff" }]}
        onPress={onBack}
        activeOpacity={0.7}
      >
        <Ionicons name="arrow-back" size={20} color={primary} />
      </TouchableOpacity>
      <View style={hdr.textBox}>
        <Text style={[hdr.title, { color: colors.text }]} numberOfLines={1}>{title}</Text>
        <Text style={[hdr.subtitle, { color: colors.textMuted }]} numberOfLines={1} ellipsizeMode="tail">{subtitle}</Text>
      </View>
    </View>
  );
}
const hdr = StyleSheet.create({
  wrapper:  { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
  backBtn:  { width: 36, height: 36, borderRadius: 8, borderWidth: 1, alignItems: "center", justifyContent: "center", marginRight: 12 },
  textBox:  { flex: 1, overflow: "hidden" },
  title:    { fontSize: 16, fontWeight: "700" },
  subtitle: { fontSize: 11, marginTop: 1 },
});

// ─── Detail row / section helpers for the centered popup ─────────────────────
function Section({ title, colors, children }: { title: string; colors: any; children: React.ReactNode }) {
  return (
    <View style={[cdm.section, { backgroundColor: colors.background || "#f9fafb", borderColor: colors.border || "#e5e7eb" }]}>
      <Text style={[cdm.sectionTitle, { color: colors.text || "#111" }]}>{title}</Text>
      {children}
    </View>
  );
}

function Row({ label, value, colors, bold, copyable, idPill, statusPill, highlight, primary }: {
  label: string; value: any; colors: any; bold?: boolean; copyable?: boolean;
  idPill?: boolean; statusPill?: boolean; highlight?: boolean; primary?: string;
}) {
  const display = value === undefined || value === null || value === "" ? "-" : String(value);

  if (statusPill) {
    const st = getStatusStyle(display);
    return (
      <View style={cdm.row}>
        <Text style={[cdm.rowLabel, { color: colors.textMuted || "#888" }]}>{label}</Text>
        <View style={[cdm.statusBadge, { backgroundColor: st.bg }]}>
          <Text style={[cdm.statusTxt, { color: st.color }]} numberOfLines={1}>{display}</Text>
        </View>
      </View>
    );
  }

  if (idPill) {
    const p = primary || "#1A56A4";
    return (
      <View style={cdm.row}>
        <Text style={[cdm.rowLabel, { color: colors.textMuted || "#888" }]}>{label}</Text>
        <View style={[cdm.idBadge, { backgroundColor: p + "18" }]}>
          <Text style={[cdm.idBadgeTxt, { color: p }]} numberOfLines={1}>{display}</Text>
        </View>
      </View>
    );
  }

  const p = primary || "#1A56A4";
  return (
    <View style={cdm.row}>
      <Text style={[cdm.rowLabel, { color: colors.textMuted || "#888" }]}>{label}</Text>
      <Text
        style={[
          cdm.rowValue,
          { color: highlight ? p : (colors.text || "#111") },
          bold ? { fontWeight: "700" } : null,
          highlight ? { fontWeight: "800" } : null,
        ]}
        numberOfLines={2}
        selectable={copyable}
      >
        {display}
      </Text>
    </View>
  );
}

// ─── Centered Case Detail popup (matches screenshot) ─────────────────────────
function CaseDetailModal({ visible, caseItem, orgFhirId, colors, onClose, navigation }: {
  visible: boolean;
  caseItem: InsuranceCase | null;
  orgFhirId: string | null;
  colors: any;
  onClose: () => void;
  navigation: any;
}) {
  const [detail, setDetail]   = useState<InsuranceCase | null>(null);
  const [loading, setLoading] = useState(false);
  const [assignment, setAssignment] = useState<{ assigned: boolean; assignedToName?: string } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const primary = colors.primary || "#1A56A4";

  useEffect(() => {
    if (!visible || !caseItem?.caseId) {
      setDetail(null);
      setAssignment(null);
      return;
    }
    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        const token = await AsyncStorage.getItem("fdh_access_token");
        const res = await fetch(`${API_V1}/InsuranceCase/${caseItem.caseId}`, {
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        });
        const json = await res.json();
        if (!cancelled) {
          const data = json?.data ?? json ?? {};
          setDetail(normalizeCase({ ...caseItem, ...data }));
        }
      } catch {
        if (!cancelled) setDetail(caseItem);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    if (orgFhirId) {
      (async () => {
        try {
          const token = await AsyncStorage.getItem("fdh_access_token");
          const res = await fetch(
            `${API_V1}/Corporate/cases/${caseItem.caseId}/assignment?corporateOrgFhirId=${orgFhirId}`,
            { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } }
          );
          const json = await res.json();
          const data = json?.data ?? json ?? {};
          if (!cancelled) {
            setAssignment({
              assigned: !!pick(data, "assigned", "Assigned", "isAssigned", "IsAssigned"),
              assignedToName: pick(data, "assignedToName", "AssignedToName"),
            });
          }
        } catch {
          if (!cancelled) setAssignment(null);
        }
      })();
    }

    return () => { cancelled = true; };
  }, [visible, caseItem?.caseId, orgFhirId]);

  const handleAssignToggle = async () => {
    if (!caseItem?.caseId || !orgFhirId) return;
    try {
      setActionLoading(true);
      const token = await AsyncStorage.getItem("fdh_access_token");
      const url = `${API_V1}/Corporate/cases/${caseItem.caseId}/assign?corporateOrgFhirId=${orgFhirId}`;
      const method = assignment?.assigned ? "DELETE" : "POST";
      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      });
      if (res.ok) {
        setAssignment((prev) => ({ assigned: !(prev?.assigned ?? false), assignedToName: prev?.assignedToName }));
      }
    } catch {
      // ignore — surfaced via unchanged state
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenChat = async () => {
    if (!caseItem?.caseId) return;
    try {
      const token = await AsyncStorage.getItem("fdh_access_token");
      fetch(`${API_V1}/CaseNotifications`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ caseId: caseItem.caseId, isRead: true }),
      }).catch(() => {});
    } catch {
      // ignore
    }
    onClose();
    navigation.navigate("CaseChat", { caseId: caseItem.caseId });
  };

  if (!caseItem) return null;
  const item = detail ?? caseItem;
  const shortId = (item.caseId || "").slice(0, 8);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={cdm.backdrop}>
        <View style={[cdm.card, { backgroundColor: colors.card || "#fff" }]}>
          {/* Header bar */}
          <View style={[cdm.header, { backgroundColor: primary }]}>
            <Text style={cdm.headerTitle} numberOfLines={1}>Case · {shortId}...</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close" size={20} color="#fff" />
            </TouchableOpacity>
          </View>

          {loading && !detail ? (
            <View style={cdm.loadingBox}>
              <ActivityIndicator size="large" color={primary} />
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={cdm.body}>
              <Section title="Case Information" colors={colors}>
                <Row label="Invoice ID" value={item.invoiceId} colors={colors} />
                <Row label="Case ID"    value={item.caseId}    colors={colors} copyable />
                <Row label="GOP ID"     value={item.gopId}     colors={colors} idPill primary={primary} />
                <Row label="Status"     value={item.status}    colors={colors} statusPill />
              </Section>

              <Section title="Patient Details" colors={colors}>
                <Row label="Patient Name" value={item.patientName}  colors={colors} bold />
                <Row label="Employee"     value={item.employeeName} colors={colors} />
                <Row label="Relation"     value={item.relation}     colors={colors} />
              </Section>

              <Section title="Case Details" colors={colors}>
                <Row label="Case Type"    value={item.caseType} colors={colors} bold />
                <Row label="Created"      value={formatDateTime(item.createdDate !== "-" ? item.createdDate : item.requestedDateTime)} colors={colors} />
                <Row label="Stage Reason" value={item.stageReason} colors={colors} />
              </Section>

              <Section title="Financial Details" colors={colors}>
                <Row label="Requested Amount" value={formatAmount(item.requestedAmount)} colors={colors} bold />
                <Row label="Approved Amount"  value={formatAmount(item.approvedAmount)}  colors={colors} bold highlight={!!item.approvedAmount} primary={primary} />
                <Row label="Diagnosis"        value={item.diagnosis}     colors={colors} />
                <Row label="Treatment Type"   value={item.treatmentType} colors={colors} />
              </Section>

              {!!orgFhirId && (
                <TouchableOpacity
                  style={[cdm.assignBtn, { borderColor: colors.border || "#e5e7eb" }]}
                  onPress={handleAssignToggle}
                  disabled={actionLoading}
                  activeOpacity={0.8}
                >
                  {actionLoading ? (
                    <ActivityIndicator size="small" color={primary} />
                  ) : (
                    <Text style={[cdm.assignTxt, { color: primary }]}>
                      {assignment?.assigned ? "Unassign Case" : "Assign to Me"}
                    </Text>
                  )}
                </TouchableOpacity>
              )}

              <TouchableOpacity style={[cdm.chatBtn, { backgroundColor: primary }]} onPress={handleOpenChat} activeOpacity={0.85}>
                <Ionicons name="chatbubble-ellipses-outline" size={16} color="#fff" style={{ marginRight: 8 }} />
                <Text style={cdm.chatTxt}>Open Case Chat</Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const cdm = StyleSheet.create({
  backdrop:     { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center", padding: 20 },
  card:         { width: "100%", maxWidth: 420, borderRadius: 16, overflow: "hidden", maxHeight: "85%", elevation: 12, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 20, shadowOffset: { width: 0, height: 8 } },
  header:       { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14 },
  headerTitle:  { color: "#fff", fontWeight: "700", fontSize: 14, flex: 1, marginRight: 8 },
  loadingBox:   { paddingVertical: 60, alignItems: "center" },
  body:         { padding: 16, paddingBottom: 24 },
  section:      { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 12, marginBottom: 12 },
  sectionTitle: { fontSize: 13, fontWeight: "800", marginBottom: 8 },
  row:          { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 6 },
  rowLabel:     { fontSize: 12, fontWeight: "600", flex: 1 },
  rowValue:     { fontSize: 12, fontWeight: "600", flex: 1.4, textAlign: "right" },
  statusBadge:  { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3 },
  statusTxt:    { fontSize: 11, fontWeight: "700" },
  idBadge:      { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  idBadgeTxt:   { fontSize: 11, fontWeight: "700" },
  assignBtn:    { borderWidth: 1, borderRadius: 10, paddingVertical: 12, alignItems: "center", marginBottom: 10 },
  assignTxt:    { fontWeight: "700", fontSize: 13 },
  chatBtn:      { flexDirection: "row", borderRadius: 10, paddingVertical: 13, alignItems: "center", justifyContent: "center" },
  chatTxt:      { color: "#fff", fontWeight: "700", fontSize: 14 },
});

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function InsuranceRequestScreen() {
  const navigation = useNavigation<any>();
  const { colors } = useLang();

  const [list, setList]             = useState<InsuranceCase[]>([]);
  const [filtered, setFiltered]     = useState<InsuranceCase[]>([]);
  const [search, setSearch]         = useState("");
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError]           = useState("");
  const [orgFhirId, setOrgFhirId]   = useState<string | null>(null);
  const [selected, setSelected]     = useState<InsuranceCase | null>(null);

  const fetchData = useCallback(async (isRefresh = false) => {
    try {
      isRefresh ? setRefreshing(true) : setLoading(true);
      setError("");
      const token = await AsyncStorage.getItem("fdh_access_token");

      let fhirId = orgFhirId;
      if (!fhirId) {
        const empRes  = await fetch(`${API_V1}/Corporate/me/employee-details`, {
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        });
        const empJson = await empRes.json();
        fhirId = empJson?.data?.fhirOrganizationId ?? empJson?.data?.organizationFhirId ?? null;
        if (fhirId) setOrgFhirId(fhirId);
      }

      if (!fhirId) { setError("Could not determine organization ID."); return; }

      // getCorporatePanelInvoices = /InsuranceCase/corporate/{organizationFhirId}/invoices/Panel
      const res  = await fetch(`${API_V1}/InsuranceCase/corporate/${fhirId}/invoices/Panel`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      });
      const json = await res.json();
      if (res.ok) {
        const raw  = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
        const data = raw.map(normalizeCase);
        setList(data);
        setFiltered(data);
      } else {
        setError(json?.message ?? "Failed to load insurance requests.");
      }
    } catch (e: any) {
      setError(e?.message ?? "Network error.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [orgFhirId]);

  useEffect(() => { fetchData(); }, []);

  useEffect(() => {
    if (!search.trim()) { setFiltered(list); return; }
    const q = search.toLowerCase();
    setFiltered(list.filter((c) =>
      c.patientName?.toLowerCase().includes(q)  ||
      c.employeeName?.toLowerCase().includes(q) ||
      c.employeeId?.toLowerCase().includes(q)   ||
      c.gopId?.toLowerCase().includes(q)        ||
      c.caseId?.toLowerCase().includes(q)
    ));
  }, [search, list]);

  const primary = colors.primary  || "#1A56A4";
  const border  = colors.border   || "#e5e7eb";
  const muted   = colors.textMuted || "#888";
  const txt     = colors.text     || "#111";
  const surf    = colors.surfaceSecondary || colors.surface || "#f9fafb";
  const bg      = colors.background || "#fff";
  const card    = colors.card    || "#fff";

  const renderRow = ({ item, index }: { item: InsuranceCase; index: number }) => {
    const statusStyle = getStatusStyle(item.status);
    return (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => setSelected(item)}
        style={[
          tbl.row,
          { borderBottomColor: colors.borderLight || border },
          index % 2 === 1 && { backgroundColor: surf },
        ]}
      >
        <View style={{ width: COLS[0].width }}>
          <Text style={[tbl.cell, { color: txt, fontWeight: "700" }]} numberOfLines={1}>{item.patientName}</Text>
          <Text style={[tbl.subCell, { color: muted }]} numberOfLines={1}>{item.employeeId}</Text>
        </View>
        <Text style={[tbl.cell, { width: COLS[1].width, color: txt }]} numberOfLines={1}>{item.employeeName}</Text>
        <Text style={[tbl.cell, { width: COLS[2].width, color: muted }]} numberOfLines={1}>{item.relation}</Text>
        <Text style={[tbl.cell, { width: COLS[3].width, color: muted }]} numberOfLines={1}>{item.corporateName}</Text>
        <Text style={[tbl.cell, { width: COLS[4].width, color: muted }]} numberOfLines={1}>{item.companyName}</Text>
        <Text style={[tbl.cell, { width: COLS[5].width, color: muted }]} numberOfLines={1}>{item.folioNo}</Text>
        <Text style={[tbl.cell, { width: COLS[6].width, color: muted }]} numberOfLines={1}>{item.policyNo}</Text>

        <View style={[tbl.cell, { width: COLS[7].width }]}>
          <View style={[tbl.typeBadge, { backgroundColor: primary + "18" }]}>
            <Text style={[tbl.typeTxt, { color: primary }]} numberOfLines={1}>{item.type}</Text>
          </View>
        </View>

        <Text style={[tbl.cell, { width: COLS[8].width, color: txt, fontWeight: "700" }]} numberOfLines={1}>{item.caseType}</Text>

        <View style={[tbl.cell, { width: COLS[9].width }]}>
          <View style={[tbl.statusBadge, { backgroundColor: statusStyle.bg }]}>
            <Text style={[tbl.statusTxt, { color: statusStyle.color }]} numberOfLines={1}>{item.status}</Text>
          </View>
        </View>

        <Text style={[tbl.cell, { width: COLS[10].width, color: muted }]} numberOfLines={1}>{item.gopId}</Text>
        <Text style={[tbl.cell, { width: COLS[11].width, color: txt }]} numberOfLines={1}>{formatAmount(item.requestedAmount)}</Text>
        <Text
          style={[tbl.cell, { width: COLS[12].width, color: item.approvedAmount ? "#10B981" : muted, fontWeight: item.approvedAmount ? "700" : "400" }]}
          numberOfLines={1}
        >
          {formatAmount(item.approvedAmount)}
        </Text>
        <Text style={[tbl.cell, { width: COLS[13].width, color: muted }]} numberOfLines={1}>{formatDateTime(item.requestedDateTime)}</Text>
        <Text style={[tbl.cell, { width: COLS[14].width, color: muted }]} numberOfLines={1}>{formatDateTime(item.approvedDateTime)}</Text>
        <Text style={[tbl.cell, { width: COLS[15].width, color: muted }]} numberOfLines={1}>{item.expiryDate === "-" ? "-" : formatDateTime(item.expiryDate)}</Text>
        <Text style={[tbl.cell, { width: COLS[16].width, color: muted }]} numberOfLines={1}>{item.caseId}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      {/* ── Header — same as Sub-Admin Dashboard, no top gap ── */}
      <ScreenHeader
        title="Insurance Requests"
        subtitle="Manage and track all insurance cases and settled invoices in one place"
        onBack={() => navigation.goBack()}
        colors={colors}
      />

      {/* ── Search ── */}
      <View style={[s.searchRow, { borderBottomColor: border }]}>
        <View style={[s.searchBox, { backgroundColor: card, borderColor: border }]}>
          <Ionicons name="search-outline" size={14} color={muted} />
          <TextInput
            style={[s.searchInput, { color: txt }]}
            value={search}
            onChangeText={setSearch}
            placeholder="Search by Patient, Employee, Case ID or GOP No"
            placeholderTextColor={muted}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
              <Ionicons name="close-circle" size={14} color={muted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {loading ? (
        <ActivityIndicator color={primary} size="large" style={s.loader} />
      ) : error ? (
        <View style={s.errorBox}>
          <Ionicons name="alert-circle-outline" size={40} color="#EF4444" />
          <Text style={[s.errorText, { color: txt }]}>{error}</Text>
          <TouchableOpacity style={[s.retryBtn, { backgroundColor: primary }]} onPress={() => fetchData()}>
            <Text style={s.retryTxt}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchData(true)} colors={[primary]} />}>
          {/* ── Pixel table (horizontal scroll, bar-form rows) ── */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View>
              <View style={[tbl.headerRow, { backgroundColor: colors.surfaceSecondary || surf, borderBottomColor: border }]}>
                {COLS.map((col) => (
                  <Text key={col.label} style={[tbl.headerCell, { width: col.width, color: muted }]} numberOfLines={1}>
                    {col.label}
                  </Text>
                ))}
              </View>

              <FlatList
                data={filtered}
                keyExtractor={(item, i) => item.caseId + String(i)}
                renderItem={renderRow}
                scrollEnabled={false}
                ListEmptyComponent={
                  <View style={s.emptyBox}>
                    <Ionicons name="document-text-outline" size={40} color={muted} />
                    <Text style={[s.emptyTxt, { color: muted }]}>
                      {search ? "No matching records found." : "No insurance requests found."}
                    </Text>
                  </View>
                }
              />

              {filtered.length > 0 && (
                <View style={[tbl.footer, { borderTopColor: border, backgroundColor: card }]}>
                  <Text style={[tbl.footerTxt, { color: muted }]}>
                    Showing {filtered.length} of {list.length} record{list.length !== 1 ? "s" : ""}
                  </Text>
                </View>
              )}
            </View>
          </ScrollView>
        </ScrollView>
      )}

      {/* ── Centered detail popup ── */}
      <CaseDetailModal
        visible={!!selected}
        caseItem={selected}
        orgFhirId={orgFhirId}
        colors={colors}
        onClose={() => setSelected(null)}
        navigation={navigation}
      />
    </SafeAreaView>
  );
}

// ── Table styles (pixel widths, bar-form rows) ────────────────────────────────
const tbl = StyleSheet.create({
  headerRow: {
    flexDirection: "row",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 2,
  },
  headerCell: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.3,
    paddingRight: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cell:     { paddingRight: 8, fontSize: 13 },
  subCell:  { fontSize: 11, marginTop: 2 },
  typeBadge:{ borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, alignSelf: "flex-start" },
  typeTxt:  { fontSize: 11, fontWeight: "700" },
  statusBadge: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3, alignSelf: "flex-start" },
  statusTxt:   { fontSize: 11, fontWeight: "700" },
  footer: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
  },
  footerTxt: { fontSize: 12 },
});

// ── Search / state styles ──────────────────────────────────────────────────────
const s = StyleSheet.create({
  loader:    { flex: 1, justifyContent: "center" },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, fontSize: 13, padding: 0, marginLeft: 6 },
  errorBox:    { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  errorText:   { fontSize: 14, textAlign: "center", paddingHorizontal: 32 },
  retryBtn:    { borderRadius: 10, paddingHorizontal: 28, paddingVertical: 12 },
  retryTxt:    { color: "#fff", fontWeight: "700" },
  emptyBox:    { alignItems: "center", paddingVertical: 60, minWidth: 1500 },
  emptyTxt:    { fontSize: 14, marginTop: 12 },
});