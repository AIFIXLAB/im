import { describe, expect, it } from "vitest";
import { restoreState, customerStats, riderReady, actions as A, finance, received, initialState, jobVisible, order, session, tick, unbilled, canOrder, MIN, DAY, WEEK, type DemoState } from "@/demo/engine";

/** QR Payment Spec §12 test scenarios, run against the demo engine */
function setup() {
  const s = initialState();
  const r = s.restaurants[0];
  A.addToCart(s, r.id, { menuId: r.items[0].id, name: r.items[0].name, unit: r.items[0].price, qty: 1, options: [], note: "" });
  A.addToCart(s, r.id, { menuId: r.items[2].id, name: r.items[2].name, unit: r.items[2].price, qty: 1, options: [], note: "" });
  const id = A.placeOrder(s, "");
  return { s, id };
}
const toFoodQr = (s: DemoState, id: string) => { A.merchantAccept(s, id, 15); A.riderAccept(s, id, "d1"); return session(s, order(s, id).foodSessionId)!; };

describe("QR payment flow", () => {
  it("no QR and no charge at order time", () => {
    const { s, id } = setup();
    expect(order(s, id).status).toBe("PENDING_RESTAURANT");
    expect(s.sessions).toHaveLength(0);
  });
  it("T1/T2 food QR only after merchant accepts AND a rider accepts", () => {
    const { s, id } = setup();
    A.merchantAccept(s, id, 15);
    expect(s.sessions).toHaveLength(0);
    A.riderAccept(s, id, "d1");
    const q = session(s, order(s, id).foodSessionId)!;
    expect(q.type).toBe("food"); expect(q.payeeType).toBe("merchant"); expect(q.amount).toBe(order(s, id).foodAmount);
    expect(q.payload).toMatch(/^IM-TEST-QR/);
  });
  it("T3/T4 kitchen cannot start before verified payment; starts after webhook", () => {
    const { s, id } = setup(); const q = toFoodQr(s, id);
    expect(() => A.merchantPrepare(s, id)).toThrow();
    A.payWithWebhook(s, q.id);
    expect(order(s, id).status).toBe("FOOD_PAID");
    A.merchantPrepare(s, id);
    expect(order(s, id).status).toBe("PREPARING");
  });
  it("T5 QR expiry without payment cancels with PAYMENT_TIMEOUT and frees the rider", () => {
    const { s, id } = setup(); toFoodQr(s, id);
    A.timeTravel(s, 11); tick(s);
    expect(order(s, id).status).toBe("CANCELLED"); expect(order(s, id).cancelReason).toBe("PAYMENT_TIMEOUT"); expect(order(s, id).riderId).toBeNull();
  });
  it("T6 paid but webhook late: expiry checks the provider and confirms instead of cancelling", () => {
    const { s, id } = setup(); const q = toFoodQr(s, id);
    A.payWithoutWebhook(s, q.id);
    A.timeTravel(s, 11); tick(s);
    expect(order(s, id).status).toBe("FOOD_PAID");
    A.sendLateWebhook(s, q.id); // arrives later → no second confirmation
    expect(s.transfers.filter((x) => x.sessionId === q.id)).toHaveLength(1);
  });
  it("T7 merchant cancels after payment → refund", () => {
    const { s, id } = setup(); const q = toFoodQr(s, id); A.payWithWebhook(s, q.id);
    A.cancel(s, id, "merchant", "วัตถุดิบหมด");
    expect(s.refunds[0].amount).toBe(q.amount);
  });
  it("T8 rider cancels before pickup → back to the pool, payment kept", () => {
    const { s, id } = setup(); const q = toFoodQr(s, id); A.payWithWebhook(s, q.id);
    A.riderCancel(s, id, "รถเสีย");
    expect(order(s, id).riderId).toBeNull(); expect(order(s, id).status).toBe("FOOD_PAID");
    expect(jobVisible(s, s.riders[1], order(s, id))).toBe(true);
    A.riderAccept(s, id, "d2");
    expect(order(s, id).riderId).toBe("d2"); expect(s.refunds).toHaveLength(0);
  });
  it("T9–T11 pickup (Order ID check) → arrive → delivery QR to rider → handover → DELIVERED", () => {
    const { s, id } = setup(); const q = toFoodQr(s, id); A.payWithWebhook(s, q.id);
    A.merchantPrepare(s, id); A.merchantReady(s, id);
    expect(() => A.merchantHandover(s, id, true, false)).toThrow();
    A.merchantHandover(s, id, true, true);
    expect(() => A.riderRequestDeliveryQr(s, id)).toThrow(); // not at customer yet
    A.riderArrived(s, id); A.riderRequestDeliveryQr(s, id);
    const d = session(s, order(s, id).deliverySessionId)!;
    expect(d.payeeType).toBe("rider"); expect(d.payeeId).toBe("d1"); expect(d.amount).toBe(order(s, id).riderFee);
    expect(() => A.riderHandover(s, id)).toThrow(); // rider cannot self-confirm payment
    A.payWithWebhook(s, d.id); A.riderHandover(s, id);
    expect(order(s, id).status).toBe("DELIVERED");
  });
  it("T12 delivery QR expiry → rider may issue a new one", () => {
    const { s, id } = setup(); const q = toFoodQr(s, id); A.payWithWebhook(s, q.id);
    A.merchantPrepare(s, id); A.merchantReady(s, id); A.merchantHandover(s, id, true, true); A.riderArrived(s, id); A.riderRequestDeliveryQr(s, id);
    A.timeTravel(s, 11); tick(s);
    expect(order(s, id).status).toBe("ARRIVED_AT_CUSTOMER");
    A.riderRequestDeliveryQr(s, id);
    expect(s.sessions.filter((x) => x.type === "delivery")).toHaveLength(2);
  });
  it("T13 duplicate payment → anomaly + automatic refund; forged webhook rejected", () => {
    const { s, id } = setup(); const q = toFoodQr(s, id);
    A.sendForgedWebhook(s, q.id);
    expect(order(s, id).status).toBe("AWAITING_FOOD_PAYMENT");
    A.payWithWebhook(s, q.id); A.payTwice(s, q.id);
    expect(session(s, q.id)!.anomaly).toBe("DUPLICATE_PAYMENT"); expect(s.refunds).toHaveLength(1);
  });
  it("T14 provider outage: no cancellation, no new QR while unknown", () => {
    const { s, id } = setup(); toFoodQr(s, id);
    A.updateSettings(s, { providerDown: true }); A.timeTravel(s, 11); tick(s);
    expect(order(s, id).status).toBe("AWAITING_FOOD_PAYMENT");
    expect(() => A.retryFoodQr(s, id)).toThrow();
    A.updateSettings(s, { providerDown: false }); tick(s);
    expect(order(s, id).status).toBe("CANCELLED"); // verified unpaid only after provider is back
  });
  it("T15 no wallet: food goes straight to the restaurant's account, delivery to the rider's; IM revenue = subscriptions only", () => {
    const { s, id } = setup(); const q = toFoodQr(s, id); A.payWithWebhook(s, q.id);
    expect(s.transfers[0].account).toContain(s.restaurants[0].name);
    expect(received(s, "merchant", "r1").total).toBe(q.amount);
    const f = finance(s);
    expect(f.food).toBe(q.amount); expect(f.imRevenue).toBe(0);
  });
  it("no rider within timeout → cancelled without charge", () => {
    const { s, id } = setup(); A.merchantAccept(s, id, 10);
    s.riders.forEach((r) => (r.online = false));
    A.timeTravel(s, 16); tick(s);
    expect(order(s, id).cancelReason).toBe("NO_RIDER"); expect(s.sessions).toHaveLength(0);
  });
  it("subscription QR renews and reopens an expired shop", () => {
    const s = initialState(); A.expireSubscription(s, "r2"); tick(s);
    expect(s.restaurants[1].open).toBe(false);
    const qid = A.subscriptionQr(s, "r2"); A.payWithWebhook(s, qid);
    A.setOpen(s, "r2", true);
    expect(s.restaurants[1].sub.status).toBe("active"); expect(finance(s).imRevenue).toBe(199);
    void MIN;
  });
});

