import { AcademicDocument } from "../../models/AcademicDocument.js";
import { Student } from "../../models/Student.js";
import { ApiError } from "../../utils/apiError.js";
import {
  normalizeCampusStrict,
  normalizeClassName,
  normalizeSection as normalizeControlledSection,
} from "../../constants/assetCategories.js";

const DOCUMENT_TYPES = ["ROLL_SLIP", "DATE_SHEET", "RESULT_CARD"];

const isDocumentVisible = (doc) => {
  if (!doc?.isReleased || doc.isDeleted) return false;
  if (!doc.releaseAt) return true;
  return new Date(doc.releaseAt).getTime() <= Date.now();
};

const normalizeSection = (section = "A") => normalizeControlledSection(section);

const clonePayload = (value) => {
  try {
    return structuredClone(value ?? {});
  } catch {
    return JSON.parse(JSON.stringify(value ?? {}));
  }
};

const resolveExamYear = (body = {}, payload = {}) => {
  const raw = body.examYear ?? payload.examYear;
  const year = Number(raw);
  if (Number.isFinite(year) && year > 2000) return year;
  return new Date().getFullYear();
};

const buildBatchKey = (documentType, className, section, term, teacherId, examYear) =>
  `${documentType}:${className}:${normalizeSection(section)}:${term || "default"}:${examYear}:${teacherId}`;

const buildStudentSnapshot = (student) => ({
  firstName: student.firstName || "",
  lastName: student.lastName || "",
  fatherName: student.fatherName || "",
  guardianName: student.guardianName || "",
  admissionNo: student.admissionNo || "",
  rollNumber: student.rollNumber || "",
  gender: student.gender || "",
  campus: student.campus || "",
  academicSession: student.academicSession || "",
  className: student.className || "",
  section: normalizeSection(student.section),
  studentPhotoUrl: student.studentPhotoUrl || "",
});

const studentMatchesCampus = (student, branchOrCampus) => {
  const campus = normalizeCampusStrict(branchOrCampus);
  if (!campus || !student) return true;
  const studentCampus = normalizeCampusStrict(student.campus);
  if (studentCampus) return studentCampus === campus;
  const gender = String(student.gender || "").toUpperCase();
  if (campus === "Girls") return gender === "FEMALE";
  if (campus === "Boys") return gender === "MALE";
  return true;
};

/**
 * Soft-delete prior active released row for the unique key, then insert a new snapshot.
 * Preserves historical released documents and avoids in-place payload overwrite.
 */
const createReleasedSnapshot = async ({
  documentType,
  teacherId,
  studentId,
  className,
  section,
  term,
  examYear,
  releaseAt,
  payload,
}) => {
  const filter = {
    documentType,
    studentId,
    className,
    section,
    term,
    examYear,
    isDeleted: false,
  };

  const existing = await AcademicDocument.findOne(filter);
  if (existing) {
    existing.isDeleted = true;
    existing.updatedBy = teacherId;
    await existing.save();
  }

  return AcademicDocument.create({
    documentType,
    teacherId,
    studentId,
    className,
    section,
    term,
    examYear,
    batchKey: buildBatchKey(documentType, className, section, term, teacherId, examYear),
    releaseAt,
    releasedAt: new Date(),
    isReleased: true,
    payload: clonePayload(payload),
    createdBy: teacherId,
    updatedBy: teacherId,
  });
};

