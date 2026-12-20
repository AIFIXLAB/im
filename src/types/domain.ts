export type AppRole = "customer" | "merchant" | "rider" | "admin";
export type AccountStatus = "pending" | "approved" | "active" | "trial" | "expired" | "suspended" | "rejected";
export type OrderStatus =
  | "CREATED" | "PENDING_RESTAURANT" | "ACCEPTED" | "PREPARING" | "READY_FOR_PICKUP" | "SEARCHING_RIDER"
  | "RIDER_ASSIGNED" | "PICKED_UP" | "DELIVERING" | "DELIVERED" | "REJECTED" | "CANCELLED" | "REFUND_PENDING" | "REFUNDED";

export interface Profile { id: string; full_name: string; email: string | null; phone: string | null; avatar_url: string | null; active_role: AppRole; status: AccountStatus }
export interface UserRole { role: AppRole; status: AccountStatus }

export interface Restaurant {
  id: string; owner_id: string; name: string; description: string | null; phone: string | null; email: string | null;
  owner_name: string | null; address_line: string | null; lat: number | null; lng: number | null; category_ids: string[];
  cover_url: string | null; logo_url: string | null; verification_status: string; verification_note: string | null;
  status: "open" | "closed" | "temporarily_closed" | "suspended"; is_accepting_orders: boolean; default_prep_minutes: number;
  rating_avg: number; rating_count: number; zone_id: string | null; is_test: boolean; submitted_at: string | null;
}
export interface MenuItem {
  id: string; restaurant_id: string; category_id: string | null; name: string; description: string | null; price: number;
  image_url: string | null; is_available: boolean; track_stock: boolean; stock_qty: number | null; sold_count: number; sort_order: number;
}
export interface MenuOptionValue { id: string; option_id: string; name: string; price_delta: number; is_available: boolean; sort_order: number }
export interface MenuOption { id: string; menu_item_id: string; name: string; is_required: boolean; min_select: number; max_select: number; sort_order: number; menu_option_values: MenuOptionValue[] }

export interface Order {
  id: string; order_no: string; customer_id: string; restaurant_id: string; rider_id: string | null; status: OrderStatus;
  delivery_address: { label?: string; address_line?: string; details?: string; contact_name?: string; contact_phone?: string };
  delivery_lat: number; delivery_lng: number; pickup_lat: number; pickup_lng: number; distance_km: number;
  food_subtotal: number; food_discount: number; rider_fee: number; delivery_fee: number; delivery_discount: number;
  delivery_discount_sponsor: string | null; total_amount: number; payment_method: string; payment_status: string; is_test: boolean;
  note: string | null; prep_minutes: number | null; cancel_reason: string | null; cancelled_by: string | null; issue_flag: string | null;
  placed_at: string; accepted_at: string | null; ready_at: string | null; assigned_at: string | null; picked_up_at: string | null;
  delivered_at: string | null; cancelled_at: string | null; dispatch_started_at: string | null;
}
export interface OrderItem { id: string; order_id: string; menu_item_id: string | null; item_name: string; unit_price: number; base_price: number;
  options: { option: string; value: string; price_delta: number }[]; quantity: number; line_total: number; note: string | null }
