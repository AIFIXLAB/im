"use client";
import Image from "next/image";
import Link from "next/link";
import { Bike, Shield, Store, UtensilsCrossed } from "lucide-react";
import { useDemo } from "@/demo/store";

const CARDS = [
  { href: "/demo/customer", title: "ลูกค้า", desc: "ค้นหาร้าน สั่งอาหาร สแกน QR ค่าอาหาร/ค่าส่ง ติดตามสถานะ", icon: UtensilsCrossed, color: "bg-info" },
  { href: "/demo/merchant", title: "ร้านค้า", desc: "รับออเดอร์ รอยืนยันชำระ เตรียมอาหาร ตรวจ Order ID ค่าสมาชิก QR เงินเข้าบัญชีร้านโดยตรง", icon: Store, color: "bg-brand" },
  { href: "/demo/rider", title: "ไรเดอร์", desc: "ออนไลน์ รับงาน รับอาหาร เรียกเก็บค่าส่งด้วย QR ส่งมอบ เงินเข้าบัญชีไรเดอร์โดยตรง", icon: Bike, color: "bg-success" },
  { href: "/demo/admin", title: "แอดมิน", desc: "ภาพรวม ธุรกรรม QR Webhook เงินเข้าบัญชี Refund ตั้งค่า เครื่องมือทดสอบ", icon: Shield, color: "bg-ink" },
];

export default function DemoHome() {
  const { s } = useDemo();
  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-brand to-brand-secondary p-6 text-white">
        <h1 className="text-2xl font-bold">อิ่ม IM — โหมดสาธิตหน้าจอ</h1>
        <p className="mt-1 max-w-xl text-white/90">ทดลองทุกบทบาทได้ในเบราว์เซอร์เดียว ไม่ต้องเชื่อม Supabase · ระบบชำระเงินแบบ Dynamic QR แยก 2 ครั้ง (ค่าอาหารเข้าบัญชีร้าน, ค่าส่งเข้าบัญชีไรเดอร์ โดยตรง — ไม่มีกระเป๋าเงินกลาง)</p>
        <p className="mt-3 text-sm text-white/80">เคล็ดลับ: เปิดแท็บลูกค้า ร้านค้า และไรเดอร์คู่กัน ข้อมูลจะอัปเดตข้ามแท็บอัตโนมัติ</p>
        <Image src="/assets/illustrations/rider.webp" alt="" width={140} height={140} className="absolute -bottom-2 right-4 hidden opacity-95 sm:block" />
      </section>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {CARDS.map((c) => (
          <Link key={c.href} href={c.href} className="rounded-2xl border border-line bg-white p-4 shadow-card transition hover:border-brand/40">
            <span className={`grid h-12 w-12 place-items-center rounded-xl text-white ${c.color}`}><c.icon className="h-6 w-6" /></span>
            <p className="mt-3 text-lg font-bold">{c.title}</p><p className="text-sm text-ink-muted">{c.desc}</p>
          </Link>
        ))}
      </div>
      <section className="rounded-2xl bg-white p-5 shadow-card">
        <h2 className="font-bold">ลองเส้นทางเต็มรูปแบบ (ประมาณ 2 นาที)</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink-muted">
          <li><b className="text-ink">ลูกค้า</b> เลือกร้าน “ครัวบ้านสวน” → ใส่ตะกร้า → ยืนยันสั่ง (ยังไม่มี QR / ยังไม่เก็บเงิน)</li>
          <li><b className="text-ink">ร้านค้า</b> กดรับออเดอร์ → ระบบเริ่มหาไรเดอร์</li>
          <li><b className="text-ink">ไรเดอร์</b> (สมชาย) กดรับงาน → ระบบสร้าง QR ค่าอาหาร</li>
          <li><b className="text-ink">ลูกค้า</b> กด “ลูกค้าจ่าย (Webhook)” บน QR → สถานะชำระแล้ว</li>
          <li><b className="text-ink">ร้านค้า</b> เริ่มทำอาหาร → อาหารพร้อม → พิมพ์ Order ID ที่ไรเดอร์แสดง → ส่งมอบ</li>
          <li><b className="text-ink">ไรเดอร์</b> ถึงจุดส่ง → เรียกเก็บค่าส่ง (QR) → ลูกค้าจ่าย → ส่งมอบอาหาร</li>
          <li><b className="text-ink">แอดมิน</b> ดูธุรกรรม Webhook เงินเข้าบัญชีร้าน/ไรเดอร์ และทดสอบ QR หมดอายุด้วย “เลื่อนเวลา”</li>
        </ol>
        <p className="mt-3 text-xs text-ink-muted">ข้อมูลตอนนี้: {s.restaurants.length} ร้าน · {s.riders.length} ไรเดอร์ · {s.orders.length} ออเดอร์ · {s.sessions.length} QR</p>
      </section>
    </div>
  );
}
