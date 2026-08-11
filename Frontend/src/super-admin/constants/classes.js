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

export const SECTION_OPTIONS = ["A", "B", "C", "D"];

/** Controlled campus/branch options (display order preserved). */
export const BRANCH_OPTIONS = ["Girls", "Boys"];
export const CAMPUS_OPTIONS = ["Boys", "Girls"];
export const DEFAULT_CAMPUS = "Boys";
export const DEFAULT_SECTION = "A";

/** Controlled academic sessions — keep in sync with backend core dimensions. */
export const ACADEMIC_SESSIONS = [
  { id: "2024-2025", label: "2024-2025", academicYear: "2024", isActive: true, isCurrent: false },
  { id: "2025-2026", label: "2025-2026", academicYear: "2025", isActive: true, isCurrent: true },
  { id: "2026-2027", label: "2026-2027", academicYear: "2026", isActive: true, isCurrent: false },
];

export const getCurrentAcademicSession = () =>
  ACADEMIC_SESSIONS.find((session) => session.isCurrent && session.isActive) ||
  ACADEMIC_SESSIONS.find((session) => session.isActive) ||
  ACADEMIC_SESSIONS[0] ||
  null;

export const getClassSectionOptions = () =>
  CLASS_OPTIONS.flatMap((className) =>
    SECTION_OPTIONS.map((section) => ({
      className,
      section,
      label: `${className} ${section}`,
      value: `${className}|${section}`,
    }))
  );

export const SUBJECT_OPTIONS = [
  "Mathematics",
  "English",
  "Urdu",
  "Science",
  "Physics",
  "Chemistry",
  "Biology",
  "Computer Science",
  "Islamiat",
  "Pakistan Studies",
  "Class Teacher",
];

export const getNextClass = (current) => {
  const idx = CLASS_OPTIONS.findIndex((c) => c.toLowerCase() === current?.trim().toLowerCase());
  return idx >= 0 && CLASS_OPTIONS[idx + 1] ? CLASS_OPTIONS[idx + 1] : null;
};