export const releaseRollSlips = async (teacherId, body) => {
  const className = normalizeClassName(body.className);
  const section = normalizeSection(body.section);
  const term = String(body.term || body.slipType || "Annual Exam").trim();
  const rows = Array.isArray(body.rows) ? body.rows : [];
  const releaseAt = body.releaseAt ? new Date(body.releaseAt) : null;
  const examYear = resolveExamYear(body);
  const studentIds = [...new Set((body.studentIds || []).map((id) => String(id)).filter(Boolean))];

  if (!className) throw new ApiError(400, "className is required");
  if (!studentIds.length) throw new ApiError(400, "studentIds are required");

  const students = await Student.find({
    _id: { $in: studentIds },
    className,
    section,
    isDeleted: false,
  })
    .select(
      "_id firstName lastName fatherName guardianName admissionNo rollNumber gender campus academicSession className section studentPhotoUrl"
    )
    .lean();

  if (!students.length) throw new ApiError(404, "No matching students found for this class");

  const batchKey = buildBatchKey("ROLL_SLIP", className, section, term, teacherId, examYear);

  const docs = await Promise.all(
    students.map((student) =>
      createReleasedSnapshot({
        documentType: "ROLL_SLIP",
        teacherId,
        studentId: student._id,
        className,
        section,
        term,
        examYear,
        releaseAt,
        payload: {
          rows: clonePayload(rows),
          term,
          slipType: term,
          examYear,
          studentSnapshot: buildStudentSnapshot(student),
        },
      })
    )
  );

  return { count: docs.length, batchKey, items: docs };
};

export const releaseDateSheet = async (teacherId, body) => {
  const className = normalizeClassName(body.className);
  const section = normalizeSection(body.section);
  const term = String(body.term || body.examTerm || "1st Term").trim();
  const rows = Array.isArray(body.rows) ? body.rows : [];
  const releaseAt = body.releaseAt ? new Date(body.releaseAt) : null;
  const examYear = resolveExamYear(body);
  const studentIds = [...new Set((body.studentIds || []).map((id) => String(id)).filter(Boolean))];

  if (!className) throw new ApiError(400, "className is required");
  if (!rows.length) throw new ApiError(400, "rows are required");

  let students;
  if (studentIds.length) {
    students = await Student.find({
      _id: { $in: studentIds },
      className,
      section,
      isDeleted: false,
    })
      .select(
        "_id firstName lastName fatherName guardianName admissionNo rollNumber gender campus academicSession className section studentPhotoUrl"
      )
      .lean();
  } else {
    students = await Student.find({ className, section, isDeleted: false })
      .select(
        "_id firstName lastName fatherName guardianName admissionNo rollNumber gender campus academicSession className section studentPhotoUrl"
      )
      .lean();
  }
  if (!students.length) throw new ApiError(404, "No students found for this class");

  const batchKey = buildBatchKey("DATE_SHEET", className, section, term, teacherId, examYear);
  const basePayload = {
    rows: clonePayload(rows),
    term,
    examTerm: term,
    examYear,
    examStartDate: body.examStartDate || "",
    paperTime: body.paperTime || "",
    reportingTime: body.reportingTime || "",
  };

  const docs = await Promise.all(
    students.map((student) =>
      createReleasedSnapshot({
        documentType: "DATE_SHEET",
        teacherId,
        studentId: student._id,
        className,
        section,
        term,
        examYear,
        releaseAt,
        payload: {
          ...clonePayload(basePayload),
          studentSnapshot: buildStudentSnapshot(student),
        },
      })
    )
  );

  return { count: docs.length, batchKey, items: docs };
};

export const releaseResultCard = async (teacherId, body) => {
  const className = normalizeClassName(body.className);
  const section = normalizeSection(body.section);
  const term = String(body.term || "1st Term").trim();
  const studentId = String(body.studentId || "").trim();
  const marks = body.marks && typeof body.marks === "object" ? body.marks : {};
  const releaseAt = body.releaseAt ? new Date(body.releaseAt) : null;
  const examYear = resolveExamYear(body);

  if (!studentId) throw new ApiError(400, "studentId is required");
  if (!className) throw new ApiError(400, "className is required");

  const student = await Student.findOne({
    _id: studentId,
    className,
    section,
    isDeleted: false,
  })
    .select(
      "_id firstName lastName fatherName guardianName admissionNo rollNumber gender campus academicSession className section studentPhotoUrl"
    )
    .lean();
  if (!student) throw new ApiError(404, "Student not found in the selected class/section");

  return createReleasedSnapshot({
    documentType: "RESULT_CARD",
    teacherId,
    studentId: student._id,
    className,
    section,
    term,
    examYear,
    releaseAt,
    payload: {
      marks: clonePayload(marks),
      term,
      examYear,
      studentSnapshot: buildStudentSnapshot(student),
    },
  });
};

