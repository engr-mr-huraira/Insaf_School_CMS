import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, "../../.env");

dotenv.config({ path: envPath });

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 5000),
  mongodbUri: process.env.MONGO_URI || process.env.MONGODB_URI || "mongodb+srv://schooladmin:qAPZIYSlF81W2WjV@insaf-cms-erp.rhfdyce.mongodb.net/?appName=Insaf-CMS-ERP",
  sessionSecret: process.env.SESSION_SECRET || "dev-session-secret-change-in-production",
  seedAdminEmail: process.env.SEED_ADMIN_EMAIL || "admin@schoolerp.local",
  seedAdminPassword: process.env.SEED_ADMIN_PASSWORD || "admin@123",
  seedAdminName: process.env.SEED_ADMIN_NAME || "Super Admin",
  seedFinanceEmail: process.env.SEED_FINANCE_EMAIL || "finance@schoolerp.local",
  seedFinancePassword: process.env.SEED_FINANCE_PASSWORD || "finance@123",
  seedFinanceName: process.env.SEED_FINANCE_NAME || "Finance Manager",
  seedTeacherEmail: process.env.SEED_TEACHER_EMAIL || "teacher@schoolerp.local",
  seedTeacherPassword: process.env.SEED_TEACHER_PASSWORD || "teacher@123",
  seedTeacherName: process.env.SEED_TEACHER_NAME || "Teacher Portal",
  seedStudentLoginId: process.env.SEED_STUDENT_LOGIN_ID || "student@schoolerp.local",
  seedStudentPassword: process.env.SEED_STUDENT_PASSWORD || "student@123",
  seedStudentName: process.env.SEED_STUDENT_NAME || "Student Portal",
};
