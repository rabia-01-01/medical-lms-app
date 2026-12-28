export type ConsultancyServiceKey =
  | "PASSPORT"
  | "HRD_ATTESTATION"
  | "APOSTILLE"
  | "SCHOLARSHIP_DOCS"
  | "UNIVERSITALY"
  | "IMAT_VERIFICATION";

export type ConsultancyRequestStatus =
  | "NOT_VERIFIED"
  | "IN_PROGRESS"
  | "IN_REVIEW"
  | "VERIFIED";

export interface ConsultancyChecklistItem {
  id: string;
  label: string;
  completed: boolean;
}

export interface ConsultancyRequest {
  id: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  phone: string;
  targetDestination: string;
  targetIntake: string;
  services: ConsultancyServiceKey[];
  studentNotes: string;
  advisorNotes: string;
  status: ConsultancyRequestStatus;
  checklist: ConsultancyChecklistItem[];
  assignedConsultantEmail: string | null;
  seenByConsultant: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ConsultancyServiceMeta {
  key: ConsultancyServiceKey;
  title: string;
  shortLabel: string;
  description: string;
  requiredDocs: string[];
}

export const CONSULTANCY_SERVICES: ConsultancyServiceMeta[] = [
  {
    key: "PASSPORT",
    title: "Passport Assistance",
    shortLabel: "Passport",
    description:
      "New passport filing, renewal checks, name consistency review, and validity verification (18+ months recommended for student visas).",
    requiredDocs: ["Valid Passport (minimum 18 months validity)", "Aadhaar / National ID copy"],
  },
  {
    key: "HRD_ATTESTATION",
    title: "HRD Attestation",
    shortLabel: "HRD Attestation",
    description:
      "State Human Resource Department verification for 10th, 12th, and academic mark sheets required prior to apostille.",
    requiredDocs: ["Original 10th & 12th Mark Sheets", "State HRD verification receipts"],
  },
  {
    key: "APOSTILLE",
    title: "Apostille & Legalization",
    shortLabel: "Apostille",
    description:
      "MEA Apostille endorsement and Italian embassy/DOV translation coordination for international degree recognition.",
    requiredDocs: ["MEA Apostilled Academic Certificates", "Certified Italian translations"],
  },
  {
    key: "SCHOLARSHIP_DOCS",
    title: "Scholarship Documentation",
    shortLabel: "Scholarships",
    description:
      "End-to-end preparation for Italian regional need-based scholarships (DSU, EDISU, ER.GO, ISEE-U Parificato).",
    requiredDocs: [
      "Family Income Certificate",
      "Property & Bank Balance Statements",
      "Apostilled Family Composition Certificate",
    ],
  },
  {
    key: "UNIVERSITALY",
    title: "Universitaly Pre-Enrollment",
    shortLabel: "Universitaly",
    description:
      "Guidance through the Universitaly portal pre-enrollment summary, university choice, and embassy visa appointment prep.",
    requiredDocs: ["Universitaly Pre-Enrollment Summary PDF", "Visa Application & Financial Proof"],
  },
  {
    key: "IMAT_VERIFICATION",
    title: "IMAT Registration & Verification",
    shortLabel: "IMAT Verification",
    description:
      "Step-by-step verification of IMAT exam booking, EU/Non-EU quota rules, center selection, and ranking scroll tracking.",
    requiredDocs: [
      "IMAT Registration Confirmation",
      "Passport-size Photograph (digital & print)",
    ],
  },
];

export const CONSULTANCY_STATUS_OPTIONS: ConsultancyRequestStatus[] = [
  "NOT_VERIFIED",
  "IN_PROGRESS",
  "IN_REVIEW",
  "VERIFIED",
];

export const CONSULTANCY_STATUS_STYLES: Record<
  ConsultancyRequestStatus,
  { label: string; className: string }
> = {
  NOT_VERIFIED: {
    label: "Not Verified",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
  IN_PROGRESS: {
    label: "In Progress",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  IN_REVIEW: {
    label: "In Review",
    className: "bg-blue-50 text-blue-800 border-blue-200",
  },
  VERIFIED: {
    label: "Verified",
    className: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
};

const STORAGE_KEY = "medprep_consultancy_requests_v1";
export const CONSULTANCY_EVENT_NAME = "medprep:consultancy-updated";

function notifyListeners(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(CONSULTANCY_EVENT_NAME));
  }
}

function normalizeStatus(raw: string | undefined): ConsultancyRequestStatus {
  if (raw === "VERIFIED" || raw === "APPROVED" || raw === "COMPLETED") return "VERIFIED";
  if (raw === "IN_REVIEW") return "IN_REVIEW";
  if (raw === "IN_PROGRESS" || raw === "DOCS_REQUIRED") return "IN_PROGRESS";
  return "NOT_VERIFIED";
}

function buildChecklistForServices(services: ConsultancyServiceKey[]): ConsultancyChecklistItem[] {
  const seen = new Set<string>();
  const items: ConsultancyChecklistItem[] = [];
  for (const key of services) {
    const meta = CONSULTANCY_SERVICES.find((s) => s.key === key);
    if (!meta) continue;
    for (const label of meta.requiredDocs) {
      if (seen.has(label)) continue;
      seen.add(label);
      items.push({
        id: `chk_${key.toLowerCase()}_${items.length + 1}`,
        label,
        completed: false,
      });
    }
  }
  return items;
}

export function listConsultancyRequests(): ConsultancyRequest[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...(item as ConsultancyRequest),
      status: normalizeStatus((item as { status?: string }).status),
      seenByConsultant: Boolean((item as { seenByConsultant?: boolean }).seenByConsultant),
    }));
  } catch {
    return [];
  }
}

