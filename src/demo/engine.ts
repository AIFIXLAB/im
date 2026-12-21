/**
 * IM DEMO ENGINE — runs entirely in the browser (no Supabase, no server state).
 * Implements the business rules of the QR Payment Spec V1.0 so screens can be tested on Vercel alone:
 *   order → merchant accepts → rider accepts → FOOD QR → paid (verified) → prepare → ready → pickup (Order ID check)
 *   → rider arrives → DELIVERY QR → paid (verified) → handover → DELIVERED
 * NO WALLET: money never rests in IM. Food money goes straight to the restaurant's linked bank account,
 * delivery money straight to the rider's linked account (via the payment provider).
 * IM revenue: merchant membership (no free trial, paid at sign-up), a % commission per paid order billed every Monday
 * (QR to IM, overdue → shop stops taking orders), and a one-time rider sign-up fee. Sign-up includes a shop stand / rider hanging sign.
 * The "payment provider" here is a mock. QR payloads are NOT real PromptPay codes, so no real money can move.
 */
import seed from "./seed-data.json";

export type DemoRole = "customer" | "merchant" | "rider" | "admin";
export type OrderStatus =
  | "PENDING_RESTAURANT" | "SEARCHING_RIDER" | "AWAITING_FOOD_PAYMENT" | "FOOD_PAID" | "PREPARING" | "READY_FOR_PICKUP"
  | "DELIVERING" | "ARRIVED_AT_CUSTOMER" | "AWAITING_DELIVERY_PAYMENT" | "DELIVERY_PAID" | "DELIVERED" | "REJECTED" | "CANCELLED";
export type QrType = "food" | "delivery" | "subscription" | "commission" | "rider_signup" | "rider_monthly";
export interface Membership { status: "unpaid" | "active" | "expired"; until: number; lastReminder?: number }
export type SignStatus = "none" | "to_make" | "delivered";
export type QrStatus = "pending" | "paid" | "expired" | "cancelled" | "unknown";

export interface MenuItem { id: string; name: string; price: number; image: string; available: boolean }
export interface Restaurant {
  id: string; name: string; description: string; categories: string[]; lat: number; lng: number; cover: string; rating: number; ratingCount: number; account: BankAccount;
  items: MenuItem[]; open: boolean; verification: "approved" | "pending" | "rejected";
  sub: { status: "unpaid" | "active" | "expired"; until: number; lastReminder?: number }; sign: SignStatus;
}
export interface Rider { id: string; name: string; lat: number; lng: number; online: boolean; approved: boolean; suspended: boolean; account: BankAccount; signupPaid: boolean; sign: SignStatus; badgeNo: string; phone: string; sub: Membership }
export interface OrderLine { menuId: string; name: string; unit: number; qty: number; options: string[]; note: string }
export interface HistoryEntry { status: OrderStatus | "NOTE"; at: number; by: DemoRole | "system"; reason?: string }
export interface Order {
  id: string; no: string; customerId: string; restaurantId: string; riderId: string | null; status: OrderStatus; lines: OrderLine[];
  foodSubtotal: number; foodDiscount: number; foodAmount: number; riderFee: number; deliveryAmount: number; distanceKm: number;
  address: string; addressLat: number; addressLng: number; note: string; prepMinutes: number;
  placedAt: number; dispatchAt: number | null; needsRider: boolean; issue: string | null; cancelReason: string | null;
  foodSessionId: string | null; deliverySessionId: string | null; history: HistoryEntry[]; reviewed: boolean;
}
export interface QrSession {
  id: string; txId: string; token: string; type: QrType; orderId: string | null; restaurantId: string | null;
  payeeType: "merchant" | "rider" | "platform"; payeeId: string; amount: number; status: QrStatus; createdAt: number; expiresAt: number;
  refId: string | null; payeeAccount: string; paidAt: number | null; providerRef: string; payload: string; anomaly: string | null; paymentsAtProvider: number; webhookReceived: boolean;
}
export interface Refund { id: string; sessionId: string; orderId: string | null; amount: number; reason: string; status: "pending" | "completed"; at: number; from: string }
export interface BankAccount { bank: string; last4: string; name: string }
/** Direct credit to the payee's linked account (no wallet, no balance held by IM) */
export interface Transfer { id: string; sessionId: string; payeeType: "merchant" | "rider" | "platform"; payeeId: string; amount: number; providerFee: number; account: string; at: number }
/** 1% (configurable) of each verified food payment, owed by the restaurant. Negative = reversal after refund. */
export interface Commission { id: string; restaurantId: string; orderId: string; base: number; amount: number; at: number; billId: string | null }
export interface Bill { id: string; no: string; restaurantId: string; cutoff: number; amount: number; orders: number; status: "open" | "paid"; createdAt: number; dueAt: number; sessionId: string | null; overdueNotified?: boolean }
export interface Webhook { id: string; eventId: string; txId: string; event: string; signatureValid: boolean; duplicate: boolean; result: string; at: number }
export interface LogEntry { id: string; at: number; kind: "payment" | "admin" | "event" | "error"; text: string; ref?: string }
export interface Notice { id: string; role: DemoRole; targetId: string; text: string; at: number; orderId?: string; read: boolean }
export interface Address { id: string; label: string; line: string; lat: number; lng: number }
export interface CartLine extends OrderLine { key: string }

export interface DemoSettings {
  riderRatePerKm: number; riderMinFee: number | null; qrExpiryMinutes: number; riderSearchTimeoutMin: number | null;
  merchantMonthlyFee: number; commissionPercent: number | null; billGraceDays: number; billMinimum: number; riderSignupFee: number; riderMonthlyFee: number; maxItemsPerOrder: number | null;
  providerFeePercent: number | null; providerDown: boolean;
  maxDeliveryKm: number | null; dispatchInitialKm: number; dispatchStepKm: number; dispatchStepMin: number; dispatchMaxKm: number;
}
/** Customer account. Marketing messages only go to customers who opted in (PDPA consent), default off. */
export interface Customer { id: string; name: string; phone: string; email: string; joinedAt: number; marketingConsent: boolean;
  /** orders made before this demo session (simulated history) */ past: { orders: number; spent: number; lastAt: number | null } }
export interface Promotion { id: string; text: string; at: number; target: string; sent: number }
export interface DemoState {
  version: 6; clockOffset: number; seq: number; billSeq: number; billedThrough: number;
  settings: DemoSettings; restaurants: Restaurant[]; riders: Rider[]; orders: Order[]; sessions: QrSession[];
  refunds: Refund[]; transfers: Transfer[]; commissions: Commission[]; bills: Bill[]; webhooks: Webhook[]; logs: LogEntry[]; notices: Notice[];
  addresses: Address[]; selectedAddressId: string; cart: { restaurantId: string | null; lines: CartLine[] };
  favorites: string[]; actingRestaurantId: string; actingRiderId: string; actingCustomerId: string; customers: Customer[]; promotions: Promotion[];
}

export class DemoError extends Error {}
const fail = (msg: string): never => { throw new DemoError(msg); };

export const DAY = 86_400_000;
export const MIN = 60_000;
export const now = (s: DemoState) => Date.now() + s.clockOffset;
export const WEEK = 7 * DAY;
const BKK = 7 * 3_600_000;
/** Start of the current week = Monday 00:00 Asia/Bangkok (1970-01-05 was a Monday) */
export const weekStart = (t: number) => Math.floor((t + BKK - 4 * DAY) / WEEK) * WEEK + 4 * DAY - BKK;

const BANKS = ["กสิกรไทย", "ไทยพาณิชย์", "กรุงเทพ", "กรุงไทย", "กรุงศรีอยุธยา", "ทหารไทยธนชาต", "ออมสิน"];
export const accountLabel = (a: BankAccount) => `${a.bank} xxx-x-x${a.last4} (${a.name})`;

// ---------- seed ----------
/** Loads data saved by an older demo build: fills fields added later from defaults; returns null if it cannot be used */
export function restoreState(raw: unknown): DemoState | null {
  try {
    const p = raw as Partial<DemoState> & Record<string, unknown>;
    if (!p || typeof p !== "object" || typeof p.version !== "number" || p.version < 5) return null;
    const base = initialState() as unknown as Record<string, unknown>;
    const out = { ...base, ...p } as Record<string, unknown>;
    out.settings = { ...(base.settings as object), ...(p.settings ?? {}) };
    const fill = <T extends { id: string }>(list: T[] | undefined, defs: T[]) =>
      (list ?? defs).map((x, i) => ({ ...(defs.find((d) => d.id === x.id) ?? defs[Math.min(i, defs.length - 1)]), ...x }));
    const b = base as unknown as DemoState;
    out.restaurants = fill(p.restaurants, b.restaurants);
    out.riders = fill(p.riders, b.riders);
    out.customers = fill(p.customers, b.customers);
    out.orders = (p.orders ?? []).map((o) => ({ ...o, customerId: o.customerId ?? "c1" }));
    out.version = 6;
    const s = out as unknown as DemoState;
    tick(structuredClone(s)); // must run without errors, otherwise start fresh
    return s;
  } catch { return null; }
}

