import { FeePayment } from "../../models/FeePayment.js";
import { FeeAssignment } from "../../models/FeeAssignment.js";
import { FeeRefund } from "../../models/FeeRefund.js";
import { Fine } from "../../models/Fine.js";
import { Student } from "../../models/Student.js";
import { User } from "../../models/User.js";
import { ApiError } from "../../utils/apiError.js";
import { normalizeAcademicSession, resolveAcademicSessionId } from "../../constants/assetCategories.js";

const genReceipt = () => `RCP-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

const parsePage = (query) => {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.min(Math.max(Number(query.limit || 10), 1), 100);
  return { page, limit, search: (query.search || "").trim(), skip: (page - 1) * limit };
};

const paginate = (items, total, page, limit) => ({
  items,
  total,
  page,
  limit,
  totalPages: Math.ceil(total / limit) || 1,
});

const studentIdsForClass = async (className, section) => {
  if (!className) return null;
  const filter = { isDeleted: false, className: className.trim() };
  if (section) filter.section = section.trim();
  const students = await Student.find(filter).select("_id").lean();
  return students.map((s) => s._id);
};

const syncAssignmentStatus = (assignment) => {
  const amount = Number(assignment.amount || 0);
  let paid = Number(assignment.paidAmount || 0);
  if (paid < 0) paid = 0;
  if (paid > amount) paid = amount;
  assignment.paidAmount = paid;

  if (paid >= amount && amount > 0) {
    assignment.status = "PAID";
  } else if (paid > 0) {
    assignment.status = "PARTIAL";
  } else {
    assignment.status = "PENDING";
  }
};

/** Recompute assignment paidAmount/status from remaining active payments (full-settle model). */
const recomputeAssignmentLedger = async (assignmentId, excludePaymentId, actorId) => {
  const assignment = await FeeAssignment.findById(assignmentId);
  if (!assignment || assignment.isDeleted) return;

  const stillCovered = await FeePayment.exists({
    _id: { $ne: excludePaymentId },
    isDeleted: false,
    assignmentIds: assignmentId,
  });

  assignment.paidAmount = stillCovered ? assignment.amount : 0;
  syncAssignmentStatus(assignment);
  assignment.updatedBy = actorId;
  await assignment.save();
};

/** Revert fine to PENDING only when no other active payment still covers it (never touch WAIVED). */
const recomputeFineLedger = async (fineId, excludePaymentId, actorId) => {
  const fine = await Fine.findById(fineId);
  if (!fine || fine.isDeleted) return;
  if (fine.status === "WAIVED") return;

  const stillCovered = await FeePayment.exists({
    _id: { $ne: excludePaymentId },
    isDeleted: false,
    fineIds: fineId,
  });

  if (stillCovered) {
    if (fine.status !== "PAID") {
      fine.status = "PAID";
      fine.updatedBy = actorId;
      await fine.save();
    }
    return;
  }

  fine.status = "PENDING";
  fine.paidAt = null;
  fine.paymentMethod = "NONE";
  fine.updatedBy = actorId;
  await fine.save();
};

/**
 * Resolve assignment ids for void/repair when historical payments lack assignmentIds
 * (e.g. older admission receipts). Only auto-matches a unique uncovered candidate.
 */
const resolveVoidAssignmentIds = async (payment) => {
  const linked = [...new Set((payment.assignmentIds || []).map((id) => String(id)))];
  if (linked.length) return linked;

  const candidates = await FeeAssignment.find({
    studentId: payment.studentId,
    isDeleted: false,
    feeType: payment.feeType,
    amount: payment.amount,
    paidAmount: { $gt: 0 },
    status: { $in: ["PAID", "PARTIAL"] },
  })
    .select("_id")
    .lean();

  const uncovered = [];
  for (const candidate of candidates) {
    const covered = await FeePayment.exists({
      _id: { $ne: payment._id },
      isDeleted: false,
      assignmentIds: candidate._id,
    });
    if (!covered) uncovered.push(String(candidate._id));
  }

  return uncovered.length === 1 ? uncovered : [];
};

/** Same unique-match heuristic for historical fine payments missing fineIds. */
const resolveVoidFineIds = async (payment) => {
  const linked = [...new Set((payment.fineIds || []).map((id) => String(id)))];
  if (linked.length) return linked;
  if (payment.feeType !== "FINE") return [];

  const candidates = await Fine.find({
    studentId: payment.studentId,
    isDeleted: false,
    amount: payment.amount,
    status: "PAID",
  })
    .select("_id")
    .lean();

  const uncovered = [];
  for (const candidate of candidates) {
    const covered = await FeePayment.exists({
      _id: { $ne: payment._id },
      isDeleted: false,
      fineIds: candidate._id,
    });
    if (!covered) uncovered.push(String(candidate._id));
  }

  return uncovered.length === 1 ? uncovered : [];
};

// --- Assignments ---

export const listAssignments = async (query) => {
  const { page, limit, search, skip } = parsePage(query);
  const filter = { isDeleted: false };
  if (query.status) filter.status = query.status;
  if (query.studentId) filter.studentId = query.studentId;

  const classStudentIds = await studentIdsForClass(query.className, query.section);
  if (classStudentIds) {
    if (!classStudentIds.length) return paginate([], 0, page, limit);
    filter.studentId = { $in: classStudentIds };
  }

  if (search) {
    const students = await Student.find({
      isDeleted: false,
      $or: [
        { firstName: { $regex: search, $options: "i" } },
        { lastName: { $regex: search, $options: "i" } },
        { rollNumber: { $regex: search, $options: "i" } },
      ],
    }).select("_id");
    const studentIds = students.map((s) => s._id);
    if (filter.studentId?.$in) {
      const allowed = new Set(filter.studentId.$in.map(String));
      filter.studentId = { $in: studentIds.filter((id) => allowed.has(String(id))) };
    } else {
      filter.studentId = { $in: studentIds };
    }
  }

  if (query.pendingOnly === "true") {
    filter.status = { $in: ["PENDING", "PARTIAL"] };
  }

  const [items, total] = await Promise.all([
    FeeAssignment.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("studentId", "firstName lastName rollNumber className section admissionNo")
      .lean(),
    FeeAssignment.countDocuments(filter),
  ]);

  return paginate(items, total, page, limit);
};

export const createAssignment = async (payload, actorId) => {
  const { studentId, feeType, title, amount, dueDate, month, academicYear, academicSession } = payload;
  if (!studentId || !title || amount === undefined) {
    throw new ApiError(400, "studentId, title and amount are required");
  }
  if (!(Number(amount) >= 0)) {
    throw new ApiError(400, "Assignment amount cannot be negative");
  }

  const student = await Student.findOne({ _id: studentId, isDeleted: false });
  if (!student) throw new ApiError(404, "Student not found");

  const year = academicYear?.trim() || "";
  return FeeAssignment.create({
    studentId,
    feeType: feeType || "TUITION",
    title: title.trim(),
    amount: Number(amount),
    dueDate: dueDate ? new Date(dueDate) : null,
    month: month?.trim() || "",
    academicYear: year,
    academicSession: normalizeAcademicSession(academicSession || year || student.academicSession || ""),
    createdBy: actorId,
    updatedBy: actorId,
  });
};

export const updateAssignment = async (id, payload, actorId) => {
  const item = await FeeAssignment.findById(id);
  if (!item || item.isDeleted) throw new ApiError(404, "Fee assignment not found");

  ["title", "feeType", "month", "academicYear"].forEach((k) => {
    if (payload[k] !== undefined) item[k] = payload[k];
  });
  if (payload.academicSession !== undefined || payload.academicYear !== undefined) {
    item.academicSession = normalizeAcademicSession(
      payload.academicSession || payload.academicYear || item.academicSession || item.academicYear
    );
  }
  if (payload.amount !== undefined) {
    const nextAmount = Number(payload.amount);
    if (Number.isNaN(nextAmount) || nextAmount < 0) {
      throw new ApiError(400, "Assignment amount cannot be negative");
    }
    if (nextAmount !== Number(item.amount)) {
      const linkedPayment = await FeePayment.exists({
        assignmentIds: item._id,
        isDeleted: false,
      });
      if (linkedPayment) {
        throw new ApiError(400, "Cannot change amount on an assignment linked to an active payment");
      }
    }
    item.amount = nextAmount;
  }
  if (payload.dueDate !== undefined) item.dueDate = payload.dueDate ? new Date(payload.dueDate) : null;
  item.updatedBy = actorId;
  syncAssignmentStatus(item);
  await item.save();
  return item;
};

export const deleteAssignment = async (id, actorId) => {
  const item = await FeeAssignment.findById(id);
  if (!item || item.isDeleted) throw new ApiError(404, "Fee assignment not found");

  const linkedPayment = await FeePayment.exists({
    assignmentIds: item._id,
    isDeleted: false,
  });
  if (linkedPayment || Number(item.paidAmount || 0) > 0) {
    throw new ApiError(400, "Cannot delete fee assignment linked to an active payment; void the payment first");
  }

  item.isDeleted = true;
  item.updatedBy = actorId;
  await item.save();
  return { id };
};

// --- Payments ---

export const listPayments = async (query) => {
  const { page, limit, search, skip } = parsePage(query);
  const filter = { isDeleted: false };

  const classStudentIds = await studentIdsForClass(query.className, query.section);
  if (classStudentIds) {
    if (!classStudentIds.length) return paginate([], 0, page, limit);
    filter.studentId = { $in: classStudentIds };
  }

  if (query.from || query.to) {
    filter.paidAt = {};
    if (query.from) filter.paidAt.$gte = new Date(query.from);
    if (query.to) filter.paidAt.$lte = new Date(query.to);
  }
  if (query.feeType) filter.feeType = query.feeType;
  if (search) {
    filter.$or = [
      { receiptNo: { $regex: search, $options: "i" } },
      { month: { $regex: search, $options: "i" } },
    ];
  }

  const [items, total] = await Promise.all([
    FeePayment.find(filter)
      .sort({ paidAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("studentId", "firstName lastName rollNumber className section admissionNo fatherName guardianPhone")
      .populate("receivedBy", "fullName")
      .lean(),
    FeePayment.countDocuments(filter),
  ]);

  return paginate(items, total, page, limit);
};

export const receivePayment = async (payload, actorId) => {
  const {
    studentId,
    assignmentId,
    assignmentIds,
    fineId,
    fineIds,
    feeType,
    amount,
    discount,
    fineAmount,
    paymentMethod,
    chequeNo,
    transactionRef,
    month,
    academicYear,
    remarks,
    paidAt,
  } = payload;

  const selectedAssignmentIds = [
    ...(Array.isArray(assignmentIds) ? assignmentIds : []),
    ...(assignmentId ? [assignmentId] : []),
  ]
    .filter(Boolean)
    .map(String);

  const selectedFineIds = [
    ...(Array.isArray(fineIds) ? fineIds : []),
    ...(fineId ? [fineId] : []),
  ]
    .filter(Boolean)
    .map(String);

  if (!studentId || (amount === undefined && !selectedAssignmentIds.length && !selectedFineIds.length)) {
    throw new ApiError(400, "studentId and amount are required");
  }

  const student = await Student.findOne({ _id: studentId, isDeleted: false });
  if (!student) throw new ApiError(404, "Student not found");

  let resolvedAmount = amount === undefined ? 0 : Number(amount);
  let resolvedDiscount = Number(discount || 0);
  let resolvedFineAmount = Number(fineAmount || 0);
  let resolvedFeeType = feeType || "TUITION";
  let resolvedMonth = month?.trim() || "";
  let resolvedAcademicYear = academicYear?.trim() || "";
  let resolvedAcademicSession = "";
  let resolvedRemarks = remarks?.trim() || "";
  let resolvedAssignmentIds = [];
  let resolvedFineIds = [];

  if (selectedAssignmentIds.length) {
    const assignments = await FeeAssignment.find({
      _id: { $in: selectedAssignmentIds },
      studentId,
      isDeleted: false,
    });

    const foundIds = new Set(assignments.map((item) => String(item._id)));
    const missingIds = selectedAssignmentIds.filter((id) => !foundIds.has(String(id)));
    if (missingIds.length) {
      throw new ApiError(400, "One or more selected fees are invalid");
    }

    const alreadySettled = assignments.filter(
      (item) => item.status === "PAID" || Number(item.paidAmount || 0) >= Number(item.amount || 0)
    );
    if (alreadySettled.length) {
      throw new ApiError(400, "One or more selected fees are already paid");
    }

    resolvedAssignmentIds = assignments.map((item) => item._id);
    resolvedAmount = assignments.reduce((sum, item) => sum + Math.max(item.amount - item.paidAmount, 0), 0);
    resolvedDiscount = 0;
    resolvedFineAmount = 0;
    resolvedFeeType = assignments.length === 1 ? assignments[0].feeType : "OTHER";
    resolvedMonth = assignments.length === 1 ? assignments[0].month || "" : "";
    resolvedAcademicYear = assignments.length === 1 ? assignments[0].academicYear || "" : "";
    resolvedAcademicSession =
      assignments.length === 1
        ? assignments[0].academicSession || resolveAcademicSessionId(assignments[0].academicYear || "")
        : "";
    resolvedRemarks = resolvedRemarks || `Settled ${assignments.length} pending fee${assignments.length > 1 ? "s" : ""}`;
  }

  if (selectedFineIds.length) {
    const fines = await Fine.find({
      _id: { $in: selectedFineIds },
      studentId,
      isDeleted: false,
    }).lean();

    const foundIds = new Set(fines.map((item) => String(item._id)));
    const missingIds = selectedFineIds.filter((id) => !foundIds.has(String(id)));
    if (missingIds.length) {
      throw new ApiError(400, "One or more selected fines are invalid");
    }

    const nonPendingFines = fines.filter((item) => item.status !== "PENDING");
    if (nonPendingFines.length) {
      throw new ApiError(400, "One or more selected fines are already paid or waived");
    }

    resolvedFineIds = fines.map((item) => item._id);
    const fineTotal = fines.reduce((sum, item) => sum + Math.max(Number(item.amount || 0), 0), 0);
    if (!selectedAssignmentIds.length) {
      resolvedAmount = fineTotal;
      resolvedFineAmount = 0;
      resolvedFeeType = "FINE";
      resolvedRemarks = resolvedRemarks || `Settled ${fines.length} pending fine${fines.length > 1 ? "s" : ""}`;
    } else if (resolvedFeeType === "TUITION") {
      resolvedFineAmount += fineTotal;
      resolvedFeeType = "OTHER";
    } else {
      resolvedFineAmount += fineTotal;
    }
  }

  if (
    Number.isNaN(resolvedAmount) ||
    Number.isNaN(resolvedDiscount) ||
    Number.isNaN(resolvedFineAmount) ||
    resolvedAmount < 0 ||
    resolvedDiscount < 0 ||
    resolvedFineAmount < 0
  ) {
    throw new ApiError(400, "Payment amounts cannot be negative");
  }
  if (resolvedDiscount > resolvedAmount) {
    throw new ApiError(400, "Discount cannot exceed payment amount");
  }

  const netAmount = Math.max(resolvedAmount - resolvedDiscount + resolvedFineAmount, 0);
  if (netAmount <= 0 && !resolvedAssignmentIds.length && !resolvedFineIds.length) {
    throw new ApiError(400, "Payment net amount must be greater than zero");
  }

  const payment = await FeePayment.create({
    studentId,
    receiptNo: genReceipt(),
    feeType: resolvedFeeType,
    amount: resolvedAmount,
    discount: resolvedDiscount,
    fineAmount: resolvedFineAmount,
    netAmount,
    paymentMethod: paymentMethod || "CASH",
    chequeNo: chequeNo?.trim() || "",
    transactionRef: transactionRef?.trim() || "",
    month: resolvedMonth,
    academicYear: resolvedAcademicYear,
    academicSession:
      resolvedAcademicSession ||
      resolveAcademicSessionId(resolvedAcademicYear || student.academicSession || ""),
    remarks: resolvedRemarks,
    paidAt: paidAt ? new Date(paidAt) : new Date(),
    receivedBy: actorId,
    assignmentIds: resolvedAssignmentIds,
    fineIds: resolvedFineIds,
    createdBy: actorId,
    updatedBy: actorId,
  });

  if (resolvedAssignmentIds.length) {
    await Promise.all(
      resolvedAssignmentIds.map(async (id) => {
        const assignment = await FeeAssignment.findById(id);
        if (assignment && !assignment.isDeleted) {
          assignment.paidAmount = assignment.amount;
          syncAssignmentStatus(assignment);
          assignment.updatedBy = actorId;
          await assignment.save();
        }
      })
    );
  }

  if (resolvedFineIds.length) {
    await Fine.updateMany(
      { _id: { $in: resolvedFineIds }, isDeleted: false },
      {
        $set: {
          status: "PAID",
          paidAt: payment.paidAt,
          paymentMethod: payment.paymentMethod,
          updatedBy: actorId,
        },
      }
    );
  }

  const slip = await getPaymentSlip(payment._id);
  return { payment, slip };
};

export const getPaymentSlip = async (id) => {
  const payment = await FeePayment.findById(id)
    .populate("studentId", "firstName lastName rollNumber className section admissionNo fatherName guardianPhone")
    .populate("receivedBy", "fullName")
    .lean();

  if (!payment || payment.isDeleted) throw new ApiError(404, "Payment not found");

  return {
    schoolName: "Insaaf Grammer High School",
    receiptNo: payment.receiptNo,
    paidAt: payment.paidAt,
    student: payment.studentId,
    feeType: payment.feeType,
    amount: payment.amount,
    discount: payment.discount,
    fineAmount: payment.fineAmount,
    netAmount: payment.netAmount,
    paymentMethod: payment.paymentMethod,
    chequeNo: payment.chequeNo,
    transactionRef: payment.transactionRef,
    month: payment.month,
    academicYear: payment.academicYear,
    remarks: payment.remarks,
    receivedBy: payment.receivedBy?.fullName || "",
  };
};

export const deletePayment = async (id, actorId) => {
  const item = await FeePayment.findById(id);
  if (!item || item.isDeleted) throw new ApiError(404, "Payment not found");

  const linkedRefund = await FeeRefund.exists({
    paymentId: item._id,
    isDeleted: false,
    status: { $nin: ["REJECTED"] },
  });
  if (linkedRefund) {
    throw new ApiError(400, "Cannot void payment with active refunds");
  }

  const assignmentIds = await resolveVoidAssignmentIds(item);
  const fineIds = await resolveVoidFineIds(item);

  // Persist backfilled links on the voided row for auditability.
  if (assignmentIds.length && !(item.assignmentIds || []).length) {
    item.assignmentIds = assignmentIds;
  }
  if (fineIds.length && !(item.fineIds || []).length) {
    item.fineIds = fineIds;
  }

  item.isDeleted = true;
  item.updatedBy = actorId;
  await item.save();

  await Promise.all([
    ...assignmentIds.map((aid) => recomputeAssignmentLedger(aid, item._id, actorId)),
    ...fineIds.map((fid) => recomputeFineLedger(fid, item._id, actorId)),
  ]);

  return { id };
};

/**
 * Repair historical payment↔ledger mismatches (unlinked admissions, voided payments, orphan PAID rows).
 * Safe/idempotent: only backfills unique matches; clears paid state when no active covering payment remains.
 */
export const repairPaymentLedgers = async (actorId = "system-payment-repair") => {
  let backfilledAssignments = 0;
  let backfilledFines = 0;
  let resetAssignments = 0;
  let resetFines = 0;

  const paidAssignments = await FeeAssignment.find({
    isDeleted: false,
    $or: [{ status: "PAID" }, { paidAmount: { $gt: 0 } }],
  }).select("_id studentId feeType amount paidAmount status");

  for (const assignment of paidAssignments) {
    const covered = await FeePayment.exists({
      isDeleted: false,
      assignmentIds: assignment._id,
    });
    if (covered) continue;

    const unlinked = await FeePayment.find({
      studentId: assignment.studentId,
      isDeleted: false,
      feeType: assignment.feeType,
      amount: assignment.amount,
      $or: [{ assignmentIds: { $exists: false } }, { assignmentIds: { $size: 0 } }],
    })
      .select("_id")
      .limit(2)
      .lean();

    if (unlinked.length === 1) {
      await FeePayment.updateOne(
        { _id: unlinked[0]._id },
        { $addToSet: { assignmentIds: assignment._id }, $set: { updatedBy: actorId } }
      );
      backfilledAssignments += 1;
      continue;
    }
    // Ambiguous multi-match: leave untouched to avoid incorrect ledger edits.
    if (unlinked.length > 1) continue;

    assignment.paidAmount = 0;
    syncAssignmentStatus(assignment);
    assignment.updatedBy = actorId;
    await assignment.save();
    resetAssignments += 1;
  }

  const paidFines = await Fine.find({
    isDeleted: false,
    status: "PAID",
  }).select("_id studentId amount status paidAt paymentMethod");

  for (const fine of paidFines) {
    const covered = await FeePayment.exists({
      isDeleted: false,
      fineIds: fine._id,
    });
    if (covered) continue;

    const unlinked = await FeePayment.find({
      studentId: fine.studentId,
      isDeleted: false,
      feeType: "FINE",
      amount: fine.amount,
      $or: [{ fineIds: { $exists: false } }, { fineIds: { $size: 0 } }],
    })
      .select("_id")
      .limit(2)
      .lean();

    if (unlinked.length === 1) {
      await FeePayment.updateOne(
        { _id: unlinked[0]._id },
        { $addToSet: { fineIds: fine._id }, $set: { updatedBy: actorId } }
      );
      backfilledFines += 1;
      continue;
    }
    if (unlinked.length > 1) continue;

    fine.status = "PENDING";
    fine.paidAt = null;
    fine.paymentMethod = "NONE";
    fine.updatedBy = actorId;
    await fine.save();
    resetFines += 1;
  }

  return { backfilledAssignments, backfilledFines, resetAssignments, resetFines };
};

export const getPendingFeesSummary = async (query = {}) => {
  const filter = {
    isDeleted: false,
    status: { $in: ["PENDING", "PARTIAL"] },
  };

  const classStudentIds = await studentIdsForClass(query.className, query.section);
  if (classStudentIds) {
    if (!classStudentIds.length) return [];
    filter.studentId = { $in: classStudentIds };
  }

  const assignments = await FeeAssignment.find(filter)
    .populate("studentId", "firstName lastName className section admissionNo rollNumber")
    .lean();

  const creatorIds = [...new Set(assignments.map((item) => item.createdBy).filter(Boolean))];
  const creators = creatorIds.length
    ? await User.find({ _id: { $in: creatorIds } }).select("fullName").lean()
    : [];
  const creatorNameById = new Map(creators.map((user) => [String(user._id), user.fullName || ""]));

  return assignments.map((a) => ({
    id: a._id,
    studentId: a.studentId?._id,
    teacherName: creatorNameById.get(String(a.createdBy)) || a.createdBy || "",
    studentName: a.studentId ? `${a.studentId.firstName} ${a.studentId.lastName}` : "",
    className: a.studentId?.className || "",
    section: a.studentId?.section || "A",
    admissionNo: a.studentId?.admissionNo || "",
    rollNumber: a.studentId?.rollNumber || "",
    title: a.title,
    feeType: a.feeType,
    pendingAmount: a.amount - a.paidAmount,
    status: a.status,
    dueDate: a.dueDate,
  }));
};
