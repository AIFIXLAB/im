#!/usr/bin/env node
/**
 * Creates the IM test accounts on a TEST/DEVELOPMENT Supabase project, then builds the seed data.
 *   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... TEST_USER_PASSWORD=... npm run seed:users
 * - Uses the service-role key ONLY here (a local script), never in the web app.
 * - No password is stored in source: every account gets TEST_USER_PASSWORD from your environment.
 * - Refuses to run unless the database says environment = test/development.
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "node:fs";

for (const f of [".env.local", ".env"]) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const password = process.env.TEST_USER_PASSWORD;
if (!url || !key) { console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY"); process.exit(1); }
if (!password || password.length < 10) { console.error("Set TEST_USER_PASSWORD (min 10 characters)"); process.exit(1); }

const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const { data: env, error: envErr } = await sb.from("system_settings").select("value").eq("key", "environment").single();
if (envErr) { console.error("Cannot read settings — did you run the migrations?", envErr.message); process.exit(1); }
if (!["test", "development"].includes(env.value)) { console.error(`Refusing: environment is "${env.value}". Run supabase/seed.sql on a TEST project first.`); process.exit(1); }

const accounts = [
  ["customer.test@im.local", "ลูกค้าทดสอบ"], ["merchant.test@im.local", "ร้านค้าทดสอบ"], ["rider.test@im.local", "ไรเดอร์ทดสอบ"],
  ["admin.test@im.local", "แอดมินทดสอบ"], ["pending.merchant@im.local", "ผู้สมัครร้านค้า"], ["pending.rider@im.local", "ผู้สมัครไรเดอร์"],
  ...Array.from({ length: 9 }, (_, i) => [`merchant${String(i + 2).padStart(2, "0")}.test@im.local`, `ร้านทดสอบ ${i + 2}`]),
  ...Array.from({ length: 9 }, (_, i) => [`rider${String(i + 2).padStart(2, "0")}.test@im.local`, `ไรเดอร์ทดสอบ ${i + 2}`]),
];
let created = 0;
for (const [email, full_name] of accounts) {
  const { error } = await sb.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name } });
  if (error && !/already|registered|exists/i.test(error.message)) { console.error(email, error.message); process.exit(1); }
  if (!error) created++;
}
console.log(`accounts: ${created} created, ${accounts.length - created} already existed`);
const { data, error } = await sb.rpc("seed_test_data");
if (error) { console.error("seed_test_data failed:", error.message); process.exit(1); }
console.log("seed:", data);
console.log("Done. Log in with any *@im.local account using TEST_USER_PASSWORD.");