export function initialState(): DemoState {
  const t = Date.now();
  const restaurants: Restaurant[] = seed.restaurants.map((r, i) => ({
    ...r, items: r.items.map((m) => ({ ...m, available: true })), open: i !== 9, verification: "approved",
    account: { bank: BANKS[i % BANKS.length], last4: String(1000 + i * 731).slice(-4), name: r.name },
    sub: { status: "active", until: t + (i === 2 ? 2 : 30 - i) * DAY }, sign: "delivered",
  }));
  restaurants.push({ id: "r11", name: "ร้านใหม่รอตรวจ", description: "ร้านสมัครใหม่ (รอแอดมินอนุมัติ)", categories: ["thai"], lat: 13.714, lng: 100.408,
    cover: "/assets/illustrations/shop.webp", rating: 0, ratingCount: 0, items: [], account: { bank: "กสิกรไทย", last4: "0000", name: "ร้านใหม่รอตรวจ" }, open: false, verification: "pending", sub: { status: "unpaid", until: t }, sign: "none" });
  return {
    version: 6, clockOffset: 0, seq: 10000001, billSeq: 1, billedThrough: weekStart(t),
    settings: { riderRatePerKm: 5, riderMinFee: 25, qrExpiryMinutes: 10, riderSearchTimeoutMin: 15, merchantMonthlyFee: 199,
      commissionPercent: 1, billGraceDays: 3, billMinimum: 50, riderSignupFee: 199, riderMonthlyFee: 99, maxItemsPerOrder: 10, providerFeePercent: null, providerDown: false, maxDeliveryKm: 8, dispatchInitialKm: 3, dispatchStepKm: 1, dispatchStepMin: 2, dispatchMaxKm: 10 },
    restaurants,
    riders: [
      ...seed.riders.map((r, i) => ({ ...r, approved: true, suspended: false, signupPaid: true, sign: "delivered" as SignStatus, badgeNo: `R-${String(i + 1).padStart(4, "0")}`, phone: `080-000-00${String(i + 1).padStart(2, "0")}`, sub: { status: "active" as const, until: t + (25 - i) * DAY }, account: { bank: BANKS[(i + 3) % BANKS.length], last4: String(2000 + i * 457).slice(-4), name: r.name } })),
      { id: "d11", name: "ไรเดอร์ใหม่ (ทดสอบสมัคร)", lat: 13.713, lng: 100.409, online: false, approved: true, suspended: false, signupPaid: false, sign: "none", badgeNo: "R-0011", phone: "080-000-0011", sub: { status: "unpaid", until: t }, account: { bank: "ออมสิน", last4: "5511", name: "ไรเดอร์ใหม่" } },
    ],
    orders: [], sessions: [], refunds: [], transfers: [], commissions: [], bills: [], webhooks: [], logs: [], notices: [],
    addresses: [
      { id: "a1", label: "บ้าน", line: "ซอยเพชรเกษม 63 แขวงบางแค (บ้านเลขที่ 99)", lat: 13.718, lng: 100.414 },
      { id: "a2", label: "ที่ทำงาน", line: "ถนนกาญจนาภิเษก บางแค ตึก A ชั้น 3", lat: 13.702, lng: 100.4 },
    ],
    selectedAddressId: "a1", cart: { restaurantId: null, lines: [] }, favorites: [], actingRestaurantId: "r1", actingRiderId: "d1", actingCustomerId: "c1", promotions: [],
    customers: [
      { id: "c1", name: "สมใจ รักอิ่ม", phone: "081-000-0001", email: "customer01@im.local", joinedAt: t - 90 * DAY, marketingConsent: true, past: { orders: 12, spent: 2140, lastAt: t - 3 * DAY } },
      { id: "c2", name: "มานี ชอบกิน", phone: "081-000-0002", email: "customer02@im.local", joinedAt: t - 40 * DAY, marketingConsent: false, past: { orders: 3, spent: 450, lastAt: t - 20 * DAY } },
      { id: "c3", name: "ปิติ หิวบ่อย", phone: "081-000-0003", email: "customer03@im.local", joinedAt: t - 2 * DAY, marketingConsent: true, past: { orders: 0, spent: 0, lastAt: null } },
    ],
  };
}

