/**
 * Mirrors the SQL in public.rider_fee_for / public._place_order so the UI can preview numbers.
 * The database is the source of truth; these never decide what is charged.
 */
export function riderFee(distanceKm: number, ratePerKm: number | null, minFee: number | null): number {
  if (ratePerKm == null) throw new Error("RIDER_RATE_NOT_SET");
  if (minFee == null) throw new Error("MIN_RIDER_FEE_NOT_SET");
  return Math.max(Math.round(distanceKm * ratePerKm * 100) / 100, minFee);
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return Math.round(6371 * 2 * Math.asin(Math.sqrt(a)) * 100) / 100;
}

export interface CartLine { unitPrice: number; quantity: number }
export function cartSubtotal(lines: CartLine[]) {
  return Math.round(lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0) * 100) / 100;
}

/** Order money split. Rider always receives the full rider fee; delivery discounts are paid by their sponsor. */
export function settlement(o: { food_subtotal: number; food_discount: number; rider_fee: number; delivery_discount: number; delivery_discount_sponsor: string | null }) {
  const food = o.food_subtotal - o.food_discount;
  const customerPays = food + (o.rider_fee - o.delivery_discount);
  const merchantReceives = food - (o.delivery_discount_sponsor === "merchant" ? o.delivery_discount : 0);
  const platformCost = o.delivery_discount_sponsor === "platform" ? o.delivery_discount : 0;
  return { customerPays, merchantReceives, riderReceives: o.rider_fee, platformCost, platformRevenue: 0 };
}
