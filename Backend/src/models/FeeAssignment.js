import mongoose from "mongoose";
import { FEE_ASSIGNMENT_STATUSES } from "../constants/assetCategories.js";
import { baseFields } from "./baseFields.js";

const feeAssignmentSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    feeType: {
      type: String,
      enum: ["TUITION", "TRANSPORT", "EXAM", "ADMISSION", "LAB", "LIBRARY", "SPORTS", "ANNUAL", "OTHER"],
      default: "TUITION",
    },
    title: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    paidAmount: { type: Number, default: 0, min: 0 },
    dueDate: { type: Date, default: null },
    month: { type: String, default: "", trim: true },
    academicYear: { type: String, default: "", trim: true },
    /** Controlled academic session id (additive; academicYear preserved for consumers). */
    academicSession: { type: String, default: "", trim: true, index: true },
    status: { type: String, enum: FEE_ASSIGNMENT_STATUSES, default: "PENDING" },
    ...baseFields,
  },
  { timestamps: true }
);

/** Pending/portfolio fee lookups (covers studentId-only prefix). */
feeAssignmentSchema.index({ studentId: 1, status: 1, isDeleted: 1 });
feeAssignmentSchema.index({ studentId: 1, isDeleted: 1, dueDate: 1 });

export const FeeAssignment = mongoose.model("FeeAssignment", feeAssignmentSchema);
