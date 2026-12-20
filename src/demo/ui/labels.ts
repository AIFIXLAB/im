import type { OrderStatus } from "../engine";
import type { Tone } from "@/features/orders/status";

export const LABEL: Record<OrderStatus, string> = {
  PENDING_RESTAURANT: "รอร้านยืนยัน", SEARCHING_RIDER: "ร้านรับแล้ว · กำลังหาไรเดอร์", AWAITING_FOOD_PAYMENT: "รอชำระค่าอาหาร (QR)",
  FOOD_PAID: "ชำระค่าอาหารแล้ว", PREPARING: "กำลังเตรียมอาหาร", READY_FOR_PICKUP: "อาหารพร้อมรับ", DELIVERING: "กำลังจัดส่ง",
  ARRIVED_AT_CUSTOMER: "ไรเดอร์ถึงจุดส่ง", AWAITING_DELIVERY_PAYMENT: "รอชำระค่าส่ง (QR)", DELIVERY_PAID: "ชำระค่าส่งแล้ว · รอส่งมอบ",
  DELIVERED: "จัดส่งสำเร็จ", REJECTED: "ร้านปฏิเสธ", CANCELLED: "ยกเลิก",
};
export const TONE: Record<OrderStatus, Tone> = {
  PENDING_RESTAURANT: "yellow", SEARCHING_RIDER: "orange", AWAITING_FOOD_PAYMENT: "red", FOOD_PAID: "blue", PREPARING: "blue",
  READY_FOR_PICKUP: "orange", DELIVERING: "purple", ARRIVED_AT_CUSTOMER: "purple", AWAITING_DELIVERY_PAYMENT: "red",
  DELIVERY_PAID: "green", DELIVERED: "green", REJECTED: "red", CANCELLED: "red",
};
/** Final Business Flow (QR spec §13) as customer-facing steps */
export const STEPS: { label: string; done: OrderStatus[] }[] = [
  { label: "สั่งอาหาร", done: [] },
  { label: "ร้านยอมรับออเดอร์", done: ["SEARCHING_RIDER"] },
  { label: "ไรเดอร์รับงาน · QR ค่าอาหาร", done: ["AWAITING_FOOD_PAYMENT"] },
  { label: "ชำระค่าอาหาร (ยืนยันแล้ว)", done: ["FOOD_PAID"] },
  { label: "ร้านเตรียมอาหาร", done: ["PREPARING"] },
  { label: "อาหารพร้อม", done: ["READY_FOR_PICKUP"] },
  { label: "ไรเดอร์รับอาหาร", done: ["DELIVERING"] },
  { label: "ไรเดอร์ถึงจุดส่ง · QR ค่าส่ง", done: ["ARRIVED_AT_CUSTOMER", "AWAITING_DELIVERY_PAYMENT"] },
  { label: "ชำระค่าส่ง (ยืนยันแล้ว)", done: ["DELIVERY_PAID"] },
  { label: "ส่งมอบอาหาร", done: ["DELIVERED"] },
];
const ORDER: OrderStatus[] = ["PENDING_RESTAURANT", "SEARCHING_RIDER", "AWAITING_FOOD_PAYMENT", "FOOD_PAID", "PREPARING", "READY_FOR_PICKUP", "DELIVERING", "ARRIVED_AT_CUSTOMER", "AWAITING_DELIVERY_PAYMENT", "DELIVERY_PAID", "DELIVERED"];
export function stepIndex(st: OrderStatus) {
  const i = ORDER.indexOf(st);
  if (i < 0) return -1;
  return STEPS.findIndex((x) => x.done.includes(st)) === -1 ? 0 : STEPS.findIndex((x) => x.done.includes(st));
}
export const QR_TYPE = { food: "ค่าอาหาร → ร้าน", delivery: "ค่าส่ง → ไรเดอร์", subscription: "ค่าสมาชิก → IM", commission: "ค่าบริการรายสัปดาห์ → IM", rider_signup: "ค่าสมัครไรเดอร์ → IM", rider_monthly: "ค่าบริการไรเดอร์ → IM" } as const;
export const QR_STATUS: Record<string, [string, Tone]> = {
  pending: ["รอชำระ", "yellow"], paid: ["ชำระแล้ว", "green"], expired: ["หมดอายุ", "gray"], cancelled: ["ยกเลิก", "gray"], unknown: ["ไม่ทราบผล", "red"],
};
