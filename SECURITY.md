# SECURITY & DATA PROTECTION

| # | ข้อกำหนด (Part 18) | การทำงานในระบบ |
|---|---|---|
| 1 | Supabase RLS | เปิดทุกตาราง (loop ใน migration 0002) · policy ตาม user / role / ความสัมพันธ์กับร้านหรือออเดอร์ |
| 2 | RBAC | `user_roles`, `admin_users`, `merchant_staff.permissions` |
| 3 | Server-side authorization | ตรวจใน layout/page + ทุก SQL function ตรวจ `auth.uid()` ซ้ำ |
| 4 | Secure session | คุกกี้ httpOnly ผ่าน `@supabase/ssr`, middleware refresh, `getUser()` (ตรวจกับ Auth server) |
| 5 | Password | Supabase Auth (bcrypt) · นโยบาย ≥8 ตัว มีตัวอักษร+ตัวเลข · รีเซ็ตทางอีเมล · ไม่บอกว่าอีเมลมีในระบบหรือไม่ |
| 6 | Input validation | Zod ทุกฟอร์มฝั่ง server + CHECK constraints + ตรวจซ้ำใน SQL function |
| 7 | File upload validation | ชนิดไฟล์/ขนาดตรวจทั้ง client และ bucket (`allowed_mime_types`, `file_size_limit`) · path ต้องอยู่ในโฟลเดอร์ของผู้ใช้เอง |
| 8 | Private storage | bucket `documents` เป็น private · แอดมินดูผ่าน signed URL อายุ 5 นาที |
| 9 | Rate limiting | `rate_limit()` ใน DB: สั่งอาหาร 10/นาที, รับงาน 30/นาที, OTP 5/5นาที, ticket 5/ชม., GPS 120/นาที |
| 10 | Audit logs | ทุกฟังก์ชันแอดมินเขียน `audit_logs` (ใคร/อะไร/ก่อน-หลัง/เหตุผล/เวลา) · client แก้/ลบไม่ได้ |
| 11 | Backup | Supabase daily backup (เปิด PITR ใน Production) — ดู ADMIN_GUIDE |
| 12 | Error handling | error boundary ทุก role · error code → ข้อความไทย · error ไม่คาดคิดถูกบันทึก `event_logs` |
| 13 | Idempotency | ออเดอร์ (`customer_id, idempotency_key`) · ค่าสมาชิก (`payments.idempotency_key`) |
| 14 | Secure payment design | ไม่มีการเก็บข้อมูลบัตร · Mock เท่านั้นในเฟสนี้ · `allow_mock_payment=false` ใน production · ช่องทางจริงถูกปฏิเสธจนกว่าจะเชื่อม provider |

## Secret
- เว็บแอปใช้เฉพาะ `anon key` — **ไม่มี service-role key ใน client หรือบน Vercel**
- service-role key ใช้เฉพาะ `scripts/seed-test-users.mjs` บนเครื่องผู้ดูแล
- ไม่มีรหัสผ่านใน source code — บัญชีทดสอบรับรหัสจาก `TEST_USER_PASSWORD`, บัญชีที่สร้างใน Test Center ได้รหัสสุ่มที่แสดงครั้งเดียว

## ความเป็นส่วนตัว (PDPA — ต้องตรวจโดยผู้เชี่ยวชาญก่อนเปิดจริง)
- OTP แยกตาราง `order_secrets` อ่านได้เฉพาะลูกค้าเจ้าของออเดอร์
- ลูกค้าเห็นตำแหน่งไรเดอร์เฉพาะออเดอร์ตัวเองที่กำลังจัดส่ง
- เบอร์ลูกค้าเห็นได้เฉพาะไรเดอร์ระหว่างส่ง · ที่อยู่เต็มเปิดหลังรับงาน
- เก็บเลขบัญชีไรเดอร์เพียง 4 หลักท้าย
- ไม่ข้ามร้าน/ข้ามผู้ใช้ (ทดสอบใน `security.sql`)

## Test/Production separation
- `system_settings.environment` แก้จาก UI ไม่ได้ (`SETTING_LOCKED`) · ฟังก์ชัน `test_*` และ Reset ปฏิเสธเมื่อเป็น production (`TEST_MODE_ONLY`)
- UI ซ่อน Test Center เมื่อ `NEXT_PUBLIC_APP_ENV=production` (ชั้นที่สอง) · ห้ามรัน `seed.sql` บน production

## Security headers
`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` (next.config.ts)