// ---------- helpers ----------
const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 10)}`;
const token = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
const round2 = (n: number) => Math.round(n * 100) / 100;

export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const r = (d: number) => (d * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return round2(6371 * 2 * Math.asin(Math.sqrt(a)));
}
export function riderFee(s: DemoState, km: number) {
  if (s.settings.riderMinFee == null) fail("ยังไม่ได้กำหนดค่ารอบขั้นต่ำ (ตั้งได้ที่ Admin → ตั้งค่า)");
  return Math.max(round2(km * s.settings.riderRatePerKm), s.settings.riderMinFee!);
}
export const subValid = (s: DemoState, r: Restaurant) => r.sub.status === "active" && r.sub.until > now(s);
export const overdueBills = (s: DemoState, rid: string) => s.bills.filter((b) => b.restaurantId === rid && b.status === "open" && b.dueAt <= now(s));
export const canOrder = (s: DemoState, r: Restaurant) => r.verification === "approved" && r.open && subValid(s, r) && !overdueBills(s, r.id).length;
/** Commission recorded but not yet on a bill (shown to the merchant as "this week so far") */
export const unbilled = (s: DemoState, rid: string) => round2(s.commissions.filter((c) => c.restaurantId === rid && !c.billId).reduce((t, c) => t + c.amount, 0));
export const riderSubValid = (s: DemoState, rd: Rider) => rd.sub.status === "active" && rd.sub.until > now(s);
/** Ready to work: sign-up paid, neck badge received, monthly service fee valid */
export const riderReady = (s: DemoState, rd: Rider) => rd.signupPaid && rd.sign === "delivered" && riderSubValid(s, rd);
export const cartCount = (s: DemoState) => s.cart.lines.reduce((t, l) => t + l.qty, 0);
const maxItemsMsg = (max: number) => `สั่งได้สูงสุด ${max} รายการต่อ 1 ออเดอร์ (1 ร้าน 1 ไรเดอร์) ถ้าต้องการเพิ่ม กรุณาสั่งเป็นออเดอร์ใหม่`;
export const customer = (s: DemoState, id: string) => s.customers.find((c) => c.id === id) ?? fail("ไม่พบลูกค้า");
/** Order history per customer (simulated past history + orders in this demo) — used for profile and promotion targeting */
export function customerStats(s: DemoState, id: string) {
  const c = customer(s, id);
  const mine = s.orders.filter((o) => o.customerId === id);
  const done = mine.filter((o) => o.status === "DELIVERED");
  const spent = done.reduce((t, o) => t + o.foodAmount + o.deliveryAmount, 0);
  const last = mine.reduce<number | null>((m, o) => (m == null || o.placedAt > m ? o.placedAt : m), null);
  const fav = new Map<string, number>(); done.forEach((o) => fav.set(o.restaurantId, (fav.get(o.restaurantId) ?? 0) + 1));
  const top = [...fav.entries()].sort((a, b) => b[1] - a[1])[0];
  return { orders: c.past.orders + done.length, inProgress: mine.filter((o) => ACTIVE.includes(o.status)).length, cancelled: mine.filter((o) => o.status === "CANCELLED" || o.status === "REJECTED").length,
    spent: round2(c.past.spent + spent), lastAt: last ?? c.past.lastAt, favoriteRestaurantId: top?.[0] ?? null, list: mine };
}
export const rider = (s: DemoState, id: string) => s.riders.find((r) => r.id === id) ?? fail("ไม่พบไรเดอร์");
export const restaurant = (s: DemoState, id: string) => s.restaurants.find((r) => r.id === id) ?? fail("ไม่พบร้าน");
export const order = (s: DemoState, id: string) => s.orders.find((o) => o.id === id) ?? fail("ไม่พบออเดอร์");
export const session = (s: DemoState, id: string | null) => (id ? s.sessions.find((x) => x.id === id) ?? null : null);

const RIDER_BUSY: OrderStatus[] = ["AWAITING_FOOD_PAYMENT", "FOOD_PAID", "PREPARING", "READY_FOR_PICKUP", "DELIVERING", "ARRIVED_AT_CUSTOMER", "AWAITING_DELIVERY_PAYMENT", "DELIVERY_PAID"];
export const ACTIVE: OrderStatus[] = ["PENDING_RESTAURANT", "SEARCHING_RIDER", ...RIDER_BUSY];
export const riderActiveOrder = (s: DemoState, riderId: string) => s.orders.find((o) => o.riderId === riderId && RIDER_BUSY.includes(o.status)) ?? null;

function log(s: DemoState, kind: LogEntry["kind"], text: string, ref?: string) {
  s.logs.unshift({ id: uid("log"), at: now(s), kind, text, ref });
  if (s.logs.length > 400) s.logs.length = 400;
}
function notify(s: DemoState, role: DemoRole, targetId: string, text: string, orderId?: string) {
  s.notices.unshift({ id: uid("n"), role, targetId, text, at: now(s), orderId, read: false });
  if (s.notices.length > 300) s.notices.length = 300;
}
function setStatus(s: DemoState, o: Order, to: OrderStatus, by: HistoryEntry["by"], reason?: string) {
  o.status = to;
  o.history.push({ status: to, at: now(s), by, reason });
  log(s, "event", `ORDER ${o.no} → ${to}${reason ? ` (${reason})` : ""}`, o.id);
}

// ---------- mock payment provider ----------
/** Provider adapter boundary. A real provider (verified to support split payee/sub-merchant) replaces these functions. */
const provider = {
  createQr(s: DemoState, sess: QrSession) {
    if (s.settings.providerDown) fail("ระบบชำระเงิน (Payment Provider) ขัดข้อง กรุณาลองใหม่ — ยังไม่มีการเรียกเก็บเงิน");
    sess.providerRef = `MOCK-${sess.txId}`;
    // NOT a PromptPay/EMVCo payload: bank apps cannot pay this, so a test QR can never move real money.
    sess.payload = `IM-TEST-QR|${sess.txId}|${sess.amount.toFixed(2)}|${sess.token}`;
  },
  status(s: DemoState, sess: QrSession): "paid" | "unpaid" | "down" {
    if (s.settings.providerDown) return "down";
    return sess.paymentsAtProvider > 0 ? "paid" : "unpaid";
  },
};

function openSession(s: DemoState, type: QrType, payeeType: QrSession["payeeType"], payeeId: string, amount: number, orderId: string | null, restaurantId: string | null, refId: string | null = null) {
  const open = s.sessions.find((x) => x.type === type && x.orderId === orderId && x.restaurantId === restaurantId && x.refId === refId && (x.status === "pending" || x.status === "unknown"));
  if (open?.status === "unknown") fail("ธุรกรรมเดิมยังไม่ทราบผล (รอตรวจสอบกับผู้ให้บริการ) — ยังสร้าง QR ใหม่ไม่ได้");
  if (open && open.expiresAt > now(s)) return open; // same QR, never a second charge
  if (open) fail("QR เดิมหมดเวลาแล้ว ระบบกำลังตรวจสอบสถานะกับผู้ให้บริการ");
  const payeeAccount = payeeType === "merchant" ? accountLabel(restaurant(s, payeeId).account)
    : payeeType === "rider" ? accountLabel(rider(s, payeeId).account) : `บัญชีบริษัท IM (${type === "commission" ? "ค่าบริการรายสัปดาห์" : type === "rider_signup" ? "ค่าสมัครไรเดอร์" : type === "rider_monthly" ? "ค่าบริการไรเดอร์รายเดือน" : "ค่าสมาชิก"})`;
  const sess: QrSession = {
    id: uid("qs"), txId: `IMTX${now(s).toString(36).toUpperCase()}${Math.floor(Math.random() * 1e4)}`, token: token(), type, orderId, restaurantId, refId,
    payeeType, payeeId, payeeAccount, amount: round2(amount), status: "pending", createdAt: now(s), expiresAt: now(s) + s.settings.qrExpiryMinutes * MIN,
    paidAt: null, providerRef: "", payload: "", anomaly: null, paymentsAtProvider: 0, webhookReceived: false,
  };
  provider.createQr(s, sess);
  s.sessions.unshift(sess);
  log(s, "payment", `QR ${type} สร้างแล้ว ${sess.txId} ยอด ${sess.amount} บาท → ${payeeAccount}`, sess.id);
  return sess;
}

function reverseCommission(s: DemoState, orderId: string) {
  const net = round2(s.commissions.filter((c) => c.orderId === orderId).reduce((t, c) => t + c.amount, 0));
  const first = s.commissions.find((c) => c.orderId === orderId);
  if (first && net > 0) s.commissions.push({ id: uid("cm"), restaurantId: first.restaurantId, orderId, base: -first.base, amount: -net, at: now(s), billId: null });
}

/** Weekly billing: every Monday 00:00 (Bangkok) the commission of the past week becomes one bill per restaurant */
export function runBilling(s: DemoState, cutoff: number) {
  const byShop = new Map<string, Commission[]>();
  for (const c of s.commissions) if (!c.billId && c.at < cutoff) byShop.set(c.restaurantId, [...(byShop.get(c.restaurantId) ?? []), c]);
  let created = 0;
  for (const [rid, list] of byShop) {
    const amount = round2(list.reduce((t, c) => t + c.amount, 0));
    if (amount <= 0) { list.forEach((c) => (c.billId = "settled")); continue; } // fully reversed
    if (amount < s.settings.billMinimum) continue; // rolls over to next week
    const b: Bill = { id: uid("bill"), no: `BILL${String(s.billSeq++).padStart(5, "0")}`, restaurantId: rid, cutoff, amount, orders: list.filter((c) => c.amount > 0).length,
      status: "open", createdAt: now(s), dueAt: now(s) + s.settings.billGraceDays * DAY, sessionId: null };
    list.forEach((c) => (c.billId = b.id));
    s.bills.unshift(b); created++;
    notify(s, "merchant", rid, `บิลค่าบริการ ${b.no} ยอด ${amount} บาท (${b.orders} ออเดอร์) กรุณาชำระภายใน ${new Date(b.dueAt).toLocaleDateString("th-TH")}`);
    log(s, "event", `BILL_CREATED ${b.no} ${restaurant(s, rid).name} ${amount} บาท`);
  }
  s.billedThrough = Math.max(s.billedThrough, cutoff);
  return created;
}

function createRefund(s: DemoState, sess: QrSession, amount: number, reason: string) {
  if (sess.type === "food" && sess.orderId && !sess.anomaly) reverseCommission(s, sess.orderId);
  // money already sits in the payee's own account, so the refund is reversed from that account via the provider
  s.refunds.unshift({ id: uid("rf"), sessionId: sess.id, orderId: sess.orderId, amount, reason, status: "pending", at: now(s), from: sess.payeeAccount });
  log(s, "payment", `REFUND ${amount} บาท (${reason}) ${sess.txId}`, sess.id);
}

/** Server-side verification result applied atomically (single JS turn = transaction lock in this demo). */
function confirmPaid(s: DemoState, sess: QrSession, source: "webhook" | "provider_check") {
  if (sess.status === "paid") { // second payment for the same QR = duplicate
    sess.anomaly = "DUPLICATE_PAYMENT";
    createRefund(s, sess, sess.amount, "ชำระซ้ำ (Duplicate payment)");
    log(s, "error", `ANOMALY duplicate payment ${sess.txId}`, sess.id);
    return;
  }
  if (sess.status === "cancelled" || sess.status === "expired") { // paid after the order was closed
    sess.status = "paid"; sess.paidAt = now(s); sess.anomaly = "PAID_AFTER_CANCEL";
    createRefund(s, sess, sess.amount, "ชำระหลังออเดอร์ถูกยกเลิก");
    log(s, "error", `ANOMALY paid after cancel ${sess.txId}`, sess.id);
    return;
  }
  sess.status = "paid"; sess.paidAt = now(s);
  const fee = s.settings.providerFeePercent ? round2((sess.amount * s.settings.providerFeePercent) / 100) : 0;
  s.transfers.unshift({ id: uid("tf"), sessionId: sess.id, payeeType: sess.payeeType, payeeId: sess.payeeId, amount: sess.amount, providerFee: fee, account: sess.payeeAccount, at: now(s) });
  log(s, "payment", `PAID (${source === "webhook" ? "ยืนยันจาก Webhook" : "ตรวจสอบกับผู้ให้บริการ"}) ${sess.txId} ${sess.amount} บาท → เข้าบัญชี ${sess.payeeAccount} โดยตรง`, sess.id);

  if (sess.type === "subscription") {
    const r = restaurant(s, sess.restaurantId!);
    const first = r.sub.status === "unpaid";
    const start = r.sub.status === "active" ? Math.max(now(s), r.sub.until) : now(s);
    r.sub = { status: "active", until: start + 30 * DAY };
    if (r.sign === "none") { r.sign = "to_make"; log(s, "event", `SIGN_TO_MAKE ร้าน ${r.name} (ป้ายตั้งหน้าร้าน)`); }
    if (first) r.open = true;
    notify(s, "merchant", r.id, `ชำระค่าสมาชิกสำเร็จ ใช้งานได้ถึง ${new Date(r.sub.until).toLocaleDateString("th-TH")}${first ? " · ร้านเปิดรับออเดอร์ได้แล้ว และเราจะส่งป้ายตั้งหน้าร้านให้" : ""}`);
    return;
  }
  if (sess.type === "commission") {
    const b = s.bills.find((x) => x.id === sess.refId) ?? fail("ไม่พบบิล");
    b.status = "paid";
    const r = restaurant(s, b.restaurantId);
    if (!overdueBills(s, r.id).length && subValid(s, r) && !r.open) r.open = true;
    notify(s, "merchant", r.id, `ชำระบิล ${b.no} ${b.amount} บาทแล้ว ขอบคุณครับ`);
    return;
  }
  if (sess.type === "rider_signup") {
    const rd = rider(s, sess.refId!);
    rd.signupPaid = true;
    rd.sub = { status: "active", until: now(s) + 30 * DAY }; // sign-up includes the first month
    if (rd.sign === "none") { rd.sign = "to_make"; log(s, "event", `SIGN_TO_MAKE ไรเดอร์ ${rd.name} (ป้ายแขวน)`); }
    notify(s, "rider", rd.id, "ชำระค่าสมัครสำเร็จ (รวมค่าบริการเดือนแรก) รอรับป้ายคล้องคอแล้วออนไลน์รับงานได้");
    return;
  }
  if (sess.type === "rider_monthly") {
    const rd = rider(s, sess.refId!);
    const start = rd.sub.status === "active" ? Math.max(now(s), rd.sub.until) : now(s);
    rd.sub = { status: "active", until: start + 30 * DAY };
    notify(s, "rider", rd.id, `ชำระค่าบริการรายเดือนสำเร็จ ใช้งานได้ถึง ${new Date(rd.sub.until).toLocaleDateString("th-TH")}`);
    return;
  }
  const o = order(s, sess.orderId!);
  if (sess.type === "food" && o.status === "AWAITING_FOOD_PAYMENT") {
    setStatus(s, o, "FOOD_PAID", "system", "ยืนยันการชำระค่าอาหาร");
    const pct = s.settings.commissionPercent;
    if (pct) s.commissions.push({ id: uid("cm"), restaurantId: o.restaurantId, orderId: o.id, base: sess.amount, amount: round2((sess.amount * pct) / 100), at: now(s), billId: null });
    notify(s, "merchant", o.restaurantId, `ลูกค้าชำระค่าอาหาร #${o.no} แล้ว เริ่มทำอาหารได้`, o.id);
    notify(s, "customer", o.customerId, `ชำระค่าอาหาร ${sess.amount} บาทสำเร็จ ร้านกำลังเริ่มทำอาหาร`, o.id);
    if (o.riderId) notify(s, "rider", o.riderId, `ลูกค้าชำระค่าอาหาร #${o.no} แล้ว เดินทางไปร้านได้`, o.id);
  }
  if (sess.type === "delivery" && o.status === "AWAITING_DELIVERY_PAYMENT") {
    setStatus(s, o, "DELIVERY_PAID", "system", "ยืนยันการชำระค่าส่ง");
    notify(s, "rider", o.riderId!, `ลูกค้าชำระค่าส่ง ${sess.amount} บาทแล้ว ส่งมอบอาหารได้`, o.id);
    notify(s, "customer", o.customerId, "ชำระค่าส่งสำเร็จ รับอาหารจากไรเดอร์ได้เลย", o.id);
  }
}

