import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";

// TODO: adjust these import paths to match your project structure
import { useLang } from "../../context/LangContext";
import type { RootStackParamList } from "../../navigation/types";

// -----------------------------------------------------------------------------
// Config
// -----------------------------------------------------------------------------

const API_BASE = "http://68.178.167.169/fdh";
const ANALYTICS_ENDPOINT = `${API_BASE}/api/v1/financial-dashboard/analytics`;

// TODO: confirm where ApplicationId is sourced from in this project (see
// manage-fpin.tsx, which needed this header added to a similar endpoint).
const APPLICATION_ID = "FDH_ADMIN_APP";

type NavProp = NativeStackNavigationProp<RootStackParamList, "ReportsAnalytics">;

// -----------------------------------------------------------------------------
// Types — confirmed against a live call to
// GET /api/v1/financial-dashboard/analytics?corporateOrgFhirIds=55104
// (the Swagger doc has no response schema for this endpoint, so this was
// verified by hitting the API directly rather than from docs).
// -----------------------------------------------------------------------------

interface RawTopPatient {
  patientUserId: string;
  name: string;
  company: string;
  relation: string;
  amount: number;
  caseCount: number;
}

interface RawRelationTotal {
  name: string; // e.g. "Self" | "Dependent"
  amount: number;
  count: number;
}

interface RawNamedAmount {
  name: string;
  amount: number;
}

interface RawAssignedToRow {
  name: string;
  utilized: number;
  settled: number;
  outstanding: number;
}

interface RawOpdIpdByRelation {
  relation: string;
  opdAmount: number;
  ipdAmount: number;
}

interface RawVisitFrequency {
  name: string; // e.g. "1 visit", "5+ visits"
  count: number;
}

// Raw shape as returned by the API today.
interface RawAnalyticsResponse {
  kpis: {
    totalGop: number;
    totalSettled: number;
    avgPerPatient: number;
    uniquePatients: number;
    highestPatientName: string;
    highestPatientAmount: number;
    dependentClaims: number;
    settledClaims: number;
    settlementRate: number; // NOTE: comes back as a fraction like 1.209..., not
    // a clean 0-100 percent — see settlementRatePercent below.
  };
  totalCount: number;
  topPatients: RawTopPatient[];
  relationTotals: RawRelationTotal[];
  topServices: RawNamedAmount[];
  opdIpdByRelation: RawOpdIpdByRelation[];
  topCompanies: RawNamedAmount[];
  topHospitals: RawNamedAmount[];
  topAssignedTo: RawAssignedToRow[];
  assignedToSettlement: RawAssignedToRow[];
  topCmos: RawAssignedToRow[];
  cmoSettlement: RawAssignedToRow[];
  visitFrequency: RawVisitFrequency[];
}

// UI-facing shape — kept stable so the render code below doesn't need to
// change if the raw API shape shifts again; only mapAnalyticsResponse does.
interface TopPatient {
  patientName: string;
  gopAmount: number;
}

interface RelationBreakdown {
  relation: string; // e.g. "Self" | "Spouse" | "Child" | "Parent"
  amount: number;
  count: number;
}

interface AnalyticsResponse {
  totalGopAmount: number;
  totalCases: number;
  totalSettled: number;
  settledCases: number;
  avgPerPatient: number;
  uniquePatientCount: number;
  highestSinglePatient: { patientName: string; amount: number };
  dependentClaimsCount: number;
  dependentClaimsBreakdown: string; // e.g. "Spouse · Child · Parent"
  settlementRatePercent: number;
  topPatients: TopPatient[];
  relationBreakdown: RelationBreakdown[];
  totalRecords: number;
}

