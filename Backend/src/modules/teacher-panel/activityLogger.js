import { TeacherActivity } from "../../models/TeacherActivity.js";
import { TEACHER_ACTIVITY_STATUSES } from "../../constants/assetCategories.js";

/**
 * Operational teacher activity logger (not a full immutable ledger).
 * Always stamps createdBy/updatedBy for traceability.
 */
export const logTeacherActivity = async (
  teacherId,
  action,
  module,
  details = "",
  status = "SUCCESS",
  actorId = null
) => {
  if (!teacherId) return null;

  const actor = String(actorId || teacherId || "").trim();
  const resolvedStatus = TEACHER_ACTIVITY_STATUSES.includes(String(status || "").toUpperCase())
    ? String(status).toUpperCase()
    : "SUCCESS";

  return TeacherActivity.create({
    teacherId,
    action: String(action || "").trim().toUpperCase() || "UNKNOWN",
    module: String(module || "").trim().toUpperCase() || "GENERAL",
    details: String(details || "").trim(),
    status: resolvedStatus,
    performedAt: new Date(),
    createdBy: actor || null,
    updatedBy: actor || null,
    isDeleted: false,
  });
};