describe("199/month + 1% per order, weekly bill, rider sign-up and badges", () => {
  const paidOrder = () => { const { s, id } = setup(); const q = toFoodQr(s, id); A.payWithWebhook(s, q.id); return { s, id, q }; };
  it("records 1% of the verified food payment as unbilled commission", () => {
    const { s, q } = paidOrder();
    expect(unbilled(s, "r1")).toBe(Math.round(q.amount) / 100);
  });
  it("reverses the commission when the paid order is cancelled and refunded", () => {
    const { s, id } = paidOrder();
    A.cancel(s, id, "merchant", "ของหมด");
    expect(unbilled(s, "r1")).toBe(0);
  });
  it("Monday billing creates a bill; overdue bill stops orders; paying reopens the shop", () => {
    const { s } = paidOrder();
    A.updateSettings(s, { billMinimum: 0 });
    A.timeTravel(s, (WEEK / MIN)); tick(s);
    const b = s.bills[0];
    expect(b.status).toBe("open"); expect(b.amount).toBeGreaterThan(0); expect(unbilled(s, "r1")).toBe(0);
    expect(new Date(b.cutoff + 7 * 3_600_000).getUTCDay()).toBe(1); // Monday 00:00 Bangkok
    A.timeTravel(s, (4 * DAY) / MIN); tick(s);
    const r = s.restaurants[0];
    expect(canOrder(s, r)).toBe(false);
    expect(() => A.setOpen(s, "r1", true)).toThrow();
    A.payWithWebhook(s, A.billQr(s, b.id));
    expect(b.status).toBe("paid");
    A.setOpen(s, "r1", true); expect(canOrder(s, r)).toBe(r.sub.until > Date.now() + s.clockOffset);
    expect(finance(s).commission).toBe(b.amount);
  });
  it("bill below the minimum rolls over to next week", () => {
    const { s } = paidOrder();
    A.updateSettings(s, { billMinimum: 1000 });
    A.runBillingNow(s);
    expect(s.bills).toHaveLength(0); expect(unbilled(s, "r1")).toBeGreaterThan(0);
  });
  it("no free trial: an approved shop must pay the first month before opening, and gets a stand sign", () => {
    const s = initialState();
    A.approveRestaurant(s, "r11", true, "");
    expect(() => A.setOpen(s, "r11", true)).toThrow();
    A.payWithWebhook(s, A.subscriptionQr(s, "r11"));
    const r = s.restaurants.find((x) => x.id === "r11")!;
    expect(r.sub.status).toBe("active"); expect(r.open).toBe(true); expect(r.sign).toBe("to_make");
    A.markSign(s, "merchant", "r11"); expect(r.sign).toBe("delivered");
  });
  it("rider pays 199 once and must receive the neck badge before going online", () => {
    const s = initialState();
    expect(() => A.setOnline(s, "d11", true)).toThrow();
    A.payWithWebhook(s, A.riderSignupQr(s, "d11"));
    expect(() => A.setOnline(s, "d11", true)).toThrow(); // badge not delivered yet
    A.markSign(s, "rider", "d11");
    A.setOnline(s, "d11", true);
    expect(finance(s).riderSignup).toBe(199);
  });
  it("restaurant must check the rider's neck badge at pickup", () => {
    const { s, id } = paidOrder();
    A.merchantPrepare(s, id); A.merchantReady(s, id);
    expect(() => A.merchantHandover(s, id, false, true)).toThrow();
    A.merchantHandover(s, id, true, true);
    expect(order(s, id).status).toBe("DELIVERING");
  });
  it("delivery QR includes the bank fee so the rider still gets the full rider fee", () => {
    const s = initialState(); A.updateSettings(s, { providerFeePercent: 1.77 });
    const r = s.restaurants[0];
    A.addToCart(s, r.id, { menuId: r.items[0].id, name: r.items[0].name, unit: r.items[0].price, qty: 1, options: [], note: "" });
    const o = order(s, A.placeOrder(s, ""));
    expect(o.deliveryAmount).toBeGreaterThan(o.riderFee);
    expect(o.deliveryAmount * (1 - 0.0177)).toBeGreaterThanOrEqual(o.riderFee - 0.01);
  });
});

