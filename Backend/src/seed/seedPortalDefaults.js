import { Student } from "../models/Student.js";
import { TeacherClass } from "../models/TeacherClass.js";
import { TeacherProfile } from "../models/TeacherProfile.js";
import { TeacherSyllabus } from "../models/TeacherSyllabus.js";
import { SchoolPurchase } from "../models/SchoolPurchase.js";
import { AssetInventory } from "../models/AssetInventory.js";
import { FeeAssignment } from "../models/FeeAssignment.js";
import { FeePayment } from "../models/FeePayment.js";
import { User } from "../models/User.js";
import { env } from "../config/env.js";
import {
  DEFAULT_CAMPUS,
  genderToCampus,
  getCurrentAcademicSession,
  normalizeAcademicSession,
  normalizeBranch,
  normalizeCampusStrict,
  normalizeClassInchargeClasses,
  normalizeClassName,
  normalizeSection,
  resolveAcademicSessionId,
  resolveTeacherAcademicSession,
} from "../constants/assetCategories.js";
import { Payroll } from "../models/Payroll.js";
import { Attendance } from "../models/Attendance.js";
import { Fine } from "../models/Fine.js";
import { FeeRefund } from "../models/FeeRefund.js";
import { AcademicDocument } from "../models/AcademicDocument.js";
import { AcademicRecord } from "../models/AcademicRecord.js";
import { TeacherActivity } from "../models/TeacherActivity.js";
import { TeacherReport } from "../models/TeacherReport.js";
import { TeacherDutyAssignment } from "../models/TeacherDutyAssignment.js";
import { repairPaymentLedgers } from "../modules/fees/fees.service.js";
import { repairRefundData } from "../modules/fee-refunds/feeRefunds.service.js";
import { syncPurchaseToAssets } from "../modules/purchases/purchases.service.js";
import { normalizeStoredUploadUrl } from "../utils/uploadUrls.js";

const DEV_TEACHER_EMAIL = "teacher@schoolerp.local";
const DEV_TEACHER_PASSWORD = "Teacher@123";
const DEV_STUDENT_LOGIN_ID = "student@schoolerp.local";
const DEV_STUDENT_PASSWORD = "Student@123";
const DEV_STUDENT_ADMISSION_NO = "DEV-STUDENT-001";

