import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import api from "../../../services/api/client";
import ScrollableSelect from "../../../components/ui/ScrollableSelect";
import { notifySyllabusUpdated, subscribeSyllabusUpdated } from "../../../utils/syllabusSync";

const MONTH_OPTIONS = [
  { value: 0, label: "January" },
  { value: 1, label: "February" },
  { value: 2, label: "March" },
  { value: 3, label: "April" },
  { value: 4, label: "May" },
  { value: 5, label: "June" },
  { value: 6, label: "July" },
  { value: 7, label: "August" },
  { value: 8, label: "September" },
  { value: 9, label: "October" },
  { value: 10, label: "November" },
  { value: 11, label: "December" },
];

const DEFAULT_ROWS = ["ENGLISH", "URDU", "MATHEMATICS", "ISLAMIC STUDIES", "GENERAL SCIENCE", "SOCIAL STUDIES", "COMPUTER", "NAZRA"];
const schoolLogo = "/Logo%20Insaf%20Grammar%20High%20School.png";

const createRows = (subjects = DEFAULT_ROWS) => subjects.map((subject) => ({ id: crypto.randomUUID(), subject, syllabus: "", covered: "" }));

const buildYearOptions = (centerYear = new Date().getFullYear()) => {
  const years = [];
  for (let year = centerYear - 5; year <= centerYear + 5; year += 1) {
    years.push({ value: String(year), label: String(year) });
  }
  return years;
};

const formatUpdatedAt = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString();
};

function IconDownload() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 3v10" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 9l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 15.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

async function captureSyllabusNode(node) {
  if (!node) throw new Error("Syllabus preview not ready");
  if (document.fonts?.ready) await document.fonts.ready;
  await new Promise((resolve) => window.requestAnimationFrame(() => resolve()));

  const previousOverflow = node.style.overflow;
  const previousOverflowX = node.style.overflowX;
  node.style.overflow = "visible";
  node.style.overflowX = "visible";

  try {
    return await html2canvas(node, {
      scale: 2,
      backgroundColor: "#ffffff",
      useCORS: true,
      logging: false,
      scrollX: 0,
      scrollY: 0,
      windowWidth: Math.max(node.scrollWidth, node.clientWidth),
      windowHeight: Math.max(node.scrollHeight, node.clientHeight),
    });
  } finally {
    node.style.overflow = previousOverflow;
    node.style.overflowX = previousOverflowX;
  }
}

