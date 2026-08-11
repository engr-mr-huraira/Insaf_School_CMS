import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import api from "../../services/api/client";
import { CLASS_OPTIONS, SECTION_OPTIONS, SUBJECT_OPTIONS } from "../../constants/classes";
import { resolveStudentPhotoUrl } from "../../utils/mediaUrl";
import { getFeesForClass } from "../../../utils/feeSchedule";
import ModernDatePicker from "../ui/ModernDatePicker";
import ScrollableSelect from "../ui/ScrollableSelect";
import SubjectManager from "../teachers/SubjectManager";

const STEPS = [
  { id: 1, title: "Personal Info" },
  { id: 2, title: "Guardians Details" },
  { id: 3, title: "Students Previous Data" },
  { id: 4, title: "Class, Section, Subjects" },
  { id: 5, title: "Fee Details" },
];

const INSTALLMENT_OPTIONS = Array.from({ length: 12 }, (_, index) => {
  const value = String(index + 1);
  return { value, label: `${index + 1} month${index + 1 > 1 ? "s" : ""}` };
});

function calcMonthlyFromAnnual(annualFee, installmentCount) {
  const annual = Number(annualFee || 0);
  const count = Math.max(1, Number(installmentCount || 1));
  if (!annual || !count) return 0;
  return Math.round((annual / count) * 100) / 100;
}

function formatCurrency(value) {
  const amount = Number(value || 0);
  return `Rs. ${amount.toLocaleString("en-PK", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

const RESULT_GRADE_TO_PERCENTAGE = {
  "A+": "95",
  A: "85",
  "B+": "75",
  B: "65",
  C: "55",
  D: "45",
  Pass: "50",
  Fail: "0",
  "N/A": "",
};

function gradeFromPercentage(percentage) {
  const numeric = Number(percentage);
  if (!Number.isFinite(numeric)) return "";
  if (numeric >= 90) return "A+";
  if (numeric >= 80) return "A";
  if (numeric >= 70) return "B+";
  if (numeric >= 60) return "B";
  if (numeric >= 50) return "C";
  if (numeric >= 40) return "D";
  return "Fail";
}

function resolvePreviousRowPercentage(row) {
  return row.percentage || RESULT_GRADE_TO_PERCENTAGE[row.resultGrade] || "";
}

function resolvePreviousRowResultGrade(row) {
  return row.resultGrade || gradeFromPercentage(resolvePreviousRowPercentage(row)) || "";
}

let previousRowCounter = 0;

function createPreviousRow() {
  previousRowCounter += 1;
  return {
    id: `prev-${previousRowCounter}`,
    previousClass: "",
    resultGrade: "",
    percentage: "",
    documentUrl: "",
  };
}

export function createRegistrationNumber() {
  const year = String(new Date().getFullYear()).slice(-2);
  return `IGS-${year}-001`;
}

/** Admission history number preview (final value comes from API). */
export function createAdmissionNumber() {
  const year = new Date().getFullYear();
  return `ADM-${year}-000001`;
}

export const initialCreateStudentForm = {
  studentPhotoUrl: "",
  registrationNo: "",
  fullName: "",
  cnicBForm: "",
  address: "",
  phoneNumber: "",
  gender: "MALE",
  dateOfBirth: "",
  admissionDate: "",
  nationality: "Pakistani",
  fatherName: "",
  fatherCnic: "",
  guardianPhone: "",
  alternativePhone: "",
  fatherOccupation: "",
  previousResults: [createPreviousRow()],
  schoolLeavingCertificate: "",
  characterCertificate: "",
  documents: [],
  documentFiles: [],
  className: "",
  section: "A",
  rollNumber: "",
  subjects: [],
  subjectPool: [...SUBJECT_OPTIONS],
  admissionFee: "",
  annualFee: "",
  useInstallments: false,
  installmentCount: "1",
};

function Field({ label, required, children, dark = false }) {
  return (
    <div>
      <label className={`mb-1.5 block text-sm font-medium ${dark ? "text-[#9e9e9e]" : "text-slate-700"}`}>
        {label}
        {required ? <span className="text-rose-500"> *</span> : null}
      </label>
      {children}
    </div>
  );
}

function digitsOnly(value = "") {
  return String(value || "").replace(/\D/g, "");
}

function formatCnicInput(value = "") {
  const digits = digitsOnly(value).slice(0, 13);
  const part1 = digits.slice(0, 5);
  const part2 = digits.slice(5, 12);
  const part3 = digits.slice(12, 13);
  if (digits.length <= 5) return part1;
  if (digits.length <= 12) return `${part1}-${part2}`;
  return `${part1}-${part2}-${part3}`;
}

function formatPhoneInput(value = "") {
  const digits = digitsOnly(value).slice(0, 11);
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}

function inputClass(dark = false, extra = "", hasError = false) {
  const errorBorder = hasError
    ? dark
      ? "border-rose-500 ring-2 ring-rose-500/30 focus:border-rose-500 focus:ring-rose-500/30"
      : "border-rose-500 ring-2 ring-rose-200 focus:border-rose-500 focus:ring-rose-200"
    : "";
  const base = dark
    ? `w-full rounded-xl border bg-[#1a1b26] px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-[#9e9e9e] ${
        hasError ? errorBorder : "border-white/[0.06] focus:border-[#7c4dff]/40 focus:ring-2 focus:ring-[#7c4dff]/15"
      } ${extra}`
    : `w-full rounded-xl border bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition ${
        hasError ? errorBorder : "border-slate-200 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
      } ${extra}`;
  return base;
}

export function buildStudentPayload(form) {
  const nameParts = form.fullName.trim().split(/\s+/);
  const firstName = nameParts[0] || "";
  const lastName = nameParts.slice(1).join(" ") || firstName;
  const previousResults = (form.previousResults || []).map((row) => ({
    previousClass: row.previousClass || "",
    resultGrade: resolvePreviousRowResultGrade(row),
    percentage: resolvePreviousRowPercentage(row),
    documentUrl: row.documentUrl || "",
  }));
  const firstPrevious = previousResults[0] || {};

  const payload = {
    firstName,
    lastName,
    admissionNo: form.registrationNo,
    rollNumber: form.rollNumber,
    fatherName: form.fatherName,
    cnicBForm: form.cnicBForm,
    guardianName: form.fatherName,
    guardianPhone: form.guardianPhone,
    gender: form.gender,
    className: form.className,
    section: form.section,
    address: form.address,
    phoneNumber: form.phoneNumber,
    fatherCnic: form.fatherCnic,
    alternativePhone: form.alternativePhone,
    fatherOccupation: form.fatherOccupation,
    previousClass: firstPrevious.previousClass || "",
    previousResultGrade: firstPrevious.resultGrade || "",
    previousResultPercentage: firstPrevious.percentage || "",
    previousResults,
    subjects: form.subjects || [],
    schoolLeavingCertificate: form.schoolLeavingCertificate,
    characterCertificate: form.characterCertificate,
    status: "ACTIVE",
  };

  if (form.dateOfBirth) payload.dateOfBirth = form.dateOfBirth;
  if (form.admissionDate) payload.admissionDate = form.admissionDate;
  if (form.nationality) payload.nationality = form.nationality;
  if (form.studentPhotoUrl) payload.studentPhotoUrl = form.studentPhotoUrl;

  const admissionFee = Number(form.admissionFee || 0);
  const annualFee = Number(form.annualFee || 0);
  const installmentCount = form.useInstallments ? Math.max(1, Number(form.installmentCount || 1)) : 0;
  const monthlyFee = form.useInstallments ? calcMonthlyFromAnnual(annualFee, installmentCount) : 0;

  payload.admissionFee = admissionFee;
  payload.annualFee = annualFee;
  payload.monthlyFee = monthlyFee;
  payload.installmentCount = installmentCount;
  payload.useInstallments = Boolean(form.useInstallments);

  return payload;
}

export function mapStudentToAssignmentForm(student) {
  const subjects = Array.isArray(student?.subjects) ? student.subjects : [];
  const firstName = student?.firstName || "";
  const lastName = student?.lastName || "";
  const dateOfBirth = student?.dateOfBirth
    ? new Date(student.dateOfBirth).toISOString().slice(0, 10)
    : "";
  const admissionDate = student?.admissionDate
    ? new Date(student.admissionDate).toISOString().slice(0, 10)
    : "";

  return {
    ...initialCreateStudentForm,
    registrationNo: student?.admissionNo || "",
    fullName: `${firstName} ${lastName}`.trim(),
    className: student?.className || "",
    section: student?.section || "A",
    rollNumber: student?.rollNumber || "",
    subjects,
    subjectPool: [...new Set([...SUBJECT_OPTIONS, ...subjects])],
    fatherName: student?.fatherName || student?.guardianName || "",
    fatherCnic: student?.fatherCnic || "",
    fatherOccupation: student?.fatherOccupation || "",
    guardianPhone: student?.guardianPhone || "",
    alternativePhone: student?.alternativePhone || "",
    phoneNumber: student?.phoneNumber || "",
    cnicBForm: student?.cnicBForm || "",
    gender: student?.gender || "MALE",
    address: student?.address || "",
    dateOfBirth,
    admissionDate,
    nationality: student?.nationality || "Pakistani",
    studentPhotoUrl: student?.studentPhotoUrl || "",
    schoolLeavingCertificate: student?.schoolLeavingCertificate || "",
    characterCertificate: student?.characterCertificate || "",
    documents: Array.isArray(student?.documents) ? student.documents : [],
    documentFiles: [],
    previousResults: Array.isArray(student?.previousResults) && student.previousResults.length
      ? student.previousResults.map((row, index) => ({
          id: `prev-edit-${index}`,
          previousClass: row.previousClass || "",
          resultGrade: row.resultGrade || "",
          percentage: row.percentage || "",
          documentUrl: row.documentUrl || "",
        }))
      : [createPreviousRow()],
    admissionFee: student?.admissionFee != null ? String(student.admissionFee) : "",
    annualFee: student?.annualFee != null ? String(student.annualFee) : "",
    useInstallments: Number(student?.installmentCount || 0) > 0,
    installmentCount: Number(student?.installmentCount || 0) > 0 ? String(student.installmentCount) : "1",
  };
}

export function buildAssignmentUpdatePayload(form) {
  return {
    className: form.className,
    section: form.section || "A",
    subjects: form.subjects || [],
    rollNumber: form.rollNumber || "",
  };
}

export function buildProfileUpdatePayload(form) {
  return {
    cnicBForm: form.cnicBForm || "",
    phoneNumber: form.phoneNumber || "",
    address: form.address || "",
    guardianPhone: form.guardianPhone || "",
    alternativePhone: form.alternativePhone || "",
    fatherOccupation: form.fatherOccupation || "",
    studentPhotoUrl: form.studentPhotoUrl || "",
  };
}

export function buildFeeUpdatePayload(form) {
  const annualFee = Number(form.annualFee || 0);
  const installmentCount = form.useInstallments ? Math.max(1, Number(form.installmentCount || 1)) : 0;
  const monthlyFee = form.useInstallments ? calcMonthlyFromAnnual(annualFee, installmentCount) : 0;
  return {
    admissionFee: Math.max(0, Number(form.admissionFee || 0)),
    annualFee,
    monthlyFee,
    installmentCount,
  };
}

function readFileAsDataUrlPromise(file, maxBytes = 5 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    if (file.size > maxBytes) {
      reject(new Error("File must be under 5MB"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export async function buildDocumentsUpdatePayload(form) {
  const files = Array.isArray(form.documentFiles) ? form.documentFiles : [];
  const documents = [];
  for (const file of files) {
    // eslint-disable-next-line no-await-in-loop
    const url = await readFileAsDataUrlPromise(file);
    documents.push({
      originalName: file.name,
      fileName: file.name,
      url,
      mimeType: file.type || "",
      size: file.size || 0,
    });
  }
  return {
    schoolLeavingCertificate: form.schoolLeavingCertificate || "",
    characterCertificate: form.characterCertificate || "",
    documents,
  };
}

function StudentAvatarPreview({ form, dark = false }) {
  const initials = (form.fullName || "?")
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (form.studentPhotoUrl) {
    const photoSrc = resolveStudentPhotoUrl(form.studentPhotoUrl);
    return (
      <img
        src={photoSrc || form.studentPhotoUrl}
        alt={initials}
        className="h-20 w-20 shrink-0 rounded-full object-cover ring-2 ring-white"
      />
    );
  }

  return (
    <div
      className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-full text-xl font-bold ring-2 ring-white ${
        dark ? "bg-[#7c4dff]/20 text-[#7c4dff]" : "bg-indigo-100 text-indigo-700"
      }`}
    >
      {initials}
    </div>
  );
}