describe("max items per order and rider monthly fee", () => {
  it("one order holds at most 10 items; more must be a new order", () => {
    const s = initialState(); const r = s.restaurants[0]; const m = r.items[0];
    A.addToCart(s, r.id, { menuId: m.id, name: m.name, unit: m.price, qty: 10, options: [], note: "" });
    expect(() => A.addToCart(s, r.id, { menuId: m.id, name: m.name, unit: m.price, qty: 1, options: [], note: "x" })).toThrow(/ออเดอร์ใหม่/);
    expect(() => A.setCartQty(s, s.cart.lines[0].key, 11)).toThrow();
    A.placeOrder(s, "");
    A.addToCart(s, r.id, { menuId: m.id, name: m.name, unit: m.price, qty: 3, options: [], note: "" });
    expect(s.cart.lines[0].qty).toBe(3);
  });
  it("rider sign-up covers month 1; after expiry the rider cannot go online until paying 99", () => {
    const s = initialState();
    A.payWithWebhook(s, A.riderSignupQr(s, "d11")); A.markSign(s, "rider", "d11");
    const rd = s.riders.find((x) => x.id === "d11")!;
    expect(riderReady(s, rd)).toBe(true);
    A.timeTravel(s, (31 * DAY) / MIN); tick(s);
    expect(rd.sub.status).toBe("expired");
    expect(() => A.setOnline(s, "d11", true)).toThrow();
    A.payWithWebhook(s, A.riderMonthlyQr(s, "d11"));
    A.setOnline(s, "d11", true);
    expect(finance(s).riderMonthly).toBe(99);
  });
});

