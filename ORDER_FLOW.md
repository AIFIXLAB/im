# ORDER FLOW

```
CREATED → PENDING_RESTAURANT → ACCEPTED → PREPARING → READY_FOR_PICKUP → SEARCHING_RIDER
        → RIDER_ASSIGNED → PICKED_UP → DELIVERING → DELIVERED
ทางแยก: REJECTED · CANCELLED · REFUND_PENDING · REFUNDED
```

ทุกการเปลี่ยนสถานะผ่าน `_set_order_status()` (ใช้ภายในเท่านั้น) ซึ่งบันทึก `order_status_history` (from, to, actor, role, reason, เวลา) และ trigger สร้างการแจ้งเตือน + Realtime

| ขั้น | ฟังก์ชัน | ผู้เรียก |
|---|---|---|
| สั่งอาหาร | `place_order` | ลูกค้า (rate limit 10/นาที, idempotency key) |
| ชำระสำเร็จ → ส่งร้าน | อัตโนมัติ (`mock paid`) หรือ `test_set_payment` | ระบบ / Test Center |
| รับออเดอร์ + เวลาเตรียม | `merchant_accept_order` | ร้าน (`accept_orders`) |
| ปฏิเสธ (ต้องมีเหตุผล) | `merchant_reject_order` → คืนเงิน Mock | ร้าน |
| เริ่มเตรียม | `merchant_start_preparing` | ร้าน |
| อาหารพร้อม | `merchant_mark_ready` → READY_FOR_PICKUP → SEARCHING_RIDER | ร้าน |
| รับงาน | `rider_accept_job` (atomic) | ไรเดอร์ |
| รับอาหาร | `rider_confirm_pickup` → PICKED_UP → DELIVERING | ไรเดอร์ |
| ส่งสำเร็จ | `rider_confirm_delivery(otp)` | ไรเดอร์ + OTP จากลูกค้า |

## การคำนวณที่ `_place_order`

1. ตรวจร้าน: อนุมัติแล้ว · เปิดอยู่ · รับออเดอร์ · สมาชิกยังไม่หมด · อยู่ในเวลาเปิด · โซนเปิดใช้งาน
2. ตรวจทุกรายการ: มีอยู่ · พร้อมขาย · สต็อกพอ · ตัวเลือกเป็นของเมนูนั้น · ครบตามขั้นต่ำ/ไม่เกินสูงสุด
3. ราคา = ราคาเมนูปัจจุบัน + ตัวเลือก (Snapshot ลง order_items)
4. ส่วนลดอัตโนมัติ: `menu_discount` ของร้าน + `order_discount` ที่ดีที่สุด
5. ระยะทาง → ตรวจระยะส่งสูงสุด → `rider_fee = max(ระยะ × 5, ค่ารอบขั้นต่ำ)` (ถ้ายังไม่ได้ตั้งค่ารอบขั้นต่ำ ระบบปฏิเสธ `MIN_RIDER_FEE_NOT_SET`)
6. คูปอง: ตรวจอายุ · ร้าน · ขั้นต่ำ · จำนวนครั้ง · ต่อคน · งบประมาณ
7. **ลูกค้าจ่าย** = (ค่าอาหาร − ส่วนลด) + (ค่าส่ง − ส่วนลดค่าส่ง) · ค่าบริการแพลตฟอร์ม = 0
8. **ไรเดอร์ได้ค่ารอบเต็มเสมอ** — ส่วนลดค่าส่งเป็นภาระของผู้สนับสนุน (ร้าน หรือ IM) ไม่ใช่ไรเดอร์

## การยกเลิก (ทุกครั้งต้องมีเหตุผล + บันทึกประวัติ)

| ช่วงเวลา | ใครยกเลิกได้ | ผล |
|---|---|---|
| ก่อนร้านรับ (CREATED, PENDING_RESTAURANT) | ลูกค้า, แอดมิน | คืนเงินเต็ม, คืนคูปอง/สต็อก |
| หลังร้านรับ / ระหว่างเตรียม / รอไรเดอร์ | ร้าน, แอดมิน (ลูกค้าติดต่อ Support) | คืนเงินลูกค้า |
| หลังไรเดอร์รับงาน | ร้าน, แอดมิน | + ค่าชดเชยไรเดอร์ `rider_cancel_comp_after_assign` |
| หลังไรเดอร์รับอาหาร | แอดมิน | + ค่าชดเชยไรเดอร์ `rider_cancel_comp_after_pickup` |

ค่าชดเชยและค่ารออาหาร (`rider_wait_fee_per_min`, `rider_wait_grace_min`) เป็น system settings ที่ยัง **รออนุมัติตัวเลข** (ค่า null = 0 บาท)

## เงินหลังส่งสำเร็จ (ledger)

`delivery_fee_collected` (ค่าส่งจากลูกค้า) · `rider_payable` (ค่ารอบ + ค่ารอ) · `merchant_payable` (ค่าอาหารสุทธิ − คูปองส่งฟรีที่ร้านสนับสนุน) · `delivery_sponsorship` — ไม่มีรายการใดเป็นรายได้บริษัท