/** Backward-compatible normalization of core dimensions on existing records. */
export const normalizeCoreDimensionsData = async () => {
  const currentSession = getCurrentAcademicSession()?.id || "";
  const students = await Student.find({ isDeleted: false })
    .select("_id gender campus academicSession className section")
    .lean();

  for (const student of students) {
    const campus = normalizeCampusStrict(student.campus) || genderToCampus(student.gender) || "";
    const className = normalizeClassName(student.className);
    const section = normalizeSection(student.section);
    const academicSession =
      normalizeAcademicSession(student.academicSession) || currentSession;
    const needsUpdate =
      campus !== (student.campus || "") ||
      className !== (student.className || "") ||
      section !== (student.section || "") ||
      academicSession !== (student.academicSession || "");
    if (!needsUpdate) continue;
    await Student.updateOne(
      { _id: student._id },
      {
        $set: {
          campus,
          className,
          section,
          academicSession,
          updatedBy: "system-core-dimensions",
        },
      }
    );
  }

  const profiles = await TeacherProfile.find({ isDeleted: false })
    .select("_id branch classInchargeClasses")
    .lean();
  for (const profile of profiles) {
    const branch = normalizeCampusStrict(profile.branch);
    const classInchargeClasses = normalizeClassInchargeClasses(profile.classInchargeClasses || []);
    const sameClasses =
      JSON.stringify(classInchargeClasses) === JSON.stringify(profile.classInchargeClasses || []);
    if (branch === (profile.branch || "") && sameClasses) continue;
    await TeacherProfile.updateOne(
      { _id: profile._id },
      { $set: { branch, classInchargeClasses, updatedBy: "system-core-dimensions" } }
    );
  }

  const classRows = await TeacherClass.find({ isDeleted: false })
    .select("_id branch className section academicSession")
    .lean();
  for (const row of classRows) {
    const branch = normalizeBranch(row.branch || DEFAULT_CAMPUS);
    const className = normalizeClassName(row.className);
    const section = normalizeSection(row.section);
    const academicSession = row.academicSession || currentSession;
    if (
      branch === row.branch &&
      className === row.className &&
      section === (row.section || "") &&
      academicSession === (row.academicSession || "")
    ) {
      continue;
    }
    await TeacherClass.updateOne(
      { _id: row._id },
      { $set: { branch, className, section, academicSession, updatedBy: "system-core-dimensions" } }
    );
  }

  const syllabi = await TeacherSyllabus.find({ isDeleted: false })
    .select("_id branch className section academicSession year")
    .lean();
  for (const row of syllabi) {
    const branch = normalizeBranch(row.branch || DEFAULT_CAMPUS);
    const className = normalizeClassName(row.className);
    const section = normalizeSection(row.section);
    const academicSession =
      row.academicSession ||
      resolveTeacherAcademicSession({ year: row.year }) ||
      currentSession;
    if (
      branch === row.branch &&
      className === row.className &&
      section === (row.section || "") &&
      academicSession === (row.academicSession || "")
    ) {
      continue;
    }
    await TeacherSyllabus.updateOne(
      { _id: row._id },
      { $set: { branch, className, section, academicSession, updatedBy: "system-core-dimensions" } }
    );
  }

  const academicDocs = await AcademicDocument.find({ isDeleted: false })
    .select("_id className section examYear payload createdAt")
    .lean();
  for (const row of academicDocs) {
    const className = normalizeClassName(row.className);
    const section = normalizeSection(row.section);
    const examYear =
      Number(row.examYear) ||
      Number(row.payload?.examYear) ||
      (row.createdAt ? new Date(row.createdAt).getFullYear() : new Date().getFullYear());
    if (
      className === row.className &&
      section === (row.section || "") &&
      examYear === Number(row.examYear)
    ) {
      continue;
    }
    await AcademicDocument.updateOne(
      { _id: row._id },
      { $set: { className, section, examYear, updatedBy: "system-core-dimensions" } }
    );
  }

  const academicRecords = await AcademicRecord.find({ isDeleted: false })
    .select("_id className section")
    .lean();
  for (const row of academicRecords) {
    const className = normalizeClassName(row.className);
    const section = normalizeSection(row.section);
    if (className === row.className && section === (row.section || "")) continue;
    await AcademicRecord.updateOne(
      { _id: row._id },
      { $set: { className, section, updatedBy: "system-core-dimensions" } }
    );
  }

  const purchases = await SchoolPurchase.find({ isDeleted: false })
    .select("_id branch className section")
    .lean();
  for (const row of purchases) {
    const branch = normalizeBranch(row.branch || DEFAULT_CAMPUS);
    const className = row.className ? normalizeClassName(row.className) : "";
    const section = className ? normalizeSection(row.section || "A") : "";
    if (
      branch === row.branch &&
      className === (row.className || "") &&
      section === (row.section || "")
    ) {
      continue;
    }
    await SchoolPurchase.updateOne(
      { _id: row._id },
      { $set: { branch, className, section, updatedBy: "system-core-dimensions" } }
    );
  }

  const assets = await AssetInventory.find({ isDeleted: false })
    .select("_id branch className section")
    .lean();
  for (const row of assets) {
    const branch = normalizeBranch(row.branch || DEFAULT_CAMPUS);
    const className = row.className ? normalizeClassName(row.className) : "";
    const section = className ? normalizeSection(row.section || "A") : "";
    if (
      branch === row.branch &&
      className === (row.className || "") &&
      section === (row.section || "")
    ) {
      continue;
    }
    await AssetInventory.updateOne(
      { _id: row._id },
      { $set: { branch, className, section, updatedBy: "system-core-dimensions" } }
    );
  }

  const assignments = await FeeAssignment.find({
    isDeleted: false,
    $or: [{ academicSession: { $exists: false } }, { academicSession: "" }],
  })
    .select("_id academicYear academicSession")
    .lean();
  for (const row of assignments) {
    const academicSession = resolveAcademicSessionId(row.academicYear || currentSession);
    if (!academicSession || academicSession === row.academicSession) continue;
    await FeeAssignment.updateOne(
      { _id: row._id },
      { $set: { academicSession, updatedBy: "system-core-dimensions" } }
    );
  }

  const payments = await FeePayment.find({
    isDeleted: false,
    $or: [{ academicSession: { $exists: false } }, { academicSession: "" }],
  })
    .select("_id academicYear academicSession")
    .lean();
  for (const row of payments) {
    const academicSession = resolveAcademicSessionId(row.academicYear || currentSession);
    if (!academicSession || academicSession === row.academicSession) continue;
    await FeePayment.updateOne(
      { _id: row._id },
      { $set: { academicSession, updatedBy: "system-core-dimensions" } }
    );
  }

  const payrollRows = await Payroll.find({ isDeleted: false }).select("_id campus").lean();
  for (const row of payrollRows) {
    const campus = normalizeCampusStrict(row.campus);
    if (campus === (row.campus || "")) continue;
    await Payroll.updateOne(
      { _id: row._id },
      { $set: { campus, updatedBy: "system-core-dimensions" } }
    );
  }
};