// ---------- tick: expiry, provider re-checks, no-rider timeout, subscriptions ----------
export function tick(s: DemoState): boolean {
  let changed = false;
  const t = now(s);
  for (const sess of s.sessions) {
    if (!((sess.status === "pending" && sess.expiresAt <= t) || sess.status === "unknown")) continue;
    // Never cancel on expiry alone: ask the provider first (late webhook protection)
    const st = provider.status(s, sess);
    if (st === "down") {
      if (sess.status !== "unknown") { sess.status = "unknown"; log(s, "error", `Provider ขัดข้อง — ${sess.txId} สถานะไม่ทราบผล (ไม่ยกเลิก ไม่เรียกเก็บซ้ำ)`, sess.id); changed = true; }
      continue;
    }
    changed = true;
    if (st === "paid") { sess.status = "pending"; confirmPaid(s, sess, "provider_check"); continue; }
    sess.status = "expired";
    log(s, "payment", `QR หมดอายุ (ตรวจสอบแล้วไม่พบการชำระ) ${sess.txId}`, sess.id);
    if (sess.type === "food") {
      const o = order(s, sess.orderId!);
      if (o.status === "AWAITING_FOOD_PAYMENT") {
        o.cancelReason = "PAYMENT_TIMEOUT";
        setStatus(s, o, "CANCELLED", "system", "PAYMENT_TIMEOUT");
        const rider = o.riderId; o.riderId = null; // release the rider for other jobs
        notify(s, "customer", o.customerId, `ออเดอร์ #${o.no} ถูกยกเลิก: ไม่ได้ชำระค่าอาหารภายในเวลา กรุณาสั่งใหม่`, o.id);
        notify(s, "merchant", o.restaurantId, `ออเดอร์ #${o.no} ยกเลิก (ลูกค้าไม่ชำระเงินในเวลา) ไม่ต้องทำอาหาร`, o.id);
        if (rider) notify(s, "rider", rider, `งาน #${o.no} ยกเลิก (ลูกค้าไม่ชำระเงิน) คุณรับงานอื่นได้แล้ว`, o.id);
      }
    }
    if (sess.type === "delivery") {
      const o = order(s, sess.orderId!);
      if (o.status === "AWAITING_DELIVERY_PAYMENT") {
        setStatus(s, o, "ARRIVED_AT_CUSTOMER", "system", "QR ค่าส่งหมดอายุ — สร้าง QR ใหม่ได้");
        notify(s, "rider", o.riderId!, `QR ค่าส่ง #${o.no} หมดอายุ กดเรียกเก็บใหม่ได้`, o.id);
      }
    }
  }
  if (s.settings.riderSearchTimeoutMin != null) {
    for (const o of s.orders) {
      if (o.status === "SEARCHING_RIDER" && o.dispatchAt && t - o.dispatchAt > s.settings.riderSearchTimeoutMin * MIN) {
        o.cancelReason = "NO_RIDER";
        setStatus(s, o, "CANCELLED", "system", "NO_RIDER: ไม่มีไรเดอร์รับงานในเวลาที่กำหนด (ยังไม่มีการเรียกเก็บเงิน)");
        notify(s, "customer", o.customerId, `ขออภัย ไม่มีไรเดอร์รับงาน #${o.no} ออเดอร์ถูกยกเลิก (ไม่มีการเรียกเก็บเงิน)`, o.id);
        notify(s, "merchant", o.restaurantId, `#${o.no} ยกเลิก: ไม่มีไรเดอร์`, o.id);
        changed = true;
      }
    }
  }
  if (weekStart(t) > s.billedThrough) { runBilling(s, weekStart(t)); changed = true; }
  for (const b of s.bills) {
    if (b.status === "open" && b.dueAt <= t && !b.overdueNotified) {
      b.overdueNotified = true; changed = true;
      const r = restaurant(s, b.restaurantId); r.open = false;
      notify(s, "merchant", r.id, `บิล ${b.no} เลยกำหนดชำระ ร้านหยุดรับออเดอร์ใหม่ชั่วคราว ชำระแล้วเปิดได้ทันที`);
      log(s, "event", `BILL_OVERDUE ${b.no} ${r.name} → หยุดรับออเดอร์`);
    }
  }
  for (const rd of s.riders) {
    if (rd.sub.status !== "active") continue;
    if (rd.sub.until <= t) {
      rd.sub.status = "expired"; rd.online = false; changed = true; // current job (if any) can still be finished
      notify(s, "rider", rd.id, "ค่าบริการรายเดือนหมดอายุ ออนไลน์รับงานใหม่ไม่ได้ ชำระแล้วใช้งานต่อได้ทันที");
      log(s, "event", `RIDER_SUB_EXPIRED ${rd.name}`);
    } else if (rd.sub.until - t < 3 * DAY && (!rd.sub.lastReminder || t - rd.sub.lastReminder > DAY)) {
      rd.sub.lastReminder = t; changed = true;
      notify(s, "rider", rd.id, `ค่าบริการรายเดือนจะหมดอายุใน ${Math.ceil((rd.sub.until - t) / DAY)} วัน`);
    }
  }
  for (const r of s.restaurants) {
    if (r.verification !== "approved" || r.sub.status === "unpaid") continue;
    if (r.sub.status !== "expired" && r.sub.until <= t) {
      r.sub.status = "expired"; r.open = false; changed = true;
      notify(s, "merchant", r.id, "สมาชิกหมดอายุ ร้านปิดชั่วคราว (ข้อมูล เมนู รีวิวยังอยู่ครบ) ชำระค่าสมาชิกเพื่อเปิดร้าน");
      log(s, "event", `SUBSCRIPTION_EXPIRED ${r.name}`);
    } else if (r.sub.status !== "expired" && r.sub.until - t < 3 * DAY && (!r.sub.lastReminder || t - r.sub.lastReminder > DAY)) {
      r.sub.lastReminder = t; changed = true;
      notify(s, "merchant", r.id, `สมาชิกจะหมดอายุใน ${Math.ceil((r.sub.until - t) / DAY)} วัน`);
    }
  }
  return changed;
}

