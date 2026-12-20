import { describe, expect, it } from "vitest";
import { actions as A, balance, finance, initialState, jobVisible, order, session, tick, MIN, type DemoState } from "@/demo/engine";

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
    expect(s.settlements.filter((x) => x.sessionId === q.id)).toHaveLength(1);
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
    expect(() => A.merchantHandover(s, id, "IM999")).toThrow();
    A.merchantHandover(s, id, order(s, id).no);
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
    A.merchantPrepare(s, id); A.merchantReady(s, id); A.merchantHandover(s, id, order(s, id).no); A.riderArrived(s, id); A.riderRequestDeliveryQr(s, id);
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
  it("T15 finance: food/delivery never counted as IM revenue; withdrawal fee is", () => {
    const { s, id } = setup(); const q = toFoodQr(s, id); A.payWithWebhook(s, q.id);
    A.settleAll(s);
    const bal = balance(s, "merchant", "r1").available;
    A.requestWithdrawal(s, "merchant", "r1", bal);
    A.processWithdrawal(s, s.withdrawals[0].id, true);
    const f = finance(s);
    expect(f.food).toBe(q.amount); expect(f.imRevenue).toBe(20);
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
    expect(s.restaurants[1].sub.status).toBe("active"); expect(finance(s).imRevenue).toBe(399);
    void MIN;
  });
});
