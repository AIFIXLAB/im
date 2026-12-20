import type { OrderStatus } from "@/types/domain";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  CREATED: "รอชำระเงิน",
  PENDING_RESTAURANT: "รอร้านยืนยัน",
  ACCEPTED: "ร้านรับออเดอร์",
  PREPARING: "กำลังเตรียมอาหาร",
  READY_FOR_PICKUP: "อาหารพร้อมรับ",
  SEARCHING_RIDER: "กำลังหาไรเดอร์",
  RIDER_ASSIGNED: "ไรเดอร์รับงานแล้ว",
  PICKED_UP: "ไรเดอร์รับอาหารแล้ว",
  DELIVERING: "กำลังจัดส่ง",
  DELIVERED: "จัดส่งสำเร็จ",
  REJECTED: "ร้านปฏิเสธ",
  CANCELLED: "ยกเลิก",
  REFUND_PENDING: "รอคืนเงิน",
  REFUNDED: "คืนเงินแล้ว",
};

export type Tone = "orange" | "blue" | "purple" | "green" | "red" | "gray" | "yellow";
export const STATUS_TONE: Record<OrderStatus, Tone> = {
  CREATED: "gray", PENDING_RESTAURANT: "yellow", ACCEPTED: "blue", PREPARING: "blue", READY_FOR_PICKUP: "orange",
  SEARCHING_RIDER: "orange", RIDER_ASSIGNED: "purple", PICKED_UP: "purple", DELIVERING: "purple", DELIVERED: "green",
  REJECTED: "red", CANCELLED: "red", REFUND_PENDING: "yellow", REFUNDED: "gray",
};

/** Customer-facing tracking steps (spec 6.2 H) */
export const TRACKING_STEPS: { key: OrderStatus; label: string }[] = [
  { key: "PENDING_RESTAURANT", label: "รอร้านยืนยัน" },
  { key: "ACCEPTED", label: "ร้านรับออเดอร์" },
  { key: "PREPARING", label: "กำลังเตรียมอาหาร" },
  { key: "READY_FOR_PICKUP", label: "อาหารพร้อมรับ" },
  { key: "SEARCHING_RIDER", label: "กำลังหาไรเดอร์" },
  { key: "RIDER_ASSIGNED", label: "ไรเดอร์รับงานแล้ว" },
  { key: "PICKED_UP", label: "ไรเดอร์รับอาหารแล้ว" },
  { key: "DELIVERING", label: "กำลังจัดส่ง" },
  { key: "DELIVERED", label: "จัดส่งสำเร็จ" },
];

export const ACTIVE_STATUSES: OrderStatus[] = ["CREATED", "PENDING_RESTAURANT", "ACCEPTED", "PREPARING", "READY_FOR_PICKUP", "SEARCHING_RIDER", "RIDER_ASSIGNED", "PICKED_UP", "DELIVERING"];
export const FINAL_STATUSES: OrderStatus[] = ["DELIVERED", "REJECTED", "CANCELLED", "REFUND_PENDING", "REFUNDED"];

export function stepIndex(status: OrderStatus) {
  return TRACKING_STEPS.findIndex((s) => s.key === status);
}
