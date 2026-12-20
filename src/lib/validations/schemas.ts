import { z } from "zod";

const phone = z.string().trim().regex(/^0\d{8,9}$/, "เบอร์โทรศัพท์ไม่ถูกต้อง (เช่น 0812345678)");
const password = z.string().min(8, "รหัสผ่านอย่างน้อย 8 ตัวอักษร").max(72).regex(/[A-Za-z]/, "ต้องมีตัวอักษร").regex(/\d/, "ต้องมีตัวเลข");

export const loginSchema = z.object({
  email: z.string().trim().email("อีเมลไม่ถูกต้อง"),
  password: z.string().min(1, "กรุณากรอกรหัสผ่าน"),
});

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, "กรุณากรอกชื่อ").max(100),
  email: z.string().trim().email("อีเมลไม่ถูกต้อง"),
  phone,
  password,
  confirm: z.string(),
  roles: z.array(z.enum(["merchant", "rider"])).default([]),
  accept: z.literal(true, { message: "กรุณายอมรับเงื่อนไขและนโยบายความเป็นส่วนตัว" }),
}).refine((v) => v.password === v.confirm, { path: ["confirm"], message: "รหัสผ่านไม่ตรงกัน" });

export const emailSchema = z.object({ email: z.string().trim().email("อีเมลไม่ถูกต้อง") });
export const newPasswordSchema = z.object({ password, confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ["confirm"], message: "รหัสผ่านไม่ตรงกัน" });

export const profileSchema = z.object({
  full_name: z.string().trim().min(2, "กรุณากรอกชื่อ").max(100),
  phone: phone.or(z.literal("")),
});

const lat = z.coerce.number().min(-90).max(90);
const lng = z.coerce.number().min(-180).max(180);

export const addressSchema = z.object({
  id: z.string().uuid().optional(),
  label: z.enum(["home", "work", "other"]),
  label_name: z.string().trim().max(40).optional(),
  address_line: z.string().trim().min(5, "กรุณากรอกที่อยู่").max(300),
  details: z.string().trim().max(300).optional(),
  contact_name: z.string().trim().max(100).optional(),
  contact_phone: phone.or(z.literal("")).optional(),
  lat, lng,
  is_default: z.boolean().default(false),
});

export const merchantApplicationSchema = z.object({
  name: z.string().trim().min(2, "กรุณากรอกชื่อร้าน").max(120),
  owner_name: z.string().trim().min(2, "กรุณากรอกชื่อเจ้าของ").max(120),
  phone,
  email: z.string().trim().email("อีเมลไม่ถูกต้อง"),
  address_line: z.string().trim().min(5, "กรุณากรอกที่อยู่ร้าน").max(300),
  description: z.string().trim().max(500).optional(),
  lat, lng,
  category_ids: z.array(z.string().uuid()).min(1, "เลือกประเภทร้านอย่างน้อย 1 ประเภท"),
});

export const riderApplicationSchema = z.object({
  full_name: z.string().trim().min(2, "กรุณากรอกชื่อ").max(120),
  phone,
  address_line: z.string().trim().min(5, "กรุณากรอกที่อยู่").max(300),
  vehicle: z.enum(["motorcycle", "bicycle", "car", "walk"]),
  license_plate: z.string().trim().max(20).optional(),
  payout_bank: z.string().trim().min(2, "กรุณาเลือกธนาคาร"),
  payout_account_name: z.string().trim().min(2, "กรุณากรอกชื่อบัญชี"),
  payout_account_no: z.string().trim().regex(/^\d{10,15}$/, "เลขบัญชี 10–15 หลัก"),
}).refine((v) => !["motorcycle", "car"].includes(v.vehicle) || (v.license_plate ?? "").length >= 2, { path: ["license_plate"], message: "กรุณากรอกทะเบียนรถ" });

export const menuItemSchema = z.object({
  id: z.string().uuid().optional(),
  restaurant_id: z.string().uuid(),
  category_id: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(1, "กรุณากรอกชื่อเมนู").max(120),
  description: z.string().trim().max(500).optional(),
  price: z.coerce.number().min(0, "ราคาไม่ถูกต้อง").max(100000),
  image_url: z.string().max(500).optional().nullable(),
  is_available: z.boolean().default(true),
  track_stock: z.boolean().default(false),
  stock_qty: z.coerce.number().int().min(0).nullable().optional(),
});

export const optionGroupSchema = z.object({
  menu_item_id: z.string().uuid(),
  name: z.string().trim().min(1).max(60),
  is_required: z.boolean(),
  max_select: z.coerce.number().int().min(1).max(20),
  values: z.array(z.object({ name: z.string().trim().min(1).max(60), price_delta: z.coerce.number().min(0).max(10000) })).min(1, "เพิ่มตัวเลือกอย่างน้อย 1 รายการ"),
});

export const restaurantSettingsSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional(),
  phone,
  address_line: z.string().trim().min(5).max(300),
  default_prep_minutes: z.coerce.number().int().min(1).max(240),
});

export const couponSchema = z.object({
  restaurant_id: z.string().uuid(),
  code: z.string().trim().regex(/^[A-Za-z0-9_-]{4,20}$/, "ตัวอักษร/ตัวเลข 4–20 ตัว"),
  coupon_type: z.enum(["food_percent", "food_fixed", "free_delivery", "delivery_fixed"]),
  value: z.coerce.number().min(0),
  min_order_amount: z.coerce.number().min(0).default(0),
  budget_total: z.coerce.number().min(1).optional(),
  usage_limit: z.coerce.number().int().min(1).optional(),
  ends_at: z.string().optional(),
});

export const promotionSchema = z.object({
  restaurant_id: z.string().uuid(),
  kind: z.enum(["menu_discount", "order_discount", "bundle", "timed_promo", "sponsored_listing", "banner", "featured_area"]),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional(),
  discount_type: z.enum(["percent", "fixed"]).optional(),
  discount_value: z.coerce.number().min(0).optional(),
  min_order_amount: z.coerce.number().min(0).optional(),
  menu_item_ids: z.array(z.string().uuid()).optional(),
  ends_at: z.string().optional(),
});

export const ticketSchema = z.object({
  category: z.enum(["order", "payment", "delivery", "account", "restaurant", "rider", "technical", "other"]),
  subject: z.string().trim().min(3, "กรุณาระบุหัวข้อ").max(200),
  body: z.string().trim().min(5, "กรุณาอธิบายปัญหา").max(4000),
  order_id: z.string().uuid().optional().or(z.literal("")),
});

export const ALLOWED_UPLOAD = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
export const MAX_DOC_BYTES = 10 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export function validateUpload(file: File, kind: "document" | "image"): string | null {
  const allowed = kind === "image" ? ALLOWED_UPLOAD.slice(0, 3) : ALLOWED_UPLOAD;
  if (!allowed.includes(file.type)) return kind === "image" ? "รองรับเฉพาะ JPG, PNG, WebP" : "รองรับเฉพาะ JPG, PNG, WebP, PDF";
  if (file.size > (kind === "image" ? MAX_IMAGE_BYTES : MAX_DOC_BYTES)) return kind === "image" ? "ไฟล์ใหญ่เกิน 5 MB" : "ไฟล์ใหญ่เกิน 10 MB";
  return null;
}
