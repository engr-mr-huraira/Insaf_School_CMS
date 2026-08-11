import mongoose from "mongoose";
import { FEE_REFUND_STATUSES } from "../constants/assetCategories.js";
import { baseFields } from "./baseFields.js";

const feeRefundSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true, index: true },
    paymentId: { type: mongoose.Schema.Types.ObjectId, ref: "FeePayment", default: null, index: true },
    refundNo: { type: String, required: true, unique: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true, trim: true },
    refundType: {
      type: String,
      enum: ["FEES", "FINE", "ADMISSION", "TRANSPORT", "OTHER"],
      default: "FEES",
    },
    refundMethod: {
      type: String,
      enum: ["CASH", "BANK", "ONLINE", "CHEQUE"],
      default: "CASH",
    },
    status: {
      type: String,
      enum: FEE_REFUND_STATUSES,
      default: "PENDING",
      index: true,
    },
    processedAt: { type: Date, default: null },
    remarks: { type: String, default: "", trim: true },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    ...baseFields,
  },
  { timestamps: true }
);

feeRefundSchema.index({ paymentId: 1, status: 1, isDeleted: 1 });
feeRefundSchema.index({ studentId: 1, status: 1, isDeleted: 1 });
feeRefundSchema.index({ status: 1, isDeleted: 1, createdAt: -1 });
feeRefundSchema.index({ status: 1, isDeleted: 1, processedAt: -1 });

export const FeeRefund = mongoose.model("FeeRefund", feeRefundSchema);
