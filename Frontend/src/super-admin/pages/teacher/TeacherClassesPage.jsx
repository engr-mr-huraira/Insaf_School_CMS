import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { jsPDF } from "jspdf";
import * as XLSX from "xlsx";
import api from "../../services/api/client";
import ModernDatePicker from "../../components/ui/ModernDatePicker";
import ScrollableSelect from "../../components/ui/ScrollableSelect";
import { CLASS_OPTIONS, SECTION_OPTIONS } from "../../constants/classes";
import {
  findTimetableSlotsForAssignment,
  normalizeTimeTableForLookup,
} from "../../constants/timeTable";
import { withTeacherBranchParams } from "../../utils/branch";

const EXPORT_FORMAT_OPTIONS = [
  { key: "pdf", label: "Download PDF" },
  { key: "xlsx", label: "Download XLSX" },
  { key: "csv", label: "Download CSV" },
];

function isMobileViewport() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(max-width: 767px)").matches;
}

function todayKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseLocalDateInput(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || "").trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);
  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

function validateFilters(from, to) {
  if (!from || !to) return "From date and To date are both required.";
  const fromDate = parseLocalDateInput(from);
  const toDate = parseLocalDateInput(to);
  if (!fromDate || !toDate) return "Please enter valid dates.";
  if (fromDate > toDate) return "From date cannot be after To date.";
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  if (toDate > today) return "To date cannot be in the future.";
  return "";
}

function formatTeacherCreatedDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString();
}

function safeIndex(list, value) {
  const idx = list.indexOf(value);
  return idx === -1 ? 999 : idx;
}

function groupAssignments(assignedClasses = [], timeTable = null, teacherName = "") {
  const groups = new Map();

  assignedClasses.forEach((item) => {
    const key = `${item.className || ""}|${item.section || "A"}`;
    if (!groups.has(key)) {
      groups.set(key, {
        className: item.className || "-",
        section: item.section || "A",
        subjects: [],
        scheduleBySubject: {},
      });
    }
    const group = groups.get(key);
    if (item.subject && !group.subjects.includes(item.subject)) {
      group.subjects.push(item.subject);
    }

    if (item.subject && timeTable) {
      const slots = findTimetableSlotsForAssignment({
        timeTable,
        className: item.className,
        subject: item.subject,
        teacherName,
      });
      if (slots.length) {
        const existing = group.scheduleBySubject[item.subject] || [];
        const seen = new Set(existing.map((slot) => `${slot.number}|${slot.start}|${slot.end}`));
        slots.forEach((slot) => {
          const slotKey = `${slot.number}|${slot.start}|${slot.end}`;
          if (!seen.has(slotKey)) {
            seen.add(slotKey);
            existing.push(slot);
          }
        });
        group.scheduleBySubject[item.subject] = existing.sort((a, b) => a.number - b.number);
      }
    }
  });

  return [...groups.values()].sort((a, b) => {
    const classDiff = safeIndex(CLASS_OPTIONS, a.className) - safeIndex(CLASS_OPTIONS, b.className);
    if (classDiff !== 0) return classDiff;
    return safeIndex(SECTION_OPTIONS, a.section) - safeIndex(SECTION_OPTIONS, b.section);
  });
}

function getSubjectScheduleItems(row) {
  const subjects = row.subjects?.length ? row.subjects : ["Class Teacher"];
  return subjects.map((subject) => {
    const slots = row.scheduleBySubject?.[subject] || [];
    const times = slots.length
      ? slots.map((slot) => `${slot.start} - ${slot.end}`).join(", ")
      : "No timetable slot matched";
    return { subject, times, hasSchedule: slots.length > 0 };
  });
}

