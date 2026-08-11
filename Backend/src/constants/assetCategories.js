/** Core ERP dimensions — single controlled source of truth (Campus, Session, Class, Section). */
export const CAMPUS_OPTIONS = ["Boys", "Girls"];
export const DEFAULT_CAMPUS = "Boys";

export const SECTION_OPTIONS = ["A", "B", "C", "D"];
export const DEFAULT_SECTION = "A";

export const CLASS_OPTIONS = [
  "Play Group",
  "Nursery",
  "Prep",
  "Grade 1",
  "Grade 2",
  "Grade 3",
  "Grade 4",
  "Grade 5",
  "Grade 6",
  "Grade 7",
  "Grade 8",
  "Grade 9",
  "Grade 10",
  "Grade 11",
  "Grade 12",
  "Graduation",
];

/** Controlled academic sessions. Exactly one should have isCurrent=true. */
export const ACADEMIC_SESSIONS = [
  { id: "2024-2025", label: "2024-2025", academicYear: "2024", isActive: true, isCurrent: false },
  { id: "2025-2026", label: "2025-2026", academicYear: "2025", isActive: true, isCurrent: true },
  { id: "2026-2027", label: "2026-2027", academicYear: "2026", isActive: true, isCurrent: false },
];

const CLASS_ALIASES = {
  pg: "Play Group",
  "play-group": "Play Group",
  "playgroup": "Play Group",
  preparatory: "Prep",
  prep: "Prep",
};

export const getCurrentAcademicSession = () =>
  ACADEMIC_SESSIONS.find((session) => session.isCurrent && session.isActive) ||
  ACADEMIC_SESSIONS.find((session) => session.isActive) ||
  ACADEMIC_SESSIONS[0] ||
  null;

export const getAcademicSessionById = (value = "") => {
  const raw = String(value || "").trim();
  if (!raw) return null;
  return (
    ACADEMIC_SESSIONS.find((session) => session.id === raw || session.label === raw) ||
    ACADEMIC_SESSIONS.find((session) => session.academicYear === raw) ||
    null
  );
};

/** Normalize campus/branch to Boys|Girls; invalid/empty → "". */
export const normalizeCampusStrict = (value = "") => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const lower = raw.toLowerCase();
  if (raw === "Boys" || lower === "boys" || raw.toUpperCase() === "MALE") return "Boys";
  if (raw === "Girls" || lower === "girls" || raw.toUpperCase() === "FEMALE") return "Girls";
  return "";
};

/** Normalize campus for write paths that require a campus value. */
export const normalizeCampus = (value = "") => normalizeCampusStrict(value) || DEFAULT_CAMPUS;

/** Alias kept for existing service naming. */
export const normalizeBranch = normalizeCampus;

export const campusToGender = (campus = "") => {
  const normalized = normalizeCampusStrict(campus);
  if (normalized === "Girls") return "FEMALE";
  if (normalized === "Boys") return "MALE";
  return "";
};

export const genderToCampus = (gender = "") => {
  const raw = String(gender || "").trim().toUpperCase();
  if (raw === "FEMALE") return "Girls";
  if (raw === "MALE") return "Boys";
  return "";
};

export const normalizeClassName = (value = "") => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const alias = CLASS_ALIASES[raw.toLowerCase()];
  const candidate = alias || raw;
  const match = CLASS_OPTIONS.find((item) => item.toLowerCase() === candidate.toLowerCase());
  return match || raw;
};

export const isControlledClass = (value = "") => {
  const raw = String(value || "").trim();
  if (!raw) return false;
  return CLASS_OPTIONS.some((item) => item.toLowerCase() === raw.toLowerCase());
};

export const normalizeSection = (value = "") => {
  const raw = String(value || DEFAULT_SECTION).trim().toUpperCase() || DEFAULT_SECTION;
  if (SECTION_OPTIONS.includes(raw)) return raw;
  const first = raw.charAt(0);
  return SECTION_OPTIONS.includes(first) ? first : raw;
};

export const isControlledSection = (value = "") => SECTION_OPTIONS.includes(String(value || "").trim().toUpperCase());

/** Map free-text year/session to controlled session id; preserve unknown values. */
export const normalizeAcademicSession = (value = "") => {
  const raw = String(value || "").trim();
  if (!raw) return getCurrentAcademicSession()?.id || "";
  const found = getAcademicSessionById(raw);
  return found?.id || raw;
};

export const resolveAcademicSessionId = (academicYearOrSession = "") => {
  const found = getAcademicSessionById(academicYearOrSession);
  if (found) return found.id;
  return getCurrentAcademicSession()?.id || "";
};

export const isControlledCampus = (value = "") => CAMPUS_OPTIONS.includes(normalizeCampusStrict(value));

