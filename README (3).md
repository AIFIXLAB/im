# อิ่ม IM — Food Delivery Platform V1

แอปเดียว 4 บทบาท (ลูกค้า · ร้านค้า · ไรเดอร์ · แอดมิน) บน **Next.js 15 + TypeScript + Tailwind** และ **Supabase (PostgreSQL, Auth, Storage, Realtime)** โฮสต์บน **Vercel**

> ระยะนี้เป็น **TEST MODE**: ใช้ข้อมูลจำลองและ Mock Payment เท่านั้น ไม่มีเงินจริง และยังไม่เปิดให้บุคคลทั่วไปใช้

---

## 0. ทดลองหน้าจอเร็วที่สุด: Deploy บน Vercel โดยไม่ต้องมี Supabase
Import repo เข้า Vercel แล้วกด Deploy (ไม่ต้องใส่ Environment Variable) → เว็บจะเปิด **โหมดสาธิต** ที่ `/demo`
ทดลองได้ครบ 4 บทบาท พร้อมระบบชำระเงิน QR 2 ครั้ง (ข้อมูลเก็บในเบราว์เซอร์) — รายละเอียด: [docs/DEMO.md](docs/DEMO.md)

## 1. สิ่งที่ต้องมี

- Node.js 20+ และ npm
- บัญชี Supabase — สร้าง **2 โปรเจกต์**: `im-test` (ทดสอบ) และ `im-prod` (ใช้จริงในภายหลัง)
- บัญชี Vercel + GitHub
- (ไม่บังคับ) Supabase CLI และ PostgreSQL 15/16 สำหรับรันชุดทดสอบฐานข้อมูลในเครื่อง

## 2. ติดตั้งในเครื่อง

```bash
npm install
cp .env.example .env.local      # ใส่ URL และ anon key ของโปรเจกต์ im-test
```

## 3. สร้างฐานข้อมูล (โปรเจกต์ im-test)

**วิธี A — Supabase CLI (แนะนำ)**
```bash
supabase link --project-ref <im-test-ref>
supabase db push                 # รัน supabase/migrations/*.sql ตามลำดับ
psql "$SUPABASE_DB_URL" -f supabase/seed.sql   # เปิด TEST MODE + ฟังก์ชัน seed
```

**วิธี B — SQL Editor** วางไฟล์ใน `supabase/migrations/` ทีละไฟล์ตามลำดับเลข แล้ววาง `supabase/seed.sql`

ตั้งค่าใน Supabase Dashboard ของ **im-test** เท่านั้น:
- Authentication → Providers → Email: ปิด **Confirm email** (เพื่อให้บัญชีทดสอบ `@im.local` เข้าระบบได้)
- Authentication → URL Configuration: ใส่ Site URL และ Redirect URL เป็น `https://<your-app>.vercel.app/auth/callback`
- Database → Extensions: เปิด `pg_cron` (ไม่บังคับ — ใช้ตรวจสมาชิกหมดอายุทุก 10 นาที)

## 4. สร้างบัญชีทดสอบ + ข้อมูลจำลอง

```bash
# ใส่ SUPABASE_SERVICE_ROLE_KEY และ TEST_USER_PASSWORD ใน .env.local (อย่า commit)
npm run seed:users
```
สร้าง 24 บัญชี (`customer.test@im.local`, `merchant.test@im.local`, `rider.test@im.local`, `admin.test@im.local`, ร้าน 10 ร้าน, ไรเดอร์ 10 คน, ผู้สมัครรอตรวจ 2 ราย) ทุกบัญชีใช้รหัสผ่านจาก `TEST_USER_PASSWORD` — ไม่มีรหัสผ่านอยู่ในซอร์สโค้ด

## 5. รัน

```bash
npm run dev          # http://localhost:3000
npm run build && npm start
```

## 6. ทดสอบ

```bash
npm test             # unit tests (vitest)
npm run typecheck
npm run test:db      # migrations + seed + TEST 01–15 + security tests บน PostgreSQL ในเครื่อง
```
รายละเอียด: `docs/TEST_PLAN.md` และผลล่าสุด: `docs/TEST_REPORT.md`

## 7. Deploy บน Vercel

1. Push โค้ดขึ้น GitHub
2. Vercel → New Project → Import repo (Framework: Next.js)
3. Environment Variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_ENV=test`
   **ห้ามใส่** `SUPABASE_SERVICE_ROLE_KEY` ใน Vercel — เว็บแอปไม่ใช้คีย์นี้เลย
4. Deploy แล้วนำ URL ไปใส่ใน Supabase Auth URL Configuration

## 8. โครงสร้าง

```
src/app/(auth|customer|merchant|rider|admin)   หน้าจอแยกตามบทบาท (URL: /customer /merchant /rider /admin)
src/features/*        logic ตามโดเมน (orders, rider, merchant, admin, support, notifications)
src/components/*      UI กลาง (ui, cards, tables, maps, charts, dialogs, navigation)
src/lib/*             supabase clients, permissions, validations (zod), calculations, maps provider
supabase/migrations   schema, RLS, business functions (ทุกการเปลี่ยนสถานะทำในฐานข้อมูล)
supabase/seed.sql     ข้อมูลทดสอบ (TEST เท่านั้น)
supabase/tests        ชุดทดสอบฐานข้อมูล
docs/                 เอกสารทั้งหมด
public/               โลโก้ ไอคอน PWA และ assets ที่แยกจาก Asset Sheet
```

เอกสาร: [DATABASE](docs/DATABASE.md) · [AUTH_AND_ROLES](docs/AUTH_AND_ROLES.md) · [ORDER_FLOW](docs/ORDER_FLOW.md) · [RIDER_FLOW](docs/RIDER_FLOW.md) · [MEMBERSHIP](docs/MEMBERSHIP.md) · [SECURITY](docs/SECURITY.md) · [UI_SPEC](docs/UI_SPEC.md) · [TEST_PLAN](docs/TEST_PLAN.md) · [ADMIN_GUIDE](docs/ADMIN_GUIDE.md) · [STATUS](docs/STATUS.md)
