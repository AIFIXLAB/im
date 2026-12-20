"use client";
import { ClipboardList, History, Home, User, Wallet } from "lucide-react";
import { BottomNav } from "./bottom-nav";
export function RiderNav() {
  return <BottomNav items={[
    { href: "/rider", label: "หน้าแรก", icon: Home, exact: true }, { href: "/rider/jobs", label: "งาน", icon: ClipboardList },
    { href: "/rider/earnings", label: "รายได้", icon: Wallet }, { href: "/rider/history", label: "ประวัติ", icon: History }, { href: "/rider/profile", label: "ฉัน", icon: User },
  ]} />;
}