export const isControlledAcademicSession = (value = "") => Boolean(getAcademicSessionById(value));

/**
 * Student campus/branch Mongo filter.
 * Prefers controlled `campus`; falls back to gender only when campus is unset (legacy rows).
 */
export const buildStudentCampusFilter = (branchOrCampus = "") => {
  const campus = normalizeCampusStrict(branchOrCampus);
  if (!campus) return null;
  const gender = campusToGender(campus);
  return {
    $or: [
      { campus },
      {
        $and: [
          {
            $or: [{ campus: "" }, { campus: null }, { campus: { $exists: false } }],
          },
          ...(gender ? [{ gender }] : []),
        ],
      },
    ],
  };
};

/** Merge campus filter into an existing query without clobbering search `$or`. */
export const applyStudentCampusFilter = (filter = {}, branchOrCampus = "") => {
  const campusFilter = buildStudentCampusFilter(branchOrCampus);
  if (!campusFilter) return filter;
  if (!filter.$and) filter.$and = [];
  filter.$and.push(campusFilter);
  return filter;
};

/** Resolve authoritative student campus from payload/gender (controlled dimension). */
export const resolveStudentCampus = ({ campus, branch, gender } = {}) =>
  normalizeCampusStrict(campus || branch) || genderToCampus(gender) || "";

/** Teacher profile branch: controlled Boys|Girls, or empty when unassigned. */
export const normalizeTeacherProfileBranch = (value = "") => normalizeCampusStrict(value);

/** Normalize class-incharge labels to controlled class names. */
export const normalizeClassInchargeClasses = (items = []) =>
  (Array.isArray(items) ? items : [])
    .map((item) => normalizeClassName(item))
    .filter((item) => isControlledClass(item));

/**
 * Validate a TeacherClass / syllabus assignment against Phase 1 masters.
 * Throws an Error with message (callers wrap as ApiError).
 */
export const assertTeacherAssignmentDimensions = (
  { className, section, branch } = {},
  { requireBranch = true } = {}
) => {
  const normalizedClass = normalizeClassName(className);
  const normalizedSection = normalizeSection(section);
  const normalizedBranch = normalizeCampusStrict(branch);

  if (!normalizedClass || !isControlledClass(normalizedClass)) {
    throw new Error(`Invalid class. Allowed: ${CLASS_OPTIONS.join(", ")}`);
  }
  if (!isControlledSection(normalizedSection)) {
    throw new Error("Invalid section. Allowed: A, B, C, D");
  }
  if (requireBranch && !normalizedBranch) {
    throw new Error("Invalid campus/branch. Allowed: Boys, Girls");
  }
  if (normalizedBranch && !isControlledCampus(normalizedBranch)) {
    throw new Error("Invalid campus/branch. Allowed: Boys, Girls");
  }

  return {
    className: normalizedClass,
    section: normalizedSection,
    branch: normalizedBranch || (requireBranch ? DEFAULT_CAMPUS : ""),
  };
};

/** Resolve academic session for teacher records from session/year payload. */
export const resolveTeacherAcademicSession = ({ academicSession, year } = {}) => {
  if (academicSession) {
    const session = normalizeAcademicSession(academicSession);
    if (isControlledAcademicSession(session)) return session;
  }
  if (year !== undefined && year !== null && String(year).trim() !== "") {
    return resolveAcademicSessionId(String(year));
  }
  return getCurrentAcademicSession()?.id || "";
};

/** Student attendance statuses — single controlled enum (students + teachers daily). */
export const ATTENDANCE_STATUSES = ["PRESENT", "ABSENT", "LATE", "LEAVE"];

export const normalizeAttendanceStatus = (value = "", fallback = "PRESENT") => {
  const raw = String(value || "").trim().toUpperCase();
  if (ATTENDANCE_STATUSES.includes(raw)) return raw;
  return ATTENDANCE_STATUSES.includes(fallback) ? fallback : "PRESENT";
};

export const isControlledAttendanceStatus = (value = "") =>
  ATTENDANCE_STATUSES.includes(String(value || "").trim().toUpperCase());

