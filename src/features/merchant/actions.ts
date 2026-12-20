"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { errorMessage } from "@/lib/utils/errors";
import { couponSchema, menuItemSchema, merchantApplicationSchema, optionGroupSchema, promotionSchema, restaurantSettingsSchema } from "@/lib/validations/schemas";

type R = { ok: true; data?: unknown } | { ok: false; error: string };
const fail = (e: unknown): R => ({ ok: false, error: errorMessage(e) });

export async function submitMerchantApplication(input: unknown): Promise<R> {
  const parsed = merchantApplicationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("merchant_submit_application", { p: parsed.data });
  if (error) return fail(error);
  await supabase.rpc("switch_active_role", { p_role: "merchant" });
  revalidatePath("/merchant", "layout");
  return { ok: true, data };
}

/** Registers an already-uploaded private document. The path must sit in the caller's own folder. */
export async function registerDocument(kind: "restaurant" | "rider", ownerId: string, docType: string, path: string): Promise<R> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !path.startsWith(`${user.id}/`)) return { ok: false, error: "ไฟล์ไม่ถูกต้อง" };
  const { error } = kind === "restaurant"
    ? await supabase.from("restaurant_documents").insert({ restaurant_id: ownerId, doc_type: docType, storage_path: path })
    : await supabase.from("rider_documents").insert({ rider_id: user.id, doc_type: docType, storage_path: path });
  if (error) return fail(error);
  revalidatePath(kind === "restaurant" ? "/merchant/verification" : "/rider/documents");
  return { ok: true };
}

export async function saveMenuItem(input: unknown): Promise<R> {
  const parsed = menuItemSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { id, ...row } = parsed.data;
  const payload = { ...row, stock_qty: row.track_stock ? row.stock_qty ?? 0 : null, updated_at: new Date().toISOString() };
  const res = id
    ? await supabase.from("menu_items").update(payload).eq("id", id).eq("restaurant_id", row.restaurant_id).select("id").single()
    : await supabase.from("menu_items").insert({ ...row, stock_qty: payload.stock_qty }).select("id").single();
  if (res.error) return fail(res.error);
  revalidatePath("/merchant/menu");
  return { ok: true, data: res.data };
}

export async function deleteMenuItem(id: string): Promise<R> {
  const supabase = await createClient();
  const { error, count } = await supabase.from("menu_items").delete({ count: "exact" }).eq("id", id);
  if (error) return fail(error);
  if (!count) return { ok: false, error: "คุณไม่มีสิทธิ์ทำรายการนี้" };
  revalidatePath("/merchant/menu");
  return { ok: true };
}

export async function toggleMenuAvailability(id: string, available: boolean): Promise<R> {
  const supabase = await createClient();
  const { error, count } = await supabase.from("menu_items").update({ is_available: available }, { count: "exact" }).eq("id", id);
  if (error) return fail(error);
  if (!count) return { ok: false, error: "คุณไม่มีสิทธิ์ทำรายการนี้" };
  revalidatePath("/merchant/menu");
  return { ok: true };
}

export async function addOptionGroup(input: unknown): Promise<R> {
  const parsed = optionGroupSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const v = parsed.data;
  const { data: opt, error } = await supabase.from("menu_options").insert({
    menu_item_id: v.menu_item_id, name: v.name, is_required: v.is_required, min_select: v.is_required ? 1 : 0, max_select: v.max_select,
  }).select("id").single();
  if (error) return fail(error);
  const { error: e2 } = await supabase.from("menu_option_values").insert(v.values.map((x, i) => ({ option_id: opt.id, name: x.name, price_delta: x.price_delta, sort_order: i })));
  if (e2) { await supabase.from("menu_options").delete().eq("id", opt.id); return fail(e2); }
  revalidatePath("/merchant/menu");
  return { ok: true };
}

export async function deleteOptionGroup(id: string): Promise<R> {
  const supabase = await createClient();
  const { error } = await supabase.from("menu_options").delete().eq("id", id);
  if (error) return fail(error);
  revalidatePath("/merchant/menu");
  return { ok: true };
}

export async function toggleOptionValue(id: string, available: boolean): Promise<R> {
  const supabase = await createClient();
  const { error } = await supabase.from("menu_option_values").update({ is_available: available }).eq("id", id);
  if (error) return fail(error);
  revalidatePath("/merchant/menu");
  return { ok: true };
}

