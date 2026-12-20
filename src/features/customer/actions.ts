"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { errorMessage } from "@/lib/utils/errors";
import { addressSchema, profileSchema, ticketSchema } from "@/lib/validations/schemas";

type R = { ok: true; data?: unknown } | { ok: false; error: string };

export async function toggleFavorite(target: { restaurant_id?: string; menu_item_id?: string }, on: boolean): Promise<R> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "กรุณาเข้าสู่ระบบ" };
  if (on) {
    const { error } = await supabase.from("customer_favorites").insert({ user_id: user.id, ...target });
    if (error && !/duplicate/.test(error.message)) return { ok: false, error: errorMessage(error) };
  } else {
    let q = supabase.from("customer_favorites").delete().eq("user_id", user.id);
    q = target.restaurant_id ? q.eq("restaurant_id", target.restaurant_id) : q.eq("menu_item_id", target.menu_item_id!);
    const { error } = await q;
    if (error) return { ok: false, error: errorMessage(error) };
  }
  revalidatePath("/customer/favorites");
  return { ok: true };
}

export async function saveAddress(input: unknown): Promise<R> {
  const parsed = addressSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "กรุณาเข้าสู่ระบบ" };
  const { id, ...rest } = parsed.data;
  if (rest.is_default) await supabase.from("customer_addresses").update({ is_default: false }).eq("user_id", user.id);
  const row = { ...rest, user_id: user.id, contact_phone: rest.contact_phone || null };
  const { error } = id
    ? await supabase.from("customer_addresses").update(row).eq("id", id).eq("user_id", user.id)
    : await supabase.from("customer_addresses").insert(row);
  if (error) return { ok: false, error: errorMessage(error) };
  revalidatePath("/customer", "layout");
  return { ok: true };
}

export async function deleteAddress(id: string): Promise<R> {
  const supabase = await createClient();
  const { error } = await supabase.from("customer_addresses").delete().eq("id", id);
  if (error) return { ok: false, error: errorMessage(error) };
  revalidatePath("/customer", "layout");
  return { ok: true };
}

export async function updateProfile(input: unknown): Promise<R> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "กรุณาเข้าสู่ระบบ" };
  const { error } = await supabase.from("profiles").update({ ...parsed.data, phone: parsed.data.phone || null, updated_at: new Date().toISOString() }).eq("id", user.id);
  if (error) return { ok: false, error: errorMessage(error) };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function updateAvatar(url: string): Promise<R> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !url.includes(`/media/${user.id}/`)) return { ok: false, error: "ไฟล์ไม่ถูกต้อง" };
  const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", user.id);
  if (error) return { ok: false, error: errorMessage(error) };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function placeOrder(input: {
  restaurant_id: string; address_id: string; items: { menu_item_id: string; quantity: number; option_value_ids: string[]; note?: string }[];
  coupon: string | null; payment_method: "mock" | "cod"; idempotency_key: string; note: string | null; mock_outcome: "paid" | "failed" | "pending";
}): Promise<R> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("place_order", {
    p_restaurant: input.restaurant_id, p_address: input.address_id, p_items: input.items, p_coupon_code: input.coupon,
    p_payment_method: input.payment_method, p_idempotency_key: input.idempotency_key, p_note: input.note, p_mock_outcome: input.mock_outcome,
  });
  if (error) return { ok: false, error: errorMessage(error) };
  revalidatePath("/customer/orders");
  return { ok: true, data };
}

export async function quoteDelivery(restaurantId: string, lat: number, lng: number): Promise<R> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("quote_delivery", { p_restaurant: restaurantId, p_lat: lat, p_lng: lng });
  if (error) return { ok: false, error: errorMessage(error) };
  return { ok: true, data };
}

/** Re-reads current menu prices/availability so the cart preview matches what the server will charge */
export async function validateCart(restaurantId: string, itemIds: string[]): Promise<R> {
  const supabase = await createClient();
  const [{ data: items }, { data: open }] = await Promise.all([
    supabase.from("menu_items").select("id,name,price,is_available,track_stock,stock_qty,menu_options(id,menu_option_values(id,price_delta,is_available))").in("id", itemIds).eq("restaurant_id", restaurantId),
    supabase.rpc("restaurant_can_accept_orders", { p_restaurant: restaurantId }),
  ]);
  return { ok: true, data: { items: items ?? [], open: Boolean(open) } };
}

export async function submitReview(orderId: string, restaurantRating: number, riderRating: number | null, comment: string): Promise<R> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_review", { p_order: orderId, p_restaurant_rating: restaurantRating, p_rider_rating: riderRating, p_comment: comment || null });
  if (error) return { ok: false, error: errorMessage(error) };
  revalidatePath("/customer/reviews");
  revalidatePath(`/customer/tracking/${orderId}`);
  return { ok: true };
}

export async function createTicket(role: string, input: unknown): Promise<R> {
  const parsed = ticketSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_support_ticket", {
    p_role: role, p_category: parsed.data.category, p_subject: parsed.data.subject, p_body: parsed.data.body, p_order: parsed.data.order_id || null,
  });
  if (error) return { ok: false, error: errorMessage(error) };
  revalidatePath(`/${role}/support`);
  return { ok: true, data };
}

export async function replyTicket(ticketId: string, body: string, path: string): Promise<R> {
  if (!body.trim()) return { ok: false, error: "กรุณาพิมพ์ข้อความ" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("add_support_message", { p_ticket: ticketId, p_body: body.trim().slice(0, 4000) });
  if (error) return { ok: false, error: errorMessage(error) };
  revalidatePath(path);
  return { ok: true };
}

export async function markNotificationsRead(path: string): Promise<R> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "กรุณาเข้าสู่ระบบ" };
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
  if (error) return { ok: false, error: errorMessage(error) };
  revalidatePath(path);
  return { ok: true };
}