// ---------- actions (each mutates a draft; the store clones + persists) ----------
export const actions = {
  addToCart(s: DemoState, restaurantId: string, line: OrderLine, replace = false) {
    if (s.cart.restaurantId && s.cart.restaurantId !== restaurantId && !replace) fail("OTHER_RESTAURANT");
    if (s.cart.restaurantId !== restaurantId) s.cart = { restaurantId, lines: [] };
    const max = s.settings.maxItemsPerOrder;
    if (max != null && cartCount(s) + line.qty > max) fail(maxItemsMsg(max));
    const key = `${line.menuId}|${line.options.join(",")}|${line.note}`;
    const ex = s.cart.lines.find((l) => l.key === key);
    if (ex) ex.qty = Math.min(99, ex.qty + line.qty); else s.cart.lines.push({ ...line, key });
  },
  setCartQty(s: DemoState, key: string, qty: number) {
    const max = s.settings.maxItemsPerOrder, cur = s.cart.lines.find((l) => l.key === key)?.qty ?? 0;
    if (max != null && qty > cur && cartCount(s) - cur + qty > max) fail(maxItemsMsg(max));
    s.cart.lines = qty <= 0 ? s.cart.lines.filter((l) => l.key !== key) : s.cart.lines.map((l) => (l.key === key ? { ...l, qty } : l));
    if (!s.cart.lines.length) s.cart.restaurantId = null;
  },

  /** STEP 1 — no QR, no charge, kitchen does not start */
  placeOrder(s: DemoState, note: string) {
    const r = restaurant(s, s.cart.restaurantId ?? fail("ตะกร้าว่าง"));
    if (!canOrder(s, r)) fail("ร้านปิดอยู่หรือสมาชิกหมดอายุ");
    const a = s.addresses.find((x) => x.id === s.selectedAddressId) ?? fail("กรุณาเลือกที่อยู่จัดส่ง");
    const lines = s.cart.lines.map((l) => {
      const m = r.items.find((x) => x.id === l.menuId) ?? fail("ไม่พบเมนู");
      if (!m.available) fail(`${m.name} หมดชั่วคราว`);
      return { ...l, name: m.name }; // unit price re-read below
    });
    if (s.settings.maxItemsPerOrder != null && cartCount(s) > s.settings.maxItemsPerOrder) fail(maxItemsMsg(s.settings.maxItemsPerOrder));
    const km = distanceKm(r.lat, r.lng, a.lat, a.lng);
    if (s.settings.maxDeliveryKm != null && km > s.settings.maxDeliveryKm) fail("ที่อยู่อยู่นอกระยะจัดส่ง");
    const subtotal = round2(lines.reduce((t, l) => t + l.unit * l.qty, 0));
    const discount = r.id === "r1" && subtotal >= 200 ? 20 : 0;
    const fee = riderFee(s, km);
    // bank fee on the delivery QR is added for the customer, so the rider still receives the full rider fee
    const pf = s.settings.providerFeePercent;
    const deliveryAmount = pf ? Math.ceil((fee / (1 - pf / 100)) * 100) / 100 : fee;
    const o: Order = {
      id: uid("o"), no: `IM${s.seq++}`, customerId: s.actingCustomerId, restaurantId: r.id, riderId: null, status: "PENDING_RESTAURANT", lines,
      foodSubtotal: subtotal, foodDiscount: discount, foodAmount: subtotal - discount, riderFee: fee, deliveryAmount, distanceKm: km,
      address: `${a.label}: ${a.line}`, addressLat: a.lat, addressLng: a.lng, note, prepMinutes: 15, placedAt: now(s), dispatchAt: null,
      needsRider: false, issue: null, cancelReason: null, foodSessionId: null, deliverySessionId: null, history: [], reviewed: false,
    };
    setStatus(s, o, "PENDING_RESTAURANT", "customer");
    s.orders.unshift(o);
    s.cart = { restaurantId: null, lines: [] };
    notify(s, "merchant", r.id, `ออเดอร์ใหม่ #${o.no} (${lines.length} รายการ)`, o.id);
    return o.id;
  },

  merchantAccept(s: DemoState, orderId: string, prep: number) {
    const o = order(s, orderId);
    if (o.status !== "PENDING_RESTAURANT") fail("สถานะออเดอร์เปลี่ยนไปแล้ว");
    o.prepMinutes = prep;
    o.dispatchAt = now(s);
    setStatus(s, o, "SEARCHING_RIDER", "merchant", "ร้านยอมรับออเดอร์ · เริ่มค้นหาไรเดอร์");
    notify(s, "customer", o.customerId, `${restaurant(s, o.restaurantId).name} รับออเดอร์แล้ว กำลังหาไรเดอร์`, o.id);
    for (const rd of s.riders) if (jobVisible(s, rd, o)) notify(s, "rider", rd.id, `งานใหม่ใกล้คุณ ฿${o.riderFee}`, o.id);
  },
  merchantReject(s: DemoState, orderId: string, reason: string) {
    const o = order(s, orderId);
    if (!reason.trim()) fail("กรุณาระบุเหตุผล");
    if (o.status !== "PENDING_RESTAURANT") fail("สถานะออเดอร์เปลี่ยนไปแล้ว");
    o.cancelReason = reason;
    setStatus(s, o, "REJECTED", "merchant", reason); // before any QR → nothing to refund
    notify(s, "customer", o.customerId, `ร้านไม่สามารถรับออเดอร์ #${o.no}: ${reason} (ยังไม่มีการเรียกเก็บเงิน)`, o.id);
  },

  /** Atomic claim: first tap wins. Food QR is created only now (merchant accepted + rider assigned). */
  riderAccept(s: DemoState, orderId: string, riderId: string) {
    const o = order(s, orderId);
    const rd = s.riders.find((x) => x.id === riderId) ?? fail("ไม่พบไรเดอร์");
    if (!rd.online || !rd.approved || rd.suspended) fail("ต้องออนไลน์และผ่านการอนุมัติก่อนรับงาน");
    if (!riderReady(s, rd)) fail("ค่าบริการรายเดือนหมดอายุ กรุณาชำระก่อนรับงาน");
    if (riderActiveOrder(s, riderId)) fail("ทำงานปัจจุบันให้เสร็จก่อน");
    if (o.riderId || !(o.status === "SEARCHING_RIDER" || o.needsRider)) fail("งานนี้มีไรเดอร์รับไปแล้ว");
    o.riderId = riderId;
    log(s, "event", `RIDER_ASSIGNED ${o.no} → ${rd.name}`, o.id);
    if (o.status === "SEARCHING_RIDER") {
      setStatus(s, o, "AWAITING_FOOD_PAYMENT", "rider", `${rd.name} รับงาน · สร้าง QR ค่าอาหาร`);
      try {
        const sess = openSession(s, "food", "merchant", o.restaurantId, o.foodAmount, o.id, null);
        o.foodSessionId = sess.id;
        notify(s, "customer", o.customerId, `ไรเดอร์ ${rd.name} รับงานแล้ว กรุณาสแกน QR ชำระค่าอาหาร ${o.foodAmount} บาท`, o.id);
      } catch (e) {
        notify(s, "customer", o.customerId, "ระบบชำระเงินขัดข้องชั่วคราว ระบบจะสร้าง QR ให้เมื่อกลับมาใช้งานได้", o.id);
        log(s, "error", (e as Error).message, o.id);
      }
    } else {
      o.needsRider = false;
      o.history.push({ status: "NOTE", at: now(s), by: "rider", reason: `${rd.name} รับงานแทนไรเดอร์คนเดิม` });
    }
    notify(s, "merchant", o.restaurantId, `ไรเดอร์ ${rd.name} รับงาน #${o.no}`, o.id);
  },
  riderSkip(s: DemoState, orderId: string, riderId: string) {
    s.notices = s.notices.filter((n) => !(n.role === "rider" && n.targetId === riderId && n.orderId === orderId));
    const o = order(s, orderId);
    o.history.push({ status: "NOTE", at: now(s), by: "rider", reason: "ไรเดอร์คนหนึ่งข้ามงาน" });
    skipped.add(`${riderId}:${orderId}`);
  },
  /** Food QR again after provider outage (never while an earlier transaction is unresolved) */
  retryFoodQr(s: DemoState, orderId: string) {
    const o = order(s, orderId);
    if (o.status !== "AWAITING_FOOD_PAYMENT") fail("สถานะไม่ถูกต้อง");
    const sess = openSession(s, "food", "merchant", o.restaurantId, o.foodAmount, o.id, null);
    o.foodSessionId = sess.id;
  },
  /** Rider cancels before pickup: job goes back to the pool; customer money (if paid) stays with the order */
  riderCancel(s: DemoState, orderId: string, reason: string) {
    const o = order(s, orderId);
    if (!reason.trim()) fail("กรุณาระบุเหตุผล");
    if (!["AWAITING_FOOD_PAYMENT", "FOOD_PAID", "PREPARING", "READY_FOR_PICKUP"].includes(o.status)) fail("ยกเลิกได้เฉพาะก่อนรับอาหาร");
    const rd = o.riderId; o.riderId = null; o.needsRider = true; o.dispatchAt = now(s);
    o.history.push({ status: "NOTE", at: now(s), by: "rider", reason: `ไรเดอร์ยกเลิก: ${reason} — กำลังหาไรเดอร์ใหม่` });
    log(s, "event", `RIDER_CANCELLED ${o.no} by ${rd}`, o.id);
    notify(s, "customer", o.customerId, `ไรเดอร์ยกเลิกงาน #${o.no} ระบบกำลังหาไรเดอร์ใหม่ (ไม่มีการเรียกเก็บเงินเพิ่ม)`, o.id);
    notify(s, "merchant", o.restaurantId, `ไรเดอร์ยกเลิก #${o.no} กำลังหาคนใหม่`, o.id);
  },

  /** STEP 5 — kitchen may only start after verified food payment */
  merchantPrepare(s: DemoState, orderId: string) {
    const o = order(s, orderId);
    if (o.status !== "FOOD_PAID") fail(o.status === "AWAITING_FOOD_PAYMENT" ? "ยังไม่ได้รับการยืนยันชำระค่าอาหาร — ห้ามเริ่มทำอาหาร" : "สถานะไม่ถูกต้อง");
    setStatus(s, o, "PREPARING", "merchant");
    notify(s, "customer", o.customerId, "ร้านกำลังเตรียมอาหาร", o.id);
  },
  merchantReady(s: DemoState, orderId: string) {
    const o = order(s, orderId);
    if (o.status !== "PREPARING") fail("สถานะไม่ถูกต้อง");
    setStatus(s, o, "READY_FOR_PICKUP", "merchant");
    if (o.riderId) notify(s, "rider", o.riderId, `อาหาร #${o.no} พร้อมแล้ว มารับที่ร้านได้เลย`, o.id);
  },
  /** STEP 6 — restaurant ticks two checks: rider's neck badge (name + badge no.) and the Order ID on the rider's phone */
  merchantHandover(s: DemoState, orderId: string, badgeChecked: boolean, orderIdChecked: boolean) {
    const o = order(s, orderId);
    if (o.status !== "READY_FOR_PICKUP") fail("อาหารยังไม่พร้อม");
    if (!o.riderId) fail("ยังไม่มีไรเดอร์รับงาน");
    if (!badgeChecked) fail("กรุณาตรวจป้ายคล้องคอไรเดอร์ก่อน (ชื่อและรหัสบัตรต้องตรงกับในระบบ)");
    if (!orderIdChecked) fail("กรุณาตรวจ Order ID บนมือถือไรเดอร์ให้ตรงกับออเดอร์นี้ก่อน");
    const rd = rider(s, o.riderId!);
    setStatus(s, o, "DELIVERING", "merchant", `ตรวจป้ายคล้องคอ ${rd.badgeNo} และ Order ID แล้ว · ไรเดอร์รับอาหาร (PICKED_UP)`);
    notify(s, "customer", o.customerId, "ไรเดอร์รับอาหารแล้ว กำลังจัดส่ง", o.id);
    notify(s, "rider", o.riderId!, `รับอาหาร #${o.no} แล้ว เดินทางไปหาลูกค้า`, o.id);
  },
  riderArrived(s: DemoState, orderId: string) {
    const o = order(s, orderId);
    if (o.status !== "DELIVERING") fail("สถานะไม่ถูกต้อง");
    setStatus(s, o, "ARRIVED_AT_CUSTOMER", "rider");
    notify(s, "customer", o.customerId, "ไรเดอร์ถึงจุดส่งแล้ว", o.id);
  },
  /** STEP 7 — delivery QR only when the rider is at the customer and asks to collect */
  riderRequestDeliveryQr(s: DemoState, orderId: string) {
    const o = order(s, orderId);
    if (o.status !== "ARRIVED_AT_CUSTOMER") fail("กดได้เมื่อถึงจุดส่งลูกค้าแล้วเท่านั้น");
    const sess = openSession(s, "delivery", "rider", o.riderId!, o.deliveryAmount, o.id, null);
    o.deliverySessionId = sess.id;
    setStatus(s, o, "AWAITING_DELIVERY_PAYMENT", "rider", "สร้าง QR ค่าส่ง");
    notify(s, "customer", o.customerId, `สแกน QR ชำระค่าส่ง ${o.deliveryAmount} บาท ให้ไรเดอร์`, o.id);
  },
  /** Handover is only possible after the provider has confirmed the delivery payment */
  riderHandover(s: DemoState, orderId: string) {
    const o = order(s, orderId);
    if (o.status !== "DELIVERY_PAID") fail("ยังไม่ได้รับการยืนยันชำระค่าส่งจากผู้ให้บริการ — ห้ามยืนยันเอง");
    setStatus(s, o, "DELIVERED", "rider", "ส่งมอบอาหารแล้ว");
    notify(s, "customer", o.customerId, "จัดส่งสำเร็จ ขอให้อิ่มอร่อย", o.id);
    notify(s, "merchant", o.restaurantId, `#${o.no} ส่งสำเร็จ`, o.id);
  },
  riderReportFailed(s: DemoState, orderId: string, reason: string) {
    const o = order(s, orderId);
    if (!reason.trim()) fail("กรุณาระบุเหตุผล");
    if (!["DELIVERING", "ARRIVED_AT_CUSTOMER", "AWAITING_DELIVERY_PAYMENT"].includes(o.status)) fail("สถานะไม่ถูกต้อง");
    o.issue = `ส่งไม่ได้: ${reason}`;
    log(s, "error", `DELIVERY_FAILED ${o.no}: ${reason}`, o.id);
    notify(s, "admin", "admin", `ไรเดอร์แจ้งส่งไม่ได้ #${o.no}: ${reason}`, o.id);
  },

  /** Cancellation policy by role & stage; paid money is refunded, unknown transactions block cancellation */
  cancel(s: DemoState, orderId: string, by: DemoRole, reason: string) {
    const o = order(s, orderId);
    if (!reason.trim()) fail("กรุณาระบุเหตุผล");
    const food = session(s, o.foodSessionId);
    if (food?.status === "unknown") fail("ธุรกรรมค่าอาหารยังไม่ทราบผล ต้องตรวจสอบกับผู้ให้บริการก่อนยกเลิก");
    const allowed: Record<DemoRole, OrderStatus[]> = {
      customer: ["PENDING_RESTAURANT", "SEARCHING_RIDER", "AWAITING_FOOD_PAYMENT"],
      merchant: ["SEARCHING_RIDER", "AWAITING_FOOD_PAYMENT", "FOOD_PAID", "PREPARING", "READY_FOR_PICKUP"],
      rider: [],
      admin: ACTIVE,
    };
    if (!allowed[by].includes(o.status)) fail("ยกเลิกในสถานะนี้ไม่ได้ กรุณาติดต่อฝ่ายช่วยเหลือ");
    if (food?.status === "pending") { food.status = "cancelled"; log(s, "payment", `QR ${food.txId} ถูกยกเลิก`, food.id); }
    if (food?.status === "paid" && !food.anomaly) createRefund(s, food, food.amount, `ยกเลิกโดย${by === "merchant" ? "ร้าน" : by === "admin" ? "แอดมิน" : "ลูกค้า"}: ${reason}`);
    const del = session(s, o.deliverySessionId);
    if (del?.status === "pending") del.status = "cancelled";
    if (del?.status === "paid") createRefund(s, del, del.amount, `ยกเลิก: ${reason}`);
    o.cancelReason = reason;
    const rider = o.riderId;
    setStatus(s, o, "CANCELLED", by, reason);
    notify(s, "customer", o.customerId, `ออเดอร์ #${o.no} ถูกยกเลิก${food?.status === "paid" ? " — ระบบคืนเงินค่าอาหารให้" : ""}`, o.id);
    if (by !== "merchant") notify(s, "merchant", o.restaurantId, `#${o.no} ยกเลิก: ${reason}`, o.id);
    if (rider) notify(s, "rider", rider, `งาน #${o.no} ยกเลิก: ${reason}`, o.id);
    if (by === "admin") log(s, "admin", `ADMIN ยกเลิก ${o.no}: ${reason}`, o.id);
  },

  // ----- mock provider controls (Test tools) -----
  /** Customer pays and the provider sends a signed webhook */
  payWithWebhook(s: DemoState, sessionId: string) {
    const sess = session(s, sessionId) ?? fail("ไม่พบ QR");
    if (s.settings.providerDown) fail("ผู้ให้บริการขัดข้อง (จำลอง) — การชำระไม่สำเร็จ");
    if (sess.status === "pending" && sess.expiresAt <= now(s)) fail("QR หมดอายุแล้ว — แอปธนาคารจะไม่รับชำระ");
    if (sess.status === "expired" || sess.status === "cancelled") fail("QR นี้ใช้ไม่ได้แล้ว (One-time / หมดอายุ / ยกเลิก)");
    sess.paymentsAtProvider += 1;
    deliverWebhook(s, sess, `evt_${sess.providerRef}_${sess.paymentsAtProvider}`, true);
  },
  /** Paid at the provider, webhook not delivered yet (late webhook scenario) */
  payWithoutWebhook(s: DemoState, sessionId: string) {
    const sess = session(s, sessionId) ?? fail("ไม่พบ QR");
    if (sess.status !== "pending" || sess.expiresAt <= now(s)) fail("QR นี้ชำระไม่ได้แล้ว");
    sess.paymentsAtProvider += 1;
    log(s, "payment", `ลูกค้าจ่ายแล้วที่ผู้ให้บริการ แต่ Webhook ยังไม่มา ${sess.txId}`, sess.id);
  },
  /** Deliver the delayed webhook later (handled idempotently) */
  sendLateWebhook(s: DemoState, sessionId: string) {
    const sess = session(s, sessionId) ?? fail("ไม่พบ QR");
    if (!sess.paymentsAtProvider) fail("ยังไม่มีการชำระที่ผู้ให้บริการ");
    deliverWebhook(s, sess, `evt_${sess.providerRef}_${sess.paymentsAtProvider}`, true);
  },
  /** A forged/unsigned webhook must be rejected */
  sendForgedWebhook(s: DemoState, sessionId: string) {
    const sess = session(s, sessionId) ?? fail("ไม่พบ QR");
    deliverWebhook(s, sess, `evt_forged_${Date.now()}`, false);
  },
  /** Customer pays the same QR twice → duplicate detected → automatic refund */
  payTwice(s: DemoState, sessionId: string) {
    const sess = session(s, sessionId) ?? fail("ไม่พบ QR");
    if (sess.status !== "paid") fail("ต้องชำระครั้งแรกให้สำเร็จก่อน");
    sess.paymentsAtProvider += 1;
    deliverWebhook(s, sess, `evt_${sess.providerRef}_${sess.paymentsAtProvider}`, true);
  },
  /** Ask the provider now instead of waiting for the webhook */
  verifyNow(s: DemoState, sessionId: string) {
    const sess = session(s, sessionId) ?? fail("ไม่พบ QR");
    const st = provider.status(s, sess);
    if (st === "down") fail("ติดต่อผู้ให้บริการไม่ได้ (ขัดข้อง)");
    if (st === "paid" && (sess.status === "pending" || sess.status === "unknown")) { sess.status = "pending"; confirmPaid(s, sess, "provider_check"); return "paid"; }
    log(s, "payment", `ตรวจสอบกับผู้ให้บริการ: ${sess.txId} = ${st}`, sess.id);
    return st;
  },

  // ----- merchant -----
  setOpen(s: DemoState, rid: string, open: boolean) {
    const r = restaurant(s, rid);
    if (open && !subValid(s, r)) fail(r.sub.status === "unpaid" ? "กรุณาชำระค่าสมาชิกเดือนแรกก่อนเปิดร้าน" : "สมาชิกหมดอายุ กรุณาชำระค่าสมาชิกก่อนเปิดร้าน");
    if (open && overdueBills(s, rid).length) fail("มีบิลค่าบริการค้างชำระ กรุณาชำระก่อนเปิดร้าน");
    if (r.verification !== "approved") fail("ร้านยังไม่ผ่านการอนุมัติ");
    r.open = open;
  },
  toggleItem(s: DemoState, rid: string, itemId: string) {
    const m = restaurant(s, rid).items.find((x) => x.id === itemId) ?? fail("ไม่พบเมนู");
    m.available = !m.available;
  },
  saveItem(s: DemoState, rid: string, item: { id?: string; name: string; price: number }) {
    if (!item.name.trim() || !(item.price >= 0)) fail("ข้อมูลเมนูไม่ถูกต้อง");
    const r = restaurant(s, rid);
    if (item.id) Object.assign(r.items.find((x) => x.id === item.id) ?? fail("ไม่พบเมนู"), { name: item.name.trim(), price: item.price });
    else r.items.push({ id: uid("m"), name: item.name.trim(), price: item.price, image: "/assets/food/bento.webp", available: true });
  },
  subscriptionQr(s: DemoState, rid: string) {
    const r = restaurant(s, rid);
    if (r.verification !== "approved") fail("ร้านยังไม่ผ่านการอนุมัติ");
    return openSession(s, "subscription", "platform", "IM", s.settings.merchantMonthlyFee, null, r.id).id;
  },
  billQr(s: DemoState, billId: string) {
    const b = s.bills.find((x) => x.id === billId) ?? fail("ไม่พบบิล");
    if (b.status === "paid") fail("บิลนี้ชำระแล้ว");
    const sess = openSession(s, "commission", "platform", "IM", b.amount, null, b.restaurantId, b.id);
    b.sessionId = sess.id;
    return sess.id;
  },

  // ----- rider -----
  setOnline(s: DemoState, riderId: string, online: boolean) {
    const rd = s.riders.find((x) => x.id === riderId) ?? fail("ไม่พบไรเดอร์");
    if (online && (!rd.approved || rd.suspended)) fail("บัญชียังไม่พร้อมรับงาน");
    if (online && !rd.signupPaid) fail("กรุณาชำระค่าสมัครไรเดอร์ก่อนออนไลน์");
    if (online && rd.sign !== "delivered") fail("รอรับป้ายคล้องคอ (บัตรไรเดอร์) ก่อนออนไลน์ — ร้านใช้ป้ายนี้ยืนยันตัวตนตอนรับอาหาร");
    if (online && !riderSubValid(s, rd)) fail("ค่าบริการรายเดือนหมดอายุ กรุณาชำระก่อนออนไลน์");
    rd.online = online;
  },

  riderSignupQr(s: DemoState, riderId: string) {
    const rd = rider(s, riderId);
    if (rd.signupPaid) fail("ชำระค่าสมัครแล้ว");
    if (!rd.approved) fail("รอแอดมินตรวจเอกสารก่อน");
    return openSession(s, "rider_signup", "platform", "IM", s.settings.riderSignupFee, null, null, rd.id).id;
  },

  riderMonthlyQr(s: DemoState, riderId: string) {
    const rd = rider(s, riderId);
    if (!rd.signupPaid) fail("กรุณาชำระค่าสมัครก่อน");
    return openSession(s, "rider_monthly", "platform", "IM", s.settings.riderMonthlyFee, null, null, rd.id).id;
  },
  expireRiderSub(s: DemoState, riderId: string) {
    rider(s, riderId).sub.until = now(s) - 1000;
    log(s, "admin", `TEST: ทำให้ค่าบริการไรเดอร์ ${rider(s, riderId).name} หมดอายุ`);
  },

  updateCustomer(s: DemoState, patch: { name?: string; phone?: string }) {
    const c = customer(s, s.actingCustomerId);
    if (patch.name !== undefined) { if (!patch.name.trim()) fail("กรุณากรอกชื่อ"); c.name = patch.name.trim(); }
    if (patch.phone !== undefined) { if (!/^0\d{1,2}-?\d{3}-?\d{4}$/.test(patch.phone.trim())) fail("เบอร์โทรไม่ถูกต้อง"); c.phone = patch.phone.trim(); }
  },
  setMarketingConsent(s: DemoState, on: boolean) {
    customer(s, s.actingCustomerId).marketingConsent = on;
    log(s, "event", `MARKETING_CONSENT ${s.actingCustomerId} → ${on ? "ยินยอม" : "ไม่ยินยอม"}`);
  },

  // ----- admin -----
  /** Sends an in-app promotion only to opted-in customers matching the filter */
  sendPromotion(s: DemoState, text: string, minOrders: number, inactiveDays: number | null) {
    if (!text.trim()) fail("กรุณาพิมพ์ข้อความโปรโมชัน");
    const t = now(s);
    const targets = s.customers.filter((c) => {
      const st = customerStats(s, c.id);
      return c.marketingConsent && st.orders >= minOrders && (inactiveDays == null || st.lastAt == null || t - st.lastAt >= inactiveDays * DAY);
    });
    if (!targets.length) fail("ไม่มีลูกค้าที่ตรงเงื่อนไขและยินยอมรับข่าวสาร");
    targets.forEach((c) => notify(s, "customer", c.id, `🎁 ${text.trim()}`));
    const target = `สั่งอย่างน้อย ${minOrders} ครั้ง${inactiveDays != null ? ` · ไม่ได้สั่ง ${inactiveDays} วันขึ้นไป` : ""} · เฉพาะผู้ยินยอม`;
    s.promotions.unshift({ id: uid("pm"), text: text.trim(), at: t, target, sent: targets.length });
    log(s, "admin", `ส่งโปรโมชันถึงลูกค้า ${targets.length} คน (${target})`);
    return targets.length;
  },
  markSign(s: DemoState, kind: "merchant" | "rider", id: string) {
    const x = kind === "merchant" ? restaurant(s, id) : rider(s, id);
    if (x.sign !== "to_make") fail("ไม่มีป้ายที่ต้องส่ง");
    x.sign = "delivered";
    log(s, "admin", `ส่งมอบป้าย${kind === "merchant" ? "ตั้งหน้าร้าน" : "แขวน"}ให้ ${x.name} แล้ว`);
  },
  runBillingNow(s: DemoState) {
    const n = runBilling(s, now(s));
    log(s, "admin", `TEST: ออกบิลรายสัปดาห์ทันที (${n} บิล)`);
    return n;
  },
  approveRestaurant(s: DemoState, rid: string, ok: boolean, note: string) {
    const r = restaurant(s, rid);
    r.verification = ok ? "approved" : "rejected";
    if (ok) { r.sub = { status: "unpaid", until: now(s) }; r.open = false; r.items = seed.restaurants[0].items.map((m) => ({ ...m, id: uid("m"), available: true })); }
    log(s, "admin", `${ok ? "อนุมัติ" : "ไม่อนุมัติ"}ร้าน ${r.name}${note ? `: ${note}` : ""}`);
  },
  expireSubscription(s: DemoState, rid: string) {
    restaurant(s, rid).sub.until = now(s) - 1000;
    log(s, "admin", `TEST: ทำให้สมาชิก ${restaurant(s, rid).name} หมดอายุ`);
  },
  completeRefund(s: DemoState, id: string) {
    const r = s.refunds.find((x) => x.id === id) ?? fail("ไม่พบรายการ");
    r.status = "completed";
    log(s, "admin", `คืนเงินสำเร็จ ${r.amount} บาท`, r.sessionId);
  },
  updateSettings(s: DemoState, patch: Partial<DemoSettings>) {
    for (const [k, v] of Object.entries(patch)) log(s, "admin", `ตั้งค่า ${k}: ${String(s.settings[k as keyof DemoSettings])} → ${String(v)}`);
    Object.assign(s.settings, patch);
  },
  setRiderOnlineAdmin(s: DemoState, riderId: string, online: boolean) { actions.setOnline(s, riderId, online); log(s, "admin", `TEST: ไรเดอร์ ${riderId} ${online ? "ออนไลน์" : "ออฟไลน์"}`); },
  timeTravel(s: DemoState, minutes: number) { s.clockOffset += minutes * MIN; log(s, "admin", `TEST: เลื่อนเวลา +${minutes} นาที`); },
};

