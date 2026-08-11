import { Fragment, useEffect, useMemo, useState } from "react";
import api from "../../services/api/client";
import ScrollableSelect from "../../components/ui/ScrollableSelect";
import {
  DEFAULT_BREAK,
  DEFAULT_PERIODS,
  TIME_TABLE_CLASS_COLUMNS,
  buildDefaultTimeTableState,
  createEmptyAssignments,
  extractSubjectFromCell,
  normalizeTimeTableForLookup,
  toTimeTableClassColumn,
} from "../../constants/timeTable";
import { notifyTimetableUpdated } from "../../../utils/timetableSync";

const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

const DEFAULT_CLASS = "8th";
const DEFAULT_SECTION = "A";
const DEFAULT_CLASS_SECTION = `${DEFAULT_CLASS} - ${DEFAULT_SECTION}`;
const DEFAULT_YEAR = "2026";
const DEFAULT_MONTH = "July";
const DEFAULT_WEEK = `01 - 06 ${DEFAULT_MONTH} ${DEFAULT_YEAR}`;

const VIEW_TYPE_OPTIONS = [
  { value: "Weekly", label: "Weekly" },
  { value: "Daily", label: "Daily" },
];

const CLASS_OPTIONS = ["PG", "Nursery", "Prep", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th"].map((value) => ({
  value,
  label: value,
}));

const SECTION_OPTIONS = ["A", "B", "C", "D"].map((value) => ({ value, label: value }));
const MONTH_OPTIONS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
].map((value) => ({ value, label: value }));

const DATE_OPTIONS = Array.from({ length: 31 }, (_, index) => {
  const day = String(index + 1).padStart(2, "0");
  return { value: day, label: day };
});

const WEEK_DAYS = [
  { day: "Monday", key: "MONDAY" },
  { day: "Tuesday", key: "TUESDAY" },
  { day: "Wednesday", key: "WEDNESDAY" },
  { day: "Thursday", key: "THURSDAY" },
  { day: "Friday", key: "FRIDAY" },
  { day: "Saturday", key: "SATURDAY" },
];

const getDayForDate = (date) => {
  const numericDate = Number(date);
  if (!Number.isFinite(numericDate) || numericDate < 1) return WEEK_DAYS[0].day;
  return WEEK_DAYS[(numericDate - 1) % WEEK_DAYS.length]?.day || WEEK_DAYS[0].day;
};

const CLASS_SECTION_OPTIONS = CLASS_OPTIONS.flatMap((classItem) =>
  SECTION_OPTIONS.map((sectionItem) => {
    const value = `${classItem.value} - ${sectionItem.value}`;
    return { value, label: value };
  })
);

const YEAR_OPTIONS = Array.from({ length: 1001 }, (_, index) => {
  const year = 3000 - index;
  return { value: String(year), label: String(year) };
});

const MONTH_INDEX = {
  January: 0,
  February: 1,
  March: 2,
  April: 3,
  May: 4,
  June: 5,
  July: 6,
  August: 7,
  September: 8,
  October: 9,
  November: 10,
  December: 11,
};

function getDaysInMonth(month, year) {
  const monthIndex = MONTH_INDEX[month] ?? 6;
  const numericYear = Number(year) || Number(DEFAULT_YEAR);
  return new Date(numericYear, monthIndex + 1, 0).getDate();
}

const buildWeekOptions = (month, year) => {
  const daysInMonth = getDaysInMonth(month, year);
  const options = [];

  for (let start = 1; start <= daysInMonth; start += 6) {
    const end = Math.min(start + 5, daysInMonth);
    const startLabel = String(start).padStart(2, "0");
    const endLabel = String(end).padStart(2, "0");
    const label = start === end ? `${startLabel} ${month} ${year}` : `${startLabel} - ${endLabel} ${month} ${year}`;
    options.push({ value: label, label });
  }

  return options;
};

function buildDayDateLabels(week, month, year) {
  const startDay = Number(String(week || "").trim().slice(0, 2));
  const base = Number.isFinite(startDay) && startDay > 0 ? startDay : 1;
  const monthLabel = String(month || DEFAULT_MONTH);
  const daysInMonth = getDaysInMonth(month, year);

  return WEEK_DAYS.map((item, index) => {
    const dayNum = base + index;
    if (dayNum > daysInMonth) {
      return { ...item, dateLabel: "—" };
    }
    return {
      ...item,
      dateLabel: `${String(dayNum).padStart(2, "0")} ${monthLabel}`,
    };
  });
}

