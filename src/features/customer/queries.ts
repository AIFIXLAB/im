import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { FeedRestaurant } from "@/components/cards/restaurant-card";

export async function getDefaultAddress(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("customer_addresses").select("*").eq("user_id", userId)
    .order("is_default", { ascending: false }).order("created_at").limit(1).maybeSingle();
  return data as null | { id: string; label: string; label_name: string | null; address_line: string; lat: number; lng: number };
}

export async function getFeed(opts: { lat?: number; lng?: number; search?: string; category?: string }) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("restaurants_feed", {
    p_lat: opts.lat ?? null, p_lng: opts.lng ?? null, p_search: opts.search ?? null, p_category: opts.category ?? null,
  });
  if (error) throw error;
  return (data ?? []) as FeedRestaurant[];
}

export const LABEL_TH: Record<string, string> = { home: "บ้าน", work: "ที่ทำงาน", other: "อื่น ๆ" };
