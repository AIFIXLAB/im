# UI SPEC

## แบรนด์
ใช้ทิศทางล่าสุดจาก *Additional Development Requirements* (แทนธีมน้ำเงินในสเปกหลัก V1.0):

| Token | ค่า |
|---|---|
| Primary | `#FF5A00` |
| Secondary | `#FF8A00` |
| Light | `#FFF2E9` |
| Background | `#F8F9FB` |
| Text | `#202124` |
| Success | `#22A06B` |
| Error | `#E53935` |

- โลโก้: ไฟล์ที่อนุมัติ (วงกลมส้ม ตัวอักษร im สีขาว) — ทำพื้นหลังโปร่งใสด้วย alpha mask วงกลม **ไม่ได้วาดใหม่** · `public/logo/`, ไอคอน PWA + maskable ใน `public/icons/`
- ไม่มีมาสคอต/คาแรกเตอร์
- ฟอนต์ Prompt (ไทย) + Inter (self-hosted ผ่าน @fontsource ไม่พึ่ง Google Fonts runtime)
- ไอคอน: lucide-react ชุดเดียวทั้งแอป

## Assets (แยกจาก Asset Sheet)
`public/assets/food/*.webp` (13 ภาพอาหาร/หมวด) · `public/assets/illustrations/*.webp` (ร้าน, ไรเดอร์, ถุง, แผนที่)
- ครอปทีละชิ้น ไม่ใช้ภาพรวมทั้งแผ่น · ลบพื้นขาวของไทล์ด้วย flood-fill จากขอบ → alpha จริง (ไม่มี checkerboard / ไม่มีพื้นดำ-ขาว) · ตัดเศษชิ้นส่วนที่ติดมา · คงสัดส่วน (ไม่ยืด) · WebP
- ภาพจาก Asset Sheet มีความละเอียดต่ำ (ไอคอนหมวด ~100px) เหมาะกับระยะทดสอบ ควรได้ไฟล์ต้นฉบับความละเอียดสูง/SVG จากนักออกแบบก่อนเปิดจริง

## Components
Button (normal/hover/active/disabled/loading) · Card · Badge · Field/Input/Select/Textarea · Dialog (bottom sheet บนมือถือ) · Toast · EmptyState · ErrorState · Skeleton · DataTable · Pagination · BarChart · MiniMap · RpcButton (ปุ่มผูกฟังก์ชันฐานข้อมูล + loading/error/success + dialog ใส่เหตุผล)

ทุกกลุ่มหน้า (customer/merchant/rider/admin) มี `loading.tsx` และ `error.tsx` และทุกรายการมี Empty State

## Responsive
| Role | แนวทาง |
|---|---|
| Customer | Mobile first (max-w-md, ขยายถึง 2xl บนแท็บเล็ต) · bottom nav |
| Rider | Mobile first · bottom nav · ปุ่มใหญ่ |
| Merchant | มือถือ: bottom nav · ≥768px: sidebar |
| Admin | Desktop first (sidebar ≥1024px) · แท็บเล็ต: เมนูพับ · ตารางเลื่อนแนวนอน |

## PWA
`public/manifest.json` (standalone, theme `#FF5A00`, icons any+maskable) · `public/sw.js` (cache เฉพาะ static assets, หน้า offline, ไม่ cache API/auth)