async function exportSyllabusAsPng(node, filename) {
  const canvas = await captureSyllabusNode(node);
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `${filename}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

async function exportSyllabusAsPdf(node, filename) {
  const canvas = await captureSyllabusNode(node);
  const imgData = canvas.toDataURL("image/png");
  const pdf = new jsPDF({
    orientation: canvas.width >= canvas.height ? "landscape" : "portrait",
    unit: "pt",
    format: [canvas.width, canvas.height],
  });
  pdf.addImage(imgData, "PNG", 0, 0, canvas.width, canvas.height);
  pdf.save(`${filename}.pdf`);
}

async function printSyllabusDesign(node) {
  const canvas = await captureSyllabusNode(node);
  const imgData = canvas.toDataURL("image/png");
  // html2canvas uses scale:2 — preview/print at CSS pixel size for correct aspect ratio
  const cssWidth = Math.max(1, Math.round(canvas.width / 2));
  const cssHeight = Math.max(1, Math.round(canvas.height / 2));
  const widthIn = cssWidth / 96;
  const heightIn = cssHeight / 96;

  const printWindow = window.open("", "_blank", "width=1100,height=900");
  if (!printWindow) throw new Error("Popup blocked. Allow popups to print the syllabus.");

  printWindow.document.open();
  printWindow.document.write(`<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>Syllabus Print Preview</title>
    <style>
      @page { size: ${widthIn}in ${heightIn}in; margin: 0; }
      * { box-sizing: border-box; }
      html, body {
        margin: 0;
        padding: 0;
        background: #eef2ff;
        font-family: Montserrat, Inter, Arial, sans-serif;
      }
      .toolbar {
        position: sticky;
        top: 0;
        z-index: 2;
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        padding: 12px 16px;
        background: rgba(255,255,255,0.96);
        border-bottom: 1px solid #dbe3f3;
      }
      .toolbar button {
        border: 1px solid #c7d2fe;
        background: #4f46e5;
        color: #fff;
        border-radius: 999px;
        padding: 8px 14px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }
      .toolbar button.secondary {
        background: #fff;
        color: #3730a3;
      }
      .preview-wrap {
        padding: 18px;
        display: flex;
        justify-content: center;
      }
      .preview-card {
        background: #fff;
        box-shadow: 0 18px 40px rgba(15, 23, 42, 0.12);
        border-radius: 12px;
        overflow: hidden;
      }
      .preview-card img {
        display: block;
        width: ${cssWidth}px;
        max-width: 100%;
        height: auto;
      }
      @media print {
        html, body { background: #fff; }
        .toolbar { display: none !important; }
        .preview-wrap { padding: 0; }
        .preview-card { box-shadow: none; border-radius: 0; }
        .preview-card img {
          width: 100%;
          max-width: none;
          height: auto;
        }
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
        <img src="${imgData}" width="${cssWidth}" height="${cssHeight}" alt="Syllabus design preview" />
      </div>
    </div>
  </body>
</html>`);
  printWindow.document.close();
  printWindow.focus();
}

function EditableCell({ value, onChange, multiline = false, className = "" }) {
  const base = "w-full border-0 bg-transparent text-center font-semibold uppercase text-blue-950 outline-none [font-family:'Montserrat','Inter',sans-serif]";
  if (multiline) {
    return (
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onInput={(e) => {
          e.currentTarget.style.height = "0px";
          e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
        }}
        data-syllabus-autosize="true"
        rows={2}
        className={`${base} min-h-[52px] resize-none overflow-hidden py-2 text-left text-sm leading-6 normal-case ${className}`}
      />
    );
  }
  return <input value={value} onChange={(e) => onChange(e.target.value)} className={`${base} ${className}`} />;
}

function CornerSeal({ side = "left" }) {
  const alignClass = side === "left" ? "left-0" : "right-0";
  const curveClass = side === "left" ? "-left-1 rounded-br-[100px]" : "-right-1 rounded-bl-[100px]";
  const dotClass = side === "left" ? "left-[160px]" : "right-[160px]";
  return (
    <>
      <div className={`absolute top-0 h-[72px] w-[168px] bg-[#2f63e6] ${curveClass}`} />
      <div className={`absolute top-1.5 h-px w-[150px] bg-white ${side === "left" ? "left-4" : "right-4"}`} />
      <div className={`absolute top-0 h-[34px] w-[76px] opacity-60 ${dotClass}`} style={{ backgroundImage: "radial-gradient(#8dc1ff 1.4px, transparent 1.4px)", backgroundSize: "8px 8px" }} />
      <div className={`absolute top-[10px] ${alignClass} flex w-[148px] justify-center`}>
        <div className="flex h-[52px] w-[52px] items-center justify-center rounded-full bg-[#dcebff]">
          <img src={schoolLogo} alt="" className="h-8 w-8 object-contain" />
        </div>
      </div>
    </>
  );
}

function SaveModal({ open, summary, onClose }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 backdrop-blur-sm">
      <div className="relative w-[min(92vw,620px)] rounded-3xl border border-emerald-200 bg-white px-9 py-8 text-center shadow-2xl">
        <button type="button" onClick={onClose} className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800" aria-label="Close">
          x
        </button>
        <p className="text-xl font-black text-emerald-700">Syllabus saved</p>
        <p className="mt-3 text-sm font-semibold text-slate-700">{summary}</p>
      </div>
    </div>
  );
}

export default function TeacherSyllabusPage({ dark = false, branchSection = "Boys" }) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const [mode, setMode] = useState("MONTHLY");
  const [month, setMonth] = useState("auto");
  const [year, setYear] = useState("auto");
  const [assignmentOptions, setAssignmentOptions] = useState([]);
  const [syllabusCatalog, setSyllabusCatalog] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("");
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [rows, setRows] = useState(() => createRows());
  const [bookTitle, setBookTitle] = useState("BOOKS NAME");
  const [monthTitle, setMonthTitle] = useState(MONTH_OPTIONS[currentMonth].label.toUpperCase());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saveSummary, setSaveSummary] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportMenuPos, setExportMenuPos] = useState({ top: 0, left: 0 });
  const rowsDirtyRef = useRef(false);
  const exportMenuRef = useRef(null);
  const exportButtonRef = useRef(null);
  const syllabusExportRef = useRef(null);

  const yearOptions = useMemo(() => buildYearOptions(currentYear), [currentYear]);
  const monthDisabled = mode === "ANNUALLY";

  const resolvedMonth = month === "auto" || month === "" ? currentMonth : Number(month);
  const resolvedYear = year === "auto" || year === "" ? currentYear : Number(year);

  const teacherOptions = useMemo(() => {
    const map = new Map();
    syllabusCatalog.forEach((entry) => {
      const teacher = entry.teacherId && typeof entry.teacherId === "object" ? entry.teacherId : null;
      const id = teacher?._id || entry.teacherId;
      if (!id) return;
      if (teacher?.role === "SUPER_ADMIN") return;
      const label = String(teacher?.fullName || teacher?.name || teacher?.email || "").trim();
      if (!label || /^super\s*admin$/i.test(label)) return;
      map.set(String(id), label);
    });
    return Array.from(map.entries())
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [syllabusCatalog]);

  const classSectionOptions = useMemo(() => {
    const seen = new Set();
    const options = [];
    syllabusCatalog.forEach((entry) => {
      const teacher = entry.teacherId && typeof entry.teacherId === "object" ? entry.teacherId : null;
      const teacherId = String(teacher?._id || entry.teacherId || "");
      if (selectedTeacherId && teacherId && teacherId !== selectedTeacherId) return;

      const className = String(entry.className || "").trim();
      const section = String(entry.section || "A").trim() || "A";
      if (!className) return;
      const key = `${className}__${section}`;
      if (seen.has(key)) return;
      seen.add(key);
      options.push({
        _id: key,
        className,
        section,
        teacherId,
      });
    });
    return options.sort((a, b) => `${a.className} ${a.section}`.localeCompare(`${b.className} ${b.section}`));
  }, [syllabusCatalog, selectedTeacherId]);

  const selectedClass = classSectionOptions.find((item) => item._id === selectedClassId) || null;

  const filtersReady =
    Boolean(resolvedYear) &&
    Boolean(selectedTeacherId) &&
    Boolean(selectedClassId) &&
    (mode === "ANNUALLY" || Number.isFinite(resolvedMonth));

  const assignedSubjects = useMemo(() => {
    if (!selectedClass) return [];
    const seen = new Set();
    const subjects = [];
    assignmentOptions.forEach((option) => {
      if (String(option.className || "") !== String(selectedClass.className || "")) return;
      if (String(option.section || "A") !== String(selectedClass.section || "A")) return;
      if (selectedTeacherId && String(option.teacherId || "") !== String(selectedTeacherId)) return;
      const subject = String(option.subject || "").trim();
      if (!subject || /^class\s*teacher$/i.test(subject)) return;
      const key = subject.toUpperCase();
      if (seen.has(key)) return;
      seen.add(key);
      subjects.push(key);
    });
    return subjects;
  }, [assignmentOptions, selectedClass, selectedTeacherId]);

  const subjectRows = useMemo(() => (assignedSubjects.length ? assignedSubjects : DEFAULT_ROWS), [assignedSubjects]);

  useEffect(() => {
    const loadAssignments = async () => {
      try {
        const classesRes = await api.get("/teacher-panel/class-options", {
          params: { branch: branchSection === "Girls" ? "Girls" : "Boys" },
        });
        setAssignmentOptions(classesRes.data?.data || []);
      } catch {
        setAssignmentOptions([]);
      }
    };
    loadAssignments();
  }, [branchSection]);

  useEffect(() => {
    let cancelled = false;
    const loadCatalog = async () => {
      setLoading(true);
      setError("");
      try {
        const params = {
          mode,
          year: resolvedYear,
          branch: branchSection === "Girls" ? "Girls" : "Boys",
        };
        if (mode === "MONTHLY") params.month = resolvedMonth;
        const { data } = await api.get("/teacher-panel/principal/syllabi", { params });
        if (cancelled) return;
        const records = Array.isArray(data?.data) ? data.data : [];
        const created = records.filter((entry) => {
          const rows = Array.isArray(entry.rows) ? entry.rows : [];
          return rows.some(
            (row) => String(row.syllabus || "").trim() || String(row.covered || "").trim() || String(row.subject || "").trim()
          );
        });
        setSyllabusCatalog(created.length ? created : records);
      } catch (err) {
        if (cancelled) return;
        setSyllabusCatalog([]);
        setError(err.response?.data?.message || "Failed to load syllabus page");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadCatalog();
    return () => {
      cancelled = true;
    };
  }, [branchSection, mode, resolvedMonth, resolvedYear]);

  useEffect(() => {
    if (selectedTeacherId && !teacherOptions.some((item) => item.value === selectedTeacherId)) {
      setSelectedTeacherId("");
      setSelectedClassId("");
    }
  }, [teacherOptions, selectedTeacherId]);

  useEffect(() => {
    if (selectedClassId && !classSectionOptions.some((item) => item._id === selectedClassId)) {
      setSelectedClassId("");
    }
  }, [classSectionOptions, selectedClassId]);

  useEffect(() => {
    if (mode === "ANNUALLY") {
      setMonthTitle("ANNUALLY");
      return;
    }
    setMonthTitle(MONTH_OPTIONS[resolvedMonth].label.toUpperCase());
  }, [mode, resolvedMonth]);

  const applyRecord = useCallback(
    (record) => {
      rowsDirtyRef.current = false;
      const monthNumber = resolvedMonth;
      if (record) {
        const savedRows = Array.isArray(record.rows) ? record.rows : [];
        const hasAssignedSubjects = assignedSubjects.length > 0;
        setRows(
          subjectRows.map((subject, index) => {
            const saved =
              savedRows.find((row) => String(row.subject || "").trim().toUpperCase() === subject) ||
              (hasAssignedSubjects ? null : savedRows[index]) ||
              null;
            return {
              id: saved?._id || `${record._id || "record"}-${index}`,
              subject: saved?.subject || subject,
              syllabus: saved?.syllabus || "",
              covered: saved?.covered || "",
            };
          })
        );
        setBookTitle(record.bookTitle || "BOOKS NAME");
        setMonthTitle(
          mode === "ANNUALLY"
            ? "ANNUALLY"
            : record.monthTitle || MONTH_OPTIONS[record.month ?? monthNumber]?.label?.toUpperCase() || MONTH_OPTIONS[monthNumber].label.toUpperCase()
        );
        setLastUpdated(record.updatedAt || null);
      } else {
        setRows(createRows(subjectRows));
        setBookTitle("BOOKS NAME");
        setMonthTitle(mode === "ANNUALLY" ? "ANNUALLY" : MONTH_OPTIONS[monthNumber].label.toUpperCase());
        setLastUpdated(null);
      }
    },
    [resolvedMonth, mode, subjectRows, assignedSubjects.length]
  );

  const loadRecords = useCallback(
    async ({ silent = false } = {}) => {
      if (!filtersReady) {
        if (!silent) {
          setRows(createRows());
          setBookTitle("BOOKS NAME");
          setMonthTitle(mode === "ANNUALLY" ? "ANNUALLY" : MONTH_OPTIONS[resolvedMonth].label.toUpperCase());
          setLastUpdated(null);
        }
        return;
      }

      try {
        const params = {
          mode,
          year: resolvedYear,
          branch: branchSection === "Girls" ? "Girls" : "Boys",
        };
        if (mode === "MONTHLY") params.month = resolvedMonth;
        const selected = classSectionOptions.find((item) => item._id === selectedClassId);
        if (selected) {
          params.className = selected.className;
          params.section = selected.section;
        }
        if (selectedTeacherId) params.teacherId = selectedTeacherId;
        const { data } = await api.get("/teacher-panel/principal/syllabi", { params });
        const nextRecords = data.data || [];

        const matched =
          mode === "ANNUALLY"
            ? nextRecords.find((entry) => entry.mode === "ANNUALLY" || entry.month == null) || null
            : nextRecords.find((entry) => Number(entry.month) === Number(resolvedMonth)) || null;

        if (silent && rowsDirtyRef.current) return;
        applyRecord(matched);
      } catch {
        if (silent && rowsDirtyRef.current) return;
        applyRecord(null);
      }
    },
    [
      filtersReady,
      mode,
      resolvedMonth,
      resolvedYear,
      selectedClassId,
      selectedTeacherId,
      classSectionOptions,
      applyRecord,
      branchSection,
    ]
  );

  useEffect(() => {
    rowsDirtyRef.current = false;
    loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    const refresh = () => {
      if (!rowsDirtyRef.current) loadRecords({ silent: true });
    };
    const poll = window.setInterval(refresh, 3000);
    const unsubscribe = subscribeSyllabusUpdated(refresh);
    const onFocus = () => refresh();
    const onVisibility = () => {
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(poll);
      unsubscribe();
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [loadRecords]);

  useEffect(() => {
    document.querySelectorAll('textarea[data-syllabus-autosize="true"]').forEach((node) => {
      node.style.height = "0px";
      node.style.height = `${node.scrollHeight}px`;
    });
  }, [rows]);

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

  const updateRow = (id, field, value) => {
    rowsDirtyRef.current = true;
    setRows((current) => current.map((row) => (row.id === id ? { ...row, [field]: value } : row)));
  };

  const save = async () => {
    if (!selectedTeacherId) {
      setError("Select a teacher first.");
      return;
    }
    if (!selectedClass) {
      setError("Select a class first.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const monthNumber = mode === "MONTHLY" ? resolvedMonth : null;
      const resolvedMonthTitle =
        mode === "ANNUALLY" ? "ANNUALLY" : monthTitle || MONTH_OPTIONS[monthNumber].label.toUpperCase();
      const { data } = await api.post("/teacher-panel/syllabi", {
        teacherId: selectedTeacherId,
        className: selectedClass.className,
        section: selectedClass.section || "A",
        branch: branchSection === "Girls" ? "Girls" : "Boys",
        mode,
        month: monthNumber,
        year: resolvedYear,
        monthTitle: resolvedMonthTitle,
        bookTitle,
        rows: rows.map((row) => ({ subject: row.subject, syllabus: row.syllabus, covered: row.covered })),
      });
      if (data?.data?.updatedAt) setLastUpdated(data.data.updatedAt);
      setMonthTitle(resolvedMonthTitle);
      await loadRecords();
      notifySyllabusUpdated({
        teacherId: selectedTeacherId,
        className: selectedClass.className,
        section: selectedClass.section || "A",
        mode,
        year: resolvedYear,
        month: monthNumber,
      });
      setSuccess("Syllabus saved.");
      setSaveSummary(
        `${teacherOptions.find((x) => x.value === selectedTeacherId)?.label || "Teacher"} | ${selectedClass.className} ${selectedClass.section || "A"} | ${
          mode === "MONTHLY" ? MONTH_OPTIONS[monthNumber].label : "Annually"
        }`
      );
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save syllabus");
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async (format) => {
    if (!filtersReady || !syllabusExportRef.current || exporting) return;
    setExporting(true);
    setExportOpen(false);
    setError("");
    try {
      const teacherLabel = teacherOptions.find((item) => item.value === selectedTeacherId)?.label || "teacher";
      const classLabel = selectedClass ? `${selectedClass.className}-${selectedClass.section || "A"}` : "class";
      const periodLabel = mode === "ANNUALLY" ? `annually-${resolvedYear}` : `${MONTH_OPTIONS[resolvedMonth].label}-${resolvedYear}`;
      const filename = `syllabus-${teacherLabel}-${classLabel}-${periodLabel}`
        .toLowerCase()
        .replace(/\s+/g, "-");

      if (format === "png") await exportSyllabusAsPng(syllabusExportRef.current, filename);
      else if (format === "pdf") await exportSyllabusAsPdf(syllabusExportRef.current, filename);
      else if (format === "print") await printSyllabusDesign(syllabusExportRef.current);
    } catch (err) {
      setError(err?.message || "Failed to export syllabus");
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <p className={`text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>Loading syllabus...</p>;

  const labelClass = `mb-1.5 block text-xs font-semibold leading-none ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`;
  const selectTrigger = "h-11 min-h-11 py-0 text-sm";
  const headingMonth =
    mode === "ANNUALLY"
      ? `ANNUALLY ${resolvedYear}`
      : `${(monthTitle || MONTH_OPTIONS[resolvedMonth]?.label || "").toUpperCase()} ${resolvedYear}`;

  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 pr-2">
            <h2 className={`text-lg font-black leading-tight sm:text-[28px] ${dark ? "text-white" : "text-slate-900"}`}>Teachers Assign Syllabus</h2>
            <p className={`mt-1 text-xs leading-snug sm:mt-1.5 sm:text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>Monthly syllabus by class for principal review.</p>
          </div>
          <div className={`inline-flex h-9 shrink-0 items-center rounded-xl border p-0.5 sm:h-11 sm:p-1 ${dark ? "border-white/[0.06] bg-[#1a1b26]" : "border-blue-200 bg-white"}`}>
            <button
              type="button"
              onClick={() => {
                rowsDirtyRef.current = false;
                setMode("MONTHLY");
                setMonthTitle(MONTH_OPTIONS[resolvedMonth].label.toUpperCase());
                setRows(createRows(subjectRows));
                setBookTitle("BOOKS NAME");
                setLastUpdated(null);
              }}
              className={`h-full rounded-lg px-2 text-[10px] font-black uppercase sm:px-3.5 sm:text-xs ${mode === "MONTHLY" ? "bg-blue-700 text-white" : dark ? "text-[#93c5fd]" : "text-blue-700"}`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => {
                rowsDirtyRef.current = false;
                setMode("ANNUALLY");
                setMonthTitle("ANNUALLY");
                setRows(createRows(subjectRows));
                setBookTitle("BOOKS NAME");
                setLastUpdated(null);
              }}
              className={`h-full rounded-lg px-2 text-[10px] font-black uppercase sm:px-3.5 sm:text-xs ${mode === "ANNUALLY" ? "bg-blue-700 text-white" : dark ? "text-[#93c5fd]" : "text-blue-700"}`}
            >
              Annually
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-2.5">
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:min-w-0 sm:flex-nowrap sm:items-end sm:gap-2.5 sm:overflow-x-auto xl:flex-1">
          <div className="min-w-0 sm:w-[148px] sm:shrink-0">
            <p className={labelClass}>Month</p>
            <ScrollableSelect
              value={month}
              onChange={(value) => {
                setMonth(value || "auto");
                if (value === "auto" || value === "") {
                  setMonthTitle(MONTH_OPTIONS[currentMonth].label.toUpperCase());
                  return;
                }
                const next = Number(value);
                setMonthTitle(MONTH_OPTIONS[next].label.toUpperCase());
              }}
              options={[
                { value: "auto", label: `Auto (${MONTH_OPTIONS[currentMonth].label})` },
                ...MONTH_OPTIONS.map((item) => ({ value: String(item.value), label: item.label })),
              ]}
              dark={dark}
              portal
              disabled={monthDisabled}
              menuMaxHeight={220}
              triggerClassName={selectTrigger}
            />
          </div>
          <div className="min-w-0 sm:w-[148px] sm:shrink-0">
            <p className={labelClass}>Year</p>
            <ScrollableSelect
              value={year}
              onChange={(value) => setYear(value || "auto")}
              options={[
                { value: "auto", label: `Auto (${currentYear})` },
                ...yearOptions,
              ]}
              dark={dark}
              portal
              menuMaxHeight={220}
              triggerClassName={selectTrigger}
            />
          </div>
          <div className="min-w-0 sm:w-[168px] sm:shrink-0">
            <p className={labelClass}>Teacher</p>
            <ScrollableSelect
              value={selectedTeacherId}
              onChange={(value) => {
                setSelectedTeacherId(value);
                setSelectedClassId("");
              }}
              options={[
                { value: "", label: teacherOptions.length ? "Select Teacher" : "No syllabus teachers" },
                ...teacherOptions,
              ]}
              dark={dark}
              portal
              menuMaxHeight={240}
              triggerClassName={selectTrigger}
            />
          </div>
          <div className="min-w-0 sm:w-[148px] sm:shrink-0">
            <p className={labelClass}>Class</p>
            <ScrollableSelect
              value={selectedClassId}
              onChange={setSelectedClassId}
              options={[
                { value: "", label: classSectionOptions.length ? "Select Class" : "No syllabus classes" },
                ...classSectionOptions.map((item) => ({
                  value: item._id,
                  label: `${item.className} ${item.section || "A"}`,
                })),
              ]}
              dark={dark}
              portal
              menuMaxHeight={240}
              triggerClassName={selectTrigger}
            />
          </div>
          </div>
          <div className="relative z-40 flex shrink-0 items-end gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={save}
            disabled={saving || !filtersReady}
            className="h-9 flex-1 rounded-xl bg-blue-700 px-4 text-xs font-black uppercase text-white disabled:opacity-60 sm:h-11 sm:flex-none sm:px-5 sm:text-sm"
          >
            {saving ? "Saving..." : "Save"}
          </button>
          <div className="relative shrink-0">
            <button
              ref={exportButtonRef}
              type="button"
              onClick={() => setExportOpen((open) => !open)}
              disabled={exporting || !filtersReady}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border transition disabled:opacity-50 sm:h-11 sm:w-11 ${
                dark
                  ? "border-[#7c4dff]/30 bg-[#7c4dff]/10 text-[#7c4dff] hover:bg-[#7c4dff]/15"
                  : "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
              }`}
              title="Export syllabus"
              aria-label="Export syllabus"
              aria-expanded={exportOpen}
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
                      { key: "pdf", label: "PDF" },
                      { key: "png", label: "PNG" },
                      { key: "print", label: "Print" },
                    ].map((option) => (
                      <button
                        key={option.key}
                        type="button"
                        disabled={exporting || !filtersReady}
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

      {error ? <p className="text-sm text-rose-600">{error}</p> : null}
      <SaveModal open={Boolean(success)} summary={saveSummary} onClose={() => { setSuccess(""); setSaveSummary(""); }} />

      {!filtersReady ? (
        <div
          className={`rounded-2xl border px-4 py-14 text-center text-sm ${
            dark ? "border-white/[0.06] text-[#9e9e9e]" : "border-slate-200 text-slate-500"
          }`}
        >
          Select {mode === "MONTHLY" ? "Month, Year, Teacher and Class" : "Year, Teacher and Class"} to view the syllabus design.
        </div>
      ) : (
        <div
          ref={syllabusExportRef}
          className="rounded-xl border-[3px] border-blue-600 bg-white [font-family:'Montserrat','Inter',sans-serif]"
        >
          <div className="relative overflow-hidden border border-white bg-white px-4 py-4 text-center">
            <CornerSeal side="left" />
            <CornerSeal side="right" />
            <div className="text-[26px] font-black uppercase leading-tight tracking-wide text-blue-950">{headingMonth}</div>
            <div className="mt-1 text-sm font-bold uppercase tracking-wide text-blue-950">
              Class: {selectedClass ? `${selectedClass.className} ${selectedClass.section || "A"}` : "-"}
            </div>
          </div>
          <table className="w-full table-auto border-collapse text-center">
            <thead>
              <tr className="bg-blue-700 text-white">
                <th className="w-[180px] min-w-[180px] whitespace-nowrap border border-blue-500 px-3 py-3 text-sm font-extrabold uppercase tracking-wide">Books/Subjects</th>
                <th className="border border-blue-500 px-3 py-3 text-sm font-extrabold uppercase tracking-wide">Syllabus</th>
                <th className="w-[120px] max-w-[120px] min-w-[120px] border border-blue-500 px-3 py-3 text-sm font-extrabold uppercase tracking-wide">Covered%</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="h-[72px]">
                  <td className="w-[180px] min-w-[180px] whitespace-nowrap border border-blue-500 px-2 py-3">
                    <p className="w-full text-center text-sm font-extrabold uppercase tracking-wide text-blue-950 [font-family:'Montserrat','Inter',sans-serif]">{row.subject}</p>
                  </td>
                  <td className="border border-blue-500 px-2 py-3 align-middle">
                    <EditableCell value={row.syllabus} onChange={(value) => updateRow(row.id, "syllabus", value)} multiline />
                  </td>
                  <td className="w-[120px] max-w-[120px] min-w-[120px] border border-blue-500 px-2 py-3">
                    <input
                      value={row.covered}
                      onChange={(e) => updateRow(row.id, "covered", e.target.value)}
                      className="w-full bg-transparent text-center text-sm font-extrabold outline-none [font-family:'Montserrat','Inter',sans-serif]"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex justify-end border-t border-blue-200 px-4 py-2">
            <p className="text-xs font-semibold text-slate-500">Last Updated: {lastUpdated ? formatUpdatedAt(lastUpdated) : "—"}</p>
          </div>
        </div>
      )}
    </section>
  );
}
