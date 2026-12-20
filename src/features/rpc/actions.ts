"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { errorMessage, GENERIC } from "@/lib/utils/errors";

/**
 * Generic bridge from UI buttons to database functions.
 * Only allow-listed functions can be invoked; each function re-checks the caller's permission in SQL.
 */
const ALLOWED = new Set([
  "switch_active_role", "request_role",
  "merchant_accept_order", "merchant_reject_order", "merchant_start_preparing", "merchant_mark_ready", "merchant_set_open",
  "merchant_renew_subscription", "merchant_remove_staff", "merchant_toggle_coupon",
  "cancel_order", "rider_set_online", "rider_update_location", "rider_accept_job", "rider_decline_job", "rider_confirm_pickup", "rider_confirm_delivery",
  "admin_review_restaurant", "admin_review_rider", "admin_set_restaurant_status", "admin_set_rider_suspended",
  "admin_set_customer_status", "admin_update_setting", "admin_review_promotion", "admin_update_ticket",
  "admin_mark_rider_payout_paid", "admin_hide_review", "admin_revoke_admin",
  "refresh_subscriptions",
  "test_create_order", "test_advance_merchant", "test_set_payment", "test_set_rider_online", "test_assign_rider",
  "test_simulate_travel", "test_rider_pickup", "test_complete_delivery", "test_expire_subscription", "test_reset_data", "seed_test_data",
  "test_make_rider", "test_create_restaurant", "test_create_menu_item", "test_prepare_customer",
]);

export type RpcResult<T = unknown> = { ok: true; data: T } | { ok: false; error: string };

export async function runRpc<T = unknown>(fn: string, args: Record<string, unknown>, revalidate?: string | string[]): Promise<RpcResult<T>> {
  if (!ALLOWED.has(fn)) return { ok: false, error: "คำสั่งไม่ได้รับอนุญาต" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    const msg = errorMessage(error);
    // unexpected failures (not business-rule codes) go to the Error Log in the Test Control Center
    if (msg === GENERIC) await supabase.rpc("report_error", { p_event: `RPC_FAILED:${fn}`, p_payload: { message: error.message, code: error.code } });
    return { ok: false, error: msg };
  }
  for (const p of ([] as string[]).concat(revalidate ?? [])) revalidatePath(p, "layout");
  return { ok: true, data: data as T };
}
