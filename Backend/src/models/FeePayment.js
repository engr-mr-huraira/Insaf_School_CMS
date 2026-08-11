import mongoose from "mongoose";
import { baseFields } from "./baseFields.js";

const feePaymentSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    receiptNo: { type: String, required: true, unique: true },
    feeType: {
      type: String,
      enum: ["TUITION", "TRANSPORT", "EXAM", "ADMISSION", "LAB", "LIBRARY", "SPORTS", "ANNUAL", "FINE", "OTHER"],
      default: "TUITION",
      index: true,
    },
    amount: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    fineAmount: { type: Number, default: 0, min: 0 },
    netAmount: { type: Number, required: true, min: 0 },
    assignmentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "FeeAssignment" }],
    fineIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Fine" }],
    paymentMethod: {
      type: String,
      enum: ["CASH", "BANK", "ONLINE", "CHEQUE"],
      default: "CASH",
    },
    chequeNo: { type: String, default: "", trim: true },
    transactionRef: { type: String, default: "", trim: true },
    month: { type: String, default: "", trim: true, index: true },
    academicYear: { type: String, default: "", trim: true },
    /** Controlled academic session id (additive; academicYear preserved for consumers). */
    academicSession: { type: String, default: "", trim: true, index: true },
    remarks: { type: String, default: "", trim: true },
    paidAt: { type: Date, default: Date.now },
    receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    ...baseFields,
  },
  { timestamps: true }
);

/** Student payment history / portfolio (covers studentId-only prefix lookups). */
feePaymentSchema.index({ studentId: 1, paidAt: -1, isDeleted: 1 });
/** Collection reports & payment lists filtered by soft-delete + paidAt range. */
feePaymentSchema.index({ isDeleted: 1, paidAt: -1 });
feePaymentSchema.index({ assignmentIds: 1, isDeleted: 1 });
feePaymentSchema.index({ fineIds: 1, isDeleted: 1 });
feePaymentSchema.index({ studentId: 1, feeType: 1, isDeleted: 1 });

export const FeePayment = mongoose.model("FeePayment", feePaymentSchema);
