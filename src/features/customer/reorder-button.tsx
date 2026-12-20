"use client";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { useCart } from "./cart";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

type Snap = { menu_item_id: string | null; item_name: string; quantity: number; base_price: number; note: string | null; options: { id: string; option: string; value: string; price_delta: number }[] };

/** Re-adds the snapshot to the cart; the cart page then re-validates current prices and availability */
export function ReorderButton({ restaurant, items }: { restaurant: { id: string; name: string }; items: Snap[] }) {
  const { add, clear } = useCart(); const router = useRouter(); const toast = useToast();
  return (
    <Button size="sm" variant="secondary" className="mt-3" onClick={() => {
      clear();
      items.filter((i) => i.menu_item_id).forEach((i) => add(restaurant, { menu_item_id: i.menu_item_id!, name: i.item_name, image_url: null,
        base_price: Number(i.base_price), options: i.options ?? [], quantity: i.quantity, note: i.note ?? "" }, true));
      toast("success", "เพิ่มรายการเดิมลงตะกร้าแล้ว");
      router.push("/customer/cart");
    }}><RotateCcw className="h-4 w-4" />สั่งซ้ำ</Button>
  );
}
