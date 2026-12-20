import type { Tone } from "@/features/orders/status";
export const VER: Record<string, [string, Tone]> = { pending: ["รอตรวจสอบ", "yellow"], needs_revision: ["ต้องแก้ไข", "orange"], approved: ["อนุมัติ", "green"], rejected: ["ไม่อนุมัติ", "red"] };
export const RST: Record<string, [string, Tone]> = { open: ["เปิด", "green"], closed: ["ปิด", "gray"], temporarily_closed: ["ปิดชั่วคราว", "yellow"], suspended: ["ระงับ", "red"] };
export const SUB: Record<string, [string, Tone]> = { trial: ["ทดลองใช้", "yellow"], active: ["สมาชิก", "blue"], expired: ["หมดอายุ", "red"], cancelled: ["ยกเลิก", "gray"] };
export const PAY: Record<string, [string, Tone]> = { pending: ["รอชำระ", "yellow"], paid: ["ชำระแล้ว", "green"], failed: ["ล้มเหลว", "red"], refunded: ["คืนเงิน", "gray"] };
export const VEHICLE: Record<string, string> = { motorcycle: "มอเตอร์ไซค์", bicycle: "จักรยาน", car: "รถยนต์", walk: "เดิน" };