function mapAnalyticsResponse(raw: RawAnalyticsResponse): AnalyticsResponse {
  const relationBreakdown: RelationBreakdown[] = (raw.relationTotals ?? []).map((r) => ({
    relation: r.name,
    amount: r.amount,
    count: r.count,
  }));

  // Non-"Self" relations (Spouse/Child/Parent/Dependent/etc.) joined for the
  // "DEPENDENT CLAIMS" stat card caption.
  const dependentClaimsBreakdown = relationBreakdown
    .filter((r) => r.relation !== "Self" && r.count > 0)
    .map((r) => r.relation)
    .join(" · ") || "—";

  return {
    totalGopAmount: raw.kpis?.totalGop ?? 0,
    // The response has no dedicated "total GOP cases" figure separate from
    // the paged result count — totalCount is the best available stand-in.
    totalCases: raw.totalCount ?? 0,
    totalSettled: raw.kpis?.totalSettled ?? 0,
    settledCases: raw.kpis?.settledClaims ?? 0,
    avgPerPatient: raw.kpis?.avgPerPatient ?? 0,
    uniquePatientCount: raw.kpis?.uniquePatients ?? 0,
    highestSinglePatient: {
      patientName: raw.kpis?.highestPatientName ?? "—",
      amount: raw.kpis?.highestPatientAmount ?? 0,
    },
    dependentClaimsCount: raw.kpis?.dependentClaims ?? 0,
    dependentClaimsBreakdown,
    // settlementRate comes back as a fraction (e.g. 1.2094... = 120.9%), not
    // already-scaled 0-100. Multiply by 100 for display.
    settlementRatePercent: (raw.kpis?.settlementRate ?? 0) * 100,
    topPatients: (raw.topPatients ?? []).map((p) => ({
      patientName: p.name,
      gopAmount: p.amount,
    })),
    relationBreakdown,
    totalRecords: raw.totalCount ?? 0,
  };
}

interface FilterState {
  companyOrgFhirId: string | null; // "All Companies" => null. NOTE: despite the
  // name, this is used as a company *name* filter (see companyNames below) —
  // the real backend param has no concept of a per-company FHIR id.
  fromDate: string; // mm/dd/yyyy display, converted to ISO on submit
  toDate: string;
  hospitalQuery: string;
  status: string | null; // "All Statuses" => null
}

// -----------------------------------------------------------------------------
// Date helpers — reuse the pattern from discounts.tsx (toIsoDate / isUnparseableDate)
// -----------------------------------------------------------------------------

