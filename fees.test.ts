import { describe, expect, it } from "vitest";
import { cartSubtotal, haversineKm, riderFee, settlement } from "@/lib/calculations/fees";

describe("rider fee (spec 8.3 / 11.3)", () => {
  it("is distance × rate", () => expect(riderFee(6, 5, 25)).toBe(30));
  it("never goes below the admin minimum", () => expect(riderFee(1.2, 5, 25)).toBe(25));
  it("refuses to guess an unset minimum", () => expect(() => riderFee(3, 5, null)).toThrow("MIN_RIDER_FEE_NOT_SET"));
  it("refuses to guess an unset rate", () => expect(() => riderFee(3, null, 25)).toThrow("RIDER_RATE_NOT_SET"));
});

describe("settlement", () => {
  const base = { food_subtotal: 233, food_discount: 20, rider_fee: 30, delivery_discount: 0, delivery_discount_sponsor: null };
  it("platform takes nothing from an order", () => expect(settlement(base).platformRevenue).toBe(0));
  it("merchant gets food net of its own promotions (no GP)", () => expect(settlement(base).merchantReceives).toBe(213));
  it("free-delivery coupon sponsored by merchant: rider still paid in full", () => {
    const s = settlement({ ...base, delivery_discount: 30, delivery_discount_sponsor: "merchant" });
    expect(s.riderReceives).toBe(30); expect(s.customerPays).toBe(213); expect(s.merchantReceives).toBe(183); expect(s.platformCost).toBe(0);
  });
  it("platform-sponsored discount is a platform cost, not a rider cut", () => {
    const s = settlement({ ...base, delivery_discount: 10, delivery_discount_sponsor: "platform" });
    expect(s.riderReceives).toBe(30); expect(s.platformCost).toBe(10);
  });
});

describe("distance", () => {
  it("haversine ~1.1 km for 0.01° lat", () => expect(haversineKm(13.71, 100.4, 13.72, 100.4)).toBeCloseTo(1.11, 1));
  it("cart subtotal", () => expect(cartSubtotal([{ unitPrice: 94, quantity: 2 }, { unitPrice: 45, quantity: 1 }])).toBe(233));
});
