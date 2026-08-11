import mongoose from "mongoose";
import {
  CAMPUS_OPTIONS,
  DEFAULT_CAMPUS,
  DEFAULT_SECTION,
} from "../constants/assetCategories.js";
import { baseFields } from "./baseFields.js";

const teacherClassSchema = new mongoose.Schema(
  {
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    className: { type: String, required: true, trim: true, index: true },
    branch: { type: String, enum: CAMPUS_OPTIONS, default: DEFAULT_CAMPUS, trim: true, index: true },
    section: { type: String, default: DEFAULT_SECTION, trim: true, index: true },
    /** Controlled academic session id (additive). */
    academicSession: { type: String, default: "", trim: true, index: true },
    subject: { type: String, required: true, trim: true },
    roomNo: { type: String, default: "", trim: true },
    schedule: { type: String, default: "", trim: true },
    ...baseFields,
  },
  { timestamps: true }
);

/** Prevent duplicate active assignments for the same teacher/class/section/subject. */
teacherClassSchema.index(
  { teacherId: 1, className: 1, section: 1, subject: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false },
    name: "uniq_active_teacher_class_subject",
  }
);
teacherClassSchema.index({ branch: 1, className: 1, section: 1, isDeleted: 1 });
teacherClassSchema.index({ academicSession: 1, branch: 1, isDeleted: 1 });

export const TeacherClass = mongoose.model("TeacherClass", teacherClassSchema);
