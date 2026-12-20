# DATABASE

PostgreSQL บน Supabase · UUID เป็น Primary Key · เวลาเก็บเป็น `timestamptz` (UTC) และแสดงผลเป็น Asia/Bangkok · เงินเป็น `numeric(12,2)` บาท

## Migrations (รันตามลำดับ)

| ไฟล์ | เนื้อหา |
|---|---|
| `…0001_schema.sql` | enums, ตารางหลัก, indexes, sequences |
| `…0002_helpers_rls.sql` | helper functions (`is_admin`, `has_role`, `restaurant_perm`, `rate_limit`, `distance_km`), เปิด RLS ทุกตาราง, policies, column grants |
| `…0003_business_functions.sql` | สมัคร/อนุมัติ, สมาชิก, order engine, rider matching, ยกเลิก/คืนเงิน, รีวิว, support, admin functions, financial summary |
| `…0004_notifications_storage_settings.sql` | trigger แจ้งเตือน, Realtime publication, Storage buckets/policies, system settings, หมวดอาหาร, Test Center functions |
| `…0005_admin_staff_and_parties.sql` | ทีมแอดมิน, ซ่อนรีวิว, ข้อมูลติดต่อตามสิทธิ์, สถิติร้าน, รายได้ไรเดอร์, feed ลูกค้า, รายชื่อพนักงาน |
| `…0006_test_center_and_errors.sql` | ตัวช่วย Test Center, `report_error` |

## ตาราง (36 ตามสเปก + ตารางเสริม)

ตามสเปก: profiles, user_roles, customer_profiles, customer_addresses, restaurants, restaurant_branches, restaurant_documents, restaurant_hours, merchant_staff, menu_categories, menu_items, menu_options, menu_option_values, orders, order_items, order_status_history, riders, rider_documents, rider_locations, rider_assignments, delivery_records, subscriptions, subscription_invoices, payments, payment_transactions, refunds, promotions, coupons, reviews, notifications, support_tickets, support_messages, service_zones, admin_users, audit_logs, system_settings

ตารางเสริม (เหตุผล):
- `food_categories` — หมวดอาหารระดับแพลตฟอร์มที่แอดมินแก้ได้ (6.2 C)
- `customer_favorites` — ร้าน/เมนูโปรด (6.2 J)
- `order_secrets` — OTP ส่งอาหารแยกจาก `orders` เพื่อไม่ให้ร้าน/ไรเดอร์อ่านได้
- `rider_job_declines` — ไรเดอร์กด “ข้าม” งาน
- `event_logs` — Event/Error Logs ของ Test Center
- `operating_expenses` — ค่าใช้จ่ายระบบ (Financial Dashboard)
- `rate_limits` — ตัวนับ rate limit

## หลักการสำคัญ

- **Snapshot ใน order_items**: ชื่อเมนู ราคา ตัวเลือก ถูกคัดลอกตอนสั่ง เมนูแก้/ลบภายหลังไม่กระทบออเดอร์เก่า
- **ราคาคำนวณที่เซิร์ฟเวอร์เสมอ** (`_place_order`) — ราคาที่ส่งมาจาก client ไม่ถูกใช้
- **Idempotency**: `unique (customer_id, idempotency_key)` บนออเดอร์ และ `payments.idempotency_key` บนการชำระค่าสมาชิก
- **Ledger** (`payment_transactions.account`): รายได้บริษัทมีเฉพาะ `subscription_revenue`, `ads_revenue`, `addon_revenue` ส่วน `merchant_payable`, `rider_payable`, `delivery_fee_collected` เป็นเงินที่ต้องจ่ายต่อ ไม่ใช่รายได้
- **ทุกธุรกรรมมี `is_test`** — Mock Payment ไม่ถูกนับเป็นรายได้จริง (Financial Dashboard แยกโหมดข้อมูลทดสอบ/ข้อมูลจริง)
- **ค่าที่ยังไม่อนุมัติ = null** ใน `system_settings` เช่น `rider_min_fee` — ระบบจะไม่รับออเดอร์จนกว่าแอดมินกำหนด (ไม่เดาตัวเลขในโค้ด) ส่วน `seed.sql` ใส่ค่าชั่วคราวสำหรับ TEST และติดป้ายไว้

## ระยะทาง

ยังไม่ได้เชื่อม Route Provider จึงใช้ระยะเส้นตรง (haversine) × `route_distance_factor` (ค่าเริ่มต้น 1) และบันทึก `orders.distance_source = 'straight_line_estimate'` ทุกออเดอร์ เพื่อให้ตรวจย้อนได้เมื่อเปลี่ยนเป็นระยะถนนจริง (ดู STATUS.md) ยังไม่ใช้ PostGIS เพราะพื้นที่ทดสอบเพียงรัศมี 5 กม.