function saveConsultancyRequests(requests: ConsultancyRequest[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
  notifyListeners();
}

export function getUnreadConsultantNotificationsCount(): number {
  return listConsultancyRequests().filter((r) => !r.seenByConsultant).length;
}

export function getRequestProgress(req: ConsultancyRequest): {
  total: number;
  verified: number;
  remaining: number;
  percent: number;
} {
  const total = req.checklist.length;
  const verified = req.checklist.filter((c) => c.completed).length;
  const remaining = Math.max(0, total - verified);
  const percent = total > 0 ? Math.round((verified / total) * 100) : 0;
  return { total, verified, remaining, percent };
}

export function createConsultancyRequest(input: {
  studentId: string;
  studentName: string;
  studentEmail: string;
  phone: string;
  targetDestination: string;
  targetIntake: string;
  services: ConsultancyServiceKey[];
  studentNotes: string;
}): ConsultancyRequest {
  const now = new Date().toISOString();
  const request: ConsultancyRequest = {
    id: `cons_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    studentId: input.studentId,
    studentName: input.studentName,
    studentEmail: input.studentEmail.toLowerCase(),
    phone: input.phone.trim(),
    targetDestination: input.targetDestination.trim() || "Italy (MBBS / IMAT)",
    targetIntake: input.targetIntake.trim() || "2026/27",
    services: input.services,
    studentNotes: input.studentNotes.trim(),
    advisorNotes: "",
    status: "NOT_VERIFIED",
    checklist: buildChecklistForServices(input.services),
    assignedConsultantEmail: null,
    seenByConsultant: false,
    createdAt: now,
    updatedAt: now,
  };

  const next = [request, ...listConsultancyRequests()];
  saveConsultancyRequests(next);
  return request;
}

export function updateConsultancyRequest(
  id: string,
  patch: Partial<
    Pick<
      ConsultancyRequest,
      "status" | "advisorNotes" | "assignedConsultantEmail" | "checklist" | "seenByConsultant"
    >
  >,
): ConsultancyRequest[] {
  const now = new Date().toISOString();
  const next = listConsultancyRequests().map((item) =>
    item.id === id
      ? {
          ...item,
          ...patch,
          updatedAt: now,
        }
      : item,
  );
  saveConsultancyRequests(next);
  return next;
}

export function markAllConsultancyNotificationsSeen(): ConsultancyRequest[] {
  const now = new Date().toISOString();
  const next = listConsultancyRequests().map((item) =>
    item.seenByConsultant ? item : { ...item, seenByConsultant: true, updatedAt: now },
  );
  saveConsultancyRequests(next);
  return next;
}

export function toggleConsultancyChecklistItem(
  requestId: string,
  checklistItemId: string,
  isAuthorizedVerifier: boolean,
): ConsultancyRequest[] {
  if (!isAuthorizedVerifier) {
    return listConsultancyRequests();
  }
  const now = new Date().toISOString();
  const next = listConsultancyRequests().map((item) => {
    if (item.id !== requestId) return item;
    const updatedChecklist = item.checklist.map((chk) =>
      chk.id === checklistItemId ? { ...chk, completed: !chk.completed } : chk,
    );
    const verifiedCount = updatedChecklist.filter((c) => c.completed).length;
    let nextStatus = item.status;
    if (updatedChecklist.length > 0 && verifiedCount === updatedChecklist.length) {
      nextStatus = "VERIFIED";
    } else if (verifiedCount > 0 && item.status === "NOT_VERIFIED") {
      nextStatus = "IN_PROGRESS";
    } else if (verifiedCount < updatedChecklist.length && item.status === "VERIFIED") {
      nextStatus = "IN_REVIEW";
    }
    return {
      ...item,
      checklist: updatedChecklist,
      status: nextStatus,
      seenByConsultant: true,
      updatedAt: now,
    };
  });
  saveConsultancyRequests(next);
  return next;
}

export function deleteConsultancyRequest(id: string): ConsultancyRequest[] {
  const next = listConsultancyRequests().filter((item) => item.id !== id);
  saveConsultancyRequests(next);
  return next;
}

export function getServiceShortLabel(key: ConsultancyServiceKey): string {
  return CONSULTANCY_SERVICES.find((s) => s.key === key)?.shortLabel ?? key;
}