const resolveTeacherSeed = () => {
  const isProd = env.nodeEnv === "production";
  return {
    email: (env.seedTeacherEmail || (!isProd ? DEV_TEACHER_EMAIL : "")).toLowerCase().trim(),
    password: env.seedTeacherPassword || (!isProd ? DEV_TEACHER_PASSWORD : ""),
    fullName: env.seedTeacherName || "Teacher Portal",
    isProd,
  };
};

const resolveStudentSeed = () => {
  const isProd = env.nodeEnv === "production";
  return {
    loginId: (env.seedStudentLoginId || (!isProd ? DEV_STUDENT_LOGIN_ID : "")).toLowerCase().trim(),
    password: env.seedStudentPassword || (!isProd ? DEV_STUDENT_PASSWORD : ""),
    fullName: env.seedStudentName || "Student Portal",
    isProd,
  };
};

export const seedDefaultTeacher = async () => {
  const { email, password, fullName, isProd } = resolveTeacherSeed();

  if (!email || !password) {
    if (!isProd) {
      console.warn("Teacher seed skipped. Set SEED_TEACHER_EMAIL and SEED_TEACHER_PASSWORD in .env, or use dev defaults.");
    }
    return;
  }

  let teacher = await User.findOne({ email }).select("+password");

  if (teacher) {
    teacher.fullName = fullName || teacher.fullName;
    teacher.role = "TEACHER";
    teacher.isActive = true;
    teacher.isDeleted = false;
    teacher.updatedBy = "system";

    if (!isProd) {
      const passwordOk = await teacher.comparePassword(password);
      if (!passwordOk) {
        teacher.password = password;
      }
    }

    await teacher.save();
  } else {
    teacher = await User.create({
      fullName,
      email,
      password,
      role: "TEACHER",
      isActive: true,
      createdBy: "system",
      updatedBy: "system",
    });
  }

  await TeacherProfile.findOneAndUpdate(
    { teacherId: teacher._id },
    {
      $set: {
        designation: "Demo Teacher",
        qualification: "M.A Education",
        expertise: "Class Teacher",
        branch: DEFAULT_CAMPUS,
        loginPassword: password,
        allowPasswordReset: true,
        isDeleted: false,
        updatedBy: "system",
      },
      $setOnInsert: {
        teacherId: teacher._id,
        createdBy: "system",
      },
    },
    { upsert: true, new: true }
  );

  const existingAssignment = await TeacherClass.findOne({
    teacherId: teacher._id,
    className: "Grade 1",
    section: "A",
    subject: "Class Teacher",
  }).lean();

  if (!existingAssignment) {
    await TeacherClass.create({
      teacherId: teacher._id,
      className: "Grade 1",
      branch: "Boys",
      section: "A",
      academicSession: getCurrentAcademicSession()?.id || "",
      subject: "Class Teacher",
      createdBy: "system",
      updatedBy: "system",
    });
  } else if (existingAssignment.isDeleted) {
    await TeacherClass.updateOne(
      { _id: existingAssignment._id },
      { $set: { isDeleted: false, updatedBy: "system" } }
    );
  }

  if (!isProd && email === DEV_TEACHER_EMAIL) {
    console.log(`Dev teacher ready: ${DEV_TEACHER_EMAIL} / ${DEV_TEACHER_PASSWORD}`);
  }
};

