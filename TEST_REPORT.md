# TEST REPORT — IM V1

วันที่รัน: 20 ธ.ค. 2026 (Asia/Bangkok) · ผู้รัน: AI Developer · สภาพแวดล้อม: PostgreSQL 16 ในเครื่อง + Supabase shim (`supabase/tests/local_shim.sql`)

## สรุป

| ชุดทดสอบ | ผล |
|---|---|
| Migrations 6 ไฟล์ + seed (10 ร้าน, 10 ไรเดอร์, เมนู 5–6 รายการ/ร้าน) | ✅ ผ่าน |
| Order scenarios TEST 01–15 + coupon/payment/privacy/test-center | ✅ ผ่าน |
| Security (RLS, column privileges, function guards, rate limit, production lock) | ✅ ผ่าน |
| TEST 11 แบบ concurrent จริง (2 session กดรับงานพร้อมกัน) | ✅ winners=1 losers=1 assignments=1 |
| Unit tests (vitest) | ✅ 16/16 |
| TypeScript `tsc --noEmit` | ✅ ไม่มี error |
| `next build` (72 หน้า) | ✅ สำเร็จ ไม่มี warning |
| **ทดสอบผ่าน HTTP จริงบน Supabase + Vercel** | ⏳ **ยังไม่ได้ทำ** — ยังไม่มีโปรเจกต์ Supabase/Vercel (ดูด้านล่าง) |

**รวมการตรวจฐานข้อมูลที่ผ่าน: 128 รายการ**

## สิ่งที่รายงานนี้ยังไม่ครอบคลุม (ต้องทำหลัง Deploy)
- Auth จริง (GoTrue): สมัคร, ยืนยันอีเมล, ลืมรหัสผ่าน, session cookie
- PostgREST: query แบบ embed ในหน้าเว็บ (โค้ดผ่าน typecheck/build แต่ยังไม่ได้ยิงกับ API จริง)
- Storage: อัปโหลดเอกสาร/รูป และ signed URL
- Realtime: การอัปเดตสดบนหน้าติดตาม/ออเดอร์ร้าน (มี fallback poll ทุก 20 วินาที)
- การแสดงผลบน Chrome/Safari และมือถือจริง, PWA install
→ ทำตาม `docs/TEST_PLAN.md` §3 แล้วบันทึกผลต่อท้ายไฟล์นี้

## รายการตรวจฐานข้อมูลที่ผ่าน

