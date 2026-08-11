import mongoose from "mongoose";
import { ATTENDANCE_STATUSES, DEFAULT_SECTION } from "../constants/assetCategories.js";
import { baseFields } from "./baseFields.js";

const attendanceSchema = new mongoose.Schema(
  {
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },
    className: { type: String, required: true, trim: true },
    section: { type: String, default: DEFAULT_SECTION, trim: true },
    date: { type: Date, required: true },
    status: {
      type: String,
      enum: ATTENDANCE_STATUSES,
      default: "PRESENT",
    },
    remarks: { type: String, default: "", trim: true },
    ...baseFields,
  },
  { timestamps: true }
);

/**
 * One active attendance document per student per calendar day.
 * Soft-deleted rows are excluded so they cannot block remakes.
 */
attendanceSchema.index(
  { studentId: 1, date: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false },
    name: "uniq_active_student_date",
  }
);

/** Class/section/day lookups used by teacher summary and reports. */
attendanceSchema.index({ className: 1, section: 1, date: 1, isDeleted: 1 });

/** Teacher-owned attendance lists. */
attendanceSchema.index({ teacherId: 1, date: 1, isDeleted: 1 });

/** Dashboard / day-status aggregations. */
attendanceSchema.index({ date: 1, status: 1, isDeleted: 1 });

export const Attendance = mongoose.model("Attendance", attendanceSchema);