function toIsoDate(mmddyyyy: string): string | null {
  if (!mmddyyyy) return null;
  const parts = mmddyyyy.split("/");
  if (parts.length !== 3) return null;
  const [mm, dd, yyyy] = parts;
  if (!mm || !dd || !yyyy) return null;
  const iso = `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
  return isUnparseableDate(iso) ? null : iso;
}

function isUnparseableDate(iso: string): boolean {
  const d = new Date(iso);
  return Number.isNaN(d.getTime());
}

function formatRs(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "Rs 0";
  if (n >= 1_000_000) return `Rs ${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `Rs ${(n / 1_000).toFixed(1)}K`;
  return `Rs ${n.toFixed(0)}`;
}

// -----------------------------------------------------------------------------
// Screen
// -----------------------------------------------------------------------------

export default function ReportsAnalyticsScreen() {
  const navigation = useNavigation<NavProp>();
  const { colors } = useLang(); // NOTE: useLang() has no `isDark` property — see
  // LangContext.tsx. `t` is a flat translation object accessed via dot
  // notation, not a callable function, if you need translations here later.

  const theme = colors ?? DEFAULT_COLORS;

  const [filters, setFilters] = useState<FilterState>({
    companyOrgFhirId: null,
    fromDate: "",
    toDate: "",
    hospitalQuery: "",
    status: null,
  });
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [companyDropdownOpen, setCompanyDropdownOpen] = useState(false);

  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // TODO: replace with the actual corporate org fhir id for the logged-in
  // corporate admin (likely pulled from fdh_user in AsyncStorage rather than
  // hardcoded, since this screen is corporate-admin scoped).
  const [corporateOrgFhirId, setCorporateOrgFhirId] = useState<string>("55104");
  const [corporateName, setCorporateName] = useState<string>("Sample Insurance CO");

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await AsyncStorage.getItem("fdh_access_token");

      const params = new URLSearchParams();
      // corporateOrgFhirIds / hospitalOrgFhirIds are arrays server-side —
      // use append (not set) so repeated keys are sent, e.g.
      // ?corporateOrgFhirIds=1&corporateOrgFhirIds=2
      params.append("corporateOrgFhirIds", corporateOrgFhirId);

      // Real param is `companyNames` (array of company name strings), not
      // `companyOrgFhirIds` — there's no per-company FHIR id on this endpoint.
      if (filters.companyOrgFhirId) params.append("companyNames", filters.companyOrgFhirId);

      const fromIso = toIsoDate(filters.fromDate);
      const toIso = toIsoDate(filters.toDate);
      if (fromIso) params.set("fromDate", fromIso);
      if (toIso) params.set("toDate", toIso);

      // Real param is `hospitalSearch`, not `hospitalName`.
      if (filters.hospitalQuery.trim()) params.set("hospitalSearch", filters.hospitalQuery.trim());
      if (filters.status) params.set("status", filters.status);

      const res = await fetch(`${ANALYTICS_ENDPOINT}?${params.toString()}`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: token ? `Bearer ${token}` : "",
          ApplicationId: APPLICATION_ID,
        },
      });

      if (!res.ok) {
        const errText = await readErr(res);
        throw new Error(errText || `Request failed (${res.status})`);
      }

      const json: RawAnalyticsResponse = await res.json();
      setData(mapAnalyticsResponse(json));
    } catch (e: any) {
      setError(e?.message ?? "Failed to load analytics");
    } finally {
      setLoading(false);
    }
  }, [corporateOrgFhirId, filters]);

  useEffect(() => {
    fetchAnalytics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const topPatients = data?.topPatients ?? [];
  const relationBreakdown = data?.relationBreakdown ?? [];

  const maxTopPatientAmount = useMemo(() => {
    if (!topPatients.length) return 1;
    return Math.max(...topPatients.map((p) => p.gopAmount ?? 0), 1);
  }, [topPatients]);

  const maxRelationAmount = useMemo(() => {
    if (!relationBreakdown.length) return 1;
    return Math.max(...relationBreakdown.map((r) => r.amount ?? 0), 1);
  }, [relationBreakdown]);

  return (
    <View style={[styles.screen, { backgroundColor: theme.background ?? "#F8FAFC" }]}>
      {/* Header */}
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Go back"
        >
          <Icon name="chevron-back" size={20} color="#2563EB" />
        </TouchableOpacity>

        <View style={styles.headerTitleCard}>
          <Text style={styles.headerTitle}>Reports Analytics</Text>
          <Text style={styles.headerSubtitle}>Patient Amount Analytics &amp; Charts</Text>
        </View>
      </View>

      <ScrollView
        style={styles.body}
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Filters */}
        <View style={styles.filtersCard}>
          <View style={styles.filtersGrid}>
            <FilterField label="CORPORATES">
              <View style={[styles.inputBox, styles.inputDisabled]}>
                <Text style={styles.inputDisabledText} numberOfLines={1}>
                  {corporateName}
                </Text>
              </View>
            </FilterField>

            <FilterField label="COMPANIES">
              <TouchableOpacity
                style={styles.inputBox}
                onPress={() => setCompanyDropdownOpen((v) => !v)}
              >
                <Text style={styles.inputText}>
                  {filters.companyOrgFhirId ? filters.companyOrgFhirId : "All Companies"}
                </Text>
                <Icon name="chevron-down" size={16} color="#64748B" />
              </TouchableOpacity>
              {/* TODO: wire to GET /api/v1/financial-dashboard/filters/companies
                  (scoped by corporateOrgFhirIds) for this corporate, following
                  the Dropdown component pattern used in AddSubAdminScreen. That
                  endpoint returns company NAME strings, matching what
                  companyNames expects on the analytics call. */}
            </FilterField>

            <FilterField label="FROM">
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.dateInputText}
                  placeholder="mm/dd/yyyy"
                  placeholderTextColor="#94A3B8"
                  value={filters.fromDate}
                  onChangeText={(v) => setFilters((f) => ({ ...f, fromDate: v }))}
                />
                <Icon name="calendar-outline" size={16} color="#64748B" />
              </View>
            </FilterField>

            <FilterField label="TO">
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.dateInputText}
                  placeholder="mm/dd/yyyy"
                  placeholderTextColor="#94A3B8"
                  value={filters.toDate}
                  onChangeText={(v) => setFilters((f) => ({ ...f, toDate: v }))}
                />
                <Icon name="calendar-outline" size={16} color="#64748B" />
              </View>
            </FilterField>

            <FilterField label="HOSPITAL">
              <View style={styles.inputBox}>
                <TextInput
                  style={styles.dateInputText}
                  placeholder="Filter by hospital..."
                  placeholderTextColor="#94A3B8"
                  value={filters.hospitalQuery}
                  onChangeText={(v) => setFilters((f) => ({ ...f, hospitalQuery: v }))}
                />
              </View>
            </FilterField>

            <FilterField label="STATUS">
              <TouchableOpacity
                style={styles.inputBox}
                onPress={() => setStatusDropdownOpen((v) => !v)}
              >
                <Text style={styles.inputText}>{filters.status ?? "All Statuses"}</Text>
                <Icon name="chevron-down" size={16} color="#64748B" />
              </TouchableOpacity>
              {/* TODO: confirm valid status enum values against Swagger */}
            </FilterField>
          </View>

          <TouchableOpacity style={styles.applyButton} onPress={fetchAnalytics}>
            <Text style={styles.applyButtonText}>Apply Filters</Text>
          </TouchableOpacity>

          <Text style={styles.recordCount}>
            Showing {data?.totalRecords ?? 0} of {data?.totalRecords ?? 0} records
          </Text>
        </View>

        {loading && (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#2563EB" />
          </View>
        )}

        {!loading && error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={fetchAnalytics}>
              <Text style={styles.retryText}>Tap to retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {!loading && !error && data && (
          <>
            {/* Stat cards */}
            <View style={styles.statsGrid}>
              <StatCard label="TOTAL GOP AMOUNT" value={formatRs(data.totalGopAmount)} caption={`${data.totalCases ?? 0} cases`} />
              <StatCard label="TOTAL SETTLED" value={formatRs(data.totalSettled)} caption={`${data.settledCases ?? 0} cases`} />
              <StatCard label="AVG PER PATIENT" value={formatRs(data.avgPerPatient)} caption={`across ${data.uniquePatientCount ?? 0} unique patients`} />
              <StatCard label="HIGHEST SINGLE PATIENT" value={formatRs(data.highestSinglePatient?.amount)} caption={data.highestSinglePatient?.patientName ?? "—"} />
              <StatCard label="DEPENDENT CLAIMS" value={String(data.dependentClaimsCount ?? 0)} caption={data.dependentClaimsBreakdown ?? "—"} />
              <StatCard
                label="SETTLEMENT RATE"
                value={`${(data.settlementRatePercent ?? 0).toFixed(1)}%`}
                caption="of total GOP issued"
                captionColor="#2563EB"
              />
            </View>

            {/* Section header */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionHeaderText}>PATIENT SPEND DISTRIBUTION</Text>
              <View style={styles.sectionHeaderLine} />
            </View>

            <View style={styles.chartsRow}>
              {/* Top 10 Patients */}
              <View style={styles.chartCard}>
                <View style={styles.chartCardHeaderRow}>
                  <Text style={styles.chartTitle}>Top 10 Patients by GOP Amount</Text>
                  <View style={styles.pill}>
                    <Text style={styles.pillText}>Highest Utilizers</Text>
                  </View>
                </View>
                <Text style={styles.chartSubtitle}>Click any bar to view full GOP history for that patient</Text>

                <View style={{ marginTop: 12 }}>
                  {topPatients.slice(0, 10).map((p) => (
                    <TouchableOpacity
                      key={p.patientName}
                      style={styles.barRow}
                      onPress={() => {
                        // TODO: navigate to that patient's GOP history screen
                        // navigation.navigate("PatientGopHistory", { patientName: p.patientName });
                      }}
                    >
                      <Text style={styles.barLabel} numberOfLines={1}>
                        {p.patientName}
                      </Text>
                      <View style={styles.barTrack}>
                        <View
                          style={[
                            styles.barFill,
                            {
                              width: `${Math.max(((p.gopAmount ?? 0) / maxTopPatientAmount) * 100, 4)}%`,
                            },
                          ]}
                        />
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Total Amount by Patient Relation */}
              <View style={styles.chartCard}>
                <View style={styles.chartCardHeaderRow}>
                  <Text style={styles.chartTitle}>Total Amount by Patient Relation</Text>
                  <View style={styles.pill}>
                    <Text style={styles.pillText}>Amount + Count</Text>
                  </View>
                </View>
                <Text style={styles.chartSubtitle}>Compares total GOP amount and case count across relation types</Text>

                <View style={styles.groupedBarArea}>
                  {relationBreakdown.map((r) => (
                    <View key={r.relation} style={styles.groupedBarColumn}>
                      <View style={styles.groupedBarPairTrack}>
                        <View
                          style={[
                            styles.groupedBarAmount,
                            { height: `${Math.max(((r.amount ?? 0) / maxRelationAmount) * 100, 4)}%` },
                          ]}
                        />
                      </View>
                      <Text style={styles.groupedBarLabel}>{r.relation}</Text>
                      <Text style={styles.groupedBarSubLabel}>
                        {formatRs(r.amount)} · {r.count ?? 0}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

// -----------------------------------------------------------------------------
// Small presentational helpers
// -----------------------------------------------------------------------------

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.filterField}>
      <Text style={styles.filterLabel}>{label}</Text>
      {children}
    </View>
  );
}

function StatCard({
  label,
  value,
  caption,
  captionColor,
}: {
  label: string;
  value: string;
  caption: string;
  captionColor?: string;
}) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[styles.statCaption, captionColor ? { color: captionColor } : null]} numberOfLines={1}>
        {caption}
      </Text>
    </View>
  );
}

async function readErr(res: Response): Promise<string> {
  try {
    const body = await res.json();
    return body?.message || body?.title || JSON.stringify(body);
  } catch {
    try {
      return await res.text();
    } catch {
      return "";
    }
  }
}

const DEFAULT_COLORS = {
  background: "#F8FAFC",
};

// -----------------------------------------------------------------------------
// Styles
// -----------------------------------------------------------------------------

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "ios" ? 54 : 16,
    paddingBottom: 12,
    gap: 12,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitleCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    backgroundColor: "#F5F9FF",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
  },
  headerSubtitle: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  body: {
    flex: 1,
    paddingHorizontal: 16,
  },
  filtersCard: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    padding: 16,
    marginTop: 4,
  },
  filtersGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  filterField: {
    minWidth: 140,
    flexGrow: 1,
  },
  filterLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#94A3B8",
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    paddingHorizontal: 10,
    height: 40,
  },
  inputDisabled: {
    backgroundColor: "#F1F5F9",
  },
  inputDisabledText: {
    color: "#334155",
    fontSize: 13,
  },
  inputText: {
    color: "#0F172A",
    fontSize: 13,
  },
  dateInputText: {
    flex: 1,
    color: "#0F172A",
    fontSize: 13,
  },
  applyButton: {
    marginTop: 14,
    alignSelf: "flex-start",
    backgroundColor: "#2563EB",
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  applyButtonText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 13,
  },
  recordCount: {
    marginTop: 10,
    fontSize: 12,
    color: "#64748B",
  },
  loadingBox: {
    paddingVertical: 60,
    alignItems: "center",
  },
  errorBox: {
    paddingVertical: 40,
    alignItems: "center",
    gap: 6,
  },
  errorText: {
    color: "#DC2626",
    fontSize: 13,
    textAlign: "center",
    paddingHorizontal: 20,
  },
  retryText: {
    color: "#2563EB",
    fontWeight: "600",
    fontSize: 13,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 16,
  },
  statCard: {
    flexGrow: 1,
    minWidth: "30%",
    borderWidth: 1,
    borderColor: "#DBEAFE",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    padding: 14,
  },
  statLabel: {
    fontSize: 10.5,
    fontWeight: "700",
    color: "#94A3B8",
    letterSpacing: 0.4,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "700",
    color: "#0F172A",
    marginTop: 6,
  },
  statCaption: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 4,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 26,
    marginBottom: 12,
  },
  sectionHeaderText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
    letterSpacing: 0.5,
  },
  sectionHeaderLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#E2E8F0",
  },
  chartsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  chartCard: {
    flexGrow: 1,
    minWidth: 320,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    padding: 16,
  },
  chartCardHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  chartTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
  },
  chartSubtitle: {
    fontSize: 11.5,
    color: "#94A3B8",
    marginTop: 4,
  },
  pill: {
    backgroundColor: "#EFF6FF",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#2563EB",
  },
  barRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  barLabel: {
    width: 100,
    fontSize: 12,
    color: "#334155",
  },
  barTrack: {
    flex: 1,
    height: 16,
    borderRadius: 4,
  },
  barFill: {
    height: 16,
    borderRadius: 4,
    backgroundColor: "#3730A3",
    minWidth: 4,
  },
  groupedBarArea: {
    flexDirection: "row",
    alignItems: "flex-end",
    height: 200,
    marginTop: 16,
    gap: 20,
    paddingHorizontal: 8,
  },
  groupedBarColumn: {
    alignItems: "center",
    width: 70,
  },
  groupedBarPairTrack: {
    height: 150,
    width: 44,
    justifyContent: "flex-end",
  },
  groupedBarAmount: {
    width: "100%",
    backgroundColor: "#3730A3",
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  groupedBarLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#334155",
    marginTop: 8,
  },
  groupedBarSubLabel: {
    fontSize: 10,
    color: "#94A3B8",
    marginTop: 2,
  },
});