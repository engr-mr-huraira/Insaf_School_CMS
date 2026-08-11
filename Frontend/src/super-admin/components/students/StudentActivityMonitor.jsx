import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import api from "../../services/api/client";
import { CLASS_OPTIONS, SECTION_OPTIONS } from "../../constants/classes";
import { withStudentBranchParams } from "../../utils/branch";
import { formatStudentCreatedDate } from "../../utils/studentFormat";
import ModernDatePicker from "../ui/ModernDatePicker";
import ScrollableSelect from "../ui/ScrollableSelect";
import StudentAttendanceCalendarModal from "./StudentAttendanceCalendarModal";
import OverallAttendanceListModal from "./OverallAttendanceListModal";
import { subscribeAttendanceUpdated } from "../../../utils/attendanceSync";

const ATTENDANCE_POLL_MS = 2500;

function todayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function monthStartKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
}

function formatDisplayDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || "").trim());
  if (!match) return value || "-";
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function formatGeneratedPrint(date = new Date()) {
  const datePart = date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const timePart = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  return `${datePart}, ${timePart}`;
}

function IconSearch() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
    </svg>
  );
}

function IconDownload() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 3v10" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 9l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 15.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TotalAttendanceCell({ totals, dark = false, loading = false }) {
  if (loading) {
    return <span className={`text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-400"}`}>Loading...</span>;
  }

  const data = totals || { present: 0, absent: 0, onLeave: 0 };

  const items = [
    {
      label: "Present",
      value: data.present,
      tone: dark ? "border-emerald-500/20 bg-emerald-500/15 text-emerald-400" : "border-emerald-200 bg-emerald-50 text-emerald-700",
    },
    {
      label: "Absent",
      value: data.absent,
      tone: dark ? "border-rose-500/20 bg-rose-500/15 text-rose-400" : "border-rose-200 bg-rose-50 text-rose-700",
    },
    {
      label: "On Leave",
      value: data.onLeave,
      tone: dark ? "border-sky-500/20 bg-sky-500/15 text-sky-400" : "border-sky-200 bg-sky-50 text-sky-700",
    },
  ];

  return (
    <div className="flex flex-nowrap items-center gap-1 sm:flex-wrap sm:gap-1.5">
      {items.map((item) => (
        <span
          key={item.label}
          className={`inline-flex whitespace-nowrap rounded-full border px-1.5 py-0.5 text-[10px] font-semibold sm:px-2.5 sm:py-1 sm:text-xs ${item.tone}`}
        >
          <span className="sm:hidden">{item.label.charAt(0)}:{item.value}</span>
          <span className="hidden sm:inline">{item.label}: {item.value}</span>
        </span>
      ))}
    </div>
  );
}

function getExportFilterMeta(filters = {}, summary = {}) {
  return [
    ["From date", formatDisplayDate(filters.from)],
    ["To date", formatDisplayDate(filters.to)],
    ["Class", filters.className || "All Classes"],
    ["Section", filters.section ? `Section ${filters.section}` : "All Sections"],
    ["Search", filters.search || "All students"],
    ["Total Present", String(summary.present ?? 0)],
    ["Total Absent", String(summary.absent ?? 0)],
    ["Total On Leave", String(summary.onLeave ?? 0)],
  ];
}

function getExportRows(students, attendanceTotals) {
  return students.map((student) => {
    const totals = attendanceTotals[student._id] || { present: 0, absent: 0, onLeave: 0 };
    return [
      formatStudentCreatedDate(student) || "-",
      student.rollNumber || "-",
      student.admissionNo || "-",
      `${student.firstName || ""} ${student.lastName || ""}`.trim() || "-",
      student.className ? `${student.className} - ${student.section || "A"}` : "-",
      String(totals.present || 0),
      String(totals.absent || 0),
      String(totals.onLeave || 0),
    ];
  });
}

const EXPORT_HEADERS = ["Date", "Roll No#", "Student ID", "Name", "Class", "Present", "Absent", "On Leave"];
const EXPORT_COLUMN_WIDTHS = ["10%", "12%", "14%", "18%", "14%", "10%", "10%", "12%"];