export const releaseResultCardsBatch = async (teacherId, body) => {
  const items = Array.isArray(body.items) ? body.items : [];
  if (!items.length) throw new ApiError(400, "items are required");

  const results = [];
  for (const item of items) {
    const doc = await releaseResultCard(teacherId, {
      ...item,
      className: item.className || body.className,
      section: item.section || body.section,
      term: item.term || body.term,
      examYear: item.examYear || body.examYear,
      releaseAt: item.releaseAt || body.releaseAt,
    });
    results.push(doc);
  }
  return { count: results.length, items: results };
};

export const listReleasedDocuments = async (query = {}, { role, userId } = {}) => {
  const documentType = String(query.documentType || "").trim().toUpperCase();
  if (!DOCUMENT_TYPES.includes(documentType)) {
    throw new ApiError(400, "Valid documentType is required");
  }

  const filter = {
    documentType,
    isDeleted: false,
    isReleased: true,
  };

  if (role === "STUDENT") {
    filter.studentId = userId;
  } else {
    if (query.className) filter.className = normalizeClassName(query.className);
    if (query.section) filter.section = normalizeSection(query.section);
    if (query.term) filter.term = String(query.term).trim();
    if (query.studentId) filter.studentId = query.studentId;
    if (query.examYear) filter.examYear = Number(query.examYear);
  }

  const branchCampus = normalizeCampusStrict(query.branch);
  const docs = await AcademicDocument.find(filter)
    .sort({ releasedAt: -1, updatedAt: -1 })
    .populate(
      "studentId",
      "firstName lastName fatherName guardianName admissionNo rollNumber gender campus academicSession className section studentPhotoUrl status"
    )
    .populate("teacherId", "fullName")
    .lean();

  const visible = docs.filter(isDocumentVisible);
  if (!branchCampus) {
    return visible.map(formatReleasedRow);
  }

  // Keep released documents for inactive students — deactivation must not hide/remove them.
  return visible
    .filter((doc) => studentMatchesCampus(doc.studentId, branchCampus))
    .map(formatReleasedRow);
};

export const getReleasedDocumentForStudent = async ({ documentType, studentId, term = "" }) => {
  const filter = {
    documentType,
    studentId,
    isDeleted: false,
    isReleased: true,
  };
  if (term) filter.term = term;

  const docs = await AcademicDocument.find(filter).sort({ releasedAt: -1 }).lean();
  const doc = docs.find(isDocumentVisible);
  return doc || null;
};

export const getClassReleasedResultCardsForStudent = async (studentId) => {
  const student = await Student.findOne({ _id: studentId, isDeleted: false })
    .select("_id className section firstName lastName")
    .lean();
  if (!student) throw new ApiError(404, "Student not found");

  const className = normalizeClassName(student.className);
  const section = normalizeSection(student.section);

  const docs = await AcademicDocument.find({
    documentType: "RESULT_CARD",
    className,
    section,
    isDeleted: false,
    isReleased: true,
  })
    .sort({ releasedAt: -1, updatedAt: -1 })
    .populate(
      "studentId",
      "firstName lastName fatherName guardianName admissionNo rollNumber gender campus academicSession className section studentPhotoUrl status"
    )
    .lean();

  const visible = docs.filter(isDocumentVisible).map(formatReleasedRow);

  // Keep latest released card per student for the shared term of the newest release.
  const latestTerm = visible[0]?.term || "";
  const byStudent = new Map();
  visible
    .filter((row) => !latestTerm || row.term === latestTerm)
    .forEach((row) => {
      const sid = String(row.student?._id || "");
      if (!sid || byStudent.has(sid)) return;
      byStudent.set(sid, row);
    });

  return {
    className,
    section,
    term: latestTerm,
    items: Array.from(byStudent.values()),
  };
};

