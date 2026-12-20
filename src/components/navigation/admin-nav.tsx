"use client";
import { Activity, BarChart3, Bike, ClipboardList, Crown, FileClock, FlaskConical, Headset, LayoutDashboard, Map, Settings, Star, Store, Tag, UserCog, Users, Wallet, CreditCard } from "lucide-react";
import { SideNav, type NavItem } from "./bottom-nav";
export function AdminNav({ pending }: { pending: { restaurants: number; riders: number; tickets: number; promos: number } }) {
  const items: NavItem[] = [
    { href: "/admin/overview", label: "แดชบอร์ด", icon: LayoutDashboard },
    { href: "/admin/live-orders", label: "ออเดอร์ (สด)", icon: Activity },
    { href: "/admin/orders", label: "ค้นหาออเดอร์", icon: ClipboardList },
    { href: "/admin/restaurants", label: "ร้านค้า", icon: Store, badge: pending.restaurants },
    { href: "/admin/riders", label: "ไรเดอร์", icon: Bike, badge: pending.riders },
    { href: "/admin/customers", label: "ลูกค้า", icon: Users },
    { href: "/admin/subscriptions", label: "สมาชิก", icon: Crown },
    { href: "/admin/promotions", label: "โปรโมชั่น/โฆษณา", icon: Tag, badge: pending.promos },
    { href: "/admin/service-zones", label: "พื้นที่บริการ", icon: Map },
    { href: "/admin/payments", label: "ธุรกรรม", icon: CreditCard },
    { href: "/admin/financial", label: "การเงิน", icon: Wallet },
    { href: "/admin/reports", label: "รายงาน", icon: BarChart3 },
    { href: "/admin/reviews", label: "รีวิว", icon: Star },
    { href: "/admin/support", label: "ข้อร้องเรียน", icon: Headset, badge: pending.tickets },
    { href: "/admin/staff", label: "ทีมแอดมิน", icon: UserCog },
    { href: "/admin/settings", label: "ตั้งค่าระบบ", icon: Settings },
    { href: "/admin/audit-logs", label: "Audit Log", icon: FileClock },
    { href: "/admin/test-center", label: "Test Control Center", icon: FlaskConical },
  ];
  return <SideNav items={items} dark />;
}