const skipped = new Set<string>();

function deliverWebhook(s: DemoState, sess: QrSession, eventId: string, signed: boolean) {
  const dup = s.webhooks.some((w) => w.eventId === eventId && w.signatureValid);
  const wh: Webhook = { id: uid("wh"), eventId, txId: sess.txId, event: "payment.succeeded", signatureValid: signed, duplicate: dup, result: "", at: now(s) };
  s.webhooks.unshift(wh);
  if (!signed) { wh.result = "REJECTED: ลายเซ็นไม่ถูกต้อง"; log(s, "error", `Webhook ถูกปฏิเสธ (signature invalid) ${sess.txId}`, sess.id); return; }
  if (dup) { wh.result = "IGNORED: webhook ซ้ำ (idempotent)"; return; }
  if (!sess.paymentsAtProvider) { wh.result = "REJECTED: ผู้ให้บริการไม่พบการชำระ"; return; }
  sess.webhookReceived = true;
  confirmPaid(s, sess, "webhook");
  wh.result = sess.anomaly ? `PROCESSED: ${sess.anomaly}` : "PROCESSED: paid";
}

export function jobVisible(s: DemoState, rd: Rider, o: Order) {
  if (!rd.online || !rd.approved || rd.suspended || !riderReady(s, rd) || riderActiveOrder(s, rd.id)) return false;
  if (o.riderId || !(o.status === "SEARCHING_RIDER" || o.needsRider) || ["CANCELLED", "DELIVERED", "REJECTED"].includes(o.status)) return false;
  if (skipped.has(`${rd.id}:${o.id}`)) return false;
  const r = restaurant(s, o.restaurantId);
  const mins = (now(s) - (o.dispatchAt ?? now(s))) / MIN;
  const radius = Math.min(s.settings.dispatchMaxKm, s.settings.dispatchInitialKm + s.settings.dispatchStepKm * Math.floor(mins / s.settings.dispatchStepMin));
  return distanceKm(rd.lat, rd.lng, r.lat, r.lng) <= radius;
}

