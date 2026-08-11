import { CLASS_OPTIONS } from "../constants/classes";

const DEFAULT_SCHEDULE = {
  "Play Group": { fees: "1300", annually: "1700" },
  Nursery: { fees: "1300", annually: "1700" },
  Prep: { fees: "1300", annually: "1700" },
  "Grade 1": { fees: "1400", annually: "1700" },
  "Grade 2": { fees: "1600", annually: "2000" },
  "Grade 3": { fees: "1600", annually: "2000" },
  "Grade 4": { fees: "1600", annually: "2000" },
  "Grade 5": { fees: "1700", annually: "2000" },
  "Grade 6": { fees: "1700", annually: "2000" },
  "Grade 7": { fees: "1800", annually: "2000" },
  "Grade 8": { fees: "1800", annually: "2000" },
  "Grade 9": { fees: "2200", annually: "2300" },
  "Grade 10": { fees: "2200", annually: "2300" },
  "Grade 11": { fees: "2500", annually: "2500" },
  "Grade 12": { fees: "2500", annually: "2500" },
  Graduation: { fees: "3000", annually: "3000" },
};

export const feeScheduleStorageKey = (branch, yearFrom, yearTo) =>
  `insaf-fee-schedule:${branch || "Boys"}:${yearFrom || "all"}:${yearTo || "all"}`;

export const buildDefaultFeeScheduleRows = () =>
  CLASS_OPTIONS.map((className) => ({
    id: className,
    className,
    fees: DEFAULT_SCHEDULE[className]?.fees || "0",
    annually: DEFAULT_SCHEDULE[className]?.annually || "0",
  }));

/** Load Fee Management → Fee Schedule rows for a branch/year window. */
export const loadFeeScheduleRows = (branch = "Boys", yearFrom, yearTo) => {
  const from = yearFrom || String(new Date().getFullYear());
  const to = yearTo || from;
  try {
    const raw = localStorage.getItem(feeScheduleStorageKey(branch, from, to));
    if (!raw) return buildDefaultFeeScheduleRows();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.length) return buildDefaultFeeScheduleRows();
    const byClass = new Map(parsed.map((row) => [row.className, row]));
    return CLASS_OPTIONS.map((className) => {
      const saved = byClass.get(className);
      return {
        id: className,
        className,
        fees: String(saved?.fees ?? DEFAULT_SCHEDULE[className]?.fees ?? "0"),
        annually: String(saved?.annually ?? DEFAULT_SCHEDULE[className]?.annually ?? "0"),
      };
    });
  } catch {
    return buildDefaultFeeScheduleRows();
  }
};

/**
 * Resolve admission/annual fees for a class from Fee Schedule.
 * Installments are not part of Fee Schedule today — returns useInstallments: false.
 */
export const getFeesForClass = (className, branch = "Boys", yearFrom, yearTo) => {
  const rows = loadFeeScheduleRows(branch, yearFrom, yearTo);
  const normalized = String(className || "").trim().toLowerCase();
  const row =
    rows.find((item) => String(item.className || "").trim().toLowerCase() === normalized) || null;

  return {
    admissionFee: row ? String(row.fees ?? "") : "",
    annualFee: row ? String(row.annually ?? "") : "",
    useInstallments: false,
    installmentCount: "1",
  };
};