function IconChevron({ open = false }) {
  return (
    <svg
      className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M5.23 7.21a.75.75 0 011.06.02L10 10.94l3.71-3.71a.75.75 0 111.06 1.06l-4.24 4.24a.75.75 0 01-1.06 0L5.21 8.29a.75.75 0 01.02-1.08z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function SubjectScheduleItem({ item, dark = false }) {
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <span
        className={`inline-flex rounded-md px-3 py-1.5 text-sm font-semibold ${
          dark ? "bg-[#7c4dff]/15 text-[#d7d2ff]" : "bg-indigo-50 text-indigo-700"
        }`}
      >
        {item.subject}
      </span>
      <span
        className={`text-xs font-medium leading-5 ${
          item.hasSchedule
            ? dark
              ? "text-emerald-300"
              : "text-emerald-700"
            : dark
              ? "text-[#9e9e9e]"
              : "text-slate-500"
        }`}
      >
        {item.times}
      </span>
    </div>
  );
}

function SubjectScheduleCell({ row, dark = false }) {
  const [open, setOpen] = useState(false);
  const items = getSubjectScheduleItems(row);
  const hasMultiple = items.length > 1;

  useEffect(() => {
    setOpen(false);
  }, [row.className, row.section, items.length]);

  if (!hasMultiple) {
    return (
      <div className="mx-auto max-w-[280px]">
        <SubjectScheduleItem item={items[0]} dark={dark} />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[300px]">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm font-semibold transition ${
          dark
            ? "border-white/[0.1] bg-[#1a1b26] text-white hover:bg-[#22243a]"
            : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
        }`}
      >
        <span className="min-w-0 truncate">
          {items[0].subject}
          <span className={`ml-1.5 text-xs font-medium ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>
            +{items.length - 1} more
          </span>
        </span>
        <IconChevron open={open} />
      </button>

      {open ? (
        <ul className="mt-3 space-y-3">
          {items.map((item) => (
            <li key={item.subject}>
              <SubjectScheduleItem item={item} dark={dark} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function buildAssignmentStats(assignedClasses = []) {
  const classes = new Set();
  const sections = new Set();
  const subjects = new Set();

  assignedClasses.forEach((item) => {
    if (item.className) classes.add(item.className);
    if (item.section) sections.add(item.section);
    if (item.subject) subjects.add(item.subject);
  });

  return {
    classes: classes.size,
    sections: sections.size,
    subjects: subjects.size,
    total: assignedClasses.length,
  };
}

function downloadCsv(filename, rows) {
  const escapeCell = (value) => {
    const text = String(value ?? "");
    if (/[,"\n]/.test(text)) {
      return `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  };

  const csv = rows.map((row) => row.map(escapeCell).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function downloadXlsx(filename, rows) {
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Assigned Classes");
  XLSX.writeFile(workbook, filename);
}

function downloadPdf(filename, rows) {
  const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const margin = 28;
  const pageWidth = pdf.internal.pageSize.getWidth();
  const usableWidth = pageWidth - margin * 2;
  const colCount = Math.max(rows[0]?.length || 1, 1);
  const colWidth = usableWidth / colCount;
  let y = margin;
  const lineHeight = 14;

  rows.forEach((row, rowIndex) => {
    if (y > pdf.internal.pageSize.getHeight() - margin) {
      pdf.addPage();
      y = margin;
    }
    let x = margin;
    row.forEach((cell) => {
      const text = String(cell ?? "");
      pdf.setFont("helvetica", rowIndex === 0 ? "bold" : "normal");
      pdf.setFontSize(rowIndex === 0 ? 9 : 8);
      const lines = pdf.splitTextToSize(text, colWidth - 6);
      pdf.text(lines, x + 3, y);
      x += colWidth;
    });
    y += lineHeight * (rowIndex === 0 ? 1.4 : 1.2);
  });

  pdf.save(filename);
}

function IconExport() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v10" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 9l4 4 4-4" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 15.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5" />
    </svg>
  );
}

function TeacherAvatar({ name, dark = false, size = "md" }) {
  const dim = size === "lg" ? "h-20 w-20 text-xl" : "h-10 w-10 text-sm";
  const initials =
    (String(name || "")
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?");

  return (
    <div
      className={`${dim} flex shrink-0 items-center justify-center rounded-full font-semibold ${
        dark ? "bg-[#7c4dff]/20 text-[#d7d2ff]" : "bg-indigo-100 text-indigo-700"
      }`}
    >
      {initials}
    </div>
  );
}

function StatCard({ label, value, tone, dark = false, icon }) {
  const toneMap = {
    blue: {
      light: "bg-blue-600",
      text: dark ? "text-blue-400" : "text-blue-700",
    },
    green: {
      light: "bg-emerald-600",
      text: dark ? "text-emerald-400" : "text-emerald-700",
    },
    purple: {
      light: "bg-violet-600",
      text: dark ? "text-violet-400" : "text-violet-700",
    },
    orange: {
      light: "bg-orange-500",
      text: dark ? "text-orange-400" : "text-orange-600",
    },
  };
  const accent = toneMap[tone] || toneMap.blue;

  return (
    <div
      className={`rounded-2xl border p-2.5 shadow-sm sm:p-4 ${
        dark ? "border-white/[0.06] bg-[#161722]" : "border-slate-200 bg-white"
      }`}
    >
      <div className="flex items-center gap-2 sm:gap-3">
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full sm:h-14 sm:w-14 ${accent.light}`}>
          <span className="scale-75 sm:scale-100">{icon}</span>
        </div>
        <div className="min-w-0">
          <p className={`truncate text-[10px] sm:text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>{label}</p>
          <p className={`mt-0.5 text-xl font-bold sm:mt-1 sm:text-3xl ${accent.text}`}>{value}</p>
        </div>
      </div>
    </div>
  );
}

function IconUsers() {
  return (
    <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M17 20h5v-2a4 4 0 00-4-4h-1M9 20H4v-2a4 4 0 014-4h1m8-4a4 4 0 11-8 0 4 4 0 018 0zm-4 0a4 4 0 11-8 0 4 4 0 018 0z"
      />
    </svg>
  );
}

function IconFolder() {
  return (
    <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 7a2 2 0 012-2h5l2 2h7a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"
      />
    </svg>
  );
}

function IconBook() {
  return (
    <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 20H5a2 2 0 01-2-2V6a2 2 0 012-2h7m0 16h7a2 2 0 002-2V6a2 2 0 00-2-2h-7m0 16V4"
      />
    </svg>
  );
}

function IconCheck() {
  return (
    <svg className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

function TeacherDetailsCard({ teacher, dark = false, loading = false, timeTable = null }) {
  const assignedClasses = teacher?.assignedClasses || [];
  const stats = buildAssignmentStats(assignedClasses);
  const grouped = groupAssignments(assignedClasses, timeTable, teacher?.fullName || "");

  return (
    <div className={`space-y-3 rounded-2xl border p-3 sm:space-y-5 sm:p-5 ${dark ? "border-white/[0.06] bg-[#161722]" : "border-slate-200 bg-white"}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex items-center gap-3 sm:gap-4">
          <TeacherAvatar name={teacher?.fullName} dark={dark} />
          <div className="min-w-0">
            <p className={`text-[10px] font-semibold uppercase tracking-[0.16em] sm:text-[11px] sm:tracking-[0.2em] ${dark ? "text-[#9e9e9e]" : "text-indigo-600"}`}>
              Selected Teacher
            </p>
            <h3 className={`mt-0.5 truncate text-lg font-bold sm:mt-1 sm:text-2xl ${dark ? "text-white" : "text-slate-900"}`}>
              {teacher?.fullName || "Select a teacher"}
            </h3>
            <p className={`mt-0.5 truncate text-xs sm:mt-1 sm:text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>{teacher?.email || "Teacher email"}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-[10px] font-semibold sm:px-3 sm:py-1.5 sm:text-xs ${
              teacher?.isActive === false
                ? dark
                  ? "bg-white/[0.06] text-[#9e9e9e]"
                  : "bg-slate-100 text-slate-600"
                : dark
                  ? "bg-[#4caf50]/15 text-[#4caf50]"
                  : "bg-emerald-50 text-emerald-700"
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${teacher?.isActive === false ? "bg-slate-400" : "bg-emerald-500"}`} />
            {teacher?.isActive === false ? "Inactive" : "Active"}
          </span>
          <span className={`text-[10px] sm:text-xs ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>
            Created {teacher?.createdAt ? new Date(teacher.createdAt).toLocaleDateString() : "—"}
          </span>
        </div>
      </div>

      {loading ? (
        <div
          className={`rounded-xl border px-4 py-8 text-center text-sm ${
            dark ? "border-white/[0.06] text-[#9e9e9e]" : "border-slate-200 text-slate-500"
          }`}
        >
          Loading teacher details...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
            <StatCard label="Classes Assigned" value={stats.classes} tone="blue" dark={dark} icon={<IconUsers />} />
            <StatCard label="Sections Assigned" value={stats.sections} tone="green" dark={dark} icon={<IconFolder />} />
            <StatCard label="Subjects Assigned" value={stats.subjects} tone="purple" dark={dark} icon={<IconBook />} />
            <StatCard label="Total Assignments" value={stats.total} tone="orange" dark={dark} icon={<IconCheck />} />
          </div>

          <div className={`rounded-2xl border ${dark ? "border-white/[0.06]" : "border-slate-200"}`}>
            <div className={`border-b px-3 py-2 sm:px-4 sm:py-3 ${dark ? "border-white/[0.06] bg-[#1a1b26]" : "border-slate-100 bg-slate-50"}`}>
              <h4 className={`text-[11px] font-bold uppercase tracking-[0.12em] sm:text-sm ${dark ? "text-white" : "text-slate-800"}`}>
                Assignments Overview
              </h4>
            </div>

            <div className="overflow-x-auto overflow-y-visible">
              <table className="min-w-full text-xs sm:text-sm">
                <thead className={dark ? "bg-[#102a5c] text-white" : "bg-[#0b3a8d] text-white"}>
                  <tr>
                    <th className="px-2 py-2 text-center font-semibold sm:px-4 sm:py-3">Class</th>
                    <th className="px-2 py-2 text-center font-semibold sm:px-4 sm:py-3">Sections</th>
                    <th className="px-2 py-2 text-center font-semibold sm:px-4 sm:py-3">Subjects & Timetable</th>
                  </tr>
                </thead>
                <tbody className={dark ? "bg-[#161722]" : "bg-white"}>
                  {grouped.length ? (
                    grouped.map((row, index) => (
                      <tr
                        key={`${row.className}-${row.section}-${index}`}
                        className={dark ? "border-t border-white/[0.06]" : "border-t border-slate-200"}
                      >
                        <td className={`px-2 py-2 align-middle sm:px-4 sm:py-4 ${dark ? "text-white" : "text-slate-800"}`}>
                          <div className="flex flex-col items-center gap-1 text-center sm:gap-2">
                            <span
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold sm:h-12 sm:w-12 sm:text-lg ${
                                dark ? "bg-blue-500/15 text-blue-300" : "bg-blue-100 text-blue-700"
                              }`}
                            >
                              {row.className.replace(/\D+/g, "") || row.className.charAt(0)}
                            </span>
                            <p className="text-[11px] font-semibold sm:text-sm">{row.className}</p>
                          </div>
                        </td>
                        <td className={`px-2 py-2 align-middle text-center text-[11px] font-semibold sm:px-4 sm:py-4 sm:text-sm ${dark ? "text-[#e0e0e0]" : "text-slate-700"}`}>
                          <span className="sm:hidden">{row.section}</span>
                          <span className="hidden sm:inline">{row.className} - {row.section}</span>
                        </td>
                        <td className="px-2 py-2 align-middle sm:px-4 sm:py-4">
                          <SubjectScheduleCell row={row} dark={dark} />
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className={`px-3 py-6 text-center text-xs sm:px-4 sm:py-8 sm:text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>
                        No class assignments found for this teacher.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function TeacherClassesPage({ dark = false, refreshKey = 0, branchSection = "Boys" }) {
  const [teachers, setTeachers] = useState([]);
  const [timeTable, setTimeTable] = useState(null);
  const [fromDate, setFromDate] = useState(todayKey());
  const [toDate, setToDate] = useState(todayKey());
  const [teacherFilter, setTeacherFilter] = useState("");
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [loadingTeachers, setLoadingTeachers] = useState(false);
  const [error, setError] = useState("");
  const [filterError, setFilterError] = useState("");
  const [datePopupOpen, setDatePopupOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(todayKey());
  const [draftTo, setDraftTo] = useState(todayKey());
  const [draftError, setDraftError] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportMenuPos, setExportMenuPos] = useState({ top: 0, left: 0 });
  const exportBtnRef = useRef(null);
  const exportMenuRef = useRef(null);

  const teachersInRange = useMemo(() => {
    const message = validateFilters(fromDate, toDate);
    if (message) return [];

    const from = parseLocalDateInput(fromDate);
    const to = parseLocalDateInput(toDate);
    if (!from || !to) return [];

    return teachers.filter((teacher) => {
      const created = teacher?.createdAt ? new Date(teacher.createdAt) : null;
      if (!created || Number.isNaN(created.getTime())) return false;
      const day = new Date(created.getFullYear(), created.getMonth(), created.getDate());
      return day >= from && day <= to;
    });
  }, [teachers, fromDate, toDate]);

  const teacherOptions = useMemo(
    () =>
      teachersInRange.map((item) => ({
        value: item._id,
        label: item.fullName || "Unnamed Teacher",
      })),
    [teachersInRange]
  );

  const loadTeachers = async () => {
    setLoadingTeachers(true);
    setError("");
    try {
      const branch = branchSection === "Girls" ? "Girls" : "Boys";
      const [teachersRes, timeTableRes] = await Promise.all([
        api.get("/teachers", {
          params: withTeacherBranchParams({ page: 1, limit: 500 }, branchSection),
        }),
        api.get("/timetables", { params: { branch } }).catch(() => ({ data: { data: null } })),
      ]);
      setTeachers(teachersRes.data.data?.items || []);
      setTimeTable(normalizeTimeTableForLookup(timeTableRes.data?.data));
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load teachers");
      setTeachers([]);
      setTimeTable(null);
    } finally {
      setLoadingTeachers(false);
    }
  };

  useEffect(() => {
    loadTeachers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey, branchSection]);

  // Default-select the first teacher in range; keep selection valid when filters change.
  useEffect(() => {
    if (!teachersInRange.length) {
      setTeacherFilter("");
      setSelectedTeacherId("");
      setSelectedTeacher(null);
      return;
    }

    const current =
      teachersInRange.find((item) => item._id === teacherFilter) ||
      teachersInRange.find((item) => item._id === selectedTeacherId) ||
      teachersInRange[0];

    if (teacherFilter !== current._id) {
      setTeacherFilter(current._id);
    }
    if (selectedTeacherId !== current._id) {
      setSelectedTeacherId(current._id);
    }
    setSelectedTeacher(current);
  }, [teachersInRange, teacherFilter, selectedTeacherId]);

  const pageClass = dark ? "text-white" : "text-slate-900";

  useEffect(() => {
    setFilterError(validateFilters(fromDate, toDate));
  }, [fromDate, toDate]);

  useEffect(() => {
    if (!exportOpen) return undefined;
    const onDown = (event) => {
      const inMenu = exportMenuRef.current?.contains(event.target);
      const inButton = exportBtnRef.current?.contains(event.target);
      if (!inMenu && !inButton) setExportOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [exportOpen]);

  const buildExportRows = () => {
    if (!selectedTeacher) return null;
    const isActive = selectedTeacher.isActive !== false;
    return [
      ["Teacher Name", "Email", "Created", "Class", "Section", "Subjects & Timetable", "Status"],
      ...groupAssignments(selectedTeacher.assignedClasses || [], timeTable, selectedTeacher.fullName || "").map((row) => [
        selectedTeacher.fullName || "-",
        selectedTeacher.email || "-",
        selectedTeacher.createdAt ? formatTeacherCreatedDate(selectedTeacher.createdAt) : "-",
        row.className || "-",
        row.section || "-",
        getSubjectScheduleItems(row)
          .map((item) => `${item.subject}: ${item.times}`)
          .join(" | "),
        isActive ? "Active" : "Inactive",
      ]),
    ];
  };

  const openExportMenu = () => {
    const button = exportBtnRef.current;
    if (button) {
      const rect = button.getBoundingClientRect();
      const menuWidth = 180;
      const left = Math.min(Math.max(8, rect.right - menuWidth), window.innerWidth - menuWidth - 8);
      setExportMenuPos({ top: rect.bottom + 8, left });
    }
    setExportOpen(true);
  };

  const tryApplyDraftDates = (nextFrom, nextTo) => {
    const message = validateFilters(nextFrom, nextTo);
    setDraftError(message);
    if (message) return false;
    setFromDate(nextFrom);
    setToDate(nextTo);
    setFilterError("");
    setDatePopupOpen(false);
    window.setTimeout(() => openExportMenu(), 0);
    return true;
  };

  const handleExportButtonClick = () => {
    if (loadingTeachers || !selectedTeacher) return;
    if (isMobileViewport()) {
      setDraftFrom(fromDate);
      setDraftTo(toDate);
      setDraftError("");
      setExportOpen(false);
      setDatePopupOpen(true);
      return;
    }
    if (exportOpen) {
      setExportOpen(false);
      return;
    }
    openExportMenu();
  };

  const handleExport = async (format) => {
    const rows = buildExportRows();
    if (!rows || exporting) return;
    setExporting(true);
    setExportOpen(false);
    try {
      const teacherLabel = teacherOptions.find((item) => item.value === teacherFilter)?.label || "teacher";
      const base = `assigned-classes-${teacherLabel.replace(/\s+/g, "-")}-${fromDate}-to-${toDate}`;
      if (format === "xlsx") downloadXlsx(`${base}.xlsx`, rows);
      else if (format === "pdf") downloadPdf(`${base}.pdf`, rows);
      else downloadCsv(`${base}.csv`, rows);
    } finally {
      setExporting(false);
    }
  };

  return (
    <section className="space-y-3 pt-2 sm:space-y-4 sm:pt-3">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between xl:gap-4">
        <div className="min-w-0 space-y-1">
          <h2 className={`text-lg font-bold sm:text-2xl ${pageClass}`}>Assigned Classes & Sections</h2>
          <p className={`text-xs sm:text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>
            <span className="sm:hidden">Select a teacher and export assignment details.</span>
            <span className="hidden sm:inline">Choose a date range and a teacher, then inspect assignment details below.</span>
          </p>
        </div>
        <div className="flex w-full flex-wrap items-end gap-2 sm:gap-3 xl:w-auto xl:justify-end">
          <div className="hidden min-w-0 flex-1 md:block md:max-w-[190px] md:flex-none">
            <ModernDatePicker
              label="From date"
              value={fromDate}
              max={toDate || todayKey()}
              dark={dark}
              onChange={(value) => {
                setFromDate(value);
                setFilterError("");
              }}
            />
          </div>
          <div className="hidden min-w-0 flex-1 md:block md:max-w-[190px] md:flex-none">
            <ModernDatePicker
              label="To date"
              value={toDate}
              min={fromDate || undefined}
              max={todayKey()}
              dark={dark}
              onChange={(value) => {
                setToDate(value);
                setFilterError("");
              }}
            />
          </div>
          <div className="min-w-0 flex-1 basis-full sm:basis-auto sm:max-w-[240px] xl:flex-none">
            <ScrollableSelect
              label="Select Teachers"
              placeholder={loadingTeachers ? "Loading teachers..." : "Select teacher"}
              value={teacherFilter}
              options={teacherOptions}
              onChange={(value) => {
                if (!value) return;
                setTeacherFilter(value);
                setSelectedTeacherId(value);
                setFilterError("");
              }}
              menuMaxHeight={340}
              openUpward={false}
              dark={dark}
            />
          </div>
          <div className="relative shrink-0">
            <button
              ref={exportBtnRef}
              type="button"
              onClick={handleExportButtonClick}
              disabled={loadingTeachers || !selectedTeacher || exporting}
              className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white disabled:opacity-60 sm:h-[42px] sm:px-5 ${
                dark ? "bg-[#7c4dff] hover:bg-[#6a3df0]" : "ref-btn-primary"
              }`}
              title="Export assigned classes"
              aria-label="Export assigned classes"
              aria-expanded={exportOpen || datePopupOpen}
            >
              <IconExport />
              {exporting ? "Exporting..." : "Export"}
            </button>
            {exportOpen
              ? createPortal(
                  <div
                    ref={exportMenuRef}
                    className={`fixed z-[190] w-[180px] overflow-hidden rounded-xl border shadow-xl ${
                      dark ? "border-white/[0.08] bg-[#161722]" : "border-slate-200 bg-white"
                    }`}
                    style={{ top: exportMenuPos.top, left: exportMenuPos.left }}
                  >
                    {EXPORT_FORMAT_OPTIONS.map((option) => (
                      <button
                        key={option.key}
                        type="button"
                        disabled={exporting}
                        onClick={() => handleExport(option.key)}
                        className={`flex w-full px-3 py-2.5 text-left text-sm transition ${
                          dark
                            ? "text-[#e2e8f0] hover:bg-white/[0.06]"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {exporting ? "Exporting..." : option.label}
                      </button>
                    ))}
                  </div>,
                  document.body
                )
              : null}
          </div>
        </div>
      </div>

      {filterError ? (
        <p className={`hidden text-sm md:block ${dark ? "text-[#e91e63]" : "text-rose-600"}`} role="alert">
          {filterError}
        </p>
      ) : null}

      {error ? (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            dark ? "border-[#e91e63]/30 bg-[#e91e63]/10 text-[#e91e63]" : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
          role="alert"
        >
          {error}
        </div>
      ) : null}

      {!loadingTeachers && !teachers.length ? (
        <div
          className={`rounded-2xl border px-4 py-10 text-center text-sm ${
            dark ? "border-white/[0.06] text-[#9e9e9e]" : "border-slate-200 text-slate-500"
          }`}
        >
          No teachers available.
        </div>
      ) : loadingTeachers && !teachers.length ? (
        <div
          className={`rounded-2xl border px-4 py-10 text-center text-sm ${
            dark ? "border-white/[0.06] text-[#9e9e9e]" : "border-slate-200 text-slate-500"
          }`}
        >
          Loading teachers...
        </div>
      ) : !teachersInRange.length ? (
        <div
          className={`rounded-2xl border px-4 py-10 text-center text-sm ${
            dark ? "border-white/[0.06] text-[#9e9e9e]" : "border-slate-200 text-slate-500"
          }`}
        >
          No teachers found for the selected filters.
        </div>
      ) : (
        <TeacherDetailsCard
          teacher={selectedTeacher}
          dark={dark}
          loading={loadingTeachers && !teachers.length}
          timeTable={timeTable}
        />
      )}

      {datePopupOpen
        ? createPortal(
            <div
              className="fixed inset-0 z-[180] flex items-end justify-center bg-slate-950/45 px-3 pb-4 pt-10 sm:items-center sm:p-4"
              onClick={() => setDatePopupOpen(false)}
            >
              <div
                className={`w-full max-w-sm rounded-2xl border p-4 shadow-2xl ${
                  dark ? "border-white/10 bg-[#161722] text-white" : "border-slate-200 bg-white text-slate-900"
                }`}
                onClick={(event) => event.stopPropagation()}
              >
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold sm:text-base">Select export dates</h3>
                    <p className={`mt-1 text-xs ${dark ? "text-slate-400" : "text-slate-500"}`}>
                      Choose From and To dates to continue.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDatePopupOpen(false)}
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                      dark ? "bg-white/10 text-white" : "bg-slate-100 text-slate-700"
                    }`}
                    aria-label="Close date popup"
                  >
                    X
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <ModernDatePicker
                    label="From date"
                    value={draftFrom}
                    max={draftTo || todayKey()}
                    dark={dark}
                    onChange={(value) => {
                      setDraftFrom(value);
                      tryApplyDraftDates(value, draftTo);
                    }}
                  />
                  <ModernDatePicker
                    label="To date"
                    value={draftTo}
                    min={draftFrom || undefined}
                    max={todayKey()}
                    dark={dark}
                    onChange={(value) => {
                      setDraftTo(value);
                      tryApplyDraftDates(draftFrom, value);
                    }}
                  />
                </div>
                {draftError ? (
                  <p className={`mt-2 text-xs ${dark ? "text-[#e91e63]" : "text-rose-600"}`} role="alert">
                    {draftError}
                  </p>
                ) : null}
                <button
                  type="button"
                  onClick={() => tryApplyDraftDates(draftFrom, draftTo)}
                  className={`mt-3 inline-flex h-10 w-full items-center justify-center rounded-xl text-sm font-semibold text-white ${
                    dark ? "bg-[#7c4dff] hover:bg-[#6a3df0]" : "ref-btn-primary"
                  }`}
                >
                  Continue
                </button>
              </div>
            </div>,
            document.body
          )
        : null}
    </section>
  );
}
