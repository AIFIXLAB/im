"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { errorMessage } from "@/lib/utils/errors";

type R = { ok: true; data?: unknown } | { ok: false; error: string };
async function rpc(fn: string, args: Record<string, unknown>, path: string): Promise<R> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) return { ok: false, error: errorMessage(error) };
  revalidatePath(path);
  return { ok: true, data };
}

const num = z.union([z.coerce.number(), z.literal("")]).transform((v) => (v === "" ? null : v));
const zoneSchema = z.object({
  id: z.string().uuid().optional(), name: z.string().trim().min(2), center_lat: num, center_lng: num,
  radius_km: z.coerce.number().positive().max(100), max_delivery_km: num, min_rider_fee: num, is_active: z.boolean(),
});
export async function saveZone(input: unknown, reason: string): Promise<R> {
  const p = zoneSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "ข้อมูลพื้นที่ไม่ถูกต้อง" };
  return rpc("admin_save_zone", { p: p.data, p_reason: reason }, "/admin/service-zones");
}

/** Settings are typed: number fields accept a number or empty (= not decided → feature blocked) */
export async function updateSetting(key: string, raw: string, kind: "number" | "boolean", reason: string): Promise<R> {
  let value: unknown = null;
  if (kind === "boolean") value = raw === "true";
  else if (raw.trim() !== "") { const n = Number(raw); if (!Number.isFinite(n) || n < 0) return { ok: false, error: "ต้องเป็นตัวเลขที่ไม่ติดลบ" }; value = n; }
  return rpc("admin_update_setting", { p_key: key, p_value: value, p_reason: reason }, "/admin/settings");
}

export async function saveCategory(input: { id?: string; slug: string; name_th: string; name_en?: string; sort_order?: number; is_active: boolean }): Promise<R> {
  if (!/^[a-z0-9-]{2,40}$/.test(input.slug) || !input.name_th.trim()) return { ok: false, error: "slug ต้องเป็น a-z 0-9 - และต้องมีชื่อภาษาไทย" };
  return rpc("admin_save_category", { p: input }, "/admin/settings");
}

export async function addExpense(category: string, amount: number, date: string, note: string): Promise<R> {
  if (!category.trim() || !(amount > 0)) return { ok: false, error: "กรุณากรอกหมวดและจำนวนเงิน" };
  return rpc("admin_add_expense", { p_category: category.trim(), p_amount: amount, p_date: date || null, p_note: note || null }, "/admin/financial");
}

export async function grantAdmin(email: string, level: string, reason: string): Promise<R> {
  return rpc("admin_grant_admin", { p_email: email, p_level: level, p_reason: reason }, "/admin/staff");
}

export async function updateTicket(id: string, status: string | null, assign: string | null, priority: string | null): Promise<R> {
  return rpc("admin_update_ticket", { p_ticket: id, p_status: status, p_assign: assign, p_priority: priority }, "/admin/support");
}
