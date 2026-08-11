import mongoose from "mongoose";
import { baseFields } from "./baseFields.js";

const teacherDutyDaySchema = new mongoose.Schema(
  {
    day: { type: String, required: true, trim: true },
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    teacherName: { type: String, default: "", trim: true },
    duties: {
      type: [
        {
          key: { type: String, required: true, trim: true },
          label: { type: String, required: true, trim: true },
          assigned: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
  },
  { _id: false }
);

const teacherDutyAssignmentSchema = new mongoose.Schema(
  {
    weekCommencing: { type: String, required: true, trim: true },
    rows: { type: [teacherDutyDaySchema], default: [] },
    notes: { type: String, default: "", trim: true },
    signatureTeacherName: { type: String, default: "", trim: true },
    signatureDate: { type: String, default: "", trim: true },
    ...baseFields,
  },
  { timestamps: true }
);

/** One active duty sheet per week; soft-deleted weeks do not block recreation. */
teacherDutyAssignmentSchema.index(
  { weekCommencing: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false },
    name: "uniq_active_duty_week",
  }
);

export const TeacherDutyAssignment = mongoose.model("TeacherDutyAssignment", teacherDutyAssignmentSchema);
