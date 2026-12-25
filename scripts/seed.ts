import { loadEnvConfig } from "@next/env";
import bcrypt from "bcryptjs";

loadEnvConfig(process.cwd());

async function main() {
  const { db, pingDB, unwrap } = await import("../src/lib/db");
  const { TABLES } = await import("../src/models");
  const { purgeExpiredMessageLogs } = await import("../src/lib/settings");

  if (!(await pingDB())) {
    throw new Error(
      "Cannot reach the Supabase schema. Check SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY and apply " +
        "supabase/migrations (e.g. `npx supabase db push`, or paste the SQL into the Supabase SQL editor).",
    );
  }
  console.log("Connected to Supabase");

  const removed = await purgeExpiredMessageLogs();
  if (removed > 0) console.log(`Purged ${removed} expired message log(s)`);

  const email = process.env.ADMIN_EMAIL?.toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.warn("ADMIN_EMAIL / ADMIN_PASSWORD not set; skipping super admin creation.");
  } else if (password.length < 8) {
    throw new Error("ADMIN_PASSWORD must be at least 8 characters.");
  } else {
    const existing = unwrap(await db().from(TABLES.users).select("id").eq("email", email).maybeSingle());
    if (existing) {
      unwrap(await db().from(TABLES.users).update({ role: "super_admin", is_active: true }).eq("email", email));
      console.log(`Super admin already exists: ${email} (role ensured)`);
    } else {
      unwrap(
        await db()
          .from(TABLES.users)
          .insert({
            username: (process.env.ADMIN_USERNAME ?? "admin").toLowerCase(),
            email,
            full_name: "System Administrator",
            role: "super_admin",
            password_hash: await bcrypt.hash(password, 12),
          }),
      );
      console.log(`Super admin created: ${email}`);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
