"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Banknote, CreditCard, MapPin, Store, TicketPercent } from "lucide-react";
import { unitPrice, useCart } from "./cart";
import { placeOrder, quoteDelivery } from "./actions";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/field";
import { EmptyState } from "@/components/common/states";
import { PageHeader } from "@/components/common/page-header";
import { TestBadge } from "@/components/common/states";
import { useToast } from "@/components/ui/toast";
import { baht, km } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

type Address = { id: string; label: string; label_name: string | null; address_line: string; details: string | null; lat: number; lng: number };
const LABEL: Record<string, string> = { home: "บ้าน", work: "ที่ทำงาน", other: "อื่น ๆ" };

export function Checkout({ addresses, mockAllowed, codAllowed, testEnv }: { addresses: Address[]; mockAllowed: boolean; codAllowed: boolean; testEnv: boolean }) {
  const { cart, ready, count, subtotal, clear } = useCart();
  const [addressId, setAddressId] = useState(addresses[0]?.id ?? "");
  const [quote, setQuote] = useState<{ distance_km: number; delivery_fee: number; deliverable: boolean } | null>(null);
  const [quoteError, setQuoteError] = useState<string>();
  const [coupon, setCoupon] = useState("");
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<"mock" | "cod">(mockAllowed ? "mock" : "cod");
  const [outcome, setOutcome] = useState<"paid" | "failed" | "pending">("paid");
  const [pending, start] = useTransition();
  // One key per checkout attempt: double taps / retries can never create two orders
  const idem = useRef<string>("");
  if (!idem.current && typeof crypto !== "undefined") idem.current = crypto.randomUUID();
  const router = useRouter();
  const toast = useToast();

  const addr = addresses.find((a) => a.id === addressId);
  useEffect(() => {
    if (!addr || !cart.restaurant_id) return;
    setQuote(null); setQuoteError(undefined);
    quoteDelivery(cart.restaurant_id, addr.lat, addr.lng).then((r) => (r.ok ? setQuote(r.data as typeof quote) : setQuoteError(r.error)));
  }, [addressId, cart.restaurant_id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ready) return null;
  if (!count) return <div className="p-4"><EmptyState title="ไม่มีรายการในตะกร้า" action={<Link href="/customer"><Button>เลือกร้านอาหาร</Button></Link>} /></div>;

  const submit = () => start(async () => {
    const res = await placeOrder({
      restaurant_id: cart.restaurant_id!, address_id: addressId, coupon: coupon.trim() || null, payment_method: method,
      idempotency_key: idem.current, note: note.trim() || null, mock_outcome: outcome,
      items: cart.items.map((i) => ({ menu_item_id: i.menu_item_id, quantity: i.quantity, option_value_ids: i.options.map((o) => o.id), note: i.note || undefined })),
    });
    if (!res.ok) { toast("error", res.error); return; }
    const data = res.data as { order_id: string; status: string };
    clear();
    if (data.status === "CANCELLED") toast("error", "ชำระเงินไม่สำเร็จ ออเดอร์ถูกยกเลิก");
    else toast("success", "สั่งอาหารเรียบร้อย");
    router.replace(`/customer/tracking/${data.order_id}`);
  });

  const fee = quote?.delivery_fee ?? 0;
  return (
    <div className="space-y-3 p-4 pb-44">
      <PageHeader title="ยืนยันคำสั่งซื้อ" back="/customer/cart" />
      <Card><CardBody>
        <p className="mb-2 flex items-center gap-2 font-semibold"><MapPin className="h-5 w-5 text-brand" />ที่อยู่จัดส่ง</p>
        {addresses.length === 0 ? (
          <Link href="/customer/addresses?new=1&back=/customer/checkout" className="block rounded-xl border border-dashed border-brand p-3 text-center text-brand">+ เพิ่มที่อยู่จัดส่ง</Link>
        ) : (
          <div className="space-y-2">
            {addresses.map((a) => (
              <label key={a.id} className={cn("flex cursor-pointer gap-3 rounded-xl border p-3", a.id === addressId ? "border-brand bg-brand-light/50" : "border-line")}>
                <input type="radio" name="addr" checked={a.id === addressId} onChange={() => setAddressId(a.id)} className="mt-1 accent-[#FF5A00]" />
                <span className="text-sm"><b>{a.label_name || LABEL[a.label]}</b><br />{a.address_line}{a.details && <span className="text-ink-muted"> · {a.details}</span>}</span>
              </label>
            ))}
            <Link href="/customer/addresses?back=/customer/checkout" className="text-sm text-brand">จัดการที่อยู่</Link>
          </div>
        )}
        {quote && <p className="mt-2 text-xs text-ink-muted">ระยะทางประมาณ {km(quote.distance_km)} (ประมาณจากระยะเส้นตรง)</p>}
        {quote && !quote.deliverable && <p className="mt-2 rounded-lg bg-danger-light p-2 text-sm text-danger">ที่อยู่นี้อยู่นอกระยะจัดส่งของร้าน</p>}
        {quoteError && <p className="mt-2 rounded-lg bg-danger-light p-2 text-sm text-danger">{quoteError}</p>}
      </CardBody></Card>

      <Card><CardBody>
        <p className="mb-2 flex items-center gap-2 font-semibold"><Store className="h-5 w-5 text-brand" />{cart.restaurant_name}</p>
        <ul className="divide-y divide-line text-sm">
          {cart.items.map((i) => (
            <li key={i.key} className="flex gap-2 py-2"><span className="w-6 text-ink-muted">{i.quantity}x</span>
              <span className="flex-1">{i.name}{i.options.length > 0 && <span className="block text-xs text-ink-muted">{i.options.map((o) => o.value).join(", ")}</span>}</span>
              <span>{baht(unitPrice(i) * i.quantity)}</span></li>
          ))}
        </ul>
        <Textarea className="mt-2" placeholder="หมายเหตุถึงร้าน / ไรเดอร์ (ถ้ามี)" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
      </CardBody></Card>

      <Card><CardBody>
        <p className="mb-2 flex items-center gap-2 font-semibold"><TicketPercent className="h-5 w-5 text-brand" />คูปอง</p>
        <Input placeholder="กรอกรหัสคูปอง (ถ้ามี)" value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} maxLength={20} />
        <p className="mt-1 text-xs text-ink-muted">ส่วนลดและโปรโมชั่นร้านคำนวณโดยระบบตอนยืนยันออเดอร์</p>
      </CardBody></Card>

      <Card><CardBody>
        <p className="mb-2 font-semibold">วิธีชำระเงิน</p>
        <div className="space-y-2">
          {mockAllowed && (
            <label className={cn("flex cursor-pointer items-center gap-3 rounded-xl border p-3", method === "mock" ? "border-brand" : "border-line")}>
              <input type="radio" checked={method === "mock"} onChange={() => setMethod("mock")} className="accent-[#FF5A00]" />
              <CreditCard className="h-5 w-5 text-brand" /><span className="flex-1">ชำระเงินจำลอง (Mock Payment)</span><TestBadge />
            </label>
          )}
          {codAllowed && (
            <label className={cn("flex cursor-pointer items-center gap-3 rounded-xl border p-3", method === "cod" ? "border-brand" : "border-line")}>
              <input type="radio" checked={method === "cod"} onChange={() => setMethod("cod")} className="accent-[#FF5A00]" />
              <Banknote className="h-5 w-5 text-success" /><span className="flex-1">เก็บเงินปลายทาง</span>
            </label>
          )}
          {!mockAllowed && !codAllowed && <p className="text-sm text-danger">ยังไม่เปิดให้ชำระเงิน (PromptPay / บัตร จะเปิดเมื่อเชื่อมผู้ให้บริการชำระเงินจริง)</p>}
          {method === "mock" && testEnv && (
            <div className="rounded-xl bg-warn-light p-3 text-sm">
              <p className="mb-1 font-medium">ผลลัพธ์การชำระเงินจำลอง</p>
              <div className="flex gap-2">
                {(["paid", "pending", "failed"] as const).map((o) => (
                  <button key={o} type="button" onClick={() => setOutcome(o)} className={cn("rounded-lg border px-3 py-1", outcome === o ? "border-brand bg-white font-semibold text-brand" : "border-transparent")}>
                    {{ paid: "สำเร็จ", pending: "รอชำระ", failed: "ล้มเหลว" }[o]}</button>
                ))}
              </div>
            </div>
          )}
        </div>
      </CardBody></Card>

      <div className="safe-bottom fixed inset-x-0 bottom-[60px] z-30 border-t border-line bg-white p-3">
        <div className="mx-auto max-w-md space-y-1 text-sm md:max-w-2xl">
          <div className="flex justify-between"><span className="text-ink-muted">ค่าอาหาร</span><span>{baht(subtotal)}</span></div>
          <div className="flex justify-between"><span className="text-ink-muted">ค่าส่ง</span><span>{quote ? baht(fee) : "-"}</span></div>
          <div className="flex justify-between"><span className="text-ink-muted">ค่าบริการแพลตฟอร์ม</span><span className="text-success">฿0</span></div>
          <div className="flex justify-between pb-2 text-base font-bold"><span>ยอดรวมโดยประมาณ</span><span className="text-brand">{baht(subtotal + fee)}</span></div>
          <Button block size="lg" loading={pending} disabled={!addr || !quote || !quote.deliverable || (!mockAllowed && !codAllowed)} onClick={submit}>ยืนยันสั่งอาหาร</Button>
          <p className="text-center text-xs text-ink-muted">ส่วนลดจะหักจากยอดนี้ ราคาสุดท้ายยืนยันโดยระบบ</p>
        </div>
      </div>
    </div>
  );
}