export const seedDefaultStudent = async () => {
  const { loginId, password, fullName, isProd } = resolveStudentSeed();

  if (!loginId || !password) {
    if (!isProd) {
      console.warn("Student seed skipped. Set SEED_STUDENT_LOGIN_ID and SEED_STUDENT_PASSWORD in .env, or use dev defaults.");
    }
    return;
  }

  const [firstName, ...rest] = String(fullName || "Student Portal").trim().split(/\s+/);
  const lastName = rest.join(" ") || "User";

  const student = await Student.findOneAndUpdate(
    {
      $or: [{ loginId }, { admissionNo: DEV_STUDENT_ADMISSION_NO }],
    },
    {
      $set: {
        admissionNo: DEV_STUDENT_ADMISSION_NO,
        loginId,
        loginPassword: password,
        rollNumber: "DEV-01",
        firstName: firstName || "Student",
        lastName,
        fatherName: "Portal Guardian",
        guardianName: "Portal Guardian",
        guardianPhone: "0300-0000000",
        gender: "MALE",
        campus: "Boys",
        academicSession: getCurrentAcademicSession()?.id || "",
        dateOfBirth: new Date("2015-01-01"),
        className: "Grade 1",
        section: "A",
        status: "ACTIVE",
        isDeleted: false,
        updatedBy: "system",
      },
      $setOnInsert: {
        admissionDate: new Date(),
        createdBy: "system",
      },
    },
    { upsert: true, new: true }
  );

  if (!isProd && student.loginId === DEV_STUDENT_LOGIN_ID) {
    console.log(`Dev student ready: ${DEV_STUDENT_LOGIN_ID} / ${DEV_STUDENT_PASSWORD}`);
  }
};

