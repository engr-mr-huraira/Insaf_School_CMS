/** Public URL prefix for disk files served by app.use("/api/v1/uploads", ...). */
export const UPLOADS_PUBLIC_PREFIX = "/api/v1/uploads";

/**
 * Build a public upload URL under /api/v1/uploads/...
 * Accepts relative segments like "students/file.jpg" or legacy "/uploads/...".
 */
export const toPublicUploadUrl = (...segments) => {
  const joined = segments
    .flatMap((part) => String(part || "").split("/"))
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => part.replace(/^api\/v1\/uploads$/i, "").replace(/^uploads$/i, ""))
    .filter(Boolean)
    .join("/");
  return `${UPLOADS_PUBLIC_PREFIX}/${joined}`;
};

/** Normalize stored DB upload URLs to the canonical /api/v1/uploads/... form. */
export const normalizeStoredUploadUrl = (url = "") => {
  const value = String(url || "").trim();
  if (!value) return "";
  if (value.startsWith("data:") || value.startsWith("http://") || value.startsWith("https://")) {
    return value;
  }
  if (value.startsWith("/api/v1/uploads/")) return value;
  if (value.startsWith("/uploads/")) return `/api/v1${value}`;
  if (value.startsWith("uploads/")) return `/api/v1/${value}`;
  if (value.startsWith("students/") || value.startsWith("teachers/")) {
    return toPublicUploadUrl(value);
  }
  return value;
};

/** Reject path-traversal style filenames. */
export const isSafeUploadFilename = (filename = "") => {
  const name = String(filename || "").trim();
  if (!name || name.includes("..") || name.includes("/") || name.includes("\\")) return false;
  return true;
};
