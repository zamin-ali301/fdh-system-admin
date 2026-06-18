// services/insuranceApi.ts

const BASE    = (process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://68.178.167.169/fdh")
                  .replace(/\/swagger.*$/, "");

const VERSION = process.env.EXPO_PUBLIC_API_VERSION ?? "1";

const ORG_ID  = (() => {
  const raw = process.env.EXPO_PUBLIC_ORGANIZATION_FHIR_ID;
  const n   = parseInt(raw ?? "", 10);
  if (isNaN(n)) {
    console.warn("⚠️ EXPO_PUBLIC_ORGANIZATION_FHIR_ID is not set or not a number, got:", raw);
    return 0;
  }
  return n;
})();

// ── Types ─────────────────────────────────────────────────────────────────────

export type PanelInvoice = {
  id?:                  string;
  caseId?:              string;
  patientName?:         string;
  patientUserId?:       string;
  employeeName?:        string;
  folioNo?:             string;
  policyNo?:            string;
  caseHospital?:        string;
  company?:             string;
  gopNumber?:           string;
  status?:              string;
  isGop?:               boolean;
  corporateOrgFhirId?:  number;
  hospitalOrgFhirId?:   number;
  createdAt?:           string;
  [key: string]:        any;
};

export type InsuranceCaseDetail = {
  id?:                 string;
  caseType?:           string;
  status?:             string;
  patientUserId?:      string;
  patientFhirId?:      number;
  corporateOrgFhirId?: number;
  hospitalOrgFhirId?:  number;
  diagnosis?:          string;
  treatmentType?:      string;
  estimatedAmount?:    number;
  requestedAmount?:    number;
  gopId?:              string;
  reason?:             string;
  createdAt?:          string;
  [key: string]:       any;
};

export type PanelQueryParams = {
  CaseId?:         string;
  PatientSearch?:  string;
  EmployeeSearch?: string;
  FolioNo?:        string;
  PolicyNo?:       string;
  HospitalSearch?: string;
  CompanySearch?:  string;
  GopSearch?:      string;
  IsGop?:          boolean;
  Page?:           number;
  PageSize?:       number;
};

export type LoginResponse = {
  accessToken?:  string;
  token?:        string;
  refreshToken?: string;
  data?: {
    tokens?: {
      accessToken?:  string;
      refreshToken?: string;
      expiresIn?:    number;
      tokenType?:    string;
    };
    user?: any;
    roles?: any[];
    fhir?: any;
  };
  [key: string]: any;
};

// ── Auth helper ───────────────────────────────────────────────────────────────

import AsyncStorage from "@react-native-async-storage/async-storage";

async function getBearerToken(): Promise<string | null> {
  return AsyncStorage.getItem("fdh_access_token");
}

// ── Core fetch wrapper ────────────────────────────────────────────────────────

export async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const url   = `${BASE}${path}`;
  const token = await getBearerToken();

  console.log("📡 FDH API →", options?.method ?? "GET", url);

  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      "Accept":       "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  console.log("📬 Status:", res.status);

  if (!res.ok) {
    const body = await res.text().catch(() => res.statusText);
    console.error("❌ API Error:", res.status, body);
    throw new Error(`API ${res.status}: ${body}`);
  }

  return res.json() as Promise<T>;
}

// ── Token helpers ─────────────────────────────────────────────────────────────

export async function saveToken(res: LoginResponse): Promise<void> {
  // handle both nested shape: res.data.tokens.accessToken
  // and flat shape: res.accessToken or res.token
  const token =
    res?.data?.tokens?.accessToken ??
    res?.accessToken ??
    res?.token;

  if (!token) {
    console.error("❌ saveToken: no token found in response:", JSON.stringify(res).slice(0, 300));
    throw new Error("FDH login response contained no token");
  }

  await AsyncStorage.setItem("fdh_access_token", token);
  console.log("💾 Token saved to storage:", token.slice(0, 40) + "...");

  const refresh =
    res?.data?.tokens?.refreshToken ??
    res?.refreshToken;

  if (refresh) {
    await AsyncStorage.setItem("fdh_refresh_token", refresh);
  }
}

export async function clearTokens(): Promise<void> {
<<<<<<< HEAD
  await AsyncStorage.multiRemove(["fdh_access_token", "fdh_refresh_token"]);
=======
  await AsyncStorage.removeItem("fdh_access_token");
  await AsyncStorage.removeItem("fdh_refresh_token");
>>>>>>> ecdc922 (Update screens ui across the app)
  console.log("🗑️ FDH tokens cleared");
}

// ── Helper: build query string ────────────────────────────────────────────────

function toQuery(params: Record<string, any>): string {
  const q = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
  return q ? `?${q}` : "";
}

// ── Auth ──────────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/Auth/Login
 * Returns JWT. Call saveToken() with the result.
 */
