"use client";
import { ClipboardList, Heart, Home, Search, User } from "lucide-react";
import { BottomNav } from "./bottom-nav";
export function CustomerNav() {
  return <BottomNav items={[
    { href: "/customer", label: "หน้าแรก", icon: Home, exact: true },
    { href: "/customer/explore", label: "ค้นหา", icon: Search },
    { href: "/customer/orders", label: "ออเดอร์", icon: ClipboardList },
    { href: "/customer/favorites", label: "โปรด", icon: Heart },
    { href: "/customer/profile", label: "ฉัน", icon: User },
  ]} />;
}
