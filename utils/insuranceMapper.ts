// utils/insuranceMapper.ts
import { PanelInvoice } from "../services/insuranceApi";

export type InsuranceRecord = {
<<<<<<< HEAD
=======
  // ── Base fields (unchanged) ──
>>>>>>> ecdc922 (Update screens ui across the app)
  id:          string;
  caseId:      string;
  policyNo:    string;
  holderName:  string;
  fdhId:       string;
  company:     string;
  planType:    string;
  premium:     string;
  coverage:    string;
  startDate:   string;
  endDate:     string;
  status:      string;
  relation:    string;
<<<<<<< HEAD
=======

  // ── Extended case detail fields (NEW) ──
  invoiceId?:         string;
  gopId?:             string;
  patientName?:       string;
  employeeName?:      string;
  caseType?:          string;
  createdDate?:       string;
  requestedDateTime?: string;
  stageReason?:       string;
  requestedAmount?:   number;
  approvedAmount?:    number;
  diagnosis?:         string;
  treatmentType?:     string;
>>>>>>> ecdc922 (Update screens ui across the app)
};

export function mapPanelInvoiceToRecord(inv: PanelInvoice): InsuranceRecord {
  return {
<<<<<<< HEAD
=======
    // ── Base fields (unchanged) ──
>>>>>>> ecdc922 (Update screens ui across the app)
    id:         inv.id          ?? inv.caseId      ?? String(Date.now()),
    caseId:     inv.caseId      ?? inv.id          ?? "",
    policyNo:   inv.policyNo    ?? inv.policy_no   ?? inv.policyNumber ?? "",
    holderName: inv.patientName ?? inv.holderName  ?? inv.employeeName ?? "",
    fdhId:      inv.fdhId       ?? inv.employeeId  ?? inv.folioNo      ?? "",
    company:    inv.company     ?? inv.companyName ?? inv.insurerName  ?? "",
    planType:   inv.planType    ?? inv.caseType    ?? "Panel",
<<<<<<< HEAD
    premium:    String(inv.premium   ?? inv.premiumAmount   ?? "0"),
    coverage:   String(inv.coverage  ?? inv.coverageAmount  ?? "0"),
=======
    premium:    String(inv.premium   ?? inv.premiumAmount  ?? "0"),
    coverage:   String(inv.coverage  ?? inv.coverageAmount ?? "0"),
>>>>>>> ecdc922 (Update screens ui across the app)
    startDate:  inv.startDate   ?? inv.dateOfAdmission ?? inv.createdAt ?? "",
    endDate:    inv.endDate     ?? inv.policyEndDate   ?? "",
    status:     inv.status      ?? "Active",
    relation:   inv.relation    ?? "Self",
<<<<<<< HEAD
=======

    // ── Extended fields (NEW) ──
    invoiceId:         inv.id             ?? inv.invoiceId,
    gopId:             inv.gopNumber      ?? inv.gopId,
    patientName:       inv.patientName,
    employeeName:      inv.employeeName,
    caseType:          inv.caseType       ?? inv.planType,
    createdDate:       inv.createdAt      ?? inv.createdDate,
    requestedDateTime: inv.createdAt      ?? inv.requestedDateTime,
    stageReason:       inv.stageReason    ?? inv.reason,
    requestedAmount:   inv.requestedAmount  != null ? Number(inv.requestedAmount)  : undefined,
    approvedAmount:    inv.approvedAmount   != null ? Number(inv.approvedAmount)   : undefined,
    diagnosis:         inv.diagnosis,
    treatmentType:     inv.treatmentType,
>>>>>>> ecdc922 (Update screens ui across the app)
  };
}