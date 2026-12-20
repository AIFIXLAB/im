# AUTH & ROLES

## Login เดียว หลายบทบาท

- Supabase Auth (อีเมล + รหัสผ่าน) — สมัคร, เข้าสู่ระบบ, ออกจากระบบ, ลืมรหัสผ่าน (ลิงก์ทางอีเมล), เปลี่ยนรหัสผ่าน, ยืนยันอีเมล, Session ผ่านคุกกี้ (`@supabase/ssr`) และ middleware refresh
- ทุกบัญชีได้บทบาท **customer** อัตโนมัติ (trigger `handle_new_user`)
- ตอนสมัครเลือกเพิ่ม **merchant** / **rider** ได้ → สถานะ `pending` จนกว่าแอดมินอนุมัติ
- **admin ขอผ่านหน้า Register ไม่ได้**: trigger ละเลย `admin` ใน metadata, `request_role('admin')` ถูกปฏิเสธ, ตาราง `user_roles`/`admin_users` ไม่มีสิทธิ์ INSERT จาก client — แอดมินเพิ่มได้เฉพาะผ่าน `admin_grant_admin()` โดยแอดมินระดับ owner/manager
- สลับบทบาทจากเมนูบัญชี (`switch_active_role`) โดยไม่ต้อง login ใหม่ — คอลัมน์ `profiles.active_role` แก้ตรงไม่ได้

## สถานะบัญชี

`pending · approved · active · trial · expired · suspended · rejected` — จัดการผ่านฟังก์ชันกลางเท่านั้น

| Role | Registration flow |
|---|---|
| ลูกค้า | สมัคร → ยืนยันอีเมล → ใช้งาน |
| ร้านค้า | สมัคร → กรอกข้อมูลร้าน (`/merchant/onboarding`) → อัปโหลดเอกสาร → รอตรวจ → อนุมัติ → ทดลองใช้ 30 วัน |
| ไรเดอร์ | สมัคร → กรอกข้อมูล (`/rider/onboarding`) → อัปโหลดเอกสาร → รอตรวจ → อนุมัติ → เปิดออนไลน์รับงาน |

## การตรวจสิทธิ์ 3 ชั้น

1. **Middleware** — ไม่มี session ถูกส่งไป `/login` สำหรับ `/customer /merchant /rider /admin`
2. **Server (layout/page)** — `requireRole()`, `getMerchant()`, `getRider()` ตรวจบทบาทและสถานะ; แอดมินตรวจกับตาราง `admin_users` ในฐานข้อมูล
3. **Database** — RLS ทุกตาราง + ทุกฟังก์ชัน `SECURITY DEFINER` ตรวจ `auth.uid()` ซ้ำ — การซ่อนปุ่มบน UI ไม่ใช่การป้องกัน

## สิทธิ์พนักงานร้าน

`view_orders · accept_orders · manage_menu · view_reports` — ตรวจด้วย `restaurant_perm()` ใน RLS และฟังก์ชัน เจ้าของร้านเท่านั้นที่แก้ข้อมูลร้าน ต่อสมาชิก และจัดการพนักงาน

## ระดับแอดมิน

`owner · manager · finance · support · staff` — ทุกระดับเข้าศูนย์ควบคุมได้ เฉพาะ owner/manager เพิ่ม/ยกเลิกแอดมิน (ขยายการแยกสิทธิ์รายเมนูได้ในเฟสถัดไป)
