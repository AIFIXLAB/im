import { baht } from "@/lib/utils/format";
import type { Order, OrderItem } from "@/types/domain";

export function OrderItems({ items }: { items: OrderItem[] }) {
  return (
    <ul className="divide-y divide-line text-sm">
      {items.map((i) => (
        <li key={i.id} className="flex gap-2 py-2">
          <span className="w-7 font-semibold text-brand">{i.quantity}x</span>
          <span className="flex-1">{i.item_name}
            {i.options?.length > 0 && <span className="block text-xs text-ink-muted">{i.options.map((o) => o.value).join(", ")}</span>}
            {i.note && <span className="block text-xs text-warn">หมายเหตุ: {i.note}</span>}
          </span>
          <span>{baht(i.line_total)}</span>
        </li>
      ))}
    </ul>
  );
}

export function OrderTotals({ o, showRider }: { o: Order; showRider?: boolean }) {
  const row = (l: string, v: string, cls = "") => <div className={`flex justify-between ${cls}`}><span className="text-ink-muted">{l}</span><span>{v}</span></div>;
  return (
    <div className="space-y-1 text-sm">
      {row("ค่าอาหาร", baht(o.food_subtotal))}
      {Number(o.food_discount) > 0 && row("ส่วนลดค่าอาหาร", "-" + baht(o.food_discount), "text-success")}
      {row("ค่าส่ง", baht(o.delivery_fee))}
      {Number(o.delivery_discount) > 0 && row(`ส่วนลดค่าส่ง (สนับสนุนโดย${o.delivery_discount_sponsor === "merchant" ? "ร้าน" : "IM"})`, "-" + baht(o.delivery_discount), "text-success")}
      {row("ค่าบริการแพลตฟอร์ม", "฿0")}
      <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><span>ยอดรวม</span><span className="text-brand">{baht(o.total_amount)}</span></div>
      {showRider && <p className="text-xs text-ink-muted">ไรเดอร์ได้รับค่ารอบเต็ม {baht(o.rider_fee)} ไม่ถูกหัก</p>}
    </div>
  );
}