export const updateReleasedDocument = async (id, payload, actorId) => {
  const doc = await AcademicDocument.findOne({ _id: id, isDeleted: false });
  if (!doc) throw new ApiError(404, "Document not found");
  if (!doc.isReleased) throw new ApiError(400, "Document is not released");

  // Released snapshot payload is historically immutable.
  if (payload.payload !== undefined) {
    throw new ApiError(400, "Released document payload cannot be modified");
  }

  const nextTerm = payload.term !== undefined ? String(payload.term || "").trim() : doc.term;
  if (payload.term !== undefined && nextTerm !== doc.term) {
    // Versioned term change: archive current snapshot and clone under the new term key.
    doc.isDeleted = true;
    doc.updatedBy = actorId;
    await doc.save();

    const examYear = Number(doc.examYear) || resolveExamYear({}, doc.payload || {});
    return AcademicDocument.create({
      documentType: doc.documentType,
      teacherId: doc.teacherId,
      studentId: doc.studentId,
      className: doc.className,
      section: doc.section,
      term: nextTerm,
      examYear,
      releaseAt: doc.releaseAt,
      releasedAt: doc.releasedAt || new Date(),
      isReleased: true,
      batchKey: buildBatchKey(doc.documentType, doc.className, doc.section, nextTerm, doc.teacherId, examYear),
      payload: clonePayload({
        ...(doc.payload || {}),
        term: nextTerm,
        slipType: doc.documentType === "ROLL_SLIP" ? nextTerm : doc.payload?.slipType,
        examTerm: doc.documentType === "DATE_SHEET" ? nextTerm : doc.payload?.examTerm,
      }),
      createdBy: actorId,
      updatedBy: actorId,
    });
  }

  if (payload.releaseAt !== undefined) {
    doc.releaseAt = payload.releaseAt ? new Date(payload.releaseAt) : null;
    doc.updatedBy = actorId;
    await doc.save();
  }

  return doc;
};

const formatReleasedRow = (doc) => {
  const student = doc.studentId && typeof doc.studentId === "object" ? doc.studentId : null;
  const teacher = doc.teacherId && typeof doc.teacherId === "object" ? doc.teacherId : null;
  const snap = doc.payload?.studentSnapshot || null;

  return {
    _id: doc._id,
    documentType: doc.documentType,
    term: doc.term,
    examYear: doc.examYear,
    releaseAt: doc.releaseAt,
    releasedAt: doc.releasedAt,
    payload: doc.payload || {},
    batchKey: doc.batchKey,
    teacherName: teacher?.fullName || "",
    student: student || snap
      ? {
          _id: student?._id || doc.studentId,
          firstName: snap?.firstName || student?.firstName || "",
          lastName: snap?.lastName || student?.lastName || "",
          fatherName: snap?.fatherName || student?.fatherName || "",
          guardianName: snap?.guardianName || student?.guardianName || "",
          admissionNo: snap?.admissionNo || student?.admissionNo || "",
          rollNumber: snap?.rollNumber || student?.rollNumber || "",
          gender: snap?.gender || student?.gender || "",
          // Prefer release-time class/section snapshot for historical stability.
          className: snap?.className || doc.className || student?.className || "",
          section: snap?.section || doc.section || student?.section || "A",
          studentPhotoUrl: snap?.studentPhotoUrl || student?.studentPhotoUrl || "",
        }
      : null,
  };
};

export const listTeacherDocuments = async (teacherId, query = {}) => {
  const filter = { teacherId, isDeleted: false };
  if (query.documentType) filter.documentType = String(query.documentType).trim().toUpperCase();
  if (query.className) filter.className = normalizeClassName(query.className);
  if (query.section) filter.section = normalizeSection(query.section);

  return AcademicDocument.find(filter)
    .sort({ updatedAt: -1 })
    .populate("studentId", "firstName lastName rollNumber admissionNo")
    .lean();
};