function createExportDocumentElement(students, attendanceTotals, filters, summary = {}) {
  const meta = getExportFilterMeta(filters, summary);
  const rows = getExportRows(students, attendanceTotals);
  const generatedAt = formatGeneratedPrint();
  const wrap = document.createElement("div");
  wrap.style.cssText =
    "font-family:Arial,sans-serif;background:#fff;color:#111;padding:12px;width:780px;box-sizing:border-box;";

  const title = document.createElement("h2");
  title.textContent = "Student Activity Monitor";
  title.style.cssText = "margin:0 0 4px;font-size:15px;font-weight:700;color:#312e81;";
  wrap.appendChild(title);

  const generated = document.createElement("p");
  generated.textContent = `Generated print: ${generatedAt}`;
  generated.style.cssText = "margin:0 0 8px;font-size:10px;color:#64748b;";
  wrap.appendChild(generated);

  const metaRow = document.createElement("div");
  metaRow.style.cssText =
    "display:flex;flex-wrap:wrap;gap:5px 12px;margin:0 0 10px;padding:7px 9px;border:1px solid #c7d2fe;border-radius:8px;background:#eef2ff;font-size:10px;";
  meta.forEach(([label, value]) => {
    const item = document.createElement("div");
    const strong = document.createElement("strong");
    strong.style.color = "#3730a3";
    strong.textContent = `${label}: `;
    const span = document.createElement("span");
    span.textContent = String(value ?? "");
    if (label.startsWith("Total ")) {
      span.style.fontWeight = "700";
      if (label === "Total Present") span.style.color = "#059669";
      if (label === "Total Absent") span.style.color = "#e11d48";
      if (label === "Total On Leave") span.style.color = "#0284c7";
    }
    item.appendChild(strong);
    item.appendChild(span);
    metaRow.appendChild(item);
  });
  wrap.appendChild(metaRow);

  const table = document.createElement("table");
  table.style.cssText = "border-collapse:collapse;font-size:9px;width:100%;table-layout:fixed;";
  const colgroup = document.createElement("colgroup");
  EXPORT_COLUMN_WIDTHS.forEach((width) => {
    const col = document.createElement("col");
    col.style.width = width;
    colgroup.appendChild(col);
  });
  table.appendChild(colgroup);

  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  EXPORT_HEADERS.forEach((label) => {
    const th = document.createElement("th");
    th.textContent = label;
    th.style.cssText =
      "border:1px solid #cbd5e1;padding:4px 5px;background:#4f46e5;color:#fff;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
    headRow.appendChild(th);
  });
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  rows.forEach((row, index) => {
    const tr = document.createElement("tr");
    tr.style.background = index % 2 ? "#f8fafc" : "#ffffff";
    row.forEach((cell) => {
      const td = document.createElement("td");
      td.textContent = String(cell ?? "");
      td.style.cssText =
        "border:1px solid #e2e8f0;padding:4px 5px;vertical-align:top;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  wrap.appendChild(table);
  return wrap;
}

async function captureExportNode(students, attendanceTotals, filters, summary) {
  const documentNode = createExportDocumentElement(students, attendanceTotals, filters, summary);
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-10000px;top:0;background:#fff;padding:0;";
  host.appendChild(documentNode);
  document.body.appendChild(host);
  try {
    if (document.fonts?.ready) await document.fonts.ready;
    await new Promise((resolve) => window.requestAnimationFrame(() => resolve()));
    return await html2canvas(documentNode, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
  } finally {
    document.body.removeChild(host);
  }
}

function escapeCsvCell(value) {
  const text = String(value ?? "");
  if (/[,"\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function buildCsvBlob(students, attendanceTotals, filters, summary = {}) {
  const meta = getExportFilterMeta(filters, summary);
  const rows = getExportRows(students, attendanceTotals);
  const lines = [
    [escapeCsvCell("Student Activity Monitor"), ""].join(","),
    [escapeCsvCell("Generated print"), escapeCsvCell(formatGeneratedPrint())].join(","),
    ...meta.map(([label, value]) => [escapeCsvCell(label), escapeCsvCell(value)].join(",")),
    "",
    EXPORT_HEADERS.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
}

function triggerAnchorDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

async function exportStudentActivity(students, attendanceTotals, filters, format, summary = {}) {
  const baseName = `student-activity_${filters.from || "from"}_to_${filters.to || "to"}`.replace(/\s+/g, "_");

  if (format === "csv") {
    triggerAnchorDownload(buildCsvBlob(students, attendanceTotals, filters, summary), `${baseName}.csv`);
    return;
  }

  const canvas = await captureExportNode(students, attendanceTotals, filters, summary);
  const imgData = canvas.toDataURL("image/png");

  if (format === "png") {
    const response = await fetch(imgData);
    triggerAnchorDownload(await response.blob(), `${baseName}.png`);
    return;
  }

  if (format === "pdf") {
    const pdf = new jsPDF({
      orientation: canvas.width >= canvas.height ? "landscape" : "portrait",
      unit: "pt",
      format: [canvas.width, canvas.height],
    });
    pdf.addImage(imgData, "PNG", 0, 0, canvas.width, canvas.height);
    triggerAnchorDownload(pdf.output("blob"), `${baseName}.pdf`);
    return;
  }

  if (format === "print") {
    const cssWidth = Math.max(1, Math.round(canvas.width / 2));
    const cssHeight = Math.max(1, Math.round(canvas.height / 2));
    const printWindow = window.open("", "_blank", "width=1200,height=900");
    if (!printWindow) throw new Error("Popup blocked. Allow popups to print.");
    printWindow.document.open();
    printWindow.document.write(`<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Student Activity Monitor Print</title>
    <style>
      @page { margin: 10mm; size: landscape; }
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; background: #eef2ff; font-family: Arial, sans-serif; }
      .toolbar {
        position: sticky; top: 0; z-index: 2; display: flex; justify-content: flex-end; gap: 8px;
        padding: 12px 16px; background: rgba(255,255,255,0.96); border-bottom: 1px solid #dbe3f3;
      }
      .toolbar button {
        border: 1px solid #c7d2fe; background: #4f46e5; color: #fff; border-radius: 999px;
        padding: 8px 14px; font-size: 12px; font-weight: 700; cursor: pointer;
      }
      .toolbar button.secondary { background: #fff; color: #3730a3; }
      .preview-wrap { padding: 18px; display: flex; justify-content: center; }
      .preview-card { background: #fff; box-shadow: 0 18px 40px rgba(15, 23, 42, 0.12); border-radius: 12px; overflow: hidden; }
      .preview-card img { display: block; width: ${cssWidth}px; max-width: 100%; height: auto; }
      @media print {
        html, body { background: #fff; }
        .toolbar { display: none !important; }
        .preview-wrap { padding: 0; }
        .preview-card { box-shadow: none; border-radius: 0; }
        .preview-card img { width: 100%; max-width: none; }
      }
    </style>
  </head>
  <body>
    <div class="toolbar">
      <button type="button" class="secondary" onclick="window.close()">Close</button>
      <button type="button" onclick="window.print()">Print</button>
    </div>
    <div class="preview-wrap">
      <div class="preview-card">
        <img src="${imgData}" alt="Student activity monitor" width="${cssWidth}" height="${cssHeight}" />
      </div>
    </div>
  </body>
</html>`);
    printWindow.document.close();
  }
}

export default function StudentActivityMonitor({ dark = false, onToggleTheme, refreshKey = 0, branchSection = "Boys" }) {
  const [allStudents, setAllStudents] = useState([]);
  const [className, setClassName] = useState("");
  const [section, setSection] = useState("");
  const [fromDate, setFromDate] = useState(monthStartKey);
  const [toDate, setToDate] = useState(todayKey);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadingAttendance, setLoadingAttendance] = useState(false);
  const [attendanceTotals, setAttendanceTotals] = useState({});
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportMenuPos, setExportMenuPos] = useState({ top: 0, left: 0 });
  const [showOverallList, setShowOverallList] = useState(false);
  const attendanceFirstLoadRef = useRef(true);
  const exportButtonRef = useRef(null);
  const exportMenuRef = useRef(null);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/students", {
        params: withStudentBranchParams({ page: 1, limit: 500, status: "ACTIVE" }, branchSection),
      });
      setAllStudents(data.data?.items || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load students");
      setAllStudents([]);
    } finally {
      setLoading(false);
    }
  }, [branchSection]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents, refreshKey]);

  const filteredStudents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return allStudents.filter((student) => {
      if (className && student.className !== className) return false;
      if (section && (student.section || "A") !== section) return false;
      if (query) {
        const name = `${student.firstName || ""} ${student.lastName || ""}`.toLowerCase();
        const admissionNo = (student.admissionNo || "").toLowerCase();
        const rollNumber = (student.rollNumber || "").toLowerCase();
        if (!name.includes(query) && !admissionNo.includes(query) && !rollNumber.includes(query)) return false;
      }
      return true;
    });
  }, [allStudents, className, section, searchQuery]);

  const filteredStudentIdsKey = useMemo(
    () => filteredStudents.map((student) => student._id).filter(Boolean).join(","),
    [filteredStudents]
  );

  const summaryStats = useMemo(() => {
    return filteredStudents.reduce(
      (acc, student) => {
        const totals = attendanceTotals[student._id] || { present: 0, absent: 0, onLeave: 0 };
        acc.present += Number(totals.present || 0);
        acc.absent += Number(totals.absent || 0);
        acc.onLeave += Number(totals.onLeave || 0);
        return acc;
      },
      { present: 0, absent: 0, onLeave: 0 }
    );
  }, [filteredStudents, attendanceTotals]);

  useEffect(() => {
    if (!filteredStudentIdsKey) {
      setAttendanceTotals({});
      attendanceFirstLoadRef.current = true;
      return undefined;
    }

    if (!fromDate || !toDate || fromDate > toDate) {
      setAttendanceTotals({});
      return undefined;
    }

    const ids = filteredStudentIdsKey;
    let cancelled = false;

    const loadAttendanceTotals = async ({ silent = false } = {}) => {
      if (!silent || attendanceFirstLoadRef.current) {
        setLoadingAttendance(true);
      }
      try {
        const { data } = await api.get("/students/attendance-totals", {
          params: {
            ids,
            from: fromDate,
            to: toDate,
          },
        });
        if (!cancelled) {
          setAttendanceTotals(data.data || {});
          attendanceFirstLoadRef.current = false;
        }
      } catch {
        if (!cancelled && !silent) setAttendanceTotals({});
      } finally {
        if (!cancelled) setLoadingAttendance(false);
      }
    };

    loadAttendanceTotals({ silent: false });
    const intervalId = window.setInterval(() => {
      loadAttendanceTotals({ silent: true });
    }, ATTENDANCE_POLL_MS);

    const onFocus = () => loadAttendanceTotals({ silent: true });
    const onVisibility = () => {
      if (document.visibilityState === "visible") onFocus();
    };
    const unsubscribe = subscribeAttendanceUpdated(() => loadAttendanceTotals({ silent: true }));
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      unsubscribe();
    };
  }, [filteredStudentIdsKey, fromDate, toDate, refreshKey]);

  useLayoutEffect(() => {
    if (!exportOpen || !exportButtonRef.current) return undefined;

    const updatePosition = () => {
      const rect = exportButtonRef.current.getBoundingClientRect();
      const menuWidth = 160;
      const left = Math.min(Math.max(8, rect.right - menuWidth), window.innerWidth - menuWidth - 8);
      setExportMenuPos({ top: rect.bottom + 8, left });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [exportOpen]);

  useEffect(() => {
    if (!exportOpen) return undefined;
    const onPointerDown = (event) => {
      const inMenu = exportMenuRef.current?.contains(event.target);
      const inButton = exportButtonRef.current?.contains(event.target);
      if (!inMenu && !inButton) setExportOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [exportOpen]);

  const classOptions = useMemo(
    () => [{ value: "", label: "All Classes" }, ...CLASS_OPTIONS.map((item) => ({ value: item, label: item }))],
    []
  );

  const sectionOptions = useMemo(
    () => [{ value: "", label: "All Sections" }, ...SECTION_OPTIONS.map((item) => ({ value: item, label: `Section ${item}` }))],
    []
  );

  const exportFilters = useMemo(
    () => ({
      from: fromDate,
      to: toDate,
      className,
      section,
      search: searchQuery.trim(),
    }),
    [fromDate, toDate, className, section, searchQuery]
  );

  const handleExport = async (format) => {
    if (!filteredStudents.length || exporting) return;
    setExporting(true);
    setExportOpen(false);
    setError("");
    try {
      await exportStudentActivity(filteredStudents, attendanceTotals, exportFilters, format, summaryStats);
    } catch (err) {
      setError(err?.message || "Failed to export student activity");
    } finally {
      setExporting(false);
    }
  };

  const cardClass = dark ? "rounded-2xl border border-white/[0.06] bg-[#161722]" : "ref-card p-0";
  const borderClass = dark ? "border-white/[0.06]" : "border-slate-100";
  const tableHeadClass = dark ? "bg-[#1a1b26] text-left text-[#9e9e9e]" : "bg-slate-50 text-left text-slate-500";
  const tableCellClass = dark ? "text-white" : "text-slate-700";
  const mutedClass = dark ? "text-[#9e9e9e]" : "text-slate-500";
  const today = todayKey();

  return (
    <section className="space-y-3 sm:space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
        <div className="min-w-0">
          <h2 className={`text-lg font-bold sm:text-2xl ${dark ? "text-white" : "text-slate-900"}`}>Student Attendance</h2>
          <p className={`mt-1 text-xs sm:mt-3 sm:text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>
            Live attendance from teacher markings. Select class and section to download a report.
          </p>
        </div>

        <div className="relative z-40 grid w-full grid-cols-2 gap-1.5 sm:flex sm:max-w-none sm:flex-row sm:flex-wrap sm:items-end sm:gap-2 lg:w-auto lg:justify-end">
          <div className="min-w-0 sm:min-w-[140px] sm:max-w-[160px] sm:flex-1">
            <ScrollableSelect
              label="Class"
              placeholder="All Classes"
              value={className}
              options={classOptions}
              onChange={setClassName}
              dark={dark}
              portal
              menuMaxHeight={280}
            />
          </div>
          <div className="min-w-0 sm:min-w-[130px] sm:max-w-[150px] sm:flex-1">
            <ScrollableSelect
              label="Section"
              placeholder="All Sections"
              value={section}
              options={sectionOptions}
              onChange={setSection}
              dark={dark}
              portal
              menuMaxHeight={280}
            />
          </div>
          <div className="min-w-0 sm:min-w-[160px] sm:max-w-[180px] sm:flex-1">
            <ModernDatePicker
              label="From"
              value={fromDate}
              max={toDate || today}
              dark={dark}
              onChange={setFromDate}
            />
          </div>
          <div className="min-w-0 sm:min-w-[160px] sm:max-w-[180px] sm:flex-1">
            <ModernDatePicker
              label="To"
              value={toDate}
              min={fromDate || undefined}
              max={today}
              dark={dark}
              onChange={setToDate}
            />
          </div>
          <button
            type="button"
            onClick={() => setShowOverallList(true)}
            className={`col-span-2 inline-flex h-9 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold transition sm:col-span-1 sm:h-[42px] sm:px-4 sm:text-sm ${
              dark
                ? "border-white/[0.12] bg-[#1a1b26] text-white hover:bg-white/[0.05]"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <span className="sm:hidden">Overall List</span>
            <span className="hidden sm:inline">Overall Attendance List</span>
          </button>
        </div>
      </div>

      {error ? (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            dark ? "border-[#e91e63]/30 bg-[#e91e63]/10 text-[#e91e63]" : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {error}
        </div>
      ) : null}

      <div className={cardClass}>
        <div className={`relative z-20 overflow-visible border-b px-5 py-4 ${borderClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className={`text-base font-semibold ${dark ? "text-white" : "text-slate-800"}`}>
              Student Activity Monitor ({filteredStudents.length})
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] max-w-[260px] flex-1">
                <span
                  className={`pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 ${
                    dark ? "text-[#9e9e9e]" : "text-slate-400"
                  }`}
                >
                  <IconSearch />
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search student name..."
                  className={`w-full rounded-full border py-2 pl-10 pr-3 text-sm outline-none ${
                    dark
                      ? "border-white/[0.06] bg-[#1a1b26] text-white placeholder:text-[#9e9e9e] focus:border-[#7c4dff]/40 focus:ring-2 focus:ring-[#7c4dff]/15"
                      : "border-slate-200 bg-white text-slate-700 placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
                  }`}
                />
              </div>
              <div className="hidden flex-wrap items-center gap-2 sm:flex">
              {[
                { label: "Present", value: summaryStats.present, tone: dark ? "text-emerald-400" : "text-emerald-600" },
                { label: "Absent", value: summaryStats.absent, tone: dark ? "text-rose-400" : "text-rose-600" },
                { label: "On Leave", value: summaryStats.onLeave, tone: dark ? "text-sky-400" : "text-sky-600" },
              ].map((item) => (
                <span
                  key={item.label}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                    dark ? "border-white/[0.06] bg-[#1a1b26]" : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <span className={dark ? "text-[#9e9e9e]" : "text-slate-500"}>{item.label}: </span>
                  <span className={item.tone}>{item.value}</span>
                </span>
              ))}
              </div>
              <div className="relative">
                <button
                  ref={exportButtonRef}
                  type="button"
                  onClick={() => setExportOpen((open) => !open)}
                  disabled={exporting || !filteredStudents.length}
                  title="Export student activity"
                  aria-label="Export student activity"
                  aria-expanded={exportOpen}
                  className={`flex h-8 w-8 items-center justify-center rounded-full border transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    dark
                      ? "border-[#7c4dff]/30 bg-[#7c4dff]/10 text-[#7c4dff] hover:bg-[#7c4dff]/15"
                      : "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                  }`}
                >
                  <IconDownload />
                </button>
                {exportOpen
                  ? createPortal(
                      <div
                        ref={exportMenuRef}
                        style={{ top: exportMenuPos.top, left: exportMenuPos.left }}
                        className={`fixed z-[9999] w-40 overflow-hidden rounded-xl border shadow-lg ${
                          dark ? "border-white/[0.08] bg-[#1a1b26]" : "border-slate-200 bg-white"
                        }`}
                      >
                        {[
                          { key: "csv", label: "CSV" },
                          { key: "pdf", label: "PDF" },
                          { key: "png", label: "PNG" },
                          { key: "print", label: "Print" },
                        ].map((option) => (
                          <button
                            key={option.key}
                            type="button"
                            disabled={exporting || !filteredStudents.length}
                            onClick={() => handleExport(option.key)}
                            className={`block w-full px-4 py-2.5 text-left text-sm font-semibold transition ${
                              dark ? "text-[#e8e8ef] hover:bg-white/[0.05]" : "text-slate-700 hover:bg-slate-50"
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
        </div>

        <div className="scrollbar-hide overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className={tableHeadClass}>
              <tr>
                <th className="px-5 py-3 font-medium">Date</th>
                <th className="px-5 py-3 font-medium">Roll No#</th>
                <th className="px-5 py-3 font-medium">Student ID</th>
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">Class</th>
                <th className="px-5 py-3 font-medium">Total Attendance</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className={`px-5 py-6 ${mutedClass}`}>
                    Loading students...
                  </td>
                </tr>
              ) : !filteredStudents.length ? (
                <tr>
                  <td colSpan={6} className={`px-5 py-6 ${mutedClass}`}>
                    No students match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student) => (
                  <tr
                    key={student._id}
                    className={`cursor-pointer border-t transition ${borderClass} ${
                      dark ? "hover:bg-white/[0.03]" : "hover:bg-slate-50/80"
                    }`}
                    onClick={() => setSelectedStudent(student)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedStudent(student);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    aria-label={`View attendance for ${student.firstName} ${student.lastName}`}
                  >
                    <td className={`px-5 py-3 whitespace-nowrap ${tableCellClass}`}>
                      {formatStudentCreatedDate(student) || "—"}
                    </td>
                    <td className={`px-5 py-3 font-mono ${tableCellClass}`}>{student.rollNumber || "—"}</td>
                    <td className={`px-5 py-3 font-mono ${tableCellClass}`}>{student.admissionNo}</td>
                    <td className={`px-5 py-3 font-semibold ${tableCellClass}`}>
                      {student.firstName} {student.lastName}
                    </td>
                    <td className={`px-5 py-3 ${tableCellClass}`}>
                      {student.className} - {student.section || "A"}
                    </td>
                    <td className="px-5 py-3">
                      <TotalAttendanceCell
                        totals={attendanceTotals[student._id]}
                        dark={dark}
                        loading={loadingAttendance}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <StudentAttendanceCalendarModal
        open={Boolean(selectedStudent)}
        student={selectedStudent}
        onClose={() => setSelectedStudent(null)}
        dark={dark}
        onToggleTheme={onToggleTheme}
        refreshKey={refreshKey}
      />

      <OverallAttendanceListModal
        open={showOverallList}
        onClose={() => setShowOverallList(false)}
        dark={dark}
        branchSection={branchSection}
      />
    </section>
  );
}