/** Deduplicate/normalize active attendance and enforce soft-delete-safe unique index. */
export const ensureAttendanceIndexes = async () => {
  const actives = await Attendance.find({ isDeleted: false })
    .select("_id studentId date updatedAt createdAt")
    .lean();

  const groups = new Map();
  for (const row of actives) {
    const dayStart = new Date(row.date);
    if (Number.isNaN(dayStart.getTime())) continue;
    dayStart.setHours(0, 0, 0, 0);
    const key = `${String(row.studentId)}|${dayStart.getTime()}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ ...row, dayStart });
  }

  for (const rows of groups.values()) {
    rows.sort(
      (a, b) =>
        new Date(b.updatedAt || b.createdAt || 0).getTime() -
        new Date(a.updatedAt || a.createdAt || 0).getTime()
    );
    const keep = rows[0];
    if (new Date(keep.date).getTime() !== keep.dayStart.getTime()) {
      await Attendance.updateOne(
        { _id: keep._id },
        { $set: { date: keep.dayStart, updatedBy: "system-attendance-indexes" } }
      );
    }
    if (rows.length > 1) {
      const dropIds = rows.slice(1).map((row) => row._id);
      await Attendance.updateMany(
        { _id: { $in: dropIds } },
        { $set: { isDeleted: true, updatedBy: "system-attendance-indexes" } }
      );
    }
  }

  try {
    const indexes = await Attendance.collection.indexes();
    for (const idx of indexes) {
      const keys = idx.key || {};
      const isLegacyUnique =
        idx.unique &&
        keys.teacherId === 1 &&
        keys.studentId === 1 &&
        keys.date === 1 &&
        !idx.partialFilterExpression;
      if (isLegacyUnique || idx.name === "teacherId_1_studentId_1_date_1") {
        await Attendance.collection.dropIndex(idx.name);
      }
    }
  } catch {
    // Index may already be absent on fresh databases.
  }

  await Attendance.syncIndexes();
};

/** Ensure payment-related indexes exist for ledger lookups and repair. */
export const ensurePaymentIndexes = async () => {
  await Promise.all([
    FeePayment.syncIndexes(),
    FeeAssignment.syncIndexes(),
    Fine.syncIndexes(),
    FeeRefund.syncIndexes(),
  ]);
};

/** Soft-delete-safe identity uniqueness + roster query indexes. */
export const ensureIdentityIndexes = async () => {
  // Drop legacy global unique email / teacherId indexes that block soft-deleted reuse.
  try {
    const userIndexes = await User.collection.indexes();
    for (const idx of userIndexes) {
      const keys = idx.key || {};
      const isLegacyEmailUnique =
        idx.unique &&
        keys.email === 1 &&
        Object.keys(keys).length === 1 &&
        !idx.partialFilterExpression;
      if (isLegacyEmailUnique || idx.name === "email_1") {
        await User.collection.dropIndex(idx.name);
      }
    }
  } catch {
    // Index may already be absent.
  }

  try {
    const profileIndexes = await TeacherProfile.collection.indexes();
    for (const idx of profileIndexes) {
      const keys = idx.key || {};
      const isLegacyTeacherIdUnique =
        idx.unique &&
        keys.teacherId === 1 &&
        Object.keys(keys).length === 1 &&
        !idx.partialFilterExpression;
      if (isLegacyTeacherIdUnique || idx.name === "teacherId_1") {
        await TeacherProfile.collection.dropIndex(idx.name);
      }
    }
  } catch {
    // Index may already be absent.
  }

  await Promise.all([User.syncIndexes(), TeacherProfile.syncIndexes(), Student.syncIndexes()]);
};

/** Deduplicate active teacher class assignments before partial-unique sync. */
export const ensureTeacherOpsIndexes = async () => {
  const classDupes = await TeacherClass.aggregate([
    { $match: { isDeleted: false } },
    {
      $group: {
        _id: {
          teacherId: "$teacherId",
          className: "$className",
          section: "$section",
          subject: "$subject",
        },
        ids: { $push: "$_id" },
        count: { $sum: 1 },
      },
    },
    { $match: { count: { $gt: 1 } } },
  ]);

  for (const group of classDupes) {
    const dropIds = group.ids.slice(1);
    if (!dropIds.length) continue;
    await TeacherClass.updateMany(
      { _id: { $in: dropIds } },
      { $set: { isDeleted: true, updatedBy: "system-index-strategy" } }
    );
  }

  const dutyDupes = await TeacherDutyAssignment.aggregate([
    { $match: { isDeleted: false } },
    {
      $group: {
        _id: "$weekCommencing",
        ids: { $push: "$_id" },
        count: { $sum: 1 },
      },
    },
    { $match: { count: { $gt: 1 } } },
  ]);

  for (const group of dutyDupes) {
    const dropIds = group.ids.slice(1);
    if (!dropIds.length) continue;
    await TeacherDutyAssignment.updateMany(
      { _id: { $in: dropIds } },
      { $set: { isDeleted: true, updatedBy: "system-index-strategy" } }
    );
  }

  // Drop legacy non-partial duty / class indexes replaced by partial uniques.
  try {
    const dutyIndexes = await TeacherDutyAssignment.collection.indexes();
    for (const idx of dutyIndexes) {
      const keys = idx.key || {};
      if (idx.name === "weekCommencing_1" || idx.name === "weekCommencing_1_isDeleted_1") {
        await TeacherDutyAssignment.collection.dropIndex(idx.name);
      }
      if (
        keys.weekCommencing === 1 &&
        Object.keys(keys).length === 1 &&
        idx.unique &&
        !idx.partialFilterExpression
      ) {
        await TeacherDutyAssignment.collection.dropIndex(idx.name);
      }
    }
  } catch {
    // Index may already be absent.
  }

  try {
    const classIndexes = await TeacherClass.collection.indexes();
    for (const idx of classIndexes) {
      if (idx.name === "teacherId_1_className_1_section_1_subject_1_isDeleted_1") {
        await TeacherClass.collection.dropIndex(idx.name);
      }
    }
  } catch {
    // Index may already be absent.
  }

  await Promise.all([
    TeacherClass.syncIndexes(),
    TeacherDutyAssignment.syncIndexes(),
    TeacherReport.syncIndexes(),
  ]);
};

/** Ensure academic indexes and repair duplicate / legacy unique keys. */
export const ensureAcademicIndexes = async () => {
  // Soft-delete duplicate AcademicRecord rows before unique index sync.
  const duplicateGroups = await AcademicRecord.aggregate([
    { $match: { isDeleted: false } },
    {
      $group: {
        _id: {
          teacherId: "$teacherId",
          studentId: "$studentId",
          className: "$className",
          section: "$section",
          subject: "$subject",
          examType: "$examType",
        },
        ids: { $push: "$_id" },
        count: { $sum: 1 },
      },
    },
    { $match: { count: { $gt: 1 } } },
  ]);

  for (const group of duplicateGroups) {
    const dropIds = group.ids.slice(1);
    if (!dropIds.length) continue;
    await AcademicRecord.updateMany(
      { _id: { $in: dropIds } },
      { $set: { isDeleted: true, updatedBy: "system-academic-indexes" } }
    );
  }

  // Drop legacy AcademicDocument unique index that omitted examYear.
  try {
    const indexes = await AcademicDocument.collection.indexes();
    for (const idx of indexes) {
      const keys = idx.key || {};
      const isLegacyUnique =
        idx.unique &&
        keys.documentType === 1 &&
        keys.studentId === 1 &&
        keys.className === 1 &&
        keys.section === 1 &&
        keys.term === 1 &&
        keys.examYear === undefined;
      if (isLegacyUnique) {
        await AcademicDocument.collection.dropIndex(idx.name);
      }
    }
  } catch {
    // Index may already be absent on fresh databases.
  }

  await Promise.all([AcademicDocument.syncIndexes(), AcademicRecord.syncIndexes()]);
};

/** Ensure payroll indexes and normalize month labels on historical rows. */
export const ensurePayrollIndexes = async () => {
  const MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  const rows = await Payroll.find({ isDeleted: false }).select("_id month campus").lean();
  for (const row of rows) {
    const idx = MONTHS.findIndex((m) => m.toLowerCase() === String(row.month || "").toLowerCase());
    const month = idx >= 0 ? MONTHS[idx] : row.month;
    const campus = normalizeCampusStrict(row.campus) || row.campus || "";
    if (month === row.month && campus === (row.campus || "")) continue;
    await Payroll.updateOne(
      { _id: row._id },
      { $set: { month, campus, updatedBy: "system-payroll-indexes" } }
    );
  }

  await Payroll.syncIndexes();
};

/** Ensure asset/purchase indexes and repair unsynced purchase→inventory links. */
export const ensureAssetIndexes = async () => {
  // Soft-delete duplicate inventory rows before unique index sync.
  const duplicateGroups = await AssetInventory.aggregate([
    { $match: { isDeleted: false } },
    {
      $group: {
        _id: {
          branch: "$branch",
          className: "$className",
          section: "$section",
          category: "$category",
        },
        ids: { $push: "$_id" },
        count: { $sum: 1 },
      },
    },
    { $match: { count: { $gt: 1 } } },
  ]);

  for (const group of duplicateGroups) {
    const dropIds = group.ids.slice(1);
    if (!dropIds.length) continue;
    await AssetInventory.updateMany(
      { _id: { $in: dropIds } },
      { $set: { isDeleted: true, updatedBy: "system-asset-indexes" } }
    );
  }

  // Drop legacy unique that included isDeleted in the key (partial filter makes it redundant).
  try {
    const indexes = await AssetInventory.collection.indexes();
    for (const idx of indexes) {
      const keys = idx.key || {};
      const isLegacyUnique =
        idx.unique &&
        keys.branch === 1 &&
        keys.className === 1 &&
        keys.section === 1 &&
        keys.category === 1 &&
        keys.isDeleted === 1;
      if (isLegacyUnique || idx.name === "branch_1_className_1_section_1_category_1_isDeleted_1") {
        await AssetInventory.collection.dropIndex(idx.name);
      }
    }
  } catch {
    // Index may already be absent.
  }

  // Mark purchases already reflected via lastPurchaseId as synced; sync true orphans.
  const unsynced = await SchoolPurchase.find({
    isDeleted: false,
    syncedToAssets: { $ne: true },
  });

  for (const purchase of unsynced) {
    const linked = await AssetInventory.exists({
      lastPurchaseId: purchase._id,
      isDeleted: false,
    });
    if (linked) {
      purchase.syncedToAssets = true;
      purchase.updatedBy = "system-asset-indexes";
      await purchase.save();
      continue;
    }
    await syncPurchaseToAssets(purchase, "system-asset-indexes");
  }

  await Promise.all([AssetInventory.syncIndexes(), SchoolPurchase.syncIndexes()]);
};

/** Normalize legacy /uploads/... file URLs to /api/v1/uploads/... */
export const ensureUploadUrlConsistency = async () => {
  const students = await Student.find({
    isDeleted: false,
    $or: [
      { studentPhotoUrl: { $regex: "^/?uploads/" } },
      { "documents.url": { $regex: "^/?uploads/" } },
    ],
  }).select("_id studentPhotoUrl documents");

  for (const student of students) {
    let changed = false;
    const nextPhoto = normalizeStoredUploadUrl(student.studentPhotoUrl || "");
    if (nextPhoto && nextPhoto !== student.studentPhotoUrl) {
      student.studentPhotoUrl = nextPhoto;
      changed = true;
    }
    if (Array.isArray(student.documents) && student.documents.length) {
      student.documents = student.documents.map((doc) => {
        const nextUrl = normalizeStoredUploadUrl(doc.url || "");
        if (nextUrl && nextUrl !== doc.url) {
          changed = true;
          return { ...(doc.toObject?.() || doc), url: nextUrl };
        }
        return doc;
      });
    }
    if (changed) {
      student.updatedBy = "system-upload-urls";
      await student.save();
    }
  }

  const profiles = await TeacherProfile.find({
    isDeleted: false,
    "documents.url": { $regex: "^/?uploads/" },
  }).select("_id documents");

  for (const profile of profiles) {
    let changed = false;
    profile.documents = (profile.documents || []).map((doc) => {
      const nextUrl = normalizeStoredUploadUrl(doc.url || "");
      if (nextUrl && nextUrl !== doc.url) {
        changed = true;
        return { ...(doc.toObject?.() || doc), url: nextUrl };
      }
      return doc;
    });
    if (changed) {
      profile.updatedBy = "system-upload-urls";
      await profile.save();
    }
  }
};

/** Ensure teacher activity indexes for audit/activity queries. */
export const ensureActivityIndexes = async () => {
  await TeacherActivity.syncIndexes();
};

export const seedPortalDefaults = async () => {
  await normalizeCoreDimensionsData();
  await ensureIdentityIndexes();
  await ensureAttendanceIndexes();
  await ensurePaymentIndexes();
  await ensureAcademicIndexes();
  await ensurePayrollIndexes();
  await ensureAssetIndexes();
  await ensureTeacherOpsIndexes();
  await ensureUploadUrlConsistency();
  await ensureActivityIndexes();
  await repairPaymentLedgers();
  await repairRefundData();
  await seedDefaultTeacher();
  await seedDefaultStudent();
};