/** Finance status enums — single controlled definitions. */
export const FEE_ASSIGNMENT_STATUSES = ["PENDING", "PARTIAL", "PAID"];
export const FINE_STATUSES = ["PENDING", "PAID", "WAIVED"];
export const FEE_REFUND_STATUSES = ["PENDING", "APPROVED", "REJECTED", "PROCESSED"];
/** Allowed FeeRefund status transitions. PROCESSED is terminal (immutable). */
export const FEE_REFUND_STATUS_TRANSITIONS = {
  PENDING: ["APPROVED", "REJECTED", "PROCESSED"],
  APPROVED: ["PROCESSED", "REJECTED", "PENDING"],
  REJECTED: ["PENDING", "APPROVED"],
  PROCESSED: [],
};
export const isAllowedFeeRefundTransition = (from, to) => {
  const current = String(from || "").trim().toUpperCase();
  const next = String(to || "").trim().toUpperCase();
  if (!FEE_REFUND_STATUSES.includes(current) || !FEE_REFUND_STATUSES.includes(next)) return false;
  if (current === next) return true;
  return (FEE_REFUND_STATUS_TRANSITIONS[current] || []).includes(next);
};

/** Stored Payroll.status values (PARTIAL is display-only derived in payroll.service). */
export const PAYROLL_STATUSES = ["PENDING", "PAID"];
export const PAYROLL_DISPLAY_STATUSES = ["PENDING", "PARTIAL", "PAID"];
/** Query/filter aliases accepted by listPayroll / payroll reports (mapped to displayStatus). */
export const PAYROLL_FILTER_STATUSES = [
  "PENDING",
  "PAID",
  "PARTIAL",
  "PARTIAL_PAID",
  "CLEARED",
  "ALL",
];

/**
 * Map UI/report status filters onto displayStatus values.
 * Schema remains PENDING|PAID only; PARTIAL is computed from installment progress.
 * CLEARED → PAID; PARTIAL_PAID → PARTIAL.
 */
export const matchPayrollDisplayStatus = (filterStatus, displayStatus) => {
  const status = String(filterStatus || "").trim().toUpperCase();
  const display = String(displayStatus || "").trim().toUpperCase();
  if (!status || status === "ALL") return true;
  if (status === "PAID" || status === "CLEARED") return display === "PAID";
  if (status === "PENDING") return display === "PENDING" || display === "PARTIAL";
  if (status === "PARTIAL" || status === "PARTIAL_PAID") return display === "PARTIAL";
  return PAYROLL_DISPLAY_STATUSES.includes(status) ? display === status : false;
};

export const ADMISSION_STATUSES = ["PENDING", "APPROVED", "REJECTED"];
export const STUDENT_STATUSES = ["ACTIVE", "INACTIVE"];
export const STUDENT_ENROLLMENT_STATUSES = ["ENROLLED", "LEFT_SCHOOL", "TERMINATED"];
export const PURCHASE_STATUSES = ["APPROVED"];
export const TEACHER_ACTIVITY_STATUSES = ["SUCCESS", "PENDING", "FAILED"];

export const ASSET_CATEGORIES = [
  "DESKS",
  "TABLES",
  "CHAIRS",
  "BENCHES",
  "BENCHES_CHAIRS",
  "TEACHER_TABLES",
  "TEACHER_CHAIRS",
  "WHITE_BOARDS",
  "BLACK_BOARDS",
  "FANS",
  "BULBS",
  "TUBE_LIGHTS",
  "AIR_CONDITIONERS",
  "PROJECTORS",
  "COMPUTERS",
  "PRINTERS",
  "WATER_COOLERS",
  "CCTV_CAMERAS",
  "UPS",
  "GENERATORS",
  "LAB_EQUIPMENT",
  "LIBRARY_FURNITURE",
  "OFFICE_FURNITURE",
  "OTHER",
];

export const ASSET_CATEGORY_LABELS = {
  DESKS: "Desks",
  TABLES: "Tables",
  CHAIRS: "Chairs",
  BENCHES: "Benches",
  BENCHES_CHAIRS: "Benches & Chairs",
  TEACHER_TABLES: "Teacher Tables",
  TEACHER_CHAIRS: "Teacher Chairs",
  WHITE_BOARDS: "White Boards",
  BLACK_BOARDS: "Black Boards",
  FANS: "Fans",
  BULBS: "Bulbs",
  TUBE_LIGHTS: "Tube Lights",
  AIR_CONDITIONERS: "Air Conditioners",
  PROJECTORS: "Projectors",
  COMPUTERS: "Computers",
  PRINTERS: "Printers",
  WATER_COOLERS: "Water Coolers",
  CCTV_CAMERAS: "CCTV Cameras",
  UPS: "UPS",
  GENERATORS: "Generators",
  LAB_EQUIPMENT: "Laboratory Equipment",
  LIBRARY_FURNITURE: "Library Furniture",
  OFFICE_FURNITURE: "Office Furniture",
  OTHER: "Other",
};

export const ASSET_STATUSES = ["WORKING", "BROKEN", "UNDER_MAINTENANCE", "MISSING", "REPLACED"];

export const getAssetCategoryLabel = (value) => ASSET_CATEGORY_LABELS[value] || value;
