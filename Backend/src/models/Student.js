import mongoose from "mongoose";
import {
  CAMPUS_OPTIONS,
  DEFAULT_SECTION,
  STUDENT_ENROLLMENT_STATUSES,
  STUDENT_STATUSES,
} from "../constants/assetCategories.js";
import { baseFields } from "./baseFields.js";

const studentSchema = new mongoose.Schema(
  {
    admissionNo: { type: String, required: true, unique: true, index: true },
    loginId: { type: String, default: "", trim: true, index: true },
    loginPassword: { type: String, default: "", trim: true },
    rollNumber: { type: String, default: "", trim: true, index: true },
    firstName: { type: String, required: true, trim: true, index: true },
    lastName: { type: String, required: true, trim: true },
    fatherName: { type: String, default: "", trim: true },
    fatherCnic: { type: String, default: "", trim: true },
    fatherOccupation: { type: String, default: "", trim: true },
    alternativePhone: { type: String, default: "", trim: true },
    phoneNumber: { type: String, default: "", trim: true },
    maritalStatus: {
      type: String,
      enum: ["SINGLE", "MARRIED", "OTHER"],
      default: "SINGLE",
    },
    previousClass: { type: String, default: "", trim: true },
    previousResultGrade: { type: String, default: "", trim: true },
    previousResultPercentage: { type: String, default: "", trim: true },
    previousResults: [
      {
        previousClass: { type: String, default: "", trim: true },
        resultGrade: { type: String, default: "", trim: true },
        percentage: { type: String, default: "", trim: true },
        documentUrl: { type: String, default: "" },
      },
    ],
    subjects: { type: [String], default: [] },
    schoolLeavingCertificate: { type: String, default: "" },
    characterCertificate: { type: String, default: "" },
    documents: [
      {
        originalName: { type: String, default: "" },
        fileName: { type: String, default: "" },
        url: { type: String, default: "" },
        mimeType: { type: String, default: "" },
        size: { type: Number, default: 0 },
      },
    ],
    cnicBForm: { type: String, default: "", trim: true, index: true },
    gender: { type: String, enum: ["MALE", "FEMALE", "OTHER"], required: true },
    /** Controlled campus/branch dimension (additive; gender remains for legacy filters). */
    campus: { type: String, enum: [...CAMPUS_OPTIONS, ""], default: "", trim: true, index: true },
    /** Controlled academic session id (additive; academicYear strings remain elsewhere). */
    academicSession: { type: String, default: "", trim: true, index: true },
    dateOfBirth: { type: Date, required: true },
    guardianName: { type: String, required: true, trim: true },
    guardianPhone: { type: String, required: true, trim: true },
    address: { type: String, default: "", trim: true },
    academicStream: { type: String, default: "", trim: true },
    streamDetail: { type: String, default: "", trim: true },
    monthlyFee: { type: Number, default: 0, min: 0 },
    annualFee: { type: Number, default: 0, min: 0 },
    installmentCount: { type: Number, default: 0, min: 0 },
    admissionFee: { type: Number, default: 0, min: 0 },
    admissionFeePaid: { type: Boolean, default: false },
    /** Controlled class dimension (canonical label from CLASS_OPTIONS). */
    className: { type: String, required: true, trim: true, index: true },
    /** Controlled section dimension (validated on write; free string for legacy reads). */
    section: { type: String, default: DEFAULT_SECTION, trim: true, index: true },
    admissionDate: { type: Date, default: Date.now, index: true },
    nationality: { type: String, default: "", trim: true },
    studentPhotoUrl: { type: String, default: null },
    status: {
      type: String,
      enum: STUDENT_STATUSES,
      default: "ACTIVE",
      index: true,
    },
    enrollmentStatus: {
      type: String,
      enum: STUDENT_ENROLLMENT_STATUSES,
      default: "ENROLLED",
      index: true,
    },
    portalAccessEnabled: { type: Boolean, default: true, index: true },
    leftSchoolAt: { type: Date, default: null },
    lastAttendanceDate: { type: Date, default: null },
    leavingReason: { type: String, default: "", trim: true },
    terminationRemarks: { type: String, default: "", trim: true },
    ...baseFields,
  },
  { timestamps: true }
);

studentSchema.index({ firstName: 1, className: 1, isDeleted: 1 });
studentSchema.index({ campus: 1, className: 1, section: 1, status: 1, isDeleted: 1 });
studentSchema.index({ academicSession: 1, campus: 1, status: 1, isDeleted: 1 });
studentSchema.index({ className: 1, section: 1, status: 1, isDeleted: 1 });

export const Student = mongoose.model("Student", studentSchema);
