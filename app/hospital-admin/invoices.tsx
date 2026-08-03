// app/invoices/index.tsx
import AsyncStorage from "@react-native-async-storage/async-storage";
import Ionicons from "react-native-vector-icons/Ionicons";

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useMemo, useState } from "react";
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
import { useLang } from "../../context/LangContext";
import type { RootStackParamList } from "../../navigation/types";

const API_BASE = "http://68.178.167.169/fdh";

const STATUS_OPTIONS = ["All", "Draft", "Ready", "Finalized", "Settled", "Rejected"];
const TYPE_OPTIONS = ["All", "Insurance", "SelfPay"];
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

// TODO: wire this to the logged-in hospital admin's organization FHIR id.
const HOSPITAL_ORG_FHIR_ID: number | null = null;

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

// ── Defensive field picking — panel/invoice endpoints return loosely-typed
// objects, so we try several likely key spellings for each field. ──
const pick = (obj: any, keys: string[]): any => {
  if (!obj) return undefined;
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null) return obj[k];
  }
  return undefined;
};

const numOrNull = (v: any): number | null => {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
};

const formatAmount = (v: number | null) => {
  if (v === null) return "0.00";
  return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatDate = (d?: string) => {
  if (!d) return "—";
  const date = new Date(d);
  if (isNaN(date.getTime())) return String(d);
  return date.toLocaleDateString(undefined, { month: "numeric", day: "numeric", year: "numeric" });
};

interface InvoiceCardData {
  invoiceId: string;
  caseId: string;
  fdhId: string;
  patientName: string;
  encounterFhirId: string;
  organizationFhirId: string;
  status: string;
  invoiceType: string;
  createdDate: string;
  totalAmount: number | null;
}

const normalizeInvoice = (raw: any): InvoiceCardData => ({
  invoiceId: String(pick(raw, ["invoiceId", "InvoiceId", "id", "Id"]) ?? ""),
  caseId: String(pick(raw, ["caseId", "CaseId"]) ?? ""),
  fdhId: String(pick(raw, ["fdhId", "FdhId", "fdhID", "patientFdhId", "PatientFdhId"]) ?? ""),
  patientName: pick(raw, ["patientName", "PatientName", "patient", "Patient"]) ?? "—",
  encounterFhirId: String(pick(raw, ["encounterFhirId", "EncounterFhirId", "encounterId", "EncounterId"]) ?? ""),
  organizationFhirId: String(pick(raw, ["organizationFhirId", "OrganizationFhirId", "hospitalOrgFhirId", "HospitalOrgFhirId"]) ?? ""),
  status: pick(raw, ["status", "Status"]) ?? "Draft",
  invoiceType: pick(raw, ["invoiceType", "InvoiceType"]) ?? "Insurance",
  createdDate: pick(raw, ["createdDate", "CreatedDate", "createdAt", "CreatedAt", "submittedDate"]) ?? "",
  totalAmount: numOrNull(pick(raw, ["totalAmount", "TotalAmount", "invoiceTotal", "InvoiceTotal"])),
});

interface InvoiceItemRow {
  id: string;
  serviceName: string;
  serviceCode: string;
  serviceId: string;
  sampleRequired?: string;
  qty: number;
  unitPrice: number;
  total: number;
  gop: number;
  fdh: number;
  cash: number;
  taxPercent: number;
  taxAmt: number;
  discountPercent: number;
  discountAmt: number;
  itemStatus: string;
}

const normalizeItem = (raw: any): InvoiceItemRow => {
  const qty = numOrNull(pick(raw, ["quantity", "Quantity"])) ?? 1;
  const unitPrice = numOrNull(pick(raw, ["unitPrice", "UnitPrice"])) ?? 0;
  const total = numOrNull(pick(raw, ["totalPrice", "TotalPrice", "total", "Total"])) ?? qty * unitPrice;
  return {
    id: String(pick(raw, ["invoiceItemId", "InvoiceItemId", "id", "Id"]) ?? ""),
    serviceName: pick(raw, ["serviceName", "ServiceName"]) ?? "—",
    serviceCode: pick(raw, ["serviceCode", "ServiceCode"]) ?? "N/A",
    serviceId: String(pick(raw, ["hospitalServiceId", "HospitalServiceId"]) ?? "N/A"),
    sampleRequired: pick(raw, ["sampleRequired", "SampleRequired", "notes", "Notes"]),
    qty,
    unitPrice,
    total,
    gop: numOrNull(pick(raw, ["allocatedInsuranceAmount", "AllocatedInsuranceAmount"])) ?? 0,
    fdh: numOrNull(pick(raw, ["allocatedWalletAmount", "AllocatedWalletAmount"])) ?? 0,
    cash: numOrNull(pick(raw, ["allocatedCashAmount", "AllocatedCashAmount"])) ?? 0,
    taxPercent: numOrNull(pick(raw, ["taxPercent", "TaxPercent", "taxPercentage"])) ?? 0,
    taxAmt: numOrNull(pick(raw, ["taxAmount", "TaxAmount", "taxAmt"])) ?? 0,
    discountPercent: numOrNull(pick(raw, ["discountPercent", "DiscountPercent", "discountPercentage"])) ?? 0,
    discountAmt: numOrNull(pick(raw, ["discountAmount", "DiscountAmount", "discountAmt"])) ?? 0,
    itemStatus: pick(raw, ["itemStatus", "ItemStatus", "approvalStatus", "ApprovalStatus"]) ?? "Approved",
  };
};

// ── Badge color mapping ──
const statusBadgeStyle = (status: string) => {
  const s = status.toLowerCase();
  if (s.includes("reject")) return { bg: "#FEE2E2", fg: "#DC2626", bd: "#DC262640" };
  if (s.includes("settled")) return { bg: "#DCFCE7", fg: "#16A34A", bd: "#16A34A40" };
  if (s.includes("final")) return { bg: "#E0E7FF", fg: "#4F46E5", bd: "#4F46E540" };
  if (s.includes("ready")) return { bg: "#DBEAFE", fg: "#2563EB", bd: "#2563EB40" };
  if (s.includes("draft")) return { bg: "#FEF3C7", fg: "#B45309", bd: "#B4530940" };
  return { bg: "#E5E7EB", fg: "#374151", bd: "#37415140" };
};
const typeBadgeStyle = (type: string) => {
  if (/self/i.test(type)) return { bg: "#DCFCE7", fg: "#16A34A", bd: "#16A34A40" };
  return { bg: "#DBEAFE", fg: "#2563EB", bd: "#2563EB40" };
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

// ═══════════════════════════════════════════════════════════════
// Invoice Details modal — pixel-matched to reference screenshot:
// header with "Request Payment" (blue outline/filled) + "Finalize"
// (green) buttons, and a circular light-red badge with a dark-red
// X close icon. Meta grid: Invoice ID / Case ID / FDH ID row,
// Patient Name / Encounter FHIR ID / Organization FHIR ID row,
// Status / Invoice Type / Created Date row, FHIR Invoice ID row.
// Items table has WALLET / CASH payment-option sub-columns.
// ═══════════════════════════════════════════════════════════════
function InvoiceDetailsModal({
  visible, invoiceId, caseId, onClose, colors, isDark,
}: {
  visible: boolean;
  invoiceId: string | null;
  caseId: string | null;
  onClose: () => void;
  colors: any; isDark: boolean;
}) {
  const s = idsStyles(colors, isDark);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [invoice, setInvoice] = useState<any>(null);
  const [items, setItems] = useState<InvoiceItemRow[]>([]);

  const [editMode, setEditMode] = useState(false);
  const [draftItems, setDraftItems] = useState<InvoiceItemRow[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!visible || !caseId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError(null);
      setInvoice(null);
      setItems([]);
      setEditMode(false);
      try {
        const headers = await authHeaders();
        const res = await fetch(`${API_BASE}/api/v1/InsuranceCase/${caseId}/invoice`, { headers });
        const text = await res.text();
        const json = text.trim() ? JSON.parse(text) : null;
        if (cancelled) return;

        // Guard: on a non-2xx response the body is usually an error/
        // ProblemDetails object (which itself has a "status" field holding
        // the HTTP status code, e.g. 409) — never treat that as invoice data.
        if (!res.ok) {
          setInvoice(null);
          setItems([]);
          setLoadError(
            pick(json, ["title", "Title", "message", "Message", "detail", "Detail"]) ??
            `Couldn't load this invoice (${res.status}).`
          );
          return;
        }

        setInvoice(json);
        const rawItems: any[] =
          json?.items ?? json?.Items ?? json?.invoiceItems ?? json?.InvoiceItems ?? [];
        setItems(Array.isArray(rawItems) ? rawItems.map(normalizeItem) : []);
      } catch {
        if (!cancelled) {
          setInvoice(null);
          setItems([]);
          setLoadError("Couldn't load this invoice. Check your connection and try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [visible, caseId]);

  const invId = pick(invoice, ["invoiceId", "InvoiceId", "id", "Id"]) ?? invoiceId ?? "—";
  const cId = pick(invoice, ["caseId", "CaseId"]) ?? caseId ?? "—";
  const fdhId = pick(invoice, ["fdhId", "FdhId", "patientFdhId", "PatientFdhId"]) ?? "N/A";
  const patientName = pick(invoice, ["patientName", "PatientName"]) ?? "—";
  const encounterFhirId = pick(invoice, ["encounterFhirId", "EncounterFhirId", "encounterId", "EncounterId"]) ?? "N/A";
  const orgFhirId = pick(invoice, ["organizationFhirId", "OrganizationFhirId", "hospitalOrgFhirId", "HospitalOrgFhirId"]) ?? "N/A";
  const status = pick(invoice, ["status", "Status"]) ?? "Draft";
  const invoiceType = pick(invoice, ["invoiceType", "InvoiceType"]) ?? "Insurance";
  const createdDate = pick(invoice, ["createdDate", "CreatedDate", "createdAt", "CreatedAt"]);
  const fhirInvoiceId = pick(invoice, ["fhirInvoiceId", "FhirInvoiceId"]) ?? "";

  // ── Status-driven action buttons ──
  // Draft            -> Request Payment + Finalize
  // Ready to Care    -> Finalize Invoice (only)
  // Finalized        -> Execute Payment (only)
  // In Treatment     -> Finalize Invoice (only)
  const statusKey = String(status).toLowerCase();
  const [actionBusy, setActionBusy] = useState(false);

  const runAction = async (path: string) => {
    if (!invId || actionBusy) return;
    setActionBusy(true);
    try {
      const headers = await authHeaders();
      const res = await fetch(`${API_BASE}/api/v1/InsuranceCase/invoices/${invId}/${path}`, {
        method: "POST",
        headers,
      });
      if (res.ok) {
        // Reflect the new status by re-reading the invoice.
        const refreshed = await fetch(`${API_BASE}/api/v1/InsuranceCase/${caseId}/invoice`, { headers });
        const text = await refreshed.text();
        if (refreshed.ok && text.trim()) setInvoice(JSON.parse(text));
      }
    } catch {
      // best-effort
    } finally {
      setActionBusy(false);
    }
  };

  const handleRequestPayment = () => runAction("request-payment");
  const handleFinalize = () => runAction("finalize");
  const handleExecutePayment = () => runAction("execute-payment");

  type ActionBtn = { key: string; label: string; onPress: () => void; kind: "blue" | "green" };
  let actionButtons: ActionBtn[] = [];
  if (statusKey.includes("draft")) {
    actionButtons = [
      { key: "request", label: "Request Payment", onPress: handleRequestPayment, kind: "blue" },
      { key: "finalize", label: "Finalize", onPress: handleFinalize, kind: "green" },
    ];
  } else if (statusKey.includes("ready") || statusKey.includes("treatment")) {
    actionButtons = [
      { key: "finalize", label: "Finalize Invoice", onPress: handleFinalize, kind: "green" },
    ];
  } else if (statusKey.includes("finaliz")) {
    actionButtons = [
      { key: "execute", label: "Execute Payment", onPress: handleExecutePayment, kind: "blue" },
    ];
  }

  // ── Edit Invoice ──
  const handleOpenEdit = () => {
    setDraftItems(items.map(it => ({ ...it })));
    setEditMode(true);
  };

  const handleCancelEdit = () => {
    setDraftItems([]);
    setEditMode(false);
  };

  const updateDraftField = (idx: number, field: "qty" | "unitPrice" | "fdh" | "cash", raw: string) => {
    const n = raw === "" ? 0 : Number(raw);
    setDraftItems(prev => prev.map((it, i) => {
      if (i !== idx) return it;
      const next = { ...it, [field]: isNaN(n) ? 0 : n };
      next.total = next.qty * next.unitPrice;
      return next;
    }));
  };

  const handleAddDraftItem = () => {
    setDraftItems(prev => [
      ...prev,
      {
        id: `new-${Date.now()}`,
        serviceName: "New Service",
        serviceCode: "N/A",
        serviceId: "N/A",
        qty: 1,
        unitPrice: 0,
        total: 0,
        gop: 0,
        fdh: 0,
        cash: 0,
        taxPercent: 0,
        taxAmt: 0,
        discountPercent: 0,
        discountAmt: 0,
        itemStatus: "Pending",
      },
    ]);
  };

  const handleDeleteDraftItem = async (idx: number) => {
    const target = draftItems[idx];
    setDraftItems(prev => prev.filter((_, i) => i !== idx));
    if (target?.id && !String(target.id).startsWith("new-")) {
      try {
        const headers = await authHeaders();
        await fetch(`${API_BASE}/api/v1/InsuranceCase/invoices/${invId}/items/${target.id}`, {
          method: "DELETE",
          headers,
        });
      } catch {
        // best-effort
      }
    }
  };

  const handleSaveEdit = async () => {
    setSavingEdit(true);
    try {
      const headers = await authHeaders();
      await Promise.all(draftItems.map(it => {
        const isNew = String(it.id).startsWith("new-");
        const body = JSON.stringify({
          serviceName: it.serviceName,
          serviceCode: it.serviceCode,
          quantity: it.qty,
          unitPrice: it.unitPrice,
          totalPrice: it.total,
          allocatedWalletAmount: it.fdh,
          allocatedCashAmount: it.cash,
        });
        const url = isNew
          ? `${API_BASE}/api/v1/InsuranceCase/invoices/${invId}/items`
          : `${API_BASE}/api/v1/InsuranceCase/invoices/${invId}/items/${it.id}`;
        return fetch(url, { method: isNew ? "POST" : "PUT", headers, body }).catch(() => null);
      }));
      setItems(draftItems);
      setEditMode(false);
    } finally {
      setSavingEdit(false);
    }
  };

  const walletTotal = (editMode ? draftItems : items).reduce((sum, it) => sum + (it.fdh || 0), 0);
  const cashTotal = (editMode ? draftItems : items).reduce((sum, it) => sum + (it.cash || 0), 0);
  const itemsTotal = (editMode ? draftItems : items).reduce((sum, it) => sum + (it.total || 0), 0);

  const displayItems = editMode ? draftItems : items;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={s.card}>
          <View style={s.header}>
            <View style={s.headerTopRow}>
              <Text style={s.title}>Invoice Details</Text>
              <TouchableOpacity style={s.closeCircle} onPress={onClose} activeOpacity={0.7}>
                <Ionicons name="close" size={16} color="#B91C1C" />
              </TouchableOpacity>
            </View>
            {actionButtons.length > 0 && (
              <View style={s.headerActionsRow}>
                {actionButtons.map(btn => (
                  <TouchableOpacity
                    key={btn.key}
                    style={[btn.kind === "green" ? s.finalizeBtn : s.requestBtn, actionBusy && s.btnDisabled]}
                    onPress={btn.onPress}
                    disabled={actionBusy}
                    activeOpacity={0.85}
                  >
                    {actionBusy ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text style={btn.kind === "green" ? s.finalizeBtnText : s.requestBtnText}>{btn.label}</Text>
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          {loading ? (
            <View style={{ paddingVertical: 40, alignItems: "center" }}>
              <ActivityIndicator color={colors.primary ?? "#2563EB"} />
            </View>
          ) : loadError ? (
            <View style={{ padding: 24, alignItems: "center" }}>
              <Ionicons name="alert-circle-outline" size={28} color="#DC2626" />
              <Text style={s.errorText}>{loadError}</Text>
            </View>
          ) : (
            <ScrollView style={s.body} contentContainerStyle={{ paddingBottom: 20 }}>
              <View style={s.metaGrid}>
                <MetaCell label="Invoice ID:" value={String(invId)} mono />
                <MetaCell label="Case ID:" value={String(cId)} mono />
                <MetaCell label="FDH ID:" value={String(fdhId)} mono />
              </View>

              <View style={s.metaGrid}>
                <MetaCell label="Patient Name:" value={String(patientName)} />
                <MetaCell label="Encounter FHIR ID:" value={String(encounterFhirId)} />
                <MetaCell label="Organization FHIR ID:" value={String(orgFhirId)} />
              </View>

              <View style={s.metaGrid}>
                <View style={s.metaCellWrap}>
                  <Text style={s.metaLabel}>Status:</Text>
                  <View style={{ marginTop: 4 }}>
                    <Badge label={String(status)} kind={statusBadgeStyle(String(status))} />
                  </View>
                </View>
                <MetaCell label="Invoice Type:" value={String(invoiceType)} />
                <MetaCell label="Created Date:" value={formatDate(createdDate)} />
              </View>

              <View style={[s.metaGrid, { borderBottomWidth: 0 }]}>
                <MetaCell label="FHIR Invoice ID:" value={fhirInvoiceId ? String(fhirInvoiceId) : "—"} />
              </View>

              <View style={s.itemsHeaderRow}>
                <Text style={s.itemsHeaderTitle}>Invoice Items ({displayItems.length})</Text>
                {editMode ? (
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <TouchableOpacity style={s.cancelBtn} onPress={handleCancelEdit} activeOpacity={0.85} disabled={savingEdit}>
                      <Text style={s.cancelBtnText}>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.saveBtn} onPress={handleSaveEdit} activeOpacity={0.85} disabled={savingEdit}>
                      {savingEdit ? <ActivityIndicator size="small" color="#fff" /> : <Text style={s.saveBtnText}>Save & Close</Text>}
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity style={s.editBtn} onPress={handleOpenEdit} activeOpacity={0.85}>
                    <Text style={s.editBtnText}>Edit Invoice</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={s.table}>
                <View style={[s.tRow, s.tHeadRow]}>
                  <Text style={[s.tCell, s.tHeadText, { flex: 2.4 }]}>Service</Text>
                  <Text style={[s.tCell, s.tHeadText, s.tCenter, { flex: 0.7 }]}>Qty</Text>
                  <Text style={[s.tCell, s.tHeadText, s.tRight, { flex: 1.1 }]}>Unit Price</Text>
                  <Text style={[s.tCell, s.tHeadText, s.tRight, { flex: 1.1 }]}>Total</Text>
                  <Text style={[s.tCell, s.tHeadText, s.tCenter, { flex: editMode ? 1.9 : 1.6 }]}>Payment Options</Text>
                  {editMode && <Text style={[s.tCell, s.tHeadText, s.tCenter, { flex: 0.6 }]} />}
                </View>
                <View style={[s.tRow, s.tSubHeadRow]}>
                  <View style={{ flex: 2.4 }} />
                  <View style={{ flex: 0.7 }} />
                  <View style={{ flex: 1.1 }} />
                  <View style={{ flex: 1.1 }} />
                  <Text style={[s.tCell, s.tSubHeadText, s.tCenter, { flex: editMode ? 0.95 : 0.8 }]}>WALLET</Text>
                  <Text style={[s.tCell, s.tSubHeadText, s.tCenter, { flex: editMode ? 0.95 : 0.8 }]}>CASH</Text>
                  {editMode && <View style={{ flex: 0.6 }} />}
                </View>

                {displayItems.length === 0 ? (
                  <Text style={s.emptyText}>No invoice items found.</Text>
                ) : (
                  displayItems.map((it, idx) => (
                    <View key={it.id || idx} style={[s.tRow, s.tDataRow]}>
                      <View style={{ flex: 2.4 }}>
                        <Text style={s.serviceName}>{it.serviceName}</Text>
                        <Text style={s.serviceMeta}>Code: {it.serviceCode}</Text>
                        <Text style={s.serviceMeta}>ID: {it.serviceId}</Text>
                        {!!it.sampleRequired && (
                          <Text style={s.serviceMetaItalic}>{it.sampleRequired}</Text>
                        )}
                      </View>

                      {editMode ? (
                        <>
                          <TextInput
                            style={[s.tInput, { flex: 0.7 }]}
                            keyboardType="numeric"
                            value={String(it.qty)}
                            onChangeText={v => updateDraftField(idx, "qty", v)}
                          />
                          <TextInput
                            style={[s.tInput, { flex: 1.1 }]}
                            keyboardType="numeric"
                            value={String(it.unitPrice)}
                            onChangeText={v => updateDraftField(idx, "unitPrice", v)}
                          />
                          <Text style={[s.tCell, s.tRight, s.tBold, { flex: 1.1 }]}>PKR {formatAmount(it.total)}</Text>
                          <TextInput
                            style={[s.tInput, { flex: 0.95 }]}
                            keyboardType="numeric"
                            placeholder="0.00"
                            value={it.fdh ? String(it.fdh) : ""}
                            onChangeText={v => updateDraftField(idx, "fdh", v)}
                          />
                          <TextInput
                            style={[s.tInput, { flex: 0.95 }]}
                            keyboardType="numeric"
                            placeholder="0.00"
                            value={it.cash ? String(it.cash) : ""}
                            onChangeText={v => updateDraftField(idx, "cash", v)}
                          />
                          <TouchableOpacity
                            style={[s.rowDeleteBtn, { flex: 0.6 }]}
                            onPress={() => handleDeleteDraftItem(idx)}
                            activeOpacity={0.75}
                          >
                            <Ionicons name="trash-outline" size={16} color="#DC2626" />
                          </TouchableOpacity>
                        </>
                      ) : (
                        <>
                          <Text style={[s.tCell, s.tCenter, { flex: 0.7 }]}>{it.qty}</Text>
                          <Text style={[s.tCell, s.tRight, { flex: 1.1 }]}>PKR {formatAmount(it.unitPrice)}</Text>
                          <Text style={[s.tCell, s.tRight, s.tBold, { flex: 1.1 }]}>PKR {formatAmount(it.total)}</Text>
                          <Text style={[s.tCell, s.tCenter, { flex: 0.8 }]}>{formatAmount(it.fdh)}</Text>
                          <Text style={[s.tCell, s.tCenter, { flex: 0.8 }]}>{formatAmount(it.cash)}</Text>
                        </>
                      )}
                    </View>
                  ))
                )}
              </View>

              {editMode && (
                <TouchableOpacity style={s.addItemBtn} onPress={handleAddDraftItem} activeOpacity={0.8}>
                  <Ionicons name="add-circle-outline" size={16} color="#1D4ED8" />
                  <Text style={s.addItemText}>Add New Item</Text>
                </TouchableOpacity>
              )}

              <View style={s.summaryRow}>
                <View style={s.summaryCard}>
                  <Text style={s.summaryCardTitle}>FDH WALLET</Text>
                  <Text style={s.summaryCardValue}>PKR {formatAmount(walletTotal)}</Text>
                </View>
                <View style={s.summaryCard}>
                  <Text style={s.summaryCardTitle}>CASH</Text>
                  <Text style={s.summaryCardValue}>PKR {formatAmount(cashTotal)}</Text>
                </View>
                <View style={[s.summaryCard, s.summaryCardTotal]}>
                  <Text style={s.summaryCardTitle}>NET AMOUNT</Text>
                  <Text style={s.summaryCardValue}>PKR {formatAmount(itemsTotal)}</Text>
                </View>
              </View>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

function MetaCell({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <View style={idsRowStyles.metaCellWrap}>
      <Text style={idsRowStyles.metaLabel}>{label}</Text>
      <Text style={[idsRowStyles.metaValue, mono && idsRowStyles.metaMono]} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}
const idsRowStyles = StyleSheet.create({
  metaCellWrap: { flex: 1, minWidth: 150, paddingRight: 10, marginBottom: 14 },
  metaLabel: { fontSize: 12, fontWeight: "700", color: "#1D4ED8" },
  metaValue: { fontSize: 13, color: "#111827", marginTop: 3 },
  metaMono: { fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 11, color: "#374151" },
});

function idsStyles(colors: any, isDark: boolean) {
  const TEXT = colors.text ?? (isDark ? "#F1F5F9" : "#111827");
  const SURFACE = isDark ? "#111827" : "#FFFFFF";
  const BORDER = isDark ? "#1E293B" : "#E5E7EB";
  return StyleSheet.create({
    overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", alignItems: "center", padding: 16 },
    card: {
      width: "100%", maxWidth: 760, maxHeight: "90%", backgroundColor: SURFACE, borderRadius: 10, overflow: "hidden",
      shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.2, shadowRadius: 24, elevation: 24,
    },
    header: {
      paddingHorizontal: 20, paddingTop: 16, paddingBottom: 14,
      borderBottomWidth: 1, borderBottomColor: BORDER,
    },
    headerTopRow: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    },
    headerActionsRow: {
      flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12,
    },
    title: { fontSize: 19, fontWeight: "800", color: "#1F2937" },

    // Request Payment — solid blue pill button, shares row width with Finalize
    requestBtn: {
      flex: 1, minWidth: 140, backgroundColor: "#2563EB", borderRadius: 6,
      paddingHorizontal: 14, paddingVertical: 10, alignItems: "center",
    },
    requestBtnText: { color: "#fff", fontSize: 13, fontWeight: "600" },

    // Finalize — solid green pill button
    finalizeBtn: {
      flex: 1, minWidth: 140, backgroundColor: "#059669", borderRadius: 6,
      paddingHorizontal: 16, paddingVertical: 10, alignItems: "center",
    },
    finalizeBtnText: { color: "#fff", fontSize: 13, fontWeight: "600" },

    btnDisabled: { opacity: 0.45 },

    // Close: dark-red X icon on a light-red circular background
    closeCircle: {
      width: 30, height: 30, borderRadius: 15,
      backgroundColor: "#FEE2E2",
      alignItems: "center", justifyContent: "center",
      marginLeft: 10,
    },

    errorText: { fontSize: 13, color: "#DC2626", textAlign: "center", marginTop: 8 },

    metaCellWrap: { flex: 1, minWidth: 150, paddingRight: 10, marginBottom: 14 },
    metaLabel: { fontSize: 12, fontWeight: "700", color: "#1D4ED8" },
    body: { paddingHorizontal: 20, paddingTop: 16 },
    metaGrid: {
      flexDirection: "row", flexWrap: "wrap",
      borderBottomWidth: 1, borderBottomColor: BORDER, paddingBottom: 2, marginBottom: 10,
    },
    itemsHeaderRow: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10, marginTop: 6,
    },
    itemsHeaderTitle: { fontSize: 15, fontWeight: "800", color: "#1D4ED8" },
    editBtn: { backgroundColor: "#3730A3", borderRadius: 6, paddingHorizontal: 14, paddingVertical: 8 },
    editBtnText: { color: "#fff", fontSize: 12, fontWeight: "700" },
    cancelBtn: { backgroundColor: isDark ? "#1E293B" : "#F3F4F6", borderRadius: 6, paddingHorizontal: 14, paddingVertical: 8 },
    cancelBtnText: { color: TEXT, fontSize: 12, fontWeight: "700" },
    saveBtn: { backgroundColor: "#059669", borderRadius: 6, paddingHorizontal: 14, paddingVertical: 8, minWidth: 96, alignItems: "center" },
    saveBtnText: { color: "#fff", fontSize: 12, fontWeight: "700" },
    table: { borderWidth: 1, borderColor: BORDER, borderRadius: 8, overflow: "hidden" },
    tRow: { flexDirection: "row", alignItems: "center" },
    tHeadRow: { backgroundColor: isDark ? "#1E293B" : "#F9FAFB", paddingVertical: 10 },
    tSubHeadRow: { backgroundColor: isDark ? "#1E293B" : "#F9FAFB", paddingBottom: 8 },
    tSubHeadText: { fontSize: 10, fontWeight: "700", color: "#6B7280", letterSpacing: 0.3 },
    tDataRow: {
      alignItems: "flex-start", paddingVertical: 12,
      borderTopWidth: 1, borderTopColor: BORDER,
    },
    tHeadText: { fontSize: 12, fontWeight: "700", color: "#374151" },
    tCell: { fontSize: 12, color: TEXT, paddingHorizontal: 6 },
    tCenter: { textAlign: "center" },
    tRight: { textAlign: "right" },
    tBold: { fontWeight: "800", color: "#1D4ED8" },
    serviceName: { fontSize: 13, fontWeight: "700", color: TEXT, paddingHorizontal: 6 },
    serviceMeta: { fontSize: 10, color: "#9CA3AF", paddingHorizontal: 6 },
    serviceMetaItalic: { fontSize: 10, color: "#9CA3AF", fontStyle: "italic", paddingHorizontal: 6 },
    emptyText: { fontSize: 13, color: "#9CA3AF", textAlign: "center", paddingVertical: 20 },

    // Edit-mode inline inputs
    tInput: {
      marginHorizontal: 4, borderWidth: 1, borderColor: BORDER, borderRadius: 6,
      paddingHorizontal: 6, paddingVertical: 6, fontSize: 12, color: TEXT,
      textAlign: "center", backgroundColor: isDark ? "#0D1117" : "#FFFFFF",
    },
    rowDeleteBtn: { alignItems: "center", justifyContent: "center", paddingVertical: 6 },
    addItemBtn: {
      flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start",
      marginTop: 10,
    },
    addItemText: { color: "#1D4ED8", fontSize: 13, fontWeight: "700" },

    summaryRow: { flexDirection: "row", gap: 10, marginTop: 16, flexWrap: "wrap" },
    summaryCard: {
      flex: 1, minWidth: 140, borderWidth: 1, borderColor: BORDER, borderRadius: 8,
      padding: 12, backgroundColor: isDark ? "#1E293B" : "#F9FAFB",
    },
    summaryCardTotal: { backgroundColor: isDark ? "#0C4A6E" : "#EFF6FF", borderColor: "#2563EB40" },
    summaryCardTitle: { fontSize: 10, fontWeight: "700", color: "#6B7280", letterSpacing: 0.3 },
    summaryCardValue: { fontSize: 15, fontWeight: "800", color: TEXT, marginTop: 4 },
  });
}

// ═══════════════════════════════════════════════════════════════
// Search bar with a filter icon button — the icon opens the
// slide-in Filters sidebar (FilterSidebarPanel below).
// ═══════════════════════════════════════════════════════════════
function SearchBar({
  search, setSearch, onSearchSubmit, onOpenFilters, filtersActive,
  colors, isDark,
}: {
  search: string; setSearch: (v: string) => void; onSearchSubmit: () => void;
  onOpenFilters: () => void; filtersActive: boolean;
  colors: any; isDark: boolean;
}) {
  const s = searchBarStyles(colors, isDark);
  return (
    <View style={s.bar}>
      <View style={s.searchRow}>
        <Ionicons name="search-outline" size={16} color={isDark ? "#64748B" : "#9CA3AF"} />
        <TextInput
          style={s.searchInput}
          placeholder="Search by Patient…"
          placeholderTextColor={isDark ? "#475569" : "#9CA3AF"}
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={onSearchSubmit}
          returnKeyType="search"
        />
      </View>
      <TouchableOpacity style={s.filterBtn} onPress={onOpenFilters} activeOpacity={0.8}>
        <Ionicons name="options-outline" size={18} color={colors.primary ?? "#2563EB"} />
        {filtersActive && <View style={s.filterDot} />}
      </TouchableOpacity>
    </View>
  );
}

function searchBarStyles(colors: any, isDark: boolean) {
  const BORDER = isDark ? "#1E293B" : "#E5E7EB";
  const TEXT = colors.text ?? (isDark ? "#F1F5F9" : "#111827");
  const SURFACE = isDark ? "#111827" : "#FFFFFF";
  return StyleSheet.create({
    bar: {
      flexDirection: "row", alignItems: "center", gap: 10,
      backgroundColor: SURFACE, borderBottomWidth: 1, borderBottomColor: BORDER,
      paddingHorizontal: 14, paddingVertical: 10,
    },
    searchRow: {
      flex: 1, flexDirection: "row", alignItems: "center", gap: 8,
      borderWidth: 1, borderColor: BORDER, borderRadius: 8,
      paddingHorizontal: 10, paddingVertical: Platform.OS === "android" ? 7 : 9,
      backgroundColor: isDark ? "#1E293B" : "#F9FAFB",
    },
    searchInput: { flex: 1, fontSize: 13, color: TEXT, padding: 0 },
    filterBtn: {
      width: 38, height: 38, borderRadius: 8,
      borderWidth: 1, borderColor: BORDER,
      alignItems: "center", justifyContent: "center",
      backgroundColor: isDark ? "#1E293B" : "#FFFFFF",
    },
    filterDot: {
      position: "absolute", top: 6, right: 6,
      width: 7, height: 7, borderRadius: 3.5,
      backgroundColor: "#EF4444",
    },
  });
}

// ═══════════════════════════════════════════════════════════════
// Slide-in Filters panel — opens from the right when the filter
// icon (next to the search bar) is tapped; backdrop tap closes it.
// ═══════════════════════════════════════════════════════════════
function FilterSidebarPanel({
  visible, onClose,
  statusFilter, setStatusFilter,
  typeFilter, setTypeFilter,
  onApply,
  colors, isDark,
}: {
  visible: boolean; onClose: () => void;
  statusFilter: string; setStatusFilter: (v: string) => void;
  typeFilter: string; setTypeFilter: (v: string) => void;
  onApply: () => void;
  colors: any; isDark: boolean;
}) {
  const s = sidebarStyles(colors, isDark);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.overlayRow}>
        <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={s.sidebar}>
          <View style={s.sidebarHeader}>
            <Text style={s.sectionTitle}>Filters</Text>
            <TouchableOpacity style={s.closeBtn} onPress={onClose} activeOpacity={0.7}>
              <Ionicons name="close" size={16} color="#B91C1C" />
            </TouchableOpacity>
          </View>

          <ScrollView>
            <Text style={s.fieldLabel}>Status</Text>
            <View style={s.optionGroup}>
              {STATUS_OPTIONS.map(opt => (
                <TouchableOpacity
                  key={opt}
                  style={[s.optionRow, statusFilter === opt && s.optionRowActive]}
                  onPress={() => setStatusFilter(opt)}
                  activeOpacity={0.8}
                >
                  <Text style={[s.optionText, statusFilter === opt && s.optionTextActive]}>{opt}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.fieldLabel}>Type</Text>
            <View style={s.optionGroup}>
              {TYPE_OPTIONS.map(opt => (
                <TouchableOpacity
                  key={opt}
                  style={[s.optionRow, typeFilter === opt && s.optionRowActive]}
                  onPress={() => setTypeFilter(opt)}
                  activeOpacity={0.8}
                >
                  <Text style={[s.optionText, typeFilter === opt && s.optionTextActive]}>{opt}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          <TouchableOpacity
            style={s.applyBtn}
            onPress={() => { onApply(); onClose(); }}
            activeOpacity={0.85}
          >
            <Text style={s.applyBtnText}>Apply Filters</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

function sidebarStyles(colors: any, isDark: boolean) {
  const BORDER = isDark ? "#1E293B" : "#E5E7EB";
  const TEXT = colors.text ?? (isDark ? "#F1F5F9" : "#111827");
  const SURFACE = isDark ? "#111827" : "#FFFFFF";
  const PRIMARY = colors.primary ?? "#2563EB";
  const MUTED = colors.textMuted ?? (isDark ? "#64748B" : "#9CA3AF");
  return StyleSheet.create({
    overlayRow: { flex: 1, flexDirection: "row" },
    backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)" },
    sidebar: {
      width: 260, height: "100%", backgroundColor: SURFACE,
      borderLeftWidth: 1, borderLeftColor: BORDER,
      paddingHorizontal: 16, paddingTop: 18, paddingBottom: 16,
      shadowColor: "#000", shadowOffset: { width: -4, height: 0 },
      shadowOpacity: 0.15, shadowRadius: 12, elevation: 16,
    },
    sidebarHeader: {
      flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      marginBottom: 16,
    },
    closeBtn: {
      width: 28, height: 28, borderRadius: 14,
      backgroundColor: "#FEE2E2",
      alignItems: "center", justifyContent: "center",
    },
    sectionTitle: { fontSize: 15, fontWeight: "800", color: TEXT },
    fieldLabel: { fontSize: 11, fontWeight: "700", color: MUTED, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 6, marginTop: 14 },
    optionGroup: { gap: 2 },
    optionRow: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 6 },
    optionRowActive: { backgroundColor: PRIMARY + "18" },
    optionText: { fontSize: 13, color: TEXT },
    optionTextActive: { color: PRIMARY, fontWeight: "700" },
    applyBtn: {
      backgroundColor: PRIMARY, borderRadius: 8, paddingVertical: 12, alignItems: "center", marginTop: 12,
    },
    applyBtnText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  });
}

// ═══════════════════════════════════════════════════════════════
// Main screen
// ═══════════════════════════════════════════════════════════════
export default function InvoicesScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors, theme } = useLang();
  const isDark = theme === "dark";
  const s = styles(colors, isDark);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [pageSizeOpen, setPageSizeOpen] = useState(false);

  const [items, setItems] = useState<InvoiceCardData[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);

  const [detailsVisible, setDetailsVisible] = useState(false);
  const [activeInvoiceId, setActiveInvoiceId] = useState<string | null>(null);
  const [activeCaseId, setActiveCaseId] = useState<string | null>(null);

  const fetchInvoices = useCallback(async (targetPage: number) => {
    setLoading(true);
    try {
      const headers = await authHeaders();
      const params = new URLSearchParams();
      params.set("Page", String(targetPage));
      params.set("PageSize", String(pageSize));
      if (search.trim()) params.set("PatientSearch", search.trim());

      // Unsettled invoices for this hospital, which carries invoice + case info.
      const url = HOSPITAL_ORG_FHIR_ID
        ? `${API_BASE}/api/v1/InsuranceCase/invoices/hospital/${HOSPITAL_ORG_FHIR_ID}/unsettled?${params.toString()}`
        : `${API_BASE}/api/v1/InsuranceCase/list/panel?${params.toString()}`;

      const res = await fetch(url, { headers });
      const text = await res.text();
      const json = text.trim() ? JSON.parse(text) : null;

      let list: any[] =
        json?.items ?? json?.data ?? json?.results ?? (Array.isArray(json) ? json : []) ?? [];
      const totalCount =
        json?.total ?? json?.totalCount ?? json?.Total ?? json?.TotalCount ?? list.length;

      let normalized = list.map(normalizeInvoice);

      if (statusFilter !== "All") {
        normalized = normalized.filter(i => i.status.toLowerCase() === statusFilter.toLowerCase());
      }
      if (typeFilter !== "All") {
        normalized = normalized.filter(i => i.invoiceType.toLowerCase() === typeFilter.toLowerCase());
      }

      setItems(normalized);
      setTotal(Number(totalCount) || normalized.length);
      setPage(targetPage);
    } catch {
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [pageSize, search, statusFilter, typeFilter]);

  useEffect(() => {
    fetchInvoices(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageSize, statusFilter, typeFilter]);

  const handleSearchSubmit = () => fetchInvoices(1);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchInvoices(page);
  };

  const handleCardPress = (invoiceId: string, caseId: string) => {
    setActiveInvoiceId(invoiceId);
    setActiveCaseId(caseId);
    setDetailsVisible(true);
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

  const renderCard = ({ item }: { item: InvoiceCardData }) => (
    <TouchableOpacity
      style={s.card}
      activeOpacity={0.85}
      onPress={() => handleCardPress(item.invoiceId, item.caseId)}
    >
      <View style={s.cardTopRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.patientName} numberOfLines={1}>{item.patientName}</Text>
          <Text style={s.patientId} numberOfLines={1}>{item.fdhId || item.invoiceId}</Text>
        </View>
        <Badge label={item.invoiceType} kind={typeBadgeStyle(item.invoiceType)} />
      </View>

      <View style={s.cardBadgeRow}>
        <Badge label={item.status} kind={statusBadgeStyle(item.status)} />
        <View style={s.dateChip}>
          <Text style={s.dateChipText}>{formatDate(item.createdDate)}</Text>
        </View>
      </View>

      <View style={s.cardAmountsRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.amountLabel}>Total Amount</Text>
          <Text style={s.amountValue}>PKR {formatAmount(item.totalAmount)}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.safeArea}>

        {/* ── HEADER (same as Pre Intimations) ── */}
        <View style={s.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={s.backBox}>
            <Ionicons name="arrow-back" size={18} color={colors.primary ?? "#2563EB"} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={s.headerTitle}>Invoices</Text>
            <Text style={s.headerSub}>
              An overview of invoices for your hospital.
            </Text>
          </View>
        </View>

        {/* ── SEARCH BAR + FILTER ICON ── */}
        <SearchBar
          search={search}
          setSearch={setSearch}
          onSearchSubmit={handleSearchSubmit}
          onOpenFilters={() => setFiltersOpen(true)}
          filtersActive={statusFilter !== "All" || typeFilter !== "All"}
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
            keyExtractor={(item, idx) => item.invoiceId || String(idx)}
            renderItem={renderCard}
            contentContainerStyle={s.listContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
            ListEmptyComponent={
              <View style={{ paddingVertical: 60, alignItems: "center" }}>
                <Text style={{ color: isDark ? "#64748B" : "#9CA3AF" }}>No invoices found.</Text>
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
              <View style={s.pageSizeDrop}>
                {PAGE_SIZE_OPTIONS.map(n => (
                  <TouchableOpacity
                    key={n}
                    style={s.pageSizeDropItem}
                    onPress={() => { setPageSize(n); setPageSizeOpen(false); }}
                  >
                    <Text style={s.pageSizeDropText}>{n}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          <View style={s.pagerRow}>
            <TouchableOpacity disabled={page <= 1} onPress={() => fetchInvoices(1)} style={s.pagerBtn}>
              <Text style={[s.pagerText, page <= 1 && s.pagerTextDisabled]}>First</Text>
            </TouchableOpacity>
            <TouchableOpacity disabled={page <= 1} onPress={() => fetchInvoices(page - 1)} style={s.pagerBtn}>
              <Text style={[s.pagerText, page <= 1 && s.pagerTextDisabled]}>Prev</Text>
            </TouchableOpacity>
            {pageNumbers.map(n => (
              <TouchableOpacity
                key={n}
                onPress={() => fetchInvoices(n)}
                style={[s.pagerBtn, n === page && s.pagerBtnActive]}
              >
                <Text style={[s.pagerText, n === page && s.pagerTextActive]}>{n}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity disabled={page >= totalPages} onPress={() => fetchInvoices(page + 1)} style={s.pagerBtn}>
              <Text style={[s.pagerText, page >= totalPages && s.pagerTextDisabled]}>Next</Text>
            </TouchableOpacity>
            <TouchableOpacity disabled={page >= totalPages} onPress={() => fetchInvoices(totalPages)} style={s.pagerBtn}>
              <Text style={[s.pagerText, page >= totalPages && s.pagerTextDisabled]}>Last</Text>
            </TouchableOpacity>
          </View>
        </View>

        <FilterSidebarPanel
          visible={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          typeFilter={typeFilter}
          setTypeFilter={setTypeFilter}
          onApply={handleSearchSubmit}
          colors={colors}
          isDark={isDark}
        />

        <InvoiceDetailsModal
          visible={detailsVisible}
          invoiceId={activeInvoiceId}
          caseId={activeCaseId}
          onClose={() => setDetailsVisible(false)}
          colors={colors}
          isDark={isDark}
        />

      </SafeAreaView>
    </SafeAreaProvider>
  );
}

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

    listContent: { padding: 14, paddingBottom: 24 },

    card: {
      backgroundColor: SURFACE, borderRadius: 12, borderWidth: 1, borderColor: BORDER,
      padding: 14, marginBottom: 12,
    },
    cardTopRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 8 },
    patientName: { fontSize: 14, fontWeight: "700", color: TEXT },
    patientId:   { fontSize: 11, color: MUTED, marginTop: 1 },

    cardBadgeRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 10 },
    dateChip: {
      backgroundColor: isDark ? "#1E293B" : "#F3F4F6", borderRadius: 6,
      paddingHorizontal: 8, paddingVertical: 3,
    },
    dateChipText: { fontSize: 10, color: MUTED, fontWeight: "600" },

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
    pageSizeDrop: {
      position: "absolute", bottom: "100%", left: 0, minWidth: 120,
      borderWidth: 1, borderColor: BORDER, borderRadius: 8,
      backgroundColor: SURFACE, marginBottom: 4,
      shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.12, shadowRadius: 6, elevation: 10,
    },
    pageSizeDropItem: { paddingHorizontal: 14, paddingVertical: 10 },
    pageSizeDropText: { fontSize: 13, color: TEXT },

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