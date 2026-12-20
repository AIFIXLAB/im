"use server";
import { createClient as createPlainClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { env, isTestEnv } from "@/config/env";
import { errorMessage } from "@/lib/utils/errors";

/**
 * Test Control Center #1: create a test account WITHOUT the service-role key.
 * Uses a cookie-less anon client so the admin's own session is untouched.
 * The generated password is random, shown once to the admin, and never stored in code.
 * Requires "Confirm email" to be disabled on the TEST Supabase project (see docs/TEST_PLAN.md).
 */
export async function createTestAccount(role: "customer" | "merchant" | "rider", name: string) {
  if (!isTestEnv()) return { ok: false as const, error: "ใช้ได้เฉพาะ Test/Development Environment" };
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  const { data: testMode } = await supabase.rpc("is_test_mode");
  if (!isAdmin || !testMode) return { ok: false as const, error: "คุณไม่มีสิทธิ์ทำรายการนี้" };

  const tag = randomBytes(3).toString("hex");
  const email = `${role}.${tag}@im.local`;
  const password = `Im-${randomBytes(9).toString("base64url")}9`;
  const plain = createPlainClient(env.supabaseUrl, env.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await plain.auth.signUp({ email, password, options: { data: { full_name: name || `ทดสอบ ${tag}`, requested_roles: role === "customer" ? [] : [role] } } });
  if (error || !data.user) return { ok: false as const, error: errorMessage(error ?? "signup failed") };
  // complete the role setup as the admin through audited test functions
  const userId = data.user.id;
  if (role === "rider") await supabase.rpc("test_make_rider", { p_user: userId, p_name: name || null });
  if (role === "customer") await supabase.rpc("test_prepare_customer", { p_user: userId });
  if (role === "merchant") await supabase.rpc("test_create_restaurant", { p_owner: userId, p_name: name || `ร้านจำลอง ${tag}`, p_items: 5 });
  return { ok: true as const, email, password, userId, needsConfirmation: !data.session };
}
