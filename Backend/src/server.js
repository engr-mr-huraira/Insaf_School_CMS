import app from "./app.js";
import { connectDB } from "./config/db.js";
import { env } from "./config/env.js";
import { seedFinanceManager } from "./seed/seedFinanceManager.js";
import { seedPortalDefaults } from "./seed/seedPortalDefaults.js";
import { seedSuperAdmin } from "./seed/seedSuperAdmin.js";

const start = async () => {
  await connectDB();
  await seedSuperAdmin();
  await seedFinanceManager();
  await seedPortalDefaults();

  app.listen(env.port, () => {
    console.log(`Server running on port ${env.port}`);
  });
};

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
