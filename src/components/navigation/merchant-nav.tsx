"use client";
import { BarChart3, ClipboardList, Crown, Home, LayoutList, MessageCircleQuestion, Settings, Tag, Users, UtensilsCrossed } from "lucide-react";
import { BottomNav, SideNav, type NavItem } from "./bottom-nav";

const ITEMS: NavItem[] = [
  { href: "/merchant", label: "หน้าหลัก", icon: Home, exact: true },
  { href: "/merchant/orders", label: "ออเดอร์", icon: ClipboardList },
  { href: "/merchant/menu", label: "จัดการเมนู", icon: UtensilsCrossed },
  { href: "/merchant/categories", label: "หมวดเมนู", icon: LayoutList },
  { href: "/merchant/promotions", label: "โปรโมชั่น", icon: Tag },
  { href: "/merchant/reports", label: "รายงาน", icon: BarChart3 },
  { href: "/merchant/subscription", label: "สมาชิก", icon: Crown },
  { href: "/merchant/staff", label: "พนักงาน", icon: Users },
  { href: "/merchant/settings", label: "ตั้งค่าร้าน", icon: Settings },
  { href: "/merchant/support", label: "ติดต่อ IM", icon: MessageCircleQuestion },
];
export function MerchantSideNav({ newOrders }: { newOrders: number }) {
  return <SideNav items={ITEMS.map((i) => (i.href === "/merchant/orders" ? { ...i, badge: newOrders } : i))} />;
}
export function MerchantBottomNav({ newOrders }: { newOrders: number }) {
  const pick = [ITEMS[0], { ...ITEMS[1], badge: newOrders }, ITEMS[2], ITEMS[5], ITEMS[8]];
  return <div className="md:hidden"><BottomNav items={pick} /></div>;
}
