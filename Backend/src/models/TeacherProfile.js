import mongoose from "mongoose";
import { CAMPUS_OPTIONS } from "../constants/assetCategories.js";
import { baseFields } from "./baseFields.js";

const teacherProfileSchema = new mongoose.Schema(
  {
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    cnic: { type: String, trim: true, default: "" },
    /** Digits-only CNIC key for uniqueness (XXXXX-XXXXXXX-X → 13 digits). */
    cnicNormalized: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "" },
    phoneNumber: { type: String, trim: true, default: "" },
    /** Controlled campus/branch dimension (Boys|Girls); empty allowed for unassigned. */
    branch: { type: String, enum: [...CAMPUS_OPTIONS, ""], trim: true, default: "" },
    designation: { type: String, trim: true, default: "" },
    qualification: { type: String, trim: true, default: "" },
    expertise: { type: String, trim: true, default: "" },
    salary: { type: Number, default: null },
    classInchargeClasses: { type: [String], default: [] },
    joiningDate: { type: Date, default: null },
    allowPasswordReset: { type: Boolean, default: true },
    loginPassword: { type: String, default: "", select: false },
    documents: {
      type: [
        {
          originalName: { type: String, trim: true, default: "" },
          fileName: { type: String, trim: true, default: "" },
          url: { type: String, trim: true, default: "" },
          mimeType: { type: String, trim: true, default: "" },
          size: { type: Number, default: 0 },
          uploadedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    signatureDataUrl: { type: String, default: "" },
    ...baseFields,
  },
  { timestamps: true }
);

/** Soft-deleted profiles must not block recreating an active profile for the same teacher. */
teacherProfileSchema.index(
  { teacherId: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false },
    name: "uniq_active_teacher_profile",
  }
);
teacherProfileSchema.index(
  { cnicNormalized: 1 },
  {
    unique: true,
    partialFilterExpression: { cnicNormalized: { $type: "string", $gt: "" }, isDeleted: false },
  }
);
teacherProfileSchema.index({ branch: 1, isDeleted: 1 });

export const TeacherProfile = mongoose.model("TeacherProfile", teacherProfileSchema);
