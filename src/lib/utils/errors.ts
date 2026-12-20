// Database functions raise short codes; this maps them to Thai messages for the UI.
const MESSAGES: Record<string, string> = {
  NOT_AUTHENTICATED: "กรุณาเข้าสู่ระบบ",
  FORBIDDEN: "คุณไม่มีสิทธิ์ทำรายการนี้",
  VALIDATION_FAILED: "ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง",
  REASON_REQUIRED: "กรุณาระบุเหตุผล",
  NOT_FOUND: "ไม่พบข้อมูล",
  RATE_LIMITED: "ทำรายการถี่เกินไป กรุณารอสักครู่",
  ROLE_NOT_GRANTED: "บัญชีนี้ยังไม่มีบทบาทดังกล่าว",
  ROLE_NOT_REQUESTABLE: "ไม่สามารถขอบทบาทนี้ได้",
  CART_EMPTY: "ตะกร้าว่าง",
  RESTAURANT_CLOSED: "ร้านปิดอยู่หรือไม่รับออเดอร์ในขณะนี้",
  ADDRESS_REQUIRED: "กรุณาเลือกที่อยู่จัดส่ง",
  ITEM_NOT_FOUND: "ไม่พบเมนูนี้แล้ว",
  ITEM_UNAVAILABLE: "เมนูนี้หมดชั่วคราว",
  OUT_OF_STOCK: "สินค้าไม่พอ",
  INVALID_OPTION: "ตัวเลือกไม่ถูกต้อง",
  OPTION_SELECTION_INVALID: "กรุณาเลือกตัวเลือกให้ครบ",
  INVALID_QUANTITY: "จำนวนไม่ถูกต้อง",
  OUT_OF_DELIVERY_RANGE: "ที่อยู่อยู่นอกระยะจัดส่งของร้านนี้",
  MIN_RIDER_FEE_NOT_SET: "ระบบยังไม่ได้กำหนดค่ารอบขั้นต่ำ (รอแอดมินตั้งค่า)",
  RIDER_RATE_NOT_SET: "ระบบยังไม่ได้กำหนดค่ารอบต่อกิโลเมตร",
  MONTHLY_FEE_NOT_SET: "ยังไม่ได้กำหนดค่าสมาชิกรายเดือน",
  PAYMENT_METHOD_UNAVAILABLE: "วิธีชำระเงินนี้ยังไม่เปิดให้บริการ",
  IDEMPOTENCY_KEY_REQUIRED: "เกิดข้อผิดพลาด กรุณาลองใหม่",
  COUPON_INVALID: "คูปองไม่ถูกต้องหรือหมดอายุ",
  COUPON_NOT_FOR_RESTAURANT: "คูปองนี้ใช้กับร้านนี้ไม่ได้",
  COUPON_MIN_NOT_MET: "ยอดสั่งซื้อยังไม่ถึงขั้นต่ำของคูปอง",
  COUPON_EXHAUSTED: "คูปองถูกใช้ครบแล้ว",
  COUPON_ALREADY_USED: "คุณใช้คูปองนี้ครบสิทธิ์แล้ว",
  COUPON_BUDGET_EXHAUSTED: "งบคูปองหมดแล้ว",
  COUPON_CODE_INVALID: "รหัสคูปองต้องเป็นตัวอักษร/ตัวเลข 4–20 ตัว",
  COUPON_CODE_TAKEN: "รหัสคูปองนี้ถูกใช้แล้ว",
  BUDGET_REQUIRED: "คูปองส่งฟรีต้องกำหนดงบประมาณ",
  INVALID_STATUS: "สถานะออเดอร์เปลี่ยนไปแล้ว กรุณารีเฟรช",
  CANCEL_NOT_ALLOWED: "ไม่สามารถยกเลิกในสถานะนี้ได้ กรุณาติดต่อฝ่ายช่วยเหลือ",
  JOB_ALREADY_TAKEN: "งานนี้มีไรเดอร์รับไปแล้ว",
  RIDER_NOT_ELIGIBLE: "ยังรับงานไม่ได้ (ต้องออนไลน์ ผ่านการอนุมัติ และไม่มีงานค้าง)",
  RIDER_NOT_APPROVED: "บัญชีไรเดอร์ยังไม่ผ่านการอนุมัติ",
  NOT_A_RIDER: "กรุณาสมัครเป็นไรเดอร์ก่อน",
  OUT_OF_RANGE: "งานนี้อยู่นอกรัศมีของคุณ",
  OTP_INVALID: "รหัส OTP ไม่ถูกต้อง",
  PLATE_REQUIRED: "กรุณากรอกทะเบียนรถ",
  ORDER_NOT_DELIVERED: "รีวิวได้หลังจัดส่งสำเร็จ",
  ALREADY_REVIEWED: "คุณรีวิวออเดอร์นี้แล้ว",
  ALREADY_APPROVED: "ร้านนี้ผ่านการอนุมัติแล้ว",
  SUBSCRIPTION_EXPIRED: "สมาชิกหมดอายุ กรุณาต่ออายุก่อนเปิดร้าน",
  NO_SUBSCRIPTION: "ยังไม่มีสมาชิก (รอการอนุมัติร้าน)",
  NOT_APPROVED: "ร้านยังไม่ผ่านการอนุมัติ",
  RESTAURANT_SUSPENDED: "ร้านถูกระงับ กรุณาติดต่อทีม IM",
  ACCOUNT_SUSPENDED: "บัญชีถูกระงับ กรุณาติดต่อทีม IM",
  USER_NOT_FOUND: "ไม่พบผู้ใช้ที่ใช้อีเมลนี้ (ต้องสมัครสมาชิก IM ก่อน)",
  ZONE_CENTER_REQUIRED: "ต้องกำหนดพิกัดศูนย์กลางก่อนเปิดใช้พื้นที่",
  SETTING_LOCKED: "ค่านี้แก้ได้จากการ Deploy เท่านั้น",
  TEST_MODE_ONLY: "ใช้ได้เฉพาะ Test/Development Environment",
  NO_RIDER: "ออเดอร์ยังไม่มีไรเดอร์",
  RUN_SEED_USERS_FIRST: "ยังไม่ได้สร้างบัญชีทดสอบ (npm run seed:users)",
};

export const GENERIC = "เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง";

export function errorMessage(err: unknown): string {
  const raw = typeof err === "string" ? err : (err as { message?: string })?.message ?? "";
  const code = raw.split(":")[0].trim();
  if (MESSAGES[code]) {
    const detail = raw.includes(":") ? raw.split(":").slice(1).join(":").trim() : "";
    return detail ? `${MESSAGES[code]} (${detail})` : MESSAGES[code];
  }
  if (/Invalid login credentials/i.test(raw)) return "อีเมลหรือรหัสผ่านไม่ถูกต้อง";
  if (/Email not confirmed/i.test(raw)) return "กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ";
  if (/already registered/i.test(raw)) return "อีเมลนี้สมัครแล้ว";
  if (/duplicate key/i.test(raw)) return "ข้อมูลนี้มีอยู่แล้ว";
  if (/permission denied|row-level security/i.test(raw)) return MESSAGES.FORBIDDEN;
  return GENERIC;
}
