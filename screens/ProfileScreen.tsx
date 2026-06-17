import Ionicons from "react-native-vector-icons/Ionicons";

import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";
import { useThemeLanguage } from "../context/LangContext";
import type { RootStackParamList } from "../navigation/types";
import { getToken } from "../services/authStorage";

// ── API config ────────────────────────────────────────────────────────────────
// TODO: replace with your real API host, e.g. "https://api.fdh-admin.com/api/v1"
const BASE_URL =  "http://68.178.167.169/fdh";

async function apiGet(path: string, params?: Record<string, any>) {
  let url = `${BASE_URL}${path}`;
  if (params) {
    const qs = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== null)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
      .join("&");
    if (qs) url += `?${qs}`;
  }

  const token = await getToken();
  console.log("GET", url, "token present:", !!token);

  const res = await fetch(url, {
    method: "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  const text = await res.text();
  console.log("Response", res.status, text.slice(0, 300));

  if (!res.ok) {
    throw new Error(`GET ${path} failed: ${res.status} ${res.statusText} — ${text}`);
  }

  return text ? JSON.parse(text) : null;
}

async function apiPost(path: string, body?: any) {
  const url = `${BASE_URL}${path}`;
  const token = await getToken();
  console.log("POST", url, "token present:", !!token, "body:", body);

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  console.log("Response", res.status, text.slice(0, 300));

  if (!res.ok) {
    throw new Error(`POST ${path} failed: ${res.status} ${res.statusText} — ${text}`);
  }

  return text ? JSON.parse(text) : null;
}

// ── Types ─────────────────────────────────────────────────────────────────────
type TabKey = "profile" | "docs" | "employees";

interface CorporateProfile {
  corporateName: string;
  yearOfEstablishment: string;
  corporateType: string;
  website: string;
  opdApproval: string;
  ipdApproval: string;
  streetAddress: string;
  city: string;
  province: string;
  postalCode: string;
  preferredCommunication: string;
  adminCnic: string;
  adminFullName: string;
  registrationNtnNo: string;
  officialDomainEmail: string;
  primaryContact: string;
  designation: string;
  email: string;
  mobile: string;
  paymentMethod: string;
  estimatedWalletLimit: string;
  accountTitle: string;
  accountNumber: string;
  branchCode: string;
  secpRegistrationNo: string;
}

interface CorporateDoc {
  uploadedFileId: string;
  documentId: string;
  title: string;
  updatedAt: string;
}

interface EmployeeRow {
  patientUserId: string;
  name: string;
  company: string;
  policyNo: string;
  relation: string;
  policyStatus: string;
  opdLimit: number;
  ipdLimit: number;
  folioNumber: string;
  category: string;
  doc: string;
  endDate: string;
}

// ── Palette ───────────────────────────────────────────────────────────────────
const PRIMARY = "#1A56A4";
const SUCCESS = "#10B981";
const BORDER = "#E5E7EB";
const MUTED = "#9CA3AF";
const TEXT = "#111827";
const SURF = "#F9FAFB";
const WHITE = "#FFFFFF";

const TABS: { key: TabKey; label: string }[] = [
  { key: "profile", label: "Profile" },
  { key: "docs", label: "Agreement & Docs" },
  { key: "employees", label: "Employees" },
];

// ── Reusable field ────────────────────────────────────────────────────────────
function ReadField({ label, value }: { label: string; value?: string }) {
  return (
    <View style={s.field}>
      <Text style={s.fieldLabel}>{label}</Text>
      <View style={s.fieldBox}>
        <Text style={s.fieldValue} numberOfLines={1}>
          {value && value.length > 0 ? value : "—"}
        </Text>
      </View>
    </View>
  );
}

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={s.sectionCard}>
      <Text style={s.sectionTitle}>{title}</Text>
      <View style={s.sectionDivider} />
      {children}
    </View>
  );
}