/** What a merchant/rider received straight into their own linked account (IM holds nothing) */
export function received(s: DemoState, who: "merchant" | "rider", ownerId: string) {
  const mine = s.transfers.filter((x) => x.payeeType === who && x.payeeId === ownerId);
  const refunded = s.refunds.filter((r) => { const se = s.sessions.find((x) => x.id === r.sessionId); return se?.payeeType === who && se.payeeId === ownerId; }).reduce((t, r) => t + r.amount, 0);
  const total = round2(mine.reduce((t, x) => t + x.amount, 0));
  return { total, count: mine.length, refunded: round2(refunded), net: round2(total - refunded) };
}

/** IM revenue = membership + weekly commission bills + rider sign-up. Food & delivery money goes straight to merchants/riders;
 *  the bank fee on those QR is borne by the payee (food: restaurant) or added to the delivery price (customer), never by IM. */
export function finance(s: DemoState) {
  const paid = (t: QrType) => s.sessions.filter((x) => x.type === t && x.status === "paid" && x.anomaly !== "PAID_AFTER_CANCEL");
  const sum = (arr: { amount: number }[]) => round2(arr.reduce((t, x) => t + x.amount, 0));
  const subscription = sum(paid("subscription")), commission = sum(paid("commission")), riderSignup = sum(paid("rider_signup")), riderMonthly = sum(paid("rider_monthly"));
  const providerFees = round2(s.transfers.filter((x) => x.payeeType === "platform").reduce((t, x) => t + x.providerFee, 0));
  const commissionOutstanding = round2(s.bills.filter((b) => b.status === "open").reduce((t, b) => t + b.amount, 0));
  const commissionUnbilled = round2(s.commissions.filter((c) => !c.billId).reduce((t, c) => t + c.amount, 0));
  const imRevenue = round2(subscription + commission + riderSignup + riderMonthly);
  const signsToMake = { merchant: s.restaurants.filter((r) => r.sign === "to_make").length, rider: s.riders.filter((r) => r.sign === "to_make").length };
  return { food: sum(paid("food")), delivery: sum(paid("delivery")), subscription, commission, riderSignup, riderMonthly, commissionOutstanding, commissionUnbilled, providerFees,
    refunds: sum(s.refunds), refundsPending: sum(s.refunds.filter((r) => r.status === "pending")),
    imRevenue, imNet: round2(imRevenue - providerFees), signsToMake };
}