| # | รายการ | ผล |
|---|---|---|
| 1 | T01 order placed -> PENDING_RESTAURANT | ✅ |
| 2 | T01 server-side pricing incl. options = 233 | ✅ |
| 3 | T01 merchant order promotion applied (-20) | ✅ |
| 4 | T01 item name snapshotted | ✅ |
| 5 | T01 idempotent re-submit returns same order | ✅ |
| 6 | T01 no duplicate order row | ✅ |
| 7 | T01 rider fee >= minimum | ✅ |
| 8 | T01 rider fee = max(km x 5, min) | ✅ |
| 9 | T01 merchant notified of new order | ✅ |
| 10 | T01 merchant accepted | ✅ |
| 11 | T01 customer notified on accept | ✅ |
| 12 | T02 order rejected | ✅ |
| 13 | T02 mock refund issued | ✅ |
| 14 | T03 preparing | ✅ |
| 15 | T03 ready -> searching rider | ✅ |
| 16 | T03 full status history recorded | ✅ |
| 17 | T04 nearby online rider sees the job | ✅ |
| 18 | T04 full customer address hidden before acceptance | ✅ |
| 19 | T04 rider notified of new job | ✅ |
| 20 | T14 offline rider NOT notified | ✅ |
| 21 | T14 offline rider sees no jobs | ✅ |
| 22 | T05 rider assigned | ✅ |
| 23 | T05 assignment recorded | ✅ |
| 24 | T11 job stays with first rider | ✅ |
| 25 | T05 customer can see assigned rider location | ✅ |
| 26 | T05 customer cannot see other riders | ✅ |
| 27 | T06 picked up -> delivering | ✅ |
| 28 | T06 rider with active job not eligible for another | ✅ |
| 29 | T07 customer can read OTP | ✅ |
| 30 | T07 rider cannot read OTP | ✅ |
| 31 | T07 delivered | ✅ |
| 32 | T07 rider earning recorded at full fee | ✅ |
| 33 | T07 order money is NOT platform revenue | ✅ |
| 34 | T07 merchant payable = 233 - 20 | ✅ |
| 35 | T08 customer cancelled before acceptance | ✅ |
| 36 | T08 refund recorded | ✅ |
| 37 | T09 merchant cancelled | ✅ |
| 38 | T10 all riders offline | ✅ |
| 39 | T10 order waits in SEARCHING_RIDER | ✅ |
| 40 | T10 nobody notified when no rider online | ✅ |
| 41 | T10 offline rider gets no jobs | ✅ |
| 42 | T10 rider coming online sees waiting job | ✅ |
| 43 | T10 admin cancel is audit-logged | ✅ |
| 44 | COUPON free delivery paid by merchant | ✅ |
| 45 | COUPON customer pays food only | ✅ |
| 46 | COUPON rider fee untouched | ✅ |
| 47 | MOCK failed payment -> order cancelled | ✅ |
| 48 | MOCK pending payment -> order waits in CREATED | ✅ |
| 49 | MOCK paid later -> sent to restaurant | ✅ |
| 50 | TEST CENTER end-to-end simulated delivery | ✅ |
| 51 | COUPON rider payable is full fee | ✅ |
| 52 | T12 lapsed restaurant temporarily_closed | ✅ |
| 53 | T12 menu kept | ✅ |
| 54 | T12 restaurant still visible to customers (as closed) | ✅ |
| 55 | T13 subscription active | ✅ |
| 56 | T13 restaurant reopened | ✅ |
| 57 | T13 renewal idempotent | ✅ |
| 58 | T13 orders flow again | ✅ |
| 59 | T13 399 THB booked as (test) subscription revenue | ✅ |
| 60 | MOCK every transaction tagged TEST | ✅ |
| 61 | T15 admin sees all orders | ✅ |
| 62 | T15 admin overview counts | ✅ |
| 63 | T15 financial: platform revenue = subscriptions only | ✅ |
| 64 | T15 merchant cannot see other restaurant orders | ✅ |
| 65 | T15 rider sees no unassigned orders | ✅ |
| 66 | PRIVACY rider phone hidden after delivery | ✅ |
| 67 | PRIVACY customer gets no customer block | ✅ |
| 68 | EARNINGS rider month earnings | ✅ |
| 69 | MERCHANT stats completed today | ✅ |
| 70 | ADMIN owner can grant admin | ✅ |
| 71 | ADMIN revoke works | ✅ |
| 72 | TESTCENTER restaurant with 4 menu items | ✅ |
| 73 | TESTCENTER make rider | ✅ |
| 74 | TESTCENTER order on new restaurant | ✅ |
| 75 | FEED search by dish name | ✅ |
| 76 | FEED hides unapproved restaurants | ✅ |
| 77 | ERRORS client error logged | ✅ |
| 78 | signup metadata cannot grant admin | ✅ |
| 79 | signup rider request is pending | ✅ |
| 80 | blocked: insert into public.user_roles(user_id, role, status) values (auth.uid( (permission denied for table user_roles) | ✅ |
| 81 | blocked: insert into public.admin_users(user_id) values (auth.uid()) (permission denied for table admin_users) | ✅ |
| 82 | blocked: select public.request_role('admin') (ROLE_NOT_REQUESTABLE) | ✅ |
| 83 | blocked: select public.switch_active_role('admin') (ROLE_NOT_GRANTED) | ✅ |
| 84 | hacker is not admin | ✅ |
| 85 | blocked: update public.profiles set active_role = 'admin' where id = auth.uid() (permission denied for table profiles) | ✅ |
| 86 | blocked: insert into public.orders(order_no, customer_id, restaurant_id, idempo (permission denied for table orders) | ✅ |
| 87 | blocked: update public.orders set status = 'DELIVERED' (permission denied for table orders) | ✅ |
| 88 | blocked: select public._place_order(auth.uid(), null, null, '[]', null, 'mock', (permission denied for function _place_order) | ✅ |
| 89 | blocked: select public._claim_job(null, auth.uid(), false) (permission denied for function _claim_job) | ✅ |
| 90 | blocked: select public._set_order_status(null, 'DELIVERED', 'admin', null) (permission denied for function _set_order_status) | ✅ |
| 91 | hacker sees no orders | ✅ |
| 92 | hacker sees no addresses | ✅ |
| 93 | hacker sees no OTPs | ✅ |
| 94 | hacker sees no ledger | ✅ |
| 95 | hacker sees no audit logs | ✅ |
| 96 | hacker sees no documents | ✅ |
| 97 | hacker sees no other profiles | ✅ |
| 98 | hacker sees no private settings | ✅ |
| 99 | blocked: select public.admin_update_setting('rider_min_fee', '1', 'x') (FORBIDDEN) | ✅ |
| 100 | blocked: select public.admin_review_restaurant((select id from public.restauran (FORBIDDEN) | ✅ |
| 101 | blocked: select public.test_reset_data() (FORBIDDEN) | ✅ |
| 102 | blocked: select public.admin_overview() (FORBIDDEN) | ✅ |
| 103 | blocked: select public.seed_test_data() (FORBIDDEN) | ✅ |
| 104 | blocked: select public.test_make_rider(auth.uid()) (FORBIDDEN) | ✅ |
| 105 | blocked: select public.test_create_restaurant(auth.uid(), 'x') (FORBIDDEN) | ✅ |
| 106 | blocked: update public.system_settings set value = '0' (permission denied for table system_settings) | ✅ |
| 107 | blocked: update public.restaurants set verification_status = 'approved' where o (permission denied for table restaurants) | ✅ |
| 108 | blocked: update public.restaurants set status = 'open' where owner_id = auth.ui (permission denied for table restaurants) | ✅ |
| 109 | blocked: update public.subscriptions set status = 'active' (permission denied for table subscriptions) | ✅ |
| 110 | owner may edit descriptive fields | ✅ |
| 111 | owner cannot edit other restaurants | ✅ |
| 112 | merchant cannot edit other menus | ✅ |
| 113 | merchant cannot read OTP | ✅ |
| 114 | blocked: update public.menu_items set sold_count = 9999 (permission denied for table menu_items) | ✅ |
| 115 | blocked: insert into public.menu_items(restaurant_id, name, price, sold_count)  (permission denied for table menu_items) | ✅ |
| 116 | staff with view_orders sees shop orders | ✅ |
| 117 | blocked: select public.merchant_accept_order('085e05fb-e240-43bf-8fc9-df4b015b6 (FORBIDDEN) | ✅ |
| 118 | blocked: insert into public.menu_items(restaurant_id, name, price) select id, ' (new row violates row-level security policy for table "menu_items") | ✅ |
| 119 | blocked: select public.rider_set_online(true) (RIDER_NOT_APPROVED) | ✅ |
| 120 | rider sees only own rider row | ✅ |
| 121 | blocked: update public.riders set verification_status = 'approved' (permission denied for table riders) | ✅ |
| 122 | blocked: update public.riders set is_online = true (permission denied for table riders) | ✅ |
| 123 | blocked: select public.create_support_ticket('customer','other','s1','b') from  (RATE_LIMITED) | ✅ |
| 124 | documents bucket is private | ✅ |
| 125 | blocked: select public.test_reset_data() (TEST_MODE_ONLY) | ✅ |
| 126 | blocked: select public.admin_update_setting('environment', '"test"', 'x') (SETTING_LOCKED) | ✅ |
| 127 | test reset works in test env | ✅ |
| 128 | T11 exactly one rider won the race | ✅ |
