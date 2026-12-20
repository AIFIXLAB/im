import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession, roleStatus } from "@/lib/permissions/session";
import type { Restaurant } from "@/types/domain";

export type MerchantPerm = "view_orders" | "accept_orders" | "manage_menu" | "view_reports";
const ALL: MerchantPerm[] = ["view_orders", "accept_orders", "manage_menu", "view_reports"];

/** Resolves the restaurant the signed-in user operates (owner first, then staff) and their permissions. */
export async function getMerchant(opts: { need?: MerchantPerm; allowUnapproved?: boolean } = {}) {
  const ctx = await getSession();
  if (!ctx) redirect("/login?next=/merchant");
  const supabase = await createClient();
  const { data: owned } = await supabase.from("restaurants").select("*").eq("owner_id", ctx.userId).order("created_at").limit(1).maybeSingle();
  let restaurant = owned as Restaurant | null;
  let perms: MerchantPerm[] = ALL;
  const isOwner = Boolean(owned);
  if (!restaurant) {
    const { data: staff } = await supabase.from("merchant_staff").select("permissions, restaurants(*)").eq("user_id", ctx.userId).eq("is_active", true).limit(1).maybeSingle();
    if (staff?.restaurants) { restaurant = staff.restaurants as unknown as Restaurant; perms = staff.permissions as MerchantPerm[]; }
  }
  if (!restaurant) redirect(roleStatus(ctx, "merchant") ? "/merchant/onboarding" : "/forbidden?role=merchant");
  if (!opts.allowUnapproved && restaurant.verification_status !== "approved") redirect("/merchant/verification");
  if (restaurant.status === "suspended" && !opts.allowUnapproved) redirect("/merchant/verification");
  if (opts.need && !perms.includes(opts.need)) redirect("/merchant?denied=1");
  const { data: sub } = await supabase.from("subscriptions").select("*").eq("restaurant_id", restaurant.id).maybeSingle();
  return { ctx, restaurant, perms, isOwner, subscription: sub as null | { status: string; trial_start: string | null; trial_end: string | null; paid_start: string | null; current_period_end: string | null; monthly_fee: number } };
}