function SchoolBadge() {
  return (
    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-blue-700 shadow-sm">
      <svg viewBox="0 0 64 64" className="h-14 w-14" fill="none" aria-hidden="true">
        <path d="M32 5 52 12v17c0 13-8.4 23.2-20 29C20.4 52.2 12 42 12 29V12l20-7Z" fill="#ffffff" stroke="#0b55c8" strokeWidth="2.4" />
        <path d="M32 12 46 17v12c0 8.6-5.8 16.2-14 21-8.2-4.8-14-12.4-14-21V17l14-5Z" fill="#eff6ff" stroke="#0b55c8" strokeWidth="1.8" />
        <path d="M24 27c0-2.2 1.8-4 4-4h8c2.2 0 4 1.8 4 4v12H24V27Z" fill="#0b55c8" />
        <path d="M28 29h8M28 34h8" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
        <path d="M18 43c-2.4-2-4.1-5-5-8M46 43c2.4-2 4.1-5 5-8" stroke="#0b55c8" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function IconManage({ className = "h-4 w-4" }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="4" y="4" width="6" height="6" rx="1.5" />
      <rect x="14" y="4" width="6" height="6" rx="1.5" />
      <rect x="4" y="14" width="6" height="6" rx="1.5" />
      <rect x="14" y="14" width="6" height="6" rx="1.5" />
    </svg>
  );
}

function IconEdit({ className = "h-4 w-4" }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6.5l4 4" />
    </svg>
  );
}

function IconPlus({ className = "h-4 w-4" }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
    </svg>
  );
}

function parseTeacherFromCell(cellValue, fallbackTeacher = "") {
  const raw = String(cellValue || "").trim();
  const match = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(raw);
  if (match) {
    return {
      teacher: match[1].trim() || fallbackTeacher,
      subject: match[2].trim(),
    };
  }
  return {
    teacher: fallbackTeacher,
    subject: extractSubjectFromCell(raw) || raw,
  };
}

function formatAssignmentCell(teacher, subject) {
  const teacherName = String(teacher || "").trim();
  const subjectName = String(subject || "").trim();
  if (teacherName && subjectName) return `${teacherName} (${subjectName})`;
  return teacherName || subjectName || "";
}

function buildEditablePeriods(timeTable, classColumn, classTeacherName) {
  const source = timeTable?.periods?.length ? timeTable.periods : DEFAULT_PERIODS;
  return source.map((period) => {
    const cellValue = String(period.assignments?.[classColumn] || "").trim();
    const parsed = parseTeacherFromCell(cellValue, classTeacherName);
    return {
      number: period.number,
      start: period.start,
      end: period.end,
      subject: parsed.subject || "",
      teacher: parsed.teacher || "",
      hasContent: Boolean(cellValue),
      dayCells: DAYS.map(() => ({
        subject: parsed.subject || "",
        teacher: parsed.teacher || "",
      })),
    };
  });
}

