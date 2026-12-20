"use client";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { useCart } from "@/features/customer/cart";
export function CartButton() {
  const { count } = useCart();
  return (
    <Link href="/customer/cart" aria-label={`ตะกร้า ${count} ชิ้น`} className="relative grid h-10 w-10 place-items-center rounded-full bg-white shadow-card hover:bg-surface">
      <ShoppingCart className="h-5 w-5" />
      {count > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-bold text-white">{count}</span>}
    </Link>
  );
}
