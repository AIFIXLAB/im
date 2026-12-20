"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { errorMessage } from "@/lib/utils/errors";
import { emailSchema, loginSchema, newPasswordSchema, registerSchema } from "@/lib/validations/schemas";
import { env } from "@/config/env";

export type FormState = { error?: string; ok?: string; fieldErrors?: Record<string, string> } | undefined;

function safeNext(next: unknown) {
  const s = typeof next === "string" ? next : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : null;
}

async function origin() {
  const h = await headers();
  return h.get("origin") ?? env.siteUrl;
}

export async function loginAction(input: unknown, next?: string): Promise<FormState> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: errorMessage(error) };
  const { data: profile } = await supabase.from("profiles").select("active_role").eq("id", data.user.id).single();
  redirect(safeNext(next) ?? `/${profile?.active_role ?? "customer"}`);
}

export async function registerAction(input: unknown): Promise<FormState> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, password, full_name, phone, roles } = parsed.data;
  const supabase = await createClient();
  // requested_roles may only contain merchant/rider; the DB trigger ignores anything else (admin can never be self-assigned)
  const { data, error } = await supabase.auth.signUp({
    email, password,
    options: { data: { full_name, phone, requested_roles: roles }, emailRedirectTo: `${await origin()}/auth/callback` },
  });
  if (error) return { error: errorMessage(error) };
  if (!data.session) redirect(`/verify?email=${encodeURIComponent(email)}`);
  if (roles.includes("merchant")) redirect("/merchant/onboarding");
  if (roles.includes("rider")) redirect("/rider/onboarding");
  redirect("/customer");
}

export async function forgotPasswordAction(input: unknown): Promise<FormState> {
  const parsed = emailSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo: `${await origin()}/auth/callback?next=/reset-password` });
  if (error) return { error: errorMessage(error) };
  // same answer whether or not the address exists (no account enumeration)
  return { ok: "หากอีเมลนี้มีในระบบ เราได้ส่งลิงก์ตั้งรหัสผ่านใหม่ให้แล้ว" };
}

export async function updatePasswordAction(input: unknown): Promise<FormState> {
  const parsed = newPasswordSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: errorMessage(error) };
  return { ok: "เปลี่ยนรหัสผ่านเรียบร้อย" };
}

export async function resendVerificationAction(email: string): Promise<FormState> {
  const parsed = emailSchema.safeParse({ email });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: "signup", email: parsed.data.email });
  if (error) return { error: errorMessage(error) };
  return { ok: "ส่งอีเมลยืนยันอีกครั้งแล้ว" };
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
