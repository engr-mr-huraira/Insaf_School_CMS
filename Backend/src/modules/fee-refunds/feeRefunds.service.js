import { FeeRefund } from "../../models/FeeRefund.js";
import { FeePayment } from "../../models/FeePayment.js";
import { Student } from "../../models/Student.js";
import { ApiError } from "../../utils/apiError.js";
import {
  FEE_REFUND_STATUSES,
  isAllowedFeeRefundTransition,
} from "../../constants/assetCategories.js";

const REFUND_TYPES = ["FEES", "FINE", "ADMISSION", "TRANSPORT", "OTHER"];
const REFUND_METHODS = ["CASH", "BANK", "ONLINE", "CHEQUE"];

const genRefundNo = () => `REF-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

const parsePage = (query) => {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.min(Math.max(Number(query.limit || 10), 1), 100);
  return { page, limit, search: (query.search || "").trim(), skip: (page - 1) * limit };
};

/** Sum non-rejected refund amounts for a payment (excludes soft-deleted and optional refund id). */
const getActiveRefundedTotal = async (paymentId, excludeRefundId = null) => {
  const match = {
    paymentId,
    isDeleted: false,
    status: { $nin: ["REJECTED"] },
  };
  if (excludeRefundId) match._id = { $ne: excludeRefundId };

  const existing = await FeeRefund.aggregate([
    { $match: match },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);
  return Number(existing[0]?.total || 0);
};

const assertRefundableAgainstPayment = async (payment, refundAmount, excludeRefundId = null) => {
  if (!payment || payment.isDeleted) {
    throw new ApiError(404, "Payment not found");
  }
  const alreadyRefunded = await getActiveRefundedTotal(payment._id, excludeRefundId);
  const remaining = Math.max(Number(payment.netAmount || 0) - alreadyRefunded, 0);
  if (Number(refundAmount) > remaining) {
    throw new ApiError(400, "Refund amount cannot exceed remaining refundable payment amount");
  }
  return remaining;
};

export const listRefunds = async (query) => {
  const { page, limit, search, skip } = parsePage(query);
  const filter = { isDeleted: false };
  if (query.status) {
    const status = String(query.status).trim().toUpperCase();
    if (!FEE_REFUND_STATUSES.includes(status)) {
      return { items: [], total: 0, page, limit, totalPages: 1 };
    }
    filter.status = status;
  }

  if (search) {
    filter.$or = [
      { refundNo: { $regex: search, $options: "i" } },
      { reason: { $regex: search, $options: "i" } },
    ];
  }

  const [items, total] = await Promise.all([
    FeeRefund.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("studentId", "firstName lastName rollNumber className admissionNo")
      .populate("paymentId", "receiptNo netAmount")
      .populate("requestedBy", "fullName")
      .lean(),
    FeeRefund.countDocuments(filter),
  ]);

  return { items, total, page, limit, totalPages: Math.ceil(total / limit) || 1 };
};

export const createRefund = async (payload, actorId) => {
  const { studentId, paymentId, amount, reason, refundMethod, refundType, remarks } = payload;
  if (!studentId || !amount || !reason) {
    throw new ApiError(400, "studentId, amount and reason are required");
  }

  const refundAmount = Number(amount);
  if (!Number.isFinite(refundAmount) || !(refundAmount > 0)) {
    throw new ApiError(400, "Refund amount must be greater than zero");
  }

  const resolvedType = String(refundType || "FEES").trim().toUpperCase();
  const resolvedMethod = String(refundMethod || "CASH").trim().toUpperCase();
  if (!REFUND_TYPES.includes(resolvedType)) {
    throw new ApiError(400, "Invalid refund type");
  }
  if (!REFUND_METHODS.includes(resolvedMethod)) {
    throw new ApiError(400, "Invalid refund method");
  }

  const student = await Student.findOne({ _id: studentId, isDeleted: false });
  if (!student) throw new ApiError(404, "Student not found");

  const resolvedPaymentId = paymentId || null;
  if (resolvedPaymentId) {
    const payment = await FeePayment.findOne({ _id: resolvedPaymentId, isDeleted: false });
    if (!payment) throw new ApiError(404, "Payment not found");
    if (String(payment.studentId) !== String(studentId)) {
      throw new ApiError(400, "Refund student does not match payment student");
    }
    await assertRefundableAgainstPayment(payment, refundAmount);
  }

  return FeeRefund.create({
    studentId,
    paymentId: resolvedPaymentId,
    refundNo: genRefundNo(),
    amount: refundAmount,
    reason: String(reason).trim(),
    refundType: resolvedType,
    refundMethod: resolvedMethod,
    remarks: remarks?.trim() || "",
    requestedBy: actorId,
    createdBy: actorId,
    updatedBy: actorId,
  });
};

export const updateRefundStatus = async (id, payload, actorId) => {
  const item = await FeeRefund.findById(id);
  if (!item || item.isDeleted) throw new ApiError(404, "Refund not found");

  const { status, remarks } = payload;
  const nextStatus = String(status || "").trim().toUpperCase();
  if (!FEE_REFUND_STATUSES.includes(nextStatus)) {
    throw new ApiError(400, "Invalid status");
  }

  const previousStatus = item.status;
  if (!isAllowedFeeRefundTransition(previousStatus, nextStatus)) {
    throw new ApiError(
      400,
      previousStatus === "PROCESSED"
        ? "Processed refunds are immutable"
        : `Invalid refund status transition from ${previousStatus} to ${nextStatus}`
    );
  }

  // Re-validate refundable balance before processing. Do not mutate FeePayment / FeeAssignment / Fine.
  if (nextStatus === "PROCESSED" && previousStatus !== "PROCESSED" && item.paymentId) {
    const payment = await FeePayment.findOne({ _id: item.paymentId, isDeleted: false });
    if (!payment) {
      throw new ApiError(400, "Cannot process refund for a missing or voided payment");
    }
    if (String(payment.studentId) !== String(item.studentId)) {
      throw new ApiError(400, "Refund student does not match payment student");
    }
    await assertRefundableAgainstPayment(payment, item.amount, item._id);
  }

  item.status = nextStatus;
  if (remarks !== undefined) item.remarks = remarks;
  if (nextStatus === "PROCESSED") {
    item.processedAt = item.processedAt || new Date();
  }
  item.updatedBy = actorId;
  await item.save();
  return item;
};

export const deleteRefund = async (id, actorId) => {
  const item = await FeeRefund.findById(id);
  if (!item || item.isDeleted) throw new ApiError(404, "Refund not found");
  if (item.status === "PROCESSED") {
    throw new ApiError(400, "Cannot delete a processed refund");
  }
  item.isDeleted = true;
  item.updatedBy = actorId;
  await item.save();
  return { id };
};

/**
 * Historical refund integrity repair (idempotent).
 * Does not modify FeePayment / FeeAssignment / Fine balances.
 */
export const repairRefundData = async (actorId = "system-refund-repair") => {
  let fixedProcessedAt = 0;
  let clearedProcessedAt = 0;

  const processedMissingDate = await FeeRefund.find({
    isDeleted: false,
    status: "PROCESSED",
    $or: [{ processedAt: null }, { processedAt: { $exists: false } }],
  }).select("_id createdAt updatedAt");

  for (const row of processedMissingDate) {
    row.processedAt = row.updatedAt || row.createdAt || new Date();
    row.updatedBy = actorId;
    await row.save();
    fixedProcessedAt += 1;
  }

  const nonProcessedWithDate = await FeeRefund.find({
    isDeleted: false,
    status: { $ne: "PROCESSED" },
    processedAt: { $ne: null },
  }).select("_id");

  for (const row of nonProcessedWithDate) {
    row.processedAt = null;
    row.updatedBy = actorId;
    await row.save();
    clearedProcessedAt += 1;
  }

  return { fixedProcessedAt, clearedProcessedAt };
};