export async function saveMenuCategory(restaurantId: string, name: string, id?: string, sort?: number): Promise<R> {
  const n = name.trim();
  if (!n || n.length > 60) return { ok: false, error: "ชื่อหมวดไม่ถูกต้อง" };
  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("menu_categories").update({ name: n, sort_order: sort ?? 0 }).eq("id", id)
    : await supabase.from("menu_categories").insert({ restaurant_id: restaurantId, name: n, sort_order: sort ?? 99 });
  if (error) return fail(error);
  revalidatePath("/merchant/categories"); revalidatePath("/merchant/menu");
  return { ok: true };
}

export async function deleteMenuCategory(id: string): Promise<R> {
  const supabase = await createClient();
  const { error } = await supabase.from("menu_categories").delete().eq("id", id);
  if (error) return fail(error);
  revalidatePath("/merchant/categories"); revalidatePath("/merchant/menu");
  return { ok: true };
}

export async function saveRestaurantSettings(restaurantId: string, input: unknown): Promise<R> {
  const parsed = restaurantSettingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error, count } = await supabase.from("restaurants").update({ ...parsed.data, updated_at: new Date().toISOString() }, { count: "exact" }).eq("id", restaurantId);
  if (error) return fail(error);
  if (!count) return { ok: false, error: "เฉพาะเจ้าของร้านเท่านั้นที่แก้ไขข้อมูลร้านได้" };
  revalidatePath("/merchant", "layout");
  return { ok: true };
}

export async function updateRestaurantImage(restaurantId: string, url: string): Promise<R> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !url.includes(`/media/${user.id}/`)) return { ok: false, error: "ไฟล์ไม่ถูกต้อง" };
  const { error } = await supabase.from("restaurants").update({ cover_url: url }).eq("id", restaurantId);
  if (error) return fail(error);
  revalidatePath("/merchant", "layout");
  return { ok: true };
}

type Hours = { day_of_week: number; open_time: string; close_time: string; is_closed: boolean }[];
export async function saveHours(restaurantId: string, weekly: Hours, specials: { special_date: string; is_closed: boolean; open_time?: string; close_time?: string; note?: string }[]): Promise<R> {
  const t = /^\d{2}:\d{2}$/;
  if (weekly.some((h) => !h.is_closed && (!t.test(h.open_time) || !t.test(h.close_time) || h.open_time >= h.close_time))) return { ok: false, error: "เวลาเปิด-ปิดไม่ถูกต้อง" };
  const supabase = await createClient();
  const { error: e1 } = await supabase.from("restaurant_hours").delete().eq("restaurant_id", restaurantId);
  if (e1) return fail(e1);
  const rows = [
    ...weekly.map((h) => ({ restaurant_id: restaurantId, day_of_week: h.day_of_week, open_time: h.is_closed ? null : h.open_time, close_time: h.is_closed ? null : h.close_time, is_closed: h.is_closed })),
    ...specials.filter((s) => s.special_date).map((s) => ({ restaurant_id: restaurantId, special_date: s.special_date, is_closed: s.is_closed, open_time: s.is_closed ? null : s.open_time, close_time: s.is_closed ? null : s.close_time, note: s.note ?? null })),
  ];
  const { error } = await supabase.from("restaurant_hours").insert(rows);
  if (error) return fail(error);
  revalidatePath("/merchant/settings");
  return { ok: true };
}

export async function addStaff(restaurantId: string, email: string, permissions: string[]): Promise<R> {
  if (!permissions.length) return { ok: false, error: "เลือกสิทธิ์อย่างน้อย 1 รายการ" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("merchant_add_staff", { p_restaurant: restaurantId, p_email: email, p_permissions: permissions });
  if (error) return fail(error);
  revalidatePath("/merchant/staff");
  return { ok: true };
}

export async function savePromotion(input: unknown): Promise<R> {
  const parsed = promotionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.rpc("merchant_save_promotion", { p: { ...parsed.data, ends_at: parsed.data.ends_at || null } });
  if (error) return fail(error);
  revalidatePath("/merchant/promotions");
  return { ok: true };
}

export async function togglePromotion(id: string, restaurantId: string, active: boolean): Promise<R> {
  const supabase = await createClient();
  const { data: p } = await supabase.from("promotions").select("*").eq("id", id).single();
  if (!p) return { ok: false, error: "ไม่พบข้อมูล" };
  const { error } = await supabase.rpc("merchant_save_promotion", { p: { ...p, restaurant_id: restaurantId, is_active: active } });
  if (error) return fail(error);
  revalidatePath("/merchant/promotions");
  return { ok: true };
}

export async function createCoupon(input: unknown): Promise<R> {
  const parsed = couponSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.rpc("merchant_create_coupon", { p: { ...parsed.data, ends_at: parsed.data.ends_at || null } });
  if (error) return fail(error);
  revalidatePath("/merchant/promotions");
  return { ok: true };
}