// ── Profile Tab (static — no API call) ───────────────────────────────────────
const STATIC_PROFILE: CorporateProfile = {
  corporateName: "Sample Insurance CO",
  yearOfEstablishment: "2000",
  corporateType: "public",
  website: "www.agico.com.pk",
  opdApproval: "Auto",
  ipdApproval: "Manual",
  streetAddress: "AWT Rawalpindi, Rawalpindi, punjab",
  city: "Rawalpindi",
  province: "punjab",
  postalCode: "46000",
  preferredCommunication: "Auto",
  adminCnic: "",
  adminFullName: "Haroon R",
  registrationNtnNo: "SEC4567",
  officialDomainEmail: "haroon.rafiq@agico.com.pk",
  primaryContact: "Haroon R",
  designation: "",
  email: "haroon.rafiq@agico.com.pk",
  mobile: "Haroon",
  paymentMethod: "Pre-deposit",
  estimatedWalletLimit: "5000000",
  accountTitle: "Sample",
  accountNumber: "*********1213",
  branchCode: "1235",
  secpRegistrationNo: "45678",
};

function ProfileTab() {
  const profile = STATIC_PROFILE;

  return (
    <ScrollView contentContainerStyle={s.tabScroll} showsVerticalScrollIndicator={false}>
      <SectionCard title="Corporate Info">
        <ReadField label="Corporate Name" value={profile.corporateName} />
        <ReadField label="Year of Establishment" value={profile.yearOfEstablishment} />
        <ReadField label="Corporate Type" value={profile.corporateType} />
        <ReadField label="Website" value={profile.website} />
        <ReadField label="OPD Approval" value={profile.opdApproval} />
        <ReadField label="IPD Approval" value={profile.ipdApproval} />
      </SectionCard>

      <SectionCard title="Address">
        <ReadField label="Street Address" value={profile.streetAddress} />
        <ReadField label="City" value={profile.city} />
        <ReadField label="Province" value={profile.province} />
        <ReadField label="Postal Code" value={profile.postalCode} />
        <ReadField label="Preferred Communication" value={profile.preferredCommunication} />
      </SectionCard>

      <SectionCard title="Admin Section">
        <ReadField label="Admin CNIC" value={profile.adminCnic} />
        <ReadField label="Admin Full Name" value={profile.adminFullName} />
      </SectionCard>

      <SectionCard title="Unique Identifiers">
        <ReadField label="Registration/NTN No." value={profile.registrationNtnNo} />
        <ReadField label="Official Domain Email" value={profile.officialDomainEmail} />
        <ReadField label="Primary Contact" value={profile.primaryContact} />
        <ReadField label="Designation" value={profile.designation} />
        <ReadField label="Email" value={profile.email} />
        <ReadField label="Mobile" value={profile.mobile} />
      </SectionCard>

      <SectionCard title="Corporate Wallet">
        <ReadField label="Payment Method" value={profile.paymentMethod} />
        <ReadField label="Estimated Wallet Limit (PKR)" value={profile.estimatedWalletLimit} />
        <ReadField label="Account Title" value={profile.accountTitle} />
        <ReadField label="Account Number" value={profile.accountNumber} />
        <ReadField label="Branch Code" value={profile.branchCode} />
        <ReadField label="SECP Registration No." value={profile.secpRegistrationNo} />
      </SectionCard>
    </ScrollView>
  );
}

// ── Agreement & Docs Tab (static — no API call) ──────────────────────────────
const STATIC_DOCS: CorporateDoc[] = [
  { uploadedFileId: "1", documentId: "1", title: "Corporate Policy", updatedAt: "Updated 3 months ago" },
  { uploadedFileId: "2", documentId: "2", title: "Corporate Agreement", updatedAt: "Updated 3 months ago" },
  { uploadedFileId: "3", documentId: "3", title: "Corporate Statement", updatedAt: "Updated 1 week ago" },
];

