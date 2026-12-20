"use client";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useCart } from "./cart";
import { baht } from "@/lib/utils/format";

export function CartBar({ restaurantId }: { restaurantId?: string }) {
  const { cart, count, subtotal } = useCart();
  if (!count || (restaurantId && cart.restaurant_id !== restaurantId)) return null;
  return (
    <div className="fixed inset-x-0 bottom-[68px] z-30 mx-auto max-w-md px-4 md:max-w-2xl">
      <Link href="/customer/cart" className="flex h-14 items-center gap-3 rounded-2xl bg-brand px-4 text-white shadow-float">
        <ShoppingBag className="h-5 w-5" /><span className="flex-1 font-semibold">ดูตะกร้า · {count} รายการ</span><span className="font-bold">{baht(subtotal)}</span>
      </Link>
    </div>
  );
}