function readFileAsDataUrl(file, onDone, onError) {
  if (file.size > 2 * 1024 * 1024) {
    onError("File must be under 2MB");
    return;
  }
  const reader = new FileReader();
  reader.onload = () => onDone(reader.result);
  reader.readAsDataURL(file);
}

function IconPlus() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
    </svg>
  );
}

function IconMinus() {
  return (
    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14" />
    </svg>
  );
}

function IconEyeSmall() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 12s3.7-6.5 9.5-6.5S21.5 12 21.5 12 17.8 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function IconTrashSmall() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M10 11v6M14 11v6" />
    </svg>
  );
}

function DocumentUploadSlot({
  label,
  value,
  onUpload,
  onRemove,
  onPreview,
  dark = false,
  accept = "image/*,.pdf",
}) {
  const hasFile = Boolean(value);
  return (
    <div className={`flex min-h-[5.5rem] flex-col justify-between rounded-2xl border p-4 ${dark ? "border-white/[0.06] bg-[#161722]" : "border-slate-200 bg-white"}`}>
      <p className={`mb-2 text-sm font-semibold ${dark ? "text-white" : "text-slate-800"}`}>{label}</p>
      <div className="flex min-h-[1.75rem] items-center gap-2">
        {!hasFile ? (
          <label className={`inline-flex cursor-pointer items-center gap-2 text-xs font-medium hover:underline ${dark ? "text-[#7c4dff]" : "text-indigo-600"}`}>
            Upload document
            <input type="file" accept={accept} className="hidden" onChange={onUpload} />
          </label>
        ) : (
          <>
            <span className={`text-xs ${dark ? "text-[#4caf50]" : "text-emerald-600"}`}>Document attached</span>
            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                title="View document"
                aria-label="View document"
                onClick={onPreview}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                  dark
                    ? "border-[#7c4dff]/30 bg-[#7c4dff]/10 text-[#7c4dff] hover:bg-[#7c4dff]/15"
                    : "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                }`}
              >
                <IconEyeSmall />
              </button>
              <button
                type="button"
                title="Remove document"
                aria-label="Remove document"
                onClick={onRemove}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                  dark
                    ? "border-[#e91e63]/30 bg-[#e91e63]/10 text-[#e91e63] hover:bg-[#e91e63]/15"
                    : "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                }`}
              >
                <IconTrashSmall />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function formatFileSize(bytes = 0) {
  if (!bytes) return "0 KB";
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  return `${size >= 10 || unitIndex === 0 ? Math.round(size) : size.toFixed(1)} ${units[unitIndex]}`;
}

function StudentDocumentUploadCard({ files = [], onChange, dark = false }) {
  const fileCount = files.length;

  const handleFileInput = (event) => {
    const selected = Array.from(event.target.files || []);
    const merged = [...files, ...selected];
    const deduped = merged.filter(
      (file, index, list) =>
        index === list.findIndex((item) => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified)
    );
    onChange(deduped);
    event.target.value = "";
  };

  return (
    <div className={`rounded-2xl border p-4 ${dark ? "border-white/[0.06] bg-[#161722]" : "border-slate-200 bg-slate-50"}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={`text-sm font-semibold ${dark ? "text-white" : "text-slate-900"}`}>
            Upload Documents <span className="text-rose-500">*</span>
          </p>
          <p className={`mt-1 text-xs ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>
            Attach multiple files like CNIC, certificates, or experience letters.
          </p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${dark ? "bg-white/[0.06] text-[#9e9e9e]" : "bg-white text-slate-600"}`}>
          {fileCount} file{fileCount === 1 ? "" : "s"}
        </span>
      </div>

      <label
        className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition ${
          dark
            ? "border-white/[0.10] bg-[#1a1b26] text-[#9e9e9e] hover:bg-white/[0.03]"
            : "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
        }`}
      >
        <span className={`text-sm font-medium ${dark ? "text-[#7c4dff]" : "text-indigo-600"}`}>Choose multiple documents</span>
        <span className={`mt-1 text-xs ${dark ? "text-[#7f8197]" : "text-slate-500"}`}>PDF, JPG, PNG, DOC, DOCX up to 5 MB each</span>
        <input type="file" multiple accept="image/*,.pdf,.doc,.docx" className="hidden" onChange={handleFileInput} />
      </label>

      {fileCount ? (
        <div className="mt-4 space-y-2">
          {files.map((file, index) => (
            <div
              key={`${file.name}-${index}`}
              className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm ${
                dark ? "border-white/[0.06] bg-[#1a1b26] text-white" : "border-slate-200 bg-white text-slate-800"
              }`}
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{file.name}</p>
                <p className={`text-xs ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>{formatFileSize(file.size)}</p>
              </div>
              <button
                type="button"
                onClick={() => onChange(files.filter((_, fileIndex) => fileIndex !== index))}
                className={`rounded-full px-2 py-1 text-xs font-medium ${
                  dark ? "bg-white/[0.06] text-[#e91e63] hover:bg-white/[0.1]" : "bg-rose-50 text-rose-600 hover:bg-rose-100"
                }`}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function CreateStudentWizard({
  form,
  setForm,
  onSubmit,
  saving,
  onCancel,
  onTitleChange,
  submitError = "",
  onDismissError,
  dark = false,
  mode = "create",
  /** "studentId" = Student Management BC-…; "admissionNo" = Admissions ADM-… history number */
  identifierMode = "studentId",
  editPanel = "classes",
  onEditPanelChange,
  branchSection = "Boys",
}) {
  const assignmentEditMode = mode === "assignment-edit";
  const isAdmissionIdentifier = identifierMode === "admissionNo";
  const activeEditPanel =
    editPanel === "fees" || editPanel === "profile" || editPanel === "documents" ? editPanel : "classes";
  const editPanelOrder = ["classes", "fees", "documents", "profile"];
  const editPanelIndex = editPanelOrder.indexOf(activeEditPanel);
  const [step, setStep] = useState(assignmentEditMode ? 4 : 1);
  const [stepDirection, setStepDirection] = useState("forward");
  const [stepError, setStepError] = useState("");
  const [loadingRoll, setLoadingRoll] = useState(false);
  const [documentPreview, setDocumentPreview] = useState(null);
  const initialAssignmentRef = useRef({
    className: form.className,
    section: form.section || "A",
    rollNumber: form.rollNumber || "",
    subjects: Array.isArray(form.subjects) ? [...form.subjects] : [],
  });
  const lastRollKeyRef = useRef(null);
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    onTitleChange?.(form.fullName?.trim() || "");
  }, [form.fullName, onTitleChange]);

  useEffect(() => {
    setStepError("");
  }, [step, activeEditPanel]);

  const classOptions = useMemo(
    () => CLASS_OPTIONS.map((item) => ({ value: item, label: item })),
    []
  );
  const sectionOptions = useMemo(
    () => SECTION_OPTIONS.map((item) => ({ value: item, label: `Section ${item}` })),
    []
  );
  const previousClassOptions = useMemo(
    () => [{ value: "", label: "Select previous class" }, ...CLASS_OPTIONS.map((item) => ({ value: item, label: item }))],
    []
  );
  const percentageOptions = useMemo(
    () =>
      Array.from({ length: 101 }, (_, percentage) => {
        const value = String(percentage);
        return {
          value,
          label: `${percentage}% - Result Grade ${gradeFromPercentage(value)}`,
        };
      }),
    []
  );
  const installmentOptions = useMemo(
    () => [{ value: "", label: "Select installments" }, ...INSTALLMENT_OPTIONS],
    []
  );

  const calculatedMonthlyFee = useMemo(
    () => (form.useInstallments ? calcMonthlyFromAnnual(form.annualFee, form.installmentCount) : 0),
    [form.useInstallments, form.annualFee, form.installmentCount]
  );

  const update = (patch) => {
    onDismissError?.();
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const updatePreviousRow = (rowId, patch) => {
    update({
      previousResults: (form.previousResults || []).map((row) =>
        row.id === rowId ? { ...row, ...patch } : row
      ),
    });
  };

  const addPreviousRow = () => {
    update({
      previousResults: [...(form.previousResults || []), createPreviousRow()],
    });
  };

  const removePreviousRow = (rowId) => {
    const rows = form.previousResults || [];
    if (rows.length <= 1) return;
    update({ previousResults: rows.filter((row) => row.id !== rowId) });
  };

  useEffect(() => {
    if (assignmentEditMode && activeEditPanel !== "classes") return;
    if (!assignmentEditMode && step !== 4) return;
    if (!form.className) return;

    const key = `${form.className}|${form.section || "A"}`;
    const initialKey = `${initialAssignmentRef.current.className}|${initialAssignmentRef.current.section || "A"}`;

    if (assignmentEditMode) {
      // Keep existing roll on first open; only refresh after class/section actually changes.
      if (lastRollKeyRef.current === null && key === initialKey) {
        lastRollKeyRef.current = key;
        return;
      }
      if (lastRollKeyRef.current === key) return;
    } else {
      const classSectionChanged =
        form.className !== initialAssignmentRef.current.className ||
        (form.section || "A") !== (initialAssignmentRef.current.section || "A");
      if (!classSectionChanged && form.rollNumber) return;
    }

    lastRollKeyRef.current = key;
    let cancelled = false;
    setLoadingRoll(true);
    api
      .get("/students/next-roll", { params: { className: form.className, section: form.section || "A" } })
      .then(({ data }) => {
        if (cancelled) return;
        update({ rollNumber: data.data?.rollNumber || "" });
      })
      .catch(() => {
        if (!cancelled) {
          update({ rollNumber: "" });
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRoll(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, form.className, form.section, assignmentEditMode, activeEditPanel]);

  const handleClassChange = (value) => {
    if (assignmentEditMode) {
      const original = initialAssignmentRef.current;
      if (value === original.className) {
        update({
          className: original.className,
          section: original.section || "A",
          rollNumber: original.rollNumber || "",
          subjects: Array.isArray(original.subjects) ? [...original.subjects] : [],
        });
        lastRollKeyRef.current = `${original.className}|${original.section || "A"}`;
        return;
      }
      update({ className: value, subjects: [], rollNumber: "" });
      return;
    }
    update({ className: value });
  };

  const handleSectionChange = (value) => {
    if (assignmentEditMode) {
      const original = initialAssignmentRef.current;
      if (form.className === original.className && value === (original.section || "A")) {
        update({
          section: original.section || "A",
          rollNumber: original.rollNumber || "",
          subjects: Array.isArray(original.subjects) ? [...original.subjects] : [],
        });
        lastRollKeyRef.current = `${original.className}|${original.section || "A"}`;
        return;
      }
      update({ section: value, subjects: [], rollNumber: "" });
      return;
    }
    update({ section: value });
  };

  const validateStep = (currentStep) => {
    if (currentStep === 1) {
      if (!String(form.registrationNo || "").trim()) {
        return isAdmissionIdentifier ? "Admission Number is required." : "Student ID is required.";
      }
      if (!form.fullName.trim()) return "Full Name is required.";
      if (!form.cnicBForm.trim()) return "CNIC / B-Form is required.";
      if (digitsOnly(form.cnicBForm).length !== 13) return "Enter a valid 13-digit CNIC / B-Form.";
      if (!form.phoneNumber.trim()) return "Phone Number is required.";
      if (digitsOnly(form.phoneNumber).length !== 11) return "Enter a valid 11-digit phone number.";
      if (!form.address.trim()) return "Address is required.";
      if (!form.gender) return "Gender is required.";
      if (!form.dateOfBirth) return "Date of Birth is required.";
      return "";
    }
    if (currentStep === 2) {
      if (!form.fatherName.trim()) return "Father Name is required.";
      if (!form.fatherCnic.trim()) return "Father CNIC is required.";
      if (digitsOnly(form.fatherCnic).length !== 13) return "Enter a valid 13-digit Father CNIC.";
      if (!form.guardianPhone.trim()) return "Call Number is required.";
      if (digitsOnly(form.guardianPhone).length !== 11) return "Enter a valid 11-digit Call Number.";
      if (form.alternativePhone.trim() && digitsOnly(form.alternativePhone).length !== 11) {
        return "Enter a valid 11-digit WhatsApp Number, or leave it blank.";
      }
      if (!form.fatherOccupation.trim()) return "Father Occupation is required.";
      return "";
    }
    if (currentStep === 3) {
      const rows = form.previousResults || [];
      if (!rows.length) return "Please add at least one previous class result.";
      for (let i = 0; i < rows.length; i += 1) {
        const row = rows[i];
        const percentage = resolvePreviousRowPercentage(row);
        if (!row.previousClass) {
          return `Previous Class is required for entry ${i + 1}.`;
        }
        if (!percentage && percentage !== "0") {
          return `Percentage is required for entry ${i + 1}.`;
        }
      }
      return "";
    }
    if (currentStep === 4) {
      if (!form.className) return "Please select a class.";
      if (!form.section) return "Please select a section.";
      if (!(form.subjects || []).length) return "Please select at least one subject.";
      return "";
    }
    if (currentStep === 5) {
      if (form.admissionFee === "" || form.admissionFee === null || form.admissionFee === undefined) {
        return "Admission fee is required.";
      }
      if (Number(form.admissionFee) < 0) return "Admission fee cannot be negative.";
      if (form.annualFee === "" || form.annualFee === null || form.annualFee === undefined) {
        return "Annual fee is required.";
      }
      if (Number(form.annualFee) < 0) return "Annual fee cannot be negative.";
      if (form.useInstallments) {
        if (Number(form.annualFee) <= 0) return "Annual fee must be greater than zero for installments.";
        if (!form.installmentCount) return "Please select the number of months.";
      }
      return "";
    }
    return "";
  };

  const goNext = () => {
    const message = validateStep(step);
    if (message) {
      setStepError(message);
      return;
    }
    if (step === 4) {
      const year = String(new Date().getFullYear());
      const fees = getFeesForClass(form.className, branchSection, year, year);
      update({
        admissionFee: fees.admissionFee || "0",
        annualFee: fees.annualFee || "0",
        useInstallments: false,
        installmentCount: "1",
      });
    }
    setStepError("");
    onDismissError?.();
    setStepDirection("forward");
    setStep((prev) => Math.min(prev + 1, 5));
  };

  const goBack = () => {
    setStepError("");
    onDismissError?.();
    setStepDirection("back");
    setStep((prev) => Math.max(prev - 1, 1));
  };

  const goBackEditPanel = () => {
    if (editPanelIndex <= 0) return;
    setStepError("");
    onDismissError?.();
    setStepDirection("back");
    onEditPanelChange?.(editPanelOrder[editPanelIndex - 1]);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (assignmentEditMode) {
      if (activeEditPanel === "classes") {
        const message = validateStep(4);
        if (message) {
          setStepError(message);
          return;
        }
        setStepError("");
        onSubmit(form, { panel: "classes" });
        return;
      }
      if (activeEditPanel === "fees") {
        const message = validateStep(5);
        if (message) {
          setStepError(message);
          return;
        }
        setStepError("");
        onSubmit(form, { panel: "fees" });
        return;
      }
      if (activeEditPanel === "profile") {
        if (!form.cnicBForm.trim()) {
          setStepError("CNIC / B-Form is required.");
          return;
        }
        if (digitsOnly(form.cnicBForm).length !== 13) {
          setStepError("Enter a valid 13-digit CNIC / B-Form.");
          return;
        }
        if (!form.phoneNumber.trim()) {
          setStepError("Student Phone Number is required.");
          return;
        }
        if (digitsOnly(form.phoneNumber).length !== 11) {
          setStepError("Enter a valid 11-digit Student Phone Number.");
          return;
        }
        if (!form.guardianPhone.trim()) {
          setStepError("Father Cell Number is required.");
          return;
        }
        if (digitsOnly(form.guardianPhone).length !== 11) {
          setStepError("Enter a valid 11-digit Father Cell Number.");
          return;
        }
        if (form.alternativePhone.trim() && digitsOnly(form.alternativePhone).length !== 11) {
          setStepError("Enter a valid 11-digit WhatsApp Number, or leave it blank.");
          return;
        }
        if (!form.fatherOccupation.trim()) {
          setStepError("Father Occupation is required.");
          return;
        }
        if (!form.address.trim()) {
          setStepError("Address is required.");
          return;
        }
        setStepError("");
        onSubmit(form, { panel: "profile" });
        return;
      }
      if (!(form.documentFiles || []).length && !form.schoolLeavingCertificate && !form.characterCertificate) {
        setStepError("Please upload at least one document.");
        return;
      }
      setStepError("");
      onSubmit(form, { panel: "documents" });
      return;
    }
    const message = validateStep(5);
    if (message) {
      setStepError(message);
      setStep(5);
      return;
    }
    setStepError("");
    onSubmit(form);
  };

  const submitLabel = assignmentEditMode
    ? saving
      ? "Saving..."
      : activeEditPanel === "profile"
        ? "Save Profile"
        : activeEditPanel === "fees"
          ? "Save Fees"
          : activeEditPanel === "documents"
            ? "Upload Documents"
            : "Update Student"
    : saving
      ? "Saving..."
      : "Add Student";

  const onPhotoChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setStepError("Profile picture must be under 2MB");
      return;
    }
    setStepError("");
    try {
      const formData = new FormData();
      formData.append("photo", file);
      const { data } = await api.post("/students/upload-photo", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      update({ studentPhotoUrl: data.data?.url || "" });
    } catch (err) {
      setStepError(err.response?.data?.message || "Failed to upload profile photo");
    }
  };

  const onCertificateChange = (field, event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    readFileAsDataUrl(
      file,
      (value) => update({ [field]: value }),
      (message) => setStepError(message)
    );
    event.target.value = "";
  };

  const onPreviousDocumentChange = (rowId, event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    readFileAsDataUrl(
      file,
      (value) => updatePreviousRow(rowId, { documentUrl: value }),
      (message) => setStepError(message)
    );
    event.target.value = "";
  };

  const previewDocument = (url, title = "Document") => {
    if (!url) return;
    setDocumentPreview({ url, title });
  };

  const closeDocumentPreview = () => setDocumentPreview(null);

  const stepPanelClass = stepDirection === "back" ? "wizard-step-enter-back" : "wizard-step-enter";
  const cardClass = dark
    ? "rounded-2xl border border-white/[0.06] bg-[#1a1b26]/60 p-4"
    : "rounded-2xl border border-slate-200 bg-slate-50/70 p-4";
  const assignCardClass = dark
    ? "rounded-2xl border border-[#7c4dff]/20 bg-[#7c4dff]/10 p-4"
    : "rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4";
  const displayError = stepError || ((step === 4 || step === 5 || assignmentEditMode) ? submitError : "");
  const visibleSteps = assignmentEditMode ? [] : STEPS;
  const previewIsPdf =
    documentPreview?.url &&
    (String(documentPreview.url).startsWith("data:application/pdf") || /\.pdf($|\?)/i.test(String(documentPreview.url)));

  return (
    <>
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col gap-5 overflow-hidden">
      {assignmentEditMode ? (
        <div className="wizard-step-enter shrink-0">
          {activeEditPanel === "classes" ? (
            <>
              <p className={`text-xs font-semibold uppercase tracking-wide ${dark ? "text-[#7c4dff]" : "text-indigo-600"}`}>Class / Section</p>
              <h4 className={`text-base font-semibold ${dark ? "text-white" : "text-slate-900"}`}>Class, Section, Subjects</h4>
            </>
          ) : activeEditPanel === "fees" ? (
            <>
              <p className={`text-xs font-semibold uppercase tracking-wide ${dark ? "text-[#7c4dff]" : "text-indigo-600"}`}>Fee Management</p>
              <h4 className={`text-base font-semibold ${dark ? "text-white" : "text-slate-900"}`}>Fee Details</h4>
            </>
          ) : activeEditPanel === "profile" ? (
            <>
              <p className={`text-xs font-semibold uppercase tracking-wide ${dark ? "text-[#7c4dff]" : "text-indigo-600"}`}>Student Profile</p>
              <h4 className={`text-base font-semibold ${dark ? "text-white" : "text-slate-900"}`}>{form.fullName || "Student Profile"}</h4>
            </>
          ) : (
            <>
              <p className={`text-xs font-semibold uppercase tracking-wide ${dark ? "text-[#7c4dff]" : "text-indigo-600"}`}>Upload Documents</p>
              <h4 className={`text-base font-semibold ${dark ? "text-white" : "text-slate-900"}`}>Student Documents</h4>
              <p className={`mt-1 text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>
                Attach multiple files like CNIC, certificates, or experience letters.
              </p>
            </>
          )}
        </div>
      ) : step !== 5 ? (
        <div className="flex shrink-0 items-center gap-2">
          {visibleSteps.map((item, index) => {
            const active = step === item.id;
            const done = step > item.id;
            return (
              <div key={item.id} className="flex flex-1 items-center gap-2">
                <div
                  className={`wizard-step-indicator flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    active ? "wizard-step-indicator-active" : ""
                  } ${
                    active || done
                      ? dark
                        ? "bg-[#7c4dff] text-white"
                        : "bg-indigo-600 text-white"
                      : dark
                        ? "bg-[#1a1b26] text-[#9e9e9e]"
                        : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {item.id}
                </div>
                <div className="min-w-0">
                  <p className={`truncate text-xs font-semibold ${active ? (dark ? "text-[#7c4dff]" : "text-indigo-700") : dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>
                    Step {item.id}
                  </p>
                  <p className={`truncate text-sm font-medium ${active ? (dark ? "text-white" : "text-slate-900") : dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>
                    {item.title}
                  </p>
                </div>
                {index < visibleSteps.length - 1 ? (
                  <div className={`mx-1 hidden h-px flex-1 sm:block ${dark ? "bg-white/[0.06]" : "bg-slate-200"}`} />
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}

      {displayError ? (
        <div
          className={`shrink-0 rounded-xl border px-4 py-3 text-sm ${
            dark ? "border-[#e91e63]/30 bg-[#e91e63]/10 text-[#e91e63]" : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
          role="alert"
        >
          {displayError}
        </div>
      ) : null}

      <div
        key={assignmentEditMode ? `edit-${activeEditPanel}` : `student-step-${step}`}
        className={`min-h-0 flex-1 overflow-hidden ${stepPanelClass}`}
      >
        {assignmentEditMode && activeEditPanel === "profile" ? (
          <div className="scrollbar-app h-full space-y-4 overflow-y-auto pr-1">
            <div className={`flex items-center gap-4 border-b pb-4 ${dark ? "border-white/[0.06]" : "border-slate-100"}`}>
              <StudentAvatarPreview form={form} dark={dark} />
              <div>
                <p className={`text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>Profile picture</p>
                <label className={`mt-1 inline-block cursor-pointer text-xs font-medium hover:underline ${dark ? "text-[#7c4dff]" : "text-indigo-600"}`}>
                  Upload photo
                  <input type="file" accept="image/*" className="hidden" onChange={onPhotoChange} />
                </label>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="CNIC / B-Form" required dark={dark}>
                <input
                  className={inputClass(dark)}
                  value={form.cnicBForm}
                  onChange={(e) => update({ cnicBForm: formatCnicInput(e.target.value) })}
                  placeholder="XXXXX-XXXXXXX-X"
                  inputMode="numeric"
                />
              </Field>
              <Field label="Student Phone Number" required dark={dark}>
                <input
                  className={inputClass(dark)}
                  value={form.phoneNumber}
                  onChange={(e) => update({ phoneNumber: formatPhoneInput(e.target.value) })}
                  placeholder="03XX-XXXXXXX"
                  inputMode="numeric"
                />
              </Field>
              <Field label="Father Cell Number" required dark={dark}>
                <input
                  className={inputClass(dark)}
                  value={form.guardianPhone}
                  onChange={(e) => update({ guardianPhone: formatPhoneInput(e.target.value) })}
                  placeholder="03XX-XXXXXXX"
                  inputMode="numeric"
                />
              </Field>
              <Field label="WhatsApp Number" dark={dark}>
                <input
                  className={inputClass(dark)}
                  value={form.alternativePhone}
                  onChange={(e) => update({ alternativePhone: formatPhoneInput(e.target.value) })}
                  placeholder="Optional — 03XX-XXXXXXX"
                  inputMode="numeric"
                />
              </Field>
              <Field label="Father Occupation" required dark={dark}>
                <input
                  className={inputClass(dark)}
                  value={form.fatherOccupation}
                  onChange={(e) => update({ fatherOccupation: e.target.value })}
                  placeholder="e.g. Business, Teacher, Government Job"
                />
              </Field>
              <Field label="Address" required dark={dark}>
                <input
                  className={inputClass(dark)}
                  value={form.address}
                  onChange={(e) => update({ address: e.target.value })}
                  placeholder="Residential address"
                />
              </Field>
            </div>
          </div>
        ) : null}

        {assignmentEditMode && activeEditPanel === "documents" ? (
          <div className="scrollbar-app h-full space-y-4 overflow-y-auto pr-1">
            <StudentDocumentUploadCard
              files={form.documentFiles || []}
              onChange={(documentFiles) => update({ documentFiles })}
              dark={dark}
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <DocumentUploadSlot
                label="School Leaving Certificate"
                value={form.schoolLeavingCertificate}
                dark={dark}
                onUpload={(e) => onCertificateChange("schoolLeavingCertificate", e)}
                onRemove={() => update({ schoolLeavingCertificate: "" })}
                onPreview={() => previewDocument(form.schoolLeavingCertificate, "School Leaving Certificate")}
              />
              <DocumentUploadSlot
                label="Character Certificate"
                value={form.characterCertificate}
                dark={dark}
                onUpload={(e) => onCertificateChange("characterCertificate", e)}
                onRemove={() => update({ characterCertificate: "" })}
                onPreview={() => previewDocument(form.characterCertificate, "Character Certificate")}
              />
            </div>
            {Array.isArray(form.documents) && form.documents.length ? (
              <div className={`rounded-2xl border p-4 ${dark ? "border-white/[0.06] bg-[#161722]" : "border-slate-200 bg-white"}`}>
                <p className={`mb-3 text-sm font-semibold ${dark ? "text-white" : "text-slate-800"}`}>
                  Previously uploaded ({form.documents.length})
                </p>
                <div className="space-y-2">
                  {form.documents.map((doc, index) => (
                    <div
                      key={`${doc.fileName || doc.originalName || "doc"}-${index}`}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-sm ${
                        dark ? "border-white/[0.06] bg-[#1a1b26] text-white" : "border-slate-200 bg-slate-50 text-slate-800"
                      }`}
                    >
                      <p className="truncate font-medium">{doc.originalName || doc.fileName || `Document ${index + 1}`}</p>
                      <button
                        type="button"
                        onClick={() => previewDocument(doc.url, doc.originalName || "Document")}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${
                          dark
                            ? "border-[#7c4dff]/30 bg-[#7c4dff]/10 text-[#7c4dff]"
                            : "border-indigo-200 bg-indigo-50 text-indigo-700"
                        }`}
                        title="View document"
                      >
                        <IconEyeSmall />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {!assignmentEditMode && step === 1 ? (
          <div className="scrollbar-app h-full space-y-4 overflow-y-auto pr-1">
            <h4 className={`text-base font-semibold ${dark ? "text-white" : "text-slate-900"}`}>Personal Info</h4>
            <div className={`flex flex-col gap-4 border-b pb-4 sm:flex-row sm:items-center ${dark ? "border-white/[0.06]" : "border-slate-100"}`}>
              <div className="flex shrink-0 items-center gap-4">
                <StudentAvatarPreview form={form} dark={dark} />
                <div>
                  <p className={`text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>Profile picture</p>
                  <label className={`mt-1 inline-block cursor-pointer text-xs font-medium hover:underline ${dark ? "text-[#7c4dff]" : "text-indigo-600"}`}>
                    Upload photo
                    <input type="file" accept="image/*" className="hidden" onChange={onPhotoChange} />
                  </label>
                </div>
              </div>
              <div className="grid min-w-0 flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label={isAdmissionIdentifier ? "Admission Number" : "Student ID"} dark={dark}>
                  <input
                    className={inputClass(dark)}
                    value={form.registrationNo}
                    onChange={(e) => update({ registrationNo: e.target.value.trimStart() })}
                    placeholder={
                      isAdmissionIdentifier
                        ? "Enter or edit admission number"
                        : "Enter or edit student ID"
                    }
                    autoComplete="off"
                  />
                </Field>
                <Field label="Full Name" required dark={dark}>
                  <input
                    className={inputClass(dark)}
                    value={form.fullName}
                    onChange={(e) => update({ fullName: e.target.value })}
                    placeholder="Enter full name"
                  />
                </Field>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="CNIC / B-Form" required dark={dark}>
                <input
                  className={inputClass(dark)}
                  value={form.cnicBForm}
                  onChange={(e) => update({ cnicBForm: formatCnicInput(e.target.value) })}
                  placeholder="XXXXX-XXXXXXX-X"
                  inputMode="numeric"
                  autoComplete="off"
                />
              </Field>
              <Field label="Phone Number" required dark={dark}>
                <input
                  className={inputClass(dark)}
                  value={form.phoneNumber}
                  onChange={(e) => update({ phoneNumber: formatPhoneInput(e.target.value) })}
                  placeholder="03XX-XXXXXXX"
                  inputMode="numeric"
                  autoComplete="tel"
                />
              </Field>
              <Field label="Gender" required dark={dark}>
                <select className={inputClass(dark)} value={form.gender} onChange={(e) => update({ gender: e.target.value })}>
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </Field>
              <Field label="Nationality" dark={dark}>
                <input
                  className={inputClass(dark)}
                  value={form.nationality}
                  onChange={(e) => update({ nationality: e.target.value })}
                  placeholder="e.g. Pakistani"
                />
              </Field>
              <Field label="Date of Birth" required dark={dark}>
                <ModernDatePicker
                  value={form.dateOfBirth}
                  max={today}
                  dark={dark}
                  flow="day-month-year"
                  onChange={(value) => update({ dateOfBirth: value })}
                />
              </Field>
              <Field label="Admission Date" dark={dark}>
                <ModernDatePicker
                  value={form.admissionDate}
                  max={today}
                  dark={dark}
                  onChange={(value) => update({ admissionDate: value })}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Address" required dark={dark}>
                  <input
                    className={inputClass(dark)}
                    value={form.address}
                    onChange={(e) => update({ address: e.target.value })}
                    placeholder="Residential address"
                  />
                </Field>
              </div>
            </div>
          </div>
        ) : null}

        {!assignmentEditMode && step === 2 ? (
          <div className="scrollbar-app h-full space-y-4 overflow-y-auto pr-1">
            <h4 className={`text-base font-semibold ${dark ? "text-white" : "text-slate-900"}`}>Guardians Details</h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Father Name" required dark={dark}>
                <input
                  className={inputClass(dark)}
                  value={form.fatherName}
                  onChange={(e) => update({ fatherName: e.target.value })}
                  placeholder="Enter father name"
                />
              </Field>
              <Field label="CNIC" required dark={dark}>
                <input
                  className={inputClass(dark)}
                  value={form.fatherCnic}
                  onChange={(e) => update({ fatherCnic: formatCnicInput(e.target.value) })}
                  placeholder="XXXXX-XXXXXXX-X"
                  inputMode="numeric"
                  autoComplete="off"
                />
              </Field>
              <Field label="Call Number" required dark={dark}>
                <input
                  className={inputClass(dark)}
                  value={form.guardianPhone}
                  onChange={(e) => update({ guardianPhone: formatPhoneInput(e.target.value) })}
                  placeholder="03XX-XXXXXXX"
                  inputMode="numeric"
                  autoComplete="tel"
                />
              </Field>
              <Field label="WhatsApp Number" dark={dark}>
                <input
                  className={inputClass(dark)}
                  value={form.alternativePhone}
                  onChange={(e) => update({ alternativePhone: formatPhoneInput(e.target.value) })}
                  placeholder="Optional — 03XX-XXXXXXX"
                  inputMode="numeric"
                  autoComplete="tel"
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Father Occupation" required dark={dark}>
                  <input
                    className={inputClass(dark)}
                    value={form.fatherOccupation}
                    onChange={(e) => update({ fatherOccupation: e.target.value })}
                    placeholder="e.g. Business, Teacher, Government Job"
                  />
                </Field>
              </div>
            </div>
          </div>
        ) : null}

        {!assignmentEditMode && step === 3 ? (
          <div className="flex h-full min-h-0 flex-col gap-4 overflow-hidden">
            <h4 className={`shrink-0 text-base font-semibold ${dark ? "text-white" : "text-slate-900"}`}>Students Previous Data</h4>

            <div className={`${cardClass} flex min-h-0 flex-1 flex-col overflow-hidden`}>
              <p className={`mb-3 shrink-0 text-sm font-semibold ${dark ? "text-white" : "text-slate-800"}`}>
                Past class results & documents
              </p>

              <div className="scrollbar-app min-h-0 max-h-[min(320px,calc(90vh-22rem))] flex-1 space-y-4 overflow-y-auto pr-1">
                {(form.previousResults || []).map((row) => (
                  <div
                    key={row.id}
                    className={`space-y-3 rounded-xl border p-4 ${
                      dark ? "border-white/[0.06] bg-[#161722]/80" : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className={`text-sm font-semibold ${dark ? "text-white" : "text-slate-800"}`}>
                        {row.previousClass ? `Result from ${row.previousClass}` : "Previous class result"}
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => removePreviousRow(row.id)}
                          disabled={(form.previousResults || []).length <= 1}
                          className={`inline-flex h-9 w-9 items-center justify-center rounded-full border text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                            dark
                              ? "border-[#e91e63]/30 bg-[#e91e63]/10 text-[#e91e63] hover:bg-[#e91e63]/15"
                              : "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                          }`}
                          aria-label="Remove row"
                        >
                          <IconMinus />
                        </button>
                        <button
                          type="button"
                          onClick={addPreviousRow}
                          className={`inline-flex h-9 w-9 items-center justify-center rounded-full border text-xs font-semibold ${
                            dark
                              ? "border-[#7c4dff]/30 bg-[#7c4dff]/10 text-[#7c4dff] hover:bg-[#7c4dff]/15"
                              : "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                          }`}
                          aria-label="Add row"
                        >
                          <IconPlus />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <ScrollableSelect
                        label="Previous Class"
                        placeholder="Select previous class"
                        value={row.previousClass}
                        options={previousClassOptions}
                        onChange={(value) => updatePreviousRow(row.id, { previousClass: value, documentUrl: value ? row.documentUrl : "" })}
                        required
                        openUpward
                        portal
                        menuMaxHeight={320}
                        dark={dark}
                      />
                      <ScrollableSelect
                        label="Percentage"
                        placeholder="Select percentage"
                        value={resolvePreviousRowPercentage(row)}
                        options={percentageOptions}
                        onChange={(value) =>
                          updatePreviousRow(row.id, {
                            percentage: value,
                            resultGrade: gradeFromPercentage(value),
                          })
                        }
                        required
                        openUpward
                        portal
                        menuMaxHeight={320}
                        dark={dark}
                      />
                    </div>

                    {row.previousClass ? (
                      <DocumentUploadSlot
                        label={`Document for ${row.previousClass}`}
                        value={row.documentUrl}
                        dark={dark}
                        onUpload={(e) => onPreviousDocumentChange(row.id, e)}
                        onRemove={() => updatePreviousRow(row.id, { documentUrl: "" })}
                        onPreview={() => previewDocument(row.documentUrl, `Document for ${row.previousClass}`)}
                      />
                    ) : null}
                  </div>
                ))}
              </div>
            </div>

            <div className="grid shrink-0 grid-cols-1 gap-4 sm:grid-cols-2">
              <DocumentUploadSlot
                label="School Leaving Certificate"
                value={form.schoolLeavingCertificate}
                dark={dark}
                onUpload={(e) => onCertificateChange("schoolLeavingCertificate", e)}
                onRemove={() => update({ schoolLeavingCertificate: "" })}
                onPreview={() => previewDocument(form.schoolLeavingCertificate, "School Leaving Certificate")}
              />
              <DocumentUploadSlot
                label="Character Certificate"
                value={form.characterCertificate}
                dark={dark}
                onUpload={(e) => onCertificateChange("characterCertificate", e)}
                onRemove={() => update({ characterCertificate: "" })}
                onPreview={() => previewDocument(form.characterCertificate, "Character Certificate")}
              />
            </div>
          </div>
        ) : null}

        {(assignmentEditMode ? activeEditPanel === "classes" : step === 4) ? (
          <div className="scrollbar-app h-full space-y-4 overflow-y-auto pr-1">
            {!assignmentEditMode ? (
              <h4 className={`text-base font-semibold ${dark ? "text-white" : "text-slate-900"}`}>Class, Section, Subjects</h4>
            ) : null}
            <div className={assignCardClass}>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <ScrollableSelect
                  label="Class"
                  placeholder="Select class"
                  value={form.className}
                  options={classOptions}
                  onChange={handleClassChange}
                  required
                  openUpward
                  portal
                  menuMaxHeight={320}
                  dark={dark}
                />
                <ScrollableSelect
                  label="Section"
                  placeholder="Select section"
                  value={form.section}
                  options={sectionOptions}
                  onChange={handleSectionChange}
                  required
                  openUpward
                  portal
                  menuMaxHeight={320}
                  dark={dark}
                />
                <Field label="Roll No#" dark={dark}>
                  <input
                    className={inputClass(dark, dark ? "text-[#9e9e9e]" : "bg-slate-50 text-slate-600")}
                    value={loadingRoll ? "Generating..." : form.rollNumber}
                    readOnly
                  />
                </Field>
              </div>
              <div className="mt-4">
                <SubjectManager
                  label="Subjects"
                  placeholder="Select subjects"
                  subjects={form.subjectPool || [...SUBJECT_OPTIONS]}
                  selected={form.subjects || []}
                  onSubjectsChange={(subjects) => update({ subjectPool: subjects })}
                  onSelectedChange={(subjects) => update({ subjects })}
                  menuMaxHeight={320}
                  dark={dark}
                />
              </div>
            </div>
          </div>
        ) : null}

        {(assignmentEditMode ? activeEditPanel === "fees" : step === 5) ? (
          <div className="scrollbar-app h-full space-y-4 overflow-y-auto pr-1">
            {!assignmentEditMode ? (
              <div className="space-y-1">
                <h4 className={`text-base font-semibold ${dark ? "text-white" : "text-slate-900"}`}>Step 5 Fee Management</h4>
                <p className={`text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>Fee Details</p>
              </div>
            ) : null}
            <div className={assignCardClass}>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Admission Fee (Rs.)" required dark={dark}>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    className={inputClass(dark)}
                    value={form.admissionFee}
                    onChange={(e) => update({ admissionFee: e.target.value })}
                    placeholder="Enter admission fee"
                  />
                </Field>
                <Field label="Annual Fee (Rs.)" required dark={dark}>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    className={inputClass(dark)}
                    value={form.annualFee}
                    onChange={(e) => update({ annualFee: e.target.value })}
                    placeholder="Enter annual fee"
                  />
                </Field>
              </div>

              <label
                className={`mt-4 flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 ${
                  dark ? "border-white/[0.06] bg-[#161722]" : "border-slate-200 bg-white"
                }`}
              >
                <input
                  type="checkbox"
                  checked={Boolean(form.useInstallments)}
                  onChange={(e) =>
                    update({
                      useInstallments: e.target.checked,
                      installmentCount: e.target.checked ? form.installmentCount || "1" : form.installmentCount,
                    })
                  }
                  className={`h-4 w-4 rounded ${dark ? "border-white/20 bg-[#1a1b26] text-[#7c4dff]" : "border-slate-300 text-indigo-600"}`}
                />
                <span className={`text-sm font-medium ${dark ? "text-white" : "text-slate-800"}`}>
                  Pay annual fee in installments
                </span>
              </label>

              {form.useInstallments ? (
                <div className={`mt-4 space-y-4 rounded-xl border p-4 ${dark ? "border-white/[0.06] bg-[#161722]/80" : "border-indigo-100 bg-white"}`}>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <ScrollableSelect
                      label="Number of Months"
                      placeholder="Select months"
                      value={form.installmentCount}
                      options={installmentOptions}
                      onChange={(value) => update({ installmentCount: value })}
                      required
                      openUpward
                      portal
                      menuMaxHeight={280}
                      dark={dark}
                    />
                    <Field label="Monthly Fee (calculated)" dark={dark}>
                      <input
                        className={inputClass(dark, dark ? "text-[#4caf50]" : "bg-slate-50 font-semibold text-emerald-700")}
                        value={formatCurrency(calculatedMonthlyFee)}
                        readOnly
                      />
                    </Field>
                  </div>
                  <p className={`text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>
                    {Number(form.annualFee || 0) > 0 && form.installmentCount ? (
                      <>
                        Annual fee of {formatCurrency(form.annualFee)} divided into {form.installmentCount} month
                        {Number(form.installmentCount) > 1 ? "s" : ""} = {formatCurrency(calculatedMonthlyFee)} per month.
                      </>
                    ) : (
                      "Enter annual fee and select months to calculate monthly fee."
                    )}
                  </p>
                </div>
              ) : (
                <p className={`mt-3 text-sm ${dark ? "text-[#9e9e9e]" : "text-slate-500"}`}>
                  Without installments, the full annual fee will be recorded as a single annual payment.
                </p>
              )}
            </div>
          </div>
        ) : null}
      </div>

      <div
        className={`flex shrink-0 flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-between ${
          dark ? "border-white/[0.06]" : "border-slate-100"
        }`}
      >
        <button
          type="button"
          onClick={onCancel}
          className={`rounded-xl border px-4 py-2.5 text-sm font-medium ${
            dark
              ? "border-white/[0.06] bg-[#1a1b26] text-[#9e9e9e] hover:bg-white/[0.04] hover:text-white"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
        >
          Cancel
        </button>
        <div className="flex gap-2">
          {assignmentEditMode && editPanelIndex > 0 ? (
            <button
              type="button"
              onClick={goBackEditPanel}
              className={`rounded-xl border px-4 py-2.5 text-sm font-medium ${
                dark
                  ? "border-white/[0.06] bg-[#1a1b26] text-white hover:bg-white/[0.04]"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Back
            </button>
          ) : null}
          {!assignmentEditMode && step > 1 ? (
            <button
              type="button"
              onClick={goBack}
              className={`rounded-xl border px-4 py-2.5 text-sm font-medium ${
                dark
                  ? "border-white/[0.06] bg-[#1a1b26] text-white hover:bg-white/[0.04]"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Back
            </button>
          ) : null}
          {!assignmentEditMode && step < 5 ? (
            <button
              type="button"
              onClick={goNext}
              className={`rounded-xl px-6 py-2.5 text-sm font-medium text-white ${
                dark ? "bg-[#7c4dff] hover:bg-[#6a3df0]" : "ref-btn-primary"
              }`}
            >
              Next
            </button>
          ) : (
            <button
              type="submit"
              disabled={saving}
              className={`rounded-xl px-6 py-2.5 text-sm font-medium text-white disabled:opacity-60 ${
                dark ? "bg-[#7c4dff] hover:bg-[#6a3df0]" : "ref-btn-primary"
              }`}
            >
              {submitLabel}
            </button>
          )}
        </div>
      </div>
    </form>
    {documentPreview
      ? createPortal(
          <div
            className="fixed inset-0 z-[700] flex items-center justify-center bg-slate-900/60 px-4 backdrop-blur-[2px]"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeDocumentPreview();
            }}
          >
            <div
              className={`flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${
                dark ? "border-white/[0.08] bg-[#161722]" : "border-slate-200 bg-white"
              }`}
              onMouseDown={(event) => event.stopPropagation()}
            >
              <div
                className={`flex items-center justify-between gap-3 border-b px-5 py-4 ${
                  dark ? "border-white/[0.06]" : "border-slate-100"
                }`}
              >
                <div>
                  <p className={`text-xs font-semibold uppercase tracking-[0.16em] ${dark ? "text-[#7c4dff]" : "text-indigo-600"}`}>
                    Document Preview
                  </p>
                  <h4 className={`mt-1 text-base font-semibold ${dark ? "text-white" : "text-slate-900"}`}>
                    {documentPreview.title}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={closeDocumentPreview}
                  className={`rounded-xl border px-3 py-2 text-sm font-medium ${
                    dark
                      ? "border-white/[0.06] bg-[#1a1b26] text-[#e2e8f0] hover:bg-white/[0.04]"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  Close
                </button>
              </div>
              <div
                className={`flex min-h-[420px] flex-1 items-center justify-center overflow-auto p-4 ${
                  dark ? "bg-[#1a1b26]" : "bg-slate-50"
                }`}
              >
                {previewIsPdf ? (
                  <iframe
                    title={documentPreview.title}
                    src={documentPreview.url}
                    className="h-[70vh] w-full rounded-xl border-0"
                  />
                ) : (
                  <img
                    src={documentPreview.url}
                    alt={documentPreview.title}
                    className="max-h-[70vh] max-w-full rounded-xl object-contain"
                  />
                )}
              </div>
            </div>
          </div>,
          document.body
        )
      : null}
    </>
  );
}
