// utils/insuranceMapper.ts
import { PanelInvoice } from "../services/insuranceApi";

export type InsuranceRecord = {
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
};

export function mapPanelInvoiceToRecord(inv: PanelInvoice): InsuranceRecord {
  return {
    id:         inv.id          ?? inv.caseId      ?? String(Date.now()),
    caseId:     inv.caseId      ?? inv.id          ?? "",
    policyNo:   inv.policyNo    ?? inv.policy_no   ?? inv.policyNumber ?? "",
    holderName: inv.patientName ?? inv.holderName  ?? inv.employeeName ?? "",
    fdhId:      inv.fdhId       ?? inv.employeeId  ?? inv.folioNo      ?? "",
    company:    inv.company     ?? inv.companyName ?? inv.insurerName  ?? "",
    planType:   inv.planType    ?? inv.caseType    ?? "Panel",
    premium:    String(inv.premium   ?? inv.premiumAmount   ?? "0"),
    coverage:   String(inv.coverage  ?? inv.coverageAmount  ?? "0"),
    startDate:  inv.startDate   ?? inv.dateOfAdmission ?? inv.createdAt ?? "",
    endDate:    inv.endDate     ?? inv.policyEndDate   ?? "",
    status:     inv.status      ?? "Active",
    relation:   inv.relation    ?? "Self",
  };
}