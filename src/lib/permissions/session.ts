import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AppRole, Profile, UserRole } from "@/types/domain";

export interface SessionContext {
  userId: string;
  email: string | null;
  profile: Profile;
  roles: UserRole[];
  isAdmin: boolean;
}

/** Loaded once per request. Authorization is re-checked by RLS/DB functions on every query. */
export const getSession = cache(async (): Promise<SessionContext | null> => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const [{ data: profile }, { data: roles }, { data: isAdmin }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("user_roles").select("role,status").eq("user_id", user.id),
    supabase.rpc("is_admin"),
  ]);
  if (!profile) return null;
  return { userId: user.id, email: user.email ?? null, profile: profile as Profile, roles: (roles ?? []) as UserRole[], isAdmin: Boolean(isAdmin) };
});

export function roleStatus(ctx: SessionContext, role: AppRole) {
  return ctx.roles.find((r) => r.role === role)?.status ?? null;
}

const USABLE = ["active", "approved", "trial", "expired"];

/** Server-side guard for each role area. Admin is verified against admin_users in the database. */
export async function requireRole(role: AppRole, opts: { allowPending?: boolean } = {}) {
  const ctx = await getSession();
  if (!ctx) redirect("/login");
  if (ctx.profile.status === "suspended") redirect("/suspended");
  if (role === "admin") {
    if (!ctx.isAdmin) redirect("/forbidden");
    return ctx;
  }
  const st = roleStatus(ctx, role);
  if (!st) redirect(`/forbidden?role=${role}`);
  if (!USABLE.includes(st) && !(opts.allowPending && (st === "pending" || st === "rejected" || st === "suspended"))) {
    redirect(`/${role}/verification`);
  }
  return ctx;
}

export function homeFor(role: AppRole) {
  return `/${role}`;
}
