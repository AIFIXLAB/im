import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/permissions/session";

export interface Rider { user_id: string; full_name: string; phone: string | null; address_line: string | null; vehicle: string; license_plate: string | null;
  payout_bank: string | null; payout_account_name: string | null; payout_account_last4: string | null; verification_status: string; verification_note: string | null;
  is_online: boolean; is_suspended: boolean; rating_avg: number; rating_count: number; submitted_at: string | null }

export async function getRider(opts: { allowUnapproved?: boolean } = {}) {
  const ctx = await getSession();
  if (!ctx) redirect("/login?next=/rider");
  const supabase = await createClient();
  const { data } = await supabase.from("riders").select("*").eq("user_id", ctx.userId).maybeSingle();
  if (!data) redirect("/rider/onboarding");
  const rider = data as Rider;
  if (!opts.allowUnapproved && (rider.verification_status !== "approved" || rider.is_suspended)) redirect("/rider/verification");
  return { ctx, rider };
}
