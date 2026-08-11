import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { baseFields } from "./baseFields.js";

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6, select: false },
    role: {
      type: String,
      enum: ["SUPER_ADMIN", "ACCOUNTANT", "TEACHER"],
      default: "TEACHER",
    },
    isActive: { type: Boolean, default: true },
    signatureDataUrl: { type: String, default: "" },
    ...baseFields,
  },
  { timestamps: true }
);

/** Soft-deleted users must not block re-registration with the same email. */
userSchema.index(
  { email: 1 },
  {
    unique: true,
    partialFilterExpression: { isDeleted: false },
    name: "uniq_active_user_email",
  }
);

/** Dashboard / teacher roster / staff option filters. */
userSchema.index({ role: 1, isDeleted: 1, isActive: 1 });

userSchema.pre("save", async function hashPassword(next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.comparePassword = function comparePassword(password) {
  return bcrypt.compare(password, this.password);
};

export const User = mongoose.model("User", userSchema);