export default function TeacherTimeTablePage({
  dark = false,
  branchSection = "Boys",
  onTimetableUpdated,
}) {
  const branch = branchSection === "Girls" ? "Girls" : "Boys";
  const campusLabel = branch === "Girls" ? "Girls Campus" : "Boys Campus";

  const [viewType, setViewType] = useState("Weekly");
  const [year, setYear] = useState(DEFAULT_YEAR);
  const [month, setMonth] = useState(DEFAULT_MONTH);
  const [className, setClassName] = useState(DEFAULT_CLASS);
  const [section, setSection] = useState(DEFAULT_SECTION);
  const [week, setWeek] = useState(DEFAULT_WEEK);
  const [editMode, setEditMode] = useState(false);
  const [manageLecturesMode, setManageLecturesMode] = useState(false);
  const [offModalOpen, setOffModalOpen] = useState(false);
  const [offEntries, setOffEntries] = useState([]);
  const [offDraft, setOffDraft] = useState({
    date: "20",
    day: getDayForDate("20"),
    month: DEFAULT_MONTH,
    year: DEFAULT_YEAR,
  });

  const [timeTable, setTimeTable] = useState(null);
  const [periods, setPeriods] = useState(() => buildEditablePeriods(null, DEFAULT_CLASS, ""));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const weekOptions = useMemo(() => buildWeekOptions(month, year), [month, year]);
  const classSectionValue = `${className} - ${section}`;
  const classColumn = useMemo(() => toTimeTableClassColumn(className) || className, [className]);
  const offDaySet = useMemo(() => new Set(offEntries.map((entry) => entry.day)), [offEntries]);
  const classTeacherName = String(timeTable?.classTeachers?.[classColumn] || "").trim();
  const dayHeaders = useMemo(() => {
    const all = buildDayDateLabels(week, month, year);
    if (viewType !== "Daily") return all;
    const todayName = new Date().toLocaleDateString("en-US", { weekday: "long" }).toUpperCase();
    const matched = all.filter((item) => item.key === todayName);
    return matched.length ? matched : all.slice(0, 1);
  }, [week, month, year, viewType]);

  const breakAfter = Number(timeTable?.breakTime?.afterPeriod || DEFAULT_BREAK.afterPeriod);
  const breakLabel = timeTable?.breakTime?.label || DEFAULT_BREAK.label;
  const breakStart = timeTable?.breakTime?.start || DEFAULT_BREAK.start;
  const breakEnd = timeTable?.breakTime?.end || DEFAULT_BREAK.end;

  const loadTimeTable = async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
      setError("");
    }
    try {
      const { data } = await api.get("/timetables", { params: { branch } });
      setTimeTable(normalizeTimeTableForLookup(data?.data));
    } catch (err) {
      if (!silent) {
        setError(err.response?.data?.message || "Failed to load time table");
        setTimeTable(null);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const { data } = await api.get("/timetables", { params: { branch } });
        if (cancelled) return;
        setTimeTable(normalizeTimeTableForLookup(data?.data));
      } catch (err) {
        if (cancelled) return;
        setError(err.response?.data?.message || "Failed to load time table");
        setTimeTable(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    const onFocus = () => {
      if (!editMode && !manageLecturesMode) loadTimeTable({ silent: true });
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") onFocus();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branch]);

  useEffect(() => {
    const teacher = String(timeTable?.classTeachers?.[classColumn] || "").trim();
    setPeriods(buildEditablePeriods(timeTable, classColumn, teacher));
    setEditMode(false);
    setManageLecturesMode(false);
  }, [timeTable, classColumn]);

  useEffect(() => {
    if (!weekOptions.some((item) => item.value === week)) {
      setWeek(weekOptions[0]?.value || DEFAULT_WEEK);
    }
  }, [week, weekOptions]);

  const buttonBase =
    "inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition [font-family:'Montserrat',sans-serif]";
  const buttonOutline = dark
    ? "border-white/[0.08] bg-[#1a1b26] text-white hover:bg-white/[0.04]"
    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50";
  const purpleOutline = dark
    ? "border-[#8b78ff]/35 bg-[#7c4dff]/10 text-[#8b78ff] hover:bg-[#7c4dff]/15"
    : "border-[#a792ff] bg-white text-[#6f58ff] hover:bg-[#f5f1ff]";
  const purplePrimary =
    "border-transparent bg-gradient-to-r from-[#6f58ff] to-[#4b36d2] text-white shadow-[0_10px_24px_rgba(91,70,220,0.22)]";
  const shellCard = dark ? "border-white/[0.06] bg-[#161722]" : "border-slate-200 bg-white";

  const saveTimetable = async () => {
    if (!classColumn || !TIME_TABLE_CLASS_COLUMNS.includes(classColumn)) {
      setError("Select a valid class before saving the timetable.");
      return false;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const base = timeTable || buildDefaultTimeTableState(branch);
      const basePeriods =
        Array.isArray(base.periods) && base.periods.length
          ? base.periods
          : DEFAULT_PERIODS.map((period) => ({
              ...period,
              assignments: createEmptyAssignments(),
            }));

      const nextPeriods = periods.map((period, index) => {
        const existing = basePeriods[index] || {
          number: period.number,
          start: period.start,
          end: period.end,
          assignments: createEmptyAssignments(),
        };
        const assignments = {
          ...createEmptyAssignments(),
          ...(existing.assignments || {}),
        };
        const firstDay = period.dayCells?.[0] || { teacher: period.teacher, subject: period.subject };
        assignments[classColumn] = formatAssignmentCell(firstDay.teacher, firstDay.subject);
        return {
          number: Number(period.number || existing.number || index + 1),
          start: String(period.start || existing.start || "").trim(),
          end: String(period.end || existing.end || "").trim(),
          assignments,
        };
      });

      // Keep any remaining campus periods beyond the edited list (preserve other classes).
      for (let index = nextPeriods.length; index < basePeriods.length; index += 1) {
        const existing = basePeriods[index];
        nextPeriods.push({
          number: Number(existing.number || index + 1),
          start: String(existing.start || "").trim(),
          end: String(existing.end || "").trim(),
          assignments: {
            ...createEmptyAssignments(),
            ...(existing.assignments || {}),
          },
        });
      }

      const classTeachers = {
        ...createEmptyAssignments(),
        ...(base.classTeachers || {}),
      };
      // Prefer an explicit teacher from lecture 1 as class-teacher hint when header empty.
      if (!String(classTeachers[classColumn] || "").trim()) {
        const firstTeacher = String(periods[0]?.dayCells?.[0]?.teacher || periods[0]?.teacher || "").trim();
        if (firstTeacher) classTeachers[classColumn] = firstTeacher;
      }

      const payload = {
        branch,
        breakTime: base.breakTime || DEFAULT_BREAK,
        classTeachers,
        periods: nextPeriods,
      };

      const { data } = await api.put("/timetables", payload);
      const saved = normalizeTimeTableForLookup(data?.data) || normalizeTimeTableForLookup({
        ...(data?.data || {}),
        isSaved: true,
      });
      setTimeTable(saved);
      notifyTimetableUpdated({ branch, classColumn });
      onTimetableUpdated?.();
      setSuccess(`Timetable saved for ${classSectionValue}. Teachers will see updates automatically.`);
      return true;
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save time table");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleResetToDefault = () => {
    const ok = window.confirm("Reload the saved weekly timetable for this class?");
    if (!ok) return;
    setPeriods(buildEditablePeriods(timeTable, classColumn, classTeacherName));
    setEditMode(false);
    setManageLecturesMode(false);
    setSuccess("");
  };

  const toggleEditMode = async () => {
    if (editMode) {
      const saved = await saveTimetable();
      if (!saved) return;
      setEditMode(false);
      return;
    }
    setSuccess("");
    setEditMode(true);
  };

  const toggleManageLecturesMode = async () => {
    if (manageLecturesMode) {
      const saved = await saveTimetable();
      if (!saved) return;
      setManageLecturesMode(false);
      return;
    }
    setSuccess("");
    setManageLecturesMode(true);
  };

  const openOffModal = () => {
    setOffDraft((prev) => ({
      ...prev,
      day: prev.date ? getDayForDate(prev.date) : prev.day || WEEK_DAYS[0].day,
      month: prev.month || month,
      year: prev.year || year,
    }));
    setOffModalOpen(true);
  };

  const addOffEntry = () => {
    const entry = {
      day: offDraft.day,
      date: offDraft.date,
      month: offDraft.month,
      year: offDraft.year,
    };
    if (!entry.day || !entry.date || !entry.month || !entry.year) return;
    setOffEntries((prev) => {
      const exists = prev.some(
        (item) => item.day === entry.day && item.date === entry.date && item.month === entry.month && item.year === entry.year
      );
      if (exists) return prev;
      return [...prev, entry];
    });
  };

  const removeOffEntry = (index) => {
    setOffEntries((prev) => prev.filter((_, currentIndex) => currentIndex !== index));
  };

  const closeOffModal = () => setOffModalOpen(false);

  const updatePeriodMeta = (periodIndex, patch) => {
    setPeriods((prev) => prev.map((period, index) => (index === periodIndex ? { ...period, ...patch } : period)));
  };

  const updateDayCell = (periodIndex, _dayIndex, field, value) => {
    // Campus timetable stores one slot per period×class (weekly). Keep all weekday cells in sync.
    setPeriods((prev) =>
      prev.map((period, index) => {
        if (index !== periodIndex) return period;
        const dayCells = period.dayCells.map((cell) => ({ ...cell, [field]: value }));
        const first = dayCells[0] || { subject: "", teacher: "" };
        return {
          ...period,
          dayCells,
          subject: first.subject,
          teacher: first.teacher,
          hasContent: Boolean(first.subject || first.teacher),
        };
      })
    );
  };

  const addLecture = () => {
    setPeriods((prev) => {
      const last = prev[prev.length - 1];
      const nextNumber = (Number(last?.number) || prev.length) + 1;
      return [
        ...prev,
        {
          number: nextNumber,
          start: "04:00",
          end: "04:45",
          subject: "",
          teacher: "",
          hasContent: false,
          dayCells: DAYS.map(() => ({ subject: "", teacher: "" })),
        },
      ];
    });
  };

  const weekSummary = timeTable?.periods?.length
    ? `Synced from ${campusLabel} timetable · ${classSectionValue}`
    : `Weekly timetable layout · ${classSectionValue} · Save to sync with Teacher Portal`;

  return (
    <section className="space-y-5 [font-family:'Inter','Segoe_UI',Arial,sans-serif]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className={`text-2xl font-bold ${dark ? "text-white" : "text-slate-900"}`}>Time Table</h2>
          <p className={`mt-1 text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>
            Campus timetable for {campusLabel}. Edits save to the database and sync to the Teacher Portal.
          </p>
        </div>
      </div>

      <div className={`w-full rounded-[16px] border p-3 sm:p-5 ${shellCard}`}>
        <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-5">
          <div className="min-w-0">
            <ScrollableSelect
              label="View Type"
              placeholder="Weekly"
              value={viewType}
              options={VIEW_TYPE_OPTIONS}
              onChange={setViewType}
              dark={dark}
            />
          </div>
          <div className="min-w-0">
            <ScrollableSelect
              label="Class+Section"
              placeholder="Select class+section"
              value={classSectionValue}
              options={CLASS_SECTION_OPTIONS}
              onChange={(value) => {
                const [nextClass = DEFAULT_CLASS, nextSection = DEFAULT_SECTION] = String(value).split(" - ");
                setClassName(nextClass);
                setSection(nextSection);
              }}
              dark={dark}
            />
          </div>
          <div className="hidden min-w-0 xl:block">
            <ScrollableSelect label="Week" placeholder="Select week" value={week} options={weekOptions} onChange={setWeek} dark={dark} portal />
          </div>
          <div className="min-w-0">
            <ScrollableSelect label="Month" placeholder="Select month" value={month} options={MONTH_OPTIONS} onChange={setMonth} dark={dark} />
          </div>
          <div className="min-w-0">
            <ScrollableSelect label="Year" placeholder="Select year" value={year} options={YEAR_OPTIONS} onChange={setYear} dark={dark} portal />
          </div>
        </div>
        <p className={`mt-2 text-[10px] font-medium sm:mt-3 sm:text-xs ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>
          {weekSummary} - {campusLabel}. Schedule is stored per class column (section is for display/filter).
        </p>
      </div>

      <div className={`w-full rounded-[16px] border p-3 sm:p-5 ${shellCard}`}>
        <div className="mb-3 flex w-full flex-col gap-2 sm:mb-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
          <h3
            className={`text-base font-semibold tracking-tight sm:text-[18px] [font-family:'Montserrat','Inter',sans-serif] ${
              dark ? "text-white" : "text-slate-900"
            }`}
          >
            Weekly Time Table
          </h3>
          <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={toggleManageLecturesMode}
              className={`${buttonBase} ${buttonOutline} justify-center disabled:opacity-60`}
            >
              <IconManage />
              <span className="sm:hidden">{manageLecturesMode ? (saving ? "..." : "Done") : "Lectures"}</span>
              <span className="hidden sm:inline">{manageLecturesMode ? (saving ? "Saving..." : "Done Lectures") : "Manage Lectures"}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={toggleEditMode}
              className={`${buttonBase} ${purpleOutline} justify-center disabled:opacity-60`}
            >
              <IconEdit />
              <span className="sm:hidden">{editMode ? (saving ? "..." : "Done") : "Edit"}</span>
              <span className="hidden sm:inline">{editMode ? (saving ? "Saving..." : "Done Editing") : "Edit Time Table"}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={saveTimetable}
              className={`${buttonBase} ${purplePrimary} justify-center disabled:opacity-60`}
            >
              <span className="sm:hidden">{saving ? "..." : "Save"}</span>
              <span className="hidden sm:inline">{saving ? "Saving..." : "Save Time Table"}</span>
            </button>
            <button type="button" onClick={handleResetToDefault} className={`${buttonBase} ${buttonOutline} justify-center`}>
              Reset
            </button>
            <button type="button" onClick={openOffModal} className={`${buttonBase} ${purpleOutline} col-span-2 justify-center sm:col-span-1`}>
              OFF
            </button>
          </div>
        </div>

        {error ? <p className="mb-3 text-sm text-rose-600">{error}</p> : null}
        {success ? <p className="mb-3 text-sm text-emerald-600">{success}</p> : null}

        {loading ? (
          <p className={`text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>Loading time table...</p>
        ) : (
          <div className="scrollbar-hide -mx-1 overflow-x-auto overscroll-x-contain rounded-xl border-4 border-blue-600 bg-white shadow-[0_18px_44px_rgba(37,99,235,0.14)] sm:mx-0">
            <div className="relative min-w-[980px] border-2 border-white bg-white">
              <div className="pointer-events-none absolute left-0 top-0 h-20 w-40 rounded-br-[100%] bg-blue-600 sm:h-28 sm:w-64" />
              <div className="pointer-events-none absolute left-3 top-1.5 h-16 w-48 rounded-br-[100%] border-t-4 border-white sm:left-4 sm:top-2 sm:h-24 sm:w-80" />
              <div className="pointer-events-none absolute right-0 top-0 h-20 w-40 rounded-bl-[100%] bg-blue-600 sm:h-28 sm:w-64" />
              <div className="pointer-events-none absolute right-3 top-1.5 h-16 w-48 rounded-bl-[100%] border-t-4 border-white sm:right-4 sm:top-2 sm:h-24 sm:w-80" />

              <div className="relative z-10 grid grid-cols-[3.5rem_1fr_3.5rem] items-start gap-2 px-3 pt-2 sm:grid-cols-[5rem_1fr_5rem] sm:gap-4 sm:px-5 sm:pt-3">
                <div className="scale-75 sm:scale-100">
                  <SchoolBadge />
                </div>
                <div className="text-center">
                  <h3 className="text-lg font-black uppercase leading-none tracking-wide text-blue-950 sm:text-4xl">
                    All Classes Time Table
                  </h3>
                  <div className="mx-auto mt-1.5 max-w-[11rem] bg-blue-700 px-3 py-0.5 text-sm font-black uppercase text-white [clip-path:polygon(8%_0,92%_0,100%_100%,0_100%)] sm:mt-2 sm:max-w-xs sm:px-6 sm:py-1 sm:text-2xl">
                    {campusLabel}
                  </div>
                </div>
                <div />
              </div>

              <div className="relative z-10 px-2 pb-3 pt-2 sm:px-3 sm:pb-5 sm:pt-3">
                <table className="w-full min-w-[980px] border-collapse text-center text-blue-950">
                  <thead>
                    <tr className="bg-blue-800 text-white">
                      <th className="w-[72px] whitespace-nowrap border border-blue-400 px-1.5 py-1.5 text-[10px] font-black uppercase sm:w-[9%] sm:px-2 sm:py-3 sm:text-base">Period</th>
                      <th className="w-[110px] whitespace-nowrap border border-blue-400 px-1.5 py-1.5 text-[10px] font-black uppercase sm:w-[14%] sm:px-2 sm:py-3 sm:text-base">Time</th>
                      {dayHeaders.map((dayItem) => (
                        <th key={dayItem.key} className="min-w-[112px] whitespace-nowrap border border-blue-400 px-1.5 py-1.5 sm:px-2 sm:py-3">
                          <div className="text-[10px] font-black uppercase leading-none tracking-wide sm:text-base sm:leading-tight">{dayItem.key}</div>
                          <div className="mt-0.5 text-[9px] font-bold leading-none text-blue-100 sm:mt-1 sm:text-sm sm:leading-tight">{dayItem.dateLabel}</div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {periods.map((period, periodIndex) => (
                      <Fragment key={`${period.number}-${periodIndex}`}>
                        {Number(period.number) === Number(breakAfter) + 1 ? (
                          <tr className="bg-blue-50">
                            <td colSpan={2 + dayHeaders.length} className="whitespace-nowrap border border-blue-300 px-2 py-1 text-xs font-black uppercase text-blue-800 sm:px-3 sm:py-2 sm:text-xl">
                              {breakLabel} {breakStart} - {breakEnd}
                            </td>
                          </tr>
                        ) : null}
                        <tr className="h-12 sm:h-[72px]">
                          <td className="border border-blue-300 bg-blue-50 px-1.5 py-1 text-base font-black text-blue-700 sm:px-2 sm:py-2 sm:text-2xl">
                            {manageLecturesMode ? (
                              <input
                                type="text"
                                value={period.number}
                                onChange={(event) => updatePeriodMeta(periodIndex, { number: event.target.value })}
                                className="w-full rounded-lg border border-blue-200 bg-white px-1 py-1 text-center text-sm font-black text-blue-700 outline-none sm:text-lg"
                              />
                            ) : (
                              period.number
                            )}
                          </td>
                          <td className="whitespace-nowrap border border-blue-300 px-1.5 py-1 text-[10px] font-black sm:px-2 sm:py-2 sm:text-sm">
                            {manageLecturesMode || editMode ? (
                              <div className="flex flex-col gap-0.5 sm:space-y-1">
                                <input
                                  type="text"
                                  value={period.start}
                                  onChange={(event) => updatePeriodMeta(periodIndex, { start: event.target.value })}
                                  className="w-full rounded-lg border border-blue-200 bg-white px-1 py-0.5 text-center text-[10px] font-bold outline-none sm:py-1 sm:text-xs"
                                  placeholder="Start"
                                />
                                <input
                                  type="text"
                                  value={period.end}
                                  onChange={(event) => updatePeriodMeta(periodIndex, { end: event.target.value })}
                                  className="w-full rounded-lg border border-blue-200 bg-white px-1 py-0.5 text-center text-[10px] font-bold outline-none sm:py-1 sm:text-xs"
                                  placeholder="End"
                                />
                              </div>
                            ) : (
                              <span className="whitespace-nowrap">{`${period.start} - ${period.end}`}</span>
                            )}
                          </td>
                          {dayHeaders.map((dayItem) => {
                            const dayIndex = Math.max(
                              0,
                              WEEK_DAYS.findIndex((item) => item.key === dayItem.key)
                            );
                            const cell = period.dayCells?.[dayIndex] || { subject: "", teacher: "" };
                            const isOff = offDaySet.has(dayItem.key) || offDaySet.has(WEEK_DAYS[dayIndex]?.day);
                            return (
                              <td key={`${period.number}-${dayItem.key}`} className="min-w-[112px] border border-blue-300 px-1.5 py-1 align-middle sm:px-2 sm:py-2">
                                {isOff ? (
                                  <span className="text-xs font-black tracking-[0.14em] text-rose-500 sm:text-lg">OFF</span>
                                ) : editMode || manageLecturesMode ? (
                                  <div className="space-y-0.5 sm:space-y-1">
                                    <input
                                      type="text"
                                      value={cell.subject}
                                      onChange={(event) => updateDayCell(periodIndex, dayIndex, "subject", event.target.value)}
                                      className="w-full rounded-lg border border-blue-200 bg-white px-1 py-0.5 text-center text-[10px] font-bold outline-none sm:py-1 sm:text-xs"
                                      placeholder="Subject"
                                    />
                                    <input
                                      type="text"
                                      value={cell.teacher}
                                      onChange={(event) => updateDayCell(periodIndex, dayIndex, "teacher", event.target.value)}
                                      className="w-full rounded-lg border border-blue-200 bg-white px-1 py-0.5 text-center text-[9px] font-semibold outline-none sm:py-1 sm:text-[11px]"
                                      placeholder="Teacher"
                                    />
                                  </div>
                                ) : cell.subject || cell.teacher ? (
                                  <div className="space-y-0.5 sm:space-y-1">
                                    <p className="truncate text-[10px] font-black leading-tight sm:text-sm">{cell.subject || "-"}</p>
                                    {cell.teacher ? (
                                      <p className="truncate text-[9px] font-bold leading-tight text-blue-700 sm:text-[11px]">{cell.teacher}</p>
                                    ) : null}
                                  </div>
                                ) : (
                                  <span className="text-sm font-black text-blue-950 sm:text-xl">-</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      </Fragment>
                    ))}
                  </tbody>
                </table>

                <div className="mx-auto mt-3 flex max-w-xl items-center justify-center rounded-md border border-blue-200 bg-white px-3 py-2 text-center text-[10px] font-semibold text-blue-950 sm:mt-5 sm:px-4 sm:py-3 sm:text-sm">
                  Note: Schedule is synced from the admin campus Time Table ({branch}).
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className={`text-xs font-medium ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>
            {editMode || manageLecturesMode
              ? "Editing enabled. Click Done Editing / Done Lectures or Save Time Table to sync with Teacher Portal."
              : "Tip: enable editing to modify lectures and subjects, then Save Time Table."}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {manageLecturesMode ? (
              <button type="button" onClick={addLecture} className={`${buttonBase} ${buttonOutline}`}>
                <IconPlus />
                Add Lecture
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {offModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 px-4 py-6 backdrop-blur-sm">
          <div className={`w-full max-w-4xl rounded-3xl border shadow-2xl ${dark ? "border-white/[0.08] bg-[#11131d]" : "border-slate-200 bg-white"}`}>
            <div className="flex items-start justify-between gap-4 border-b border-slate-200/70 px-5 py-4 dark:border-white/[0.08]">
              <div>
                <h4 className={`text-[20px] font-semibold ${dark ? "text-white" : "text-slate-900"}`}>Mark OFF Days</h4>
                <p className={`mt-1 text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>
                  Add one or more days that should show as OFF in the weekly timetable.
                </p>
              </div>
              <button
                type="button"
                onClick={closeOffModal}
                className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${
                  dark ? "border-white/[0.08] text-white" : "border-slate-200 text-slate-700"
                }`}
              >
                Close
              </button>
            </div>

            <div className="grid gap-4 px-5 py-5 lg:grid-cols-[1.2fr_1fr_1fr_1fr_auto]">
              <ScrollableSelect
                label="Date"
                placeholder="Select date"
                value={offDraft.date}
                options={DATE_OPTIONS}
                onChange={(value) => setOffDraft((prev) => ({ ...prev, date: value, day: getDayForDate(value) }))}
                dark={dark}
              />
              <ScrollableSelect
                label="Day"
                placeholder="Select day"
                value={offDraft.day}
                options={WEEK_DAYS.map((item) => ({ value: item.day, label: item.day }))}
                onChange={(value) => setOffDraft((prev) => ({ ...prev, day: value }))}
                dark={dark}
              />
              <ScrollableSelect
                label="Month"
                placeholder="Select month"
                value={offDraft.month}
                options={MONTH_OPTIONS}
                onChange={(value) => setOffDraft((prev) => ({ ...prev, month: value }))}
                dark={dark}
              />
              <ScrollableSelect
                label="Year"
                placeholder="Select year"
                value={offDraft.year}
                options={YEAR_OPTIONS}
                onChange={(value) => setOffDraft((prev) => ({ ...prev, year: value }))}
                dark={dark}
              />
              <div className="flex items-end">
                <button type="button" onClick={addOffEntry} className={`${buttonBase} ${purplePrimary} w-full justify-center`}>
                  Add
                </button>
              </div>
            </div>

            <div className="px-5 pb-5">
              <div className={`rounded-2xl border p-4 ${dark ? "border-white/[0.08] bg-white/[0.02]" : "border-slate-200 bg-slate-50"}`}>
                <div className={`mb-3 text-sm font-semibold ${dark ? "text-white" : "text-slate-900"}`}>Selected OFF Days</div>
                {offEntries.length ? (
                  <div className="space-y-2">
                    {offEntries.map((entry, index) => (
                      <div
                        key={`${entry.day}-${entry.date}-${entry.month}-${entry.year}-${index}`}
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3 py-2 ${
                          dark ? "border-white/[0.08] bg-[#171a26]" : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className={`text-sm ${dark ? "text-white" : "text-slate-700"}`}>
                          {entry.day}, {entry.date} {entry.month} {entry.year}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeOffEntry(index)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                            dark ? "border-white/[0.08] text-white" : "border-slate-200 text-slate-700"
                          }`}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className={`text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>No OFF days added yet.</p>
                )}
              </div>

              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closeOffModal}
                  className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${
                    dark ? "border-white/[0.08] text-white" : "border-slate-200 text-slate-700"
                  }`}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