describe("customers, promotions, and data saved by older builds", () => {
  it("counts each customer's orders separately and tracks totals", () => {
    const { s, id } = setup();
    expect(order(s, id).customerId).toBe("c1");
    expect(customerStats(s, "c1").list).toHaveLength(1);
    expect(customerStats(s, "c2").list).toHaveLength(0);
  });
  it("promotions only reach customers who opted in", () => {
    const s = initialState();
    const n = A.sendPromotion(s, "ส่งฟรีวันนี้", 0, null);
    expect(n).toBe(2); // c1, c3 opted in; c2 did not
    expect(s.notices.filter((x) => x.targetId === "c2")).toHaveLength(0);
    expect(() => A.sendPromotion(s, "x", 100, null)).toThrow();
    s.actingCustomerId = "c2"; A.setMarketingConsent(s, true);
    expect(A.sendPromotion(s, "ลด 20", 3, null)).toBe(2); // c1 (12 orders) + c2 (3 orders)
  });
  it("repairs data saved by an older build instead of crashing", () => {
    const old = JSON.parse(JSON.stringify(initialState()));
    old.version = 5; delete old.customers; delete old.actingCustomerId;
    old.riders.forEach((r: Record<string, unknown>) => { delete r.sub; delete r.phone; });
    delete old.settings.maxItemsPerOrder;
    const s = restoreState(old)!;
    expect(s).not.toBeNull();
    expect(s.riders[0].sub.status).toBe("active"); expect(s.settings.maxItemsPerOrder).toBe(10); expect(s.customers).toHaveLength(3);
    expect(() => tick(s)).not.toThrow();
    expect(restoreState({ version: 5, riders: "broken" })).toBeNull();
  });
});
