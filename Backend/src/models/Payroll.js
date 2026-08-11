import mongoose from "mongoose";
import { CAMPUS_OPTIONS, PAYROLL_STATUSES } from "../constants/assetCategories.js";
import { baseFields } from "./baseFields.js";

const payrollSchema = new mongoose.Schema(
  {
    staffId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    staffName: { type: String, required: true, trim: true },
    staffRole: { type: String, required: true, trim: true },
    month: { type: String, required: true, trim: true, index: true },
    year: { type: Number, required: true, index: true },
    basicSalary: { type: Number, required: true, min: 0 },
    paySalary: { type: Number, default: 0, min: 0 },
    allowances: { type: Number, default: 0, min: 0 },
    deductions: { type: Number, default: 0, min: 0 },
    bonus: { type: Number, default: 0, min: 0 },
    netSalary: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ["CASH", "BANK", "ONLINE", "CHEQUE"],
      default: "BANK",
    },
    /** Schema statuses only; PARTIAL is display-derived in payroll.service (PAYROLL_DISPLAY_STATUSES). */
    status: { type: String, enum: PAYROLL_STATUSES, default: "PENDING", index: true },
    paidAt: { type: Date, default: null },
    payslipNo: { type: String, default: "", trim: true, index: true },
    transactionRef: { type: String, default: "", trim: true },
    /** Controlled campus/branch (Boys|Girls); empty allowed for non-teacher / unassigned. */
    campus: { type: String, enum: [...CAMPUS_OPTIONS, ""], default: "", trim: true },
    department: { type: String, default: "", trim: true, index: true },
    designation: { type: String, default: "", trim: true },
    employeeCode: { type: String, default: "", trim: true, index: true },
    remarks: { type: String, default: "", trim: true },
    processedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    ...baseFields,
  },
  { timestamps: true }
);

/** Staff month lookups / installment grouping (covers staffId-only prefix). */
payrollSchema.index({ staffId: 1, month: 1, year: 1, isDeleted: 1 });
/** Status aggregates (PAID/PENDING) sorted by period. */
payrollSchema.index({ status: 1, isDeleted: 1, year: -1, month: 1 });
/** Campus period filters for payroll lists/reports. */
payrollSchema.index({ campus: 1, year: -1, month: 1, isDeleted: 1 });

export const Payroll = mongoose.model("Payroll", payrollSchema);