export async function login(
  username: string,
  password: string,
  role = "System Admin"
): Promise<LoginResponse> {
  return apiFetch(`/api/v${VERSION}/Auth/Login`, {
    method: "POST",
    body: JSON.stringify({
      userName:     username,
      password:     password,
      role:         role,
      deviceType:   "Mobile",
      fcmToken:     "",
      imei:         "",
      buildVersion: "",
    }),
  });
}

// ── Insurance Case — Panel ────────────────────────────────────────────────────

/**
 * GET /api/v1/InsuranceCase/corporate/{corporateOrgFhirId}/invoices/Panel
 */
export async function getCorporatePanelInvoices(
  params: PanelQueryParams = {}
): Promise<PanelInvoice[]> {
  const query = toQuery({ Page: 1, PageSize: 20, ...params });
  const data  = await apiFetch<any>(
    `/api/v${VERSION}/InsuranceCase/corporate/${ORG_ID}/invoices/Panel${query}`
  );
  if (Array.isArray(data))           return data;
  if (Array.isArray(data?.items))    return data.items;
  if (Array.isArray(data?.data))     return data.data;
  if (Array.isArray(data?.results))  return data.results;
  console.warn("Unexpected Panel response shape:", JSON.stringify(data).slice(0, 200));
  return [];
}

/**
 * GET /api/v1/InsuranceCase/{caseId}
 */
export async function getInsuranceCaseDetails(caseId: string): Promise<InsuranceCaseDetail> {
  return apiFetch(`/api/v${VERSION}/InsuranceCase/${caseId}`);
}

/**
 * GET /api/v1/InsuranceCase/list
 */
export async function listCases(params: {
  corporateOrgFhirId?: number;
  status?:             string;
  page?:               number;
  pageSize?:           number;
} = {}): Promise<any> {
  const query = toQuery({ corporateOrgFhirId: ORG_ID, page: 1, pageSize: 20, ...params });
  return apiFetch(`/api/v${VERSION}/InsuranceCase/list${query}`);
}

// ── Notifications ─────────────────────────────────────────────────────────────

/**
 * POST /api/v1/CaseNotifications/{notificationId}/mark-read
 */
export async function markNotificationAsRead(notificationId: string): Promise<void> {
  return apiFetch(`/api/v${VERSION}/CaseNotifications/${notificationId}/mark-read`, {
    method: "POST",
  });
}

/**
 * GET /api/v1/CaseNotifications/unread-count
 */
export async function getUnreadNotificationCount(userOrgFhirId?: number): Promise<any> {
  const query = toQuery({ userOrgFhirId: userOrgFhirId ?? ORG_ID });
  return apiFetch(`/api/v${VERSION}/CaseNotifications/unread-count${query}`);
}

// ── Case Assignment ───────────────────────────────────────────────────────────

/**
 * GET /api/v1/Corporate/cases/{caseId}/assignment
 */
export async function checkCaseAssignment(caseId: string): Promise<any> {
  const query = toQuery({ corporateOrgFhirId: ORG_ID });
  return apiFetch(`/api/v${VERSION}/Corporate/cases/${caseId}/assignment${query}`);
}

/**
 * POST /api/v1/Corporate/cases/{caseId}/assign
 */
export async function assignCaseToMO(
  caseId: string,
  assignedToUserId: string
): Promise<void> {
  const query = toQuery({ corporateOrgFhirId: ORG_ID });
  return apiFetch(`/api/v${VERSION}/Corporate/cases/${caseId}/assign${query}`, {
    method: "POST",
    body:   JSON.stringify({ assignedToUserId }),
  });
}

/**
 * DELETE /api/v1/Corporate/cases/{caseId}/assign
 */
export async function unassignCase(caseId: string): Promise<void> {
  const query = toQuery({ corporateOrgFhirId: ORG_ID });
  return apiFetch(`/api/v${VERSION}/Corporate/cases/${caseId}/assign${query}`, {
    method: "DELETE",
  });
}

// ── Corporate Dashboard ───────────────────────────────────────────────────────

/**
 * GET /api/v1/Corporate/{organizationFhirId}/dashboard
 */
export async function getCorporateDashboard(): Promise<any> {
  return apiFetch(`/api/v${VERSION}/Corporate/${ORG_ID}/dashboard`);
}

// ── Employees ─────────────────────────────────────────────────────────────────

/**
 * GET /api/v1/Corporate/{organizationFhirId}/employees
 */
export async function getEmployees(params: {
  search?:   string;
  page?:     number;
  pageSize?: number;
} = {}): Promise<any> {
  const query = toQuery({ page: 1, pageSize: 25, ...params });
  return apiFetch(`/api/v${VERSION}/Corporate/${ORG_ID}/employees${query}`);
}