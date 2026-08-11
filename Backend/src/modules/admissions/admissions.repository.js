import { Admission } from "../../models/Admission.js";
import { FeeAssignment } from "../../models/FeeAssignment.js";
import { FeePayment } from "../../models/FeePayment.js";
import { Student } from "../../models/Student.js";
import {
  applyStudentCampusFilter,
  getCurrentAcademicSession,
  isControlledAcademicSession,
  isControlledClass,
  isControlledSection,
  normalizeAcademicSession,
  normalizeCampusStrict,
  normalizeClassName,
  normalizeSection,
  resolveAcademicSessionId,
  resolveStudentCampus,
} from "../../constants/assetCategories.js";
import { ApiError } from "../../utils/apiError.js";

const genReceipt = () => `RCP-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

const monthLabel = (date) =>
  date.toLocaleString("en-US", { month: "long", year: "numeric" });

const createFeeRecordsForStudent = async (student, payload, actorId) => {
  const admissionFee = Number(payload.admissionFee || 0);
  const monthlyFee = Number(payload.monthlyFee || 0);
  const admissionFeePaid = Boolean(payload.admissionFeePaid);

  if (admissionFee > 0) {
    const assignment = await FeeAssignment.create({
      studentId: student._id,
      feeType: "ADMISSION",
      title: "Admission Fee",
      amount: admissionFee,
      paidAmount: admissionFeePaid ? admissionFee : 0,
      status: admissionFeePaid ? "PAID" : "PENDING",
      academicYear: new Date().getFullYear().toString(),
      academicSession: getCurrentAcademicSession()?.id || "",
      createdBy: actorId,
      updatedBy: actorId,
    });

    if (admissionFeePaid) {
      await FeePayment.create({
        studentId: student._id,
        receiptNo: genReceipt(),
        feeType: "ADMISSION",
        amount: admissionFee,
        discount: 0,
        fineAmount: 0,
        netAmount: admissionFee,
        assignmentIds: [assignment._id],
        paymentMethod: "CASH",
        academicYear: new Date().getFullYear().toString(),
        academicSession: getCurrentAcademicSession()?.id || "",
        remarks: "Admission fee paid at registration",
        paidAt: new Date(),
        receivedBy: actorId,
        createdBy: actorId,
        updatedBy: actorId,
      });
      assignment.paidAmount = admissionFee;
      assignment.status = "PAID";
      await assignment.save();
    }
  }

  if (monthlyFee > 0) {
    const start = new Date();
    const year = start.getFullYear();
    const startMonth = start.getMonth();

    for (let m = startMonth; m < 12; m += 1) {
      const due = new Date(year, m, 1);
      const label = monthLabel(due);
      await FeeAssignment.create({
        studentId: student._id,
        feeType: "TUITION",
        title: `Monthly Fee - ${label}`,
        amount: monthlyFee,
        month: label,
        academicYear: year.toString(),
        academicSession: resolveAcademicSessionId(year.toString()),
        dueDate: new Date(year, m, 10),
        createdBy: actorId,
        updatedBy: actorId,
      });
    }
  }
};

export const createStudentAndAdmissionRepo = async (payload, actorId) => {
  const campus = resolveStudentCampus({
    campus: payload.campus,
    branch: payload.branch,
    gender: payload.gender,
  });
  const className = normalizeClassName(payload.className);
  const section = normalizeSection(payload.section);
  const academicSession = (() => {
    const session = normalizeAcademicSession(
      payload.academicSession || payload.academicYear || getCurrentAcademicSession()?.id || ""
    );
    return isControlledAcademicSession(session) ? session : getCurrentAcademicSession()?.id || "";
  })();

  if (!className || !isControlledClass(className)) {
    throw new ApiError(400, "Valid className is required");
  }
  if (!isControlledSection(section)) {
    throw new ApiError(400, "Valid section is required (A, B, C, D)");
  }
  if (!campus) {
    throw new ApiError(400, "campus/branch is required (Boys or Girls)");
  }

  const studentPayload = {
    ...payload,
    fatherName: payload.fatherName || payload.guardianName || "",
    cnicBForm: payload.cnicBForm || "",
    address: payload.address || "",
    academicStream: payload.academicStream || "",
    streamDetail: payload.streamDetail || "",
    monthlyFee: Number(payload.monthlyFee || 0),
    admissionFee: Number(payload.admissionFee || 0),
    admissionFeePaid: Boolean(payload.admissionFeePaid),
    className,
    section,
    campus,
    academicSession,
    createdBy: actorId,
    updatedBy: actorId,
  };

  const { historyAdmissionNo, ...studentCreatePayload } = studentPayload;

  const student = await Student.create(studentCreatePayload);

  const admission = await Admission.create({
    studentId: student._id,
    admissionNo: String(historyAdmissionNo || "").trim(),
    status: "APPROVED",
    createdBy: actorId,
    updatedBy: actorId,
  });

  await createFeeRecordsForStudent(student, payload, actorId);

  return { student, admission };
};

export const listAdmissionsRepo = async ({ page, limit, search, className, section, from, to, gender, branch }) => {
  const skip = (page - 1) * limit;
  const studentFilter = { isDeleted: false };

  if (search) {
    const matchedAdmissionStudentIds = await Admission.find({
      admissionNo: { $regex: search, $options: "i" },
      isDeleted: false,
    })
      .select("studentId")
      .lean()
      .then((rows) => rows.map((row) => row.studentId).filter(Boolean));

    studentFilter.$or = [
      { firstName: { $regex: search, $options: "i" } },
      { lastName: { $regex: search, $options: "i" } },
      { fatherName: { $regex: search, $options: "i" } },
      { rollNumber: { $regex: search, $options: "i" } },
      { admissionNo: { $regex: search, $options: "i" } },
      ...(matchedAdmissionStudentIds.length ? [{ _id: { $in: matchedAdmissionStudentIds } }] : []),
    ];
  }

  if (className) {
    studentFilter.className = normalizeClassName(className);
  }

  if (section) {
    studentFilter.section = normalizeSection(section);
  }

  const campus = normalizeCampusStrict(branch);
  if (campus) {
    applyStudentCampusFilter(studentFilter, campus);
  } else {
    const normalizedGender = String(gender || "").trim().toUpperCase();
    if (["MALE", "FEMALE", "OTHER"].includes(normalizedGender)) {
      studentFilter.gender = normalizedGender;
    }
  }

  if (from || to) {
    studentFilter.admissionDate = {};
    if (from) studentFilter.admissionDate.$gte = new Date(from);
    if (to) studentFilter.admissionDate.$lte = new Date(to);
  }

  const students = await Student.find(studentFilter).sort({ createdAt: -1 }).skip(skip).limit(limit);
  const total = await Student.countDocuments(studentFilter);

  const studentIds = students.map((item) => item._id);
  const admissions = await Admission.find({ studentId: { $in: studentIds }, isDeleted: false }).lean();
  const admissionByStudentId = new Map(admissions.map((item) => [item.studentId.toString(), item]));

  return {
    items: students.map((student) => {
      const studentObj = student.toObject();
      const admission = admissionByStudentId.get(student._id.toString()) || null;
      const historyAdmissionNo = String(admission?.admissionNo || "").trim();
      return {
        ...studentObj,
        studentIdNo: studentObj.admissionNo,
        // Admissions page shows history admission number, not Student ID.
        admissionNo: historyAdmissionNo || studentObj.admissionNo || "-",
        admission,
      };
    }),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit) || 1,
  };
};