function DocsTab() {
  const docs = STATIC_DOCS;

  const openDoc = (doc: CorporateDoc) => {
    // Static placeholder — wire this up to a real download/viewer once the
    // backend documents endpoint is ready.
    Alert.alert(doc.title, doc.updatedAt);
  };

  return (
    <ScrollView contentContainerStyle={s.tabScroll} showsVerticalScrollIndicator={false}>
      <Text style={s.sectionTitle}>Upload Required Documents</Text>
      <View style={s.sectionDivider} />

      {docs.length === 0 ? (
        <View style={s.loadingBox}>
          <Ionicons name="document-text-outline" size={40} color={MUTED} />
          <Text style={s.emptyTxt}>No documents uploaded yet.</Text>
        </View>
      ) : (
        docs.map((d) => (
          <TouchableOpacity key={d.uploadedFileId} style={s.docCard} activeOpacity={0.75} onPress={() => openDoc(d)}>
            <View style={{ flex: 1 }}>
              <Text style={s.docTitle}>{d.title}</Text>
              <Text style={s.docSub}>{d.updatedAt}</Text>
            </View>
            <Ionicons name="download-outline" size={20} color={PRIMARY} />
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
}

// ── Employee Row Card (mobile list item, replaces desktop table row) ─────────
function EmployeeCard({ item }: { item: EmployeeRow }) {
  const isActive = item.policyStatus?.toUpperCase() === "ACTIVE";
  return (
    <View style={s.empCard}>
      <View style={s.empHeaderRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.empName}>{item.name}</Text>
          <Text style={s.empSub}>{item.company || "—"}</Text>
        </View>
        <View
          style={[
            s.statusPill,
            { backgroundColor: isActive ? SUCCESS + "1F" : MUTED + "22" },
          ]}
        >
          <Text style={[s.statusPillTxt, { color: isActive ? SUCCESS : MUTED }]}>
            {item.policyStatus || "UNKNOWN"}
          </Text>
        </View>
      </View>

      <View style={s.empGrid}>
        <View style={s.empCell}>
          <Text style={s.empCellLabel}>Policy No</Text>
          <Text style={s.empCellValue} numberOfLines={1}>{item.policyNo || "-"}</Text>
        </View>
        <View style={s.empCell}>
          <Text style={s.empCellLabel}>Relation</Text>
          <Text style={s.empCellValue}>{item.relation || "-"}</Text>
        </View>
        <View style={s.empCell}>
          <Text style={s.empCellLabel}>OPD Limit</Text>
          <Text style={s.empCellValue}>Rs {item.opdLimit ?? 0}</Text>
        </View>
        <View style={s.empCell}>
          <Text style={s.empCellLabel}>IPD Limit</Text>
          <Text style={s.empCellValue}>Rs {item.ipdLimit ?? 0}</Text>
        </View>
        <View style={s.empCell}>
          <Text style={s.empCellLabel}>Folio Number</Text>
          <Text style={s.empCellValue}>{item.folioNumber || "-"}</Text>
        </View>
        <View style={s.empCell}>
          <Text style={s.empCellLabel}>Category</Text>
          <Text style={s.empCellValue}>{item.category || "-"}</Text>
        </View>
        <View style={s.empCell}>
          <Text style={s.empCellLabel}>DOC</Text>
          <Text style={s.empCellValue}>{item.doc || "-"}</Text>
        </View>
        <View style={s.empCell}>
          <Text style={s.empCellLabel}>End Date</Text>
          <Text style={s.empCellValue}>{item.endDate || "-"}</Text>
        </View>
      </View>

      <View style={s.empActionRow}>
        <TouchableOpacity style={[s.empActionBtn, s.empActionBtnLeft]} activeOpacity={0.8}>
          <Text style={[s.empActionTxt, { color: PRIMARY }]}>Edit</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.empActionBtn} activeOpacity={0.8}>
          <Text style={[s.empActionTxt, { color: SUCCESS }]}>Start E-Health</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ── Employees Tab ─────────────────────────────────────────────────────────────
function EmployeesTab({ organizationFhirId }: { organizationFhirId: string }) {
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 10;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // GET /api/v{version}/Corporate/{organizationFhirId}/employees
      const res = await apiGet(`/Corporate/${organizationFhirId}/employees`, {
        page,
        pageSize,
        search: searchText || undefined,
      });
      const list = res?.data ?? res ?? [];
      setEmployees(
        list.map((e: any) => ({
          patientUserId: e.patientUserId ?? e.userId,
          name: e.name,
          company: e.company,
          policyNo: e.policyNo,
          relation: e.relation,
          policyStatus: e.policyStatus ?? e.status,
          opdLimit: e.opdLimit ?? 0,
          ipdLimit: e.ipdLimit ?? 0,
          folioNumber: e.folioNumber,
          category: e.category,
          doc: e.doc,
          endDate: e.endDate,
        }))
      );
      setTotalCount(res?.total ?? list.length);
    } catch (err) {
      console.log("EmployeesTab load error:", err);
      Alert.alert("Error", "Could not load employees.");
    } finally {
      setLoading(false);
    }
  }, [organizationFhirId, page, searchText]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSync = async () => {
    try {
      // GET /api/v{version}/Corporate/{organizationFhirId}/external-coverage
      // pulls coverage/dependents from the insurer API, mapped into the
      // register payload shape, then registers via employees/register.
      const payload = await apiGet(`/Corporate/${organizationFhirId}/external-coverage`);
      await apiPost(`/Corporate/${organizationFhirId}/employees/register`, payload);
      Alert.alert("Synced", "Employee records synced from corporate API.");
      load();
    } catch (err) {
      console.log("handleSync error:", err);
      Alert.alert("Error", "Sync failed.");
    }
  };

  return (
    <View style={s.tabScroll}>
      <View style={s.empTopRow}>
        <View style={s.searchBox}>
          <Ionicons name="search-outline" size={16} color={MUTED} />
          <TextInput
            style={s.searchInput}
            placeholder="Search"
            placeholderTextColor={MUTED}
            value={searchText}
            onChangeText={(v) => {
              setSearchText(v);
              setPage(1);
            }}
          />
        </View>
        <TouchableOpacity style={s.syncBtn} onPress={handleSync} activeOpacity={0.85}>
          <Ionicons name="sync-outline" size={14} color={WHITE} />
          <Text style={s.syncBtnTxt}>Sync</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={s.loadingBox}>
          <ActivityIndicator color={PRIMARY} />
        </View>
      ) : (
        <FlatList
          data={employees}
          keyExtractor={(item) => item.patientUserId}
          renderItem={({ item }) => <EmployeeCard item={item} />}
          contentContainerStyle={{ paddingBottom: 16 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={s.loadingBox}>
              <Ionicons name="people-outline" size={40} color={MUTED} />
              <Text style={s.emptyTxt}>No employees found.</Text>
            </View>
          }
          ListFooterComponent={
            totalCount > pageSize ? (
              <View style={s.pagerRow}>
                <TouchableOpacity
                  disabled={page <= 1}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                  style={[s.pagerBtn, page <= 1 && s.pagerBtnDisabled]}
                >
                  <Text style={s.pagerBtnTxt}>Previous</Text>
                </TouchableOpacity>
                <Text style={s.pagerLabel}>
                  Page {page} of {Math.max(1, Math.ceil(totalCount / pageSize))}
                </Text>
                <TouchableOpacity
                  disabled={page >= Math.ceil(totalCount / pageSize)}
                  onPress={() => setPage((p) => p + 1)}
                  style={[
                    s.pagerBtn,
                    page >= Math.ceil(totalCount / pageSize) && s.pagerBtnDisabled,
                  ]}
                >
                  <Text style={s.pagerBtnTxt}>Next</Text>
                </TouchableOpacity>
              </View>
            ) : null
          }
        />
      )}
    </View>
  );
}

// ── Main Screen ───────────────────────────────────────────────────────────────
export default function ProfileScreen() {
  type NavProp = NativeStackNavigationProp<RootStackParamList>;
  const navigation = useNavigation<NavProp>();
  const { colors } = useThemeLanguage();
  const [activeTab, setActiveTab] = useState<TabKey>("profile");

  // Replace with the real organization FHIR id from auth/session context.
  const organizationFhirId = "org-fhir-id";

  return (
    <SafeAreaView style={s.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor={WHITE} />

      {/* ── Header ── */}
      <View style={s.headerBar}>
        <TouchableOpacity
          style={s.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={20} color={PRIMARY} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={s.headerTitle}>Corporate Profile</Text>
          <Text style={s.headerSub} numberOfLines={1}>
            View corporate details/documents/employees
          </Text>
        </View>
      </View>

      {/* ── Tabs ── */}
      <View style={s.tabRow}>
        {TABS.map((tab) => {
          const isActiveTab = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[s.tabBtn, isActiveTab && s.tabBtnActive]}
              onPress={() => setActiveTab(tab.key)}
              activeOpacity={0.8}
            >
              <Text style={[s.tabTxt, isActiveTab && s.tabTxtActive]} numberOfLines={1}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* ── Tab content ── */}
      {activeTab === "profile" && <ProfileTab />}
      {activeTab === "docs" && <DocsTab />}
      {activeTab === "employees" && <EmployeesTab organizationFhirId={organizationFhirId} />}
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: WHITE },

  // Header
  headerBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    backgroundColor: WHITE,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 8,
    borderWidth: 0.5,
    borderColor: BORDER,
    backgroundColor:  "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  headerTitle: { fontSize: 16, fontWeight: "700", color: TEXT },
  headerSub: { fontSize: 11, color: MUTED, marginTop: 1 },

  // Tabs
  tabRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    backgroundColor: WHITE,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  tabBtnActive: { borderBottomColor: PRIMARY },
  tabTxt: { fontSize: 12, fontWeight: "600", color: MUTED },
  tabTxtActive: { color: PRIMARY },

  tabScroll: { padding: 16, paddingBottom: 32, flexGrow: 1 },

  loadingBox: { alignItems: "center", justifyContent: "center", paddingVertical: 60, gap: 8 },
  emptyTxt: { fontSize: 13, color: MUTED, marginTop: 4 },

  // Profile section cards
  sectionCard: {
    backgroundColor: WHITE,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 14,
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: TEXT },
  sectionDivider: { height: 1, backgroundColor: BORDER, marginTop: 8, marginBottom: 12 },

  field: { marginBottom: 10 },
  fieldLabel: { fontSize: 11, fontWeight: "600", color: MUTED, marginBottom: 4 },
  fieldBox: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: SURF,
  },
  fieldValue: { fontSize: 13, color: TEXT, fontWeight: "500" },

  // Docs tab
  docCard: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    backgroundColor: SURF,
  },
  docTitle: { fontSize: 13, fontWeight: "700", color: TEXT },
  docSub: { fontSize: 11, color: MUTED, marginTop: 2 },

  // Employees tab
  empTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
  },
  searchBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: WHITE,
    gap: 6,
  },
  searchInput: { flex: 1, fontSize: 13, color: TEXT, padding: 0 },
  syncBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: SUCCESS,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  syncBtnTxt: { color: WHITE, fontSize: 12, fontWeight: "700" },

  empCard: {
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: WHITE,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    overflow: "hidden",
  },
  empHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 10,
  },
  empName: { fontSize: 14, fontWeight: "700", color: TEXT },
  empSub: { fontSize: 11, color: MUTED, marginTop: 2 },
  statusPill: { borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4 },
  statusPillTxt: { fontSize: 10, fontWeight: "700" },
  empGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
  },
  empCell: {
    width: "50%",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(0,0,0,0.05)",
  },
  empCellLabel: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    color: MUTED,
    marginBottom: 2,
  },
  empCellValue: { fontSize: 12, fontWeight: "600", color: TEXT },
  empActionRow: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
  },
  empActionBtn: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 11 },
  empActionBtnLeft: {
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: BORDER,
  },
  empActionTxt: { fontSize: 12, fontWeight: "700" },

  pagerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  pagerBtn: {
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pagerBtnDisabled: { opacity: 0.4 },
  pagerBtnTxt: { fontSize: 12, fontWeight: "600", color: PRIMARY },
  pagerLabel: { fontSize: 12, color: MUTED },
});