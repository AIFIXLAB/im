"use client";
import { useCallback, useEffect, useState } from "react";

export interface CartOption { id: string; option: string; value: string; price_delta: number }
export interface CartItem { key: string; menu_item_id: string; name: string; image_url: string | null; base_price: number; options: CartOption[]; quantity: number; note: string }
export interface Cart { restaurant_id: string | null; restaurant_name: string; items: CartItem[] }

const KEY = "im.cart.v1";
const EMPTY: Cart = { restaurant_id: null, restaurant_name: "", items: [] };
const listeners = new Set<() => void>();

function read(): Cart {
  if (typeof window === "undefined") return EMPTY;
  try { return JSON.parse(localStorage.getItem(KEY) ?? "") as Cart; } catch { return EMPTY; }
}
function write(c: Cart) {
  try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* storage unavailable */ }
  listeners.forEach((l) => l());
}
export const unitPrice = (i: CartItem) => i.base_price + i.options.reduce((s, o) => s + o.price_delta, 0);
export const lineKey = (menuId: string, optionIds: string[], note: string) => `${menuId}|${[...optionIds].sort().join(",")}|${note.trim()}`;

/** Cart lives on the device; prices shown here are previews — the server re-prices everything at checkout. */
export function useCart() {
  const [cart, setCart] = useState<Cart>(EMPTY);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const sync = () => setCart(read());
    sync(); setReady(true);
    listeners.add(sync);
    const onStorage = (e: StorageEvent) => e.key === KEY && sync();
    window.addEventListener("storage", onStorage);
    return () => { listeners.delete(sync); window.removeEventListener("storage", onStorage); };
  }, []);

  const add = useCallback((restaurant: { id: string; name: string }, item: Omit<CartItem, "key">, replace = false) => {
    const cur = read();
    if (cur.restaurant_id && cur.restaurant_id !== restaurant.id && !replace) return "OTHER_RESTAURANT" as const;
    const base = cur.restaurant_id === restaurant.id ? cur : { restaurant_id: restaurant.id, restaurant_name: restaurant.name, items: [] };
    const key = lineKey(item.menu_item_id, item.options.map((o) => o.id), item.note);
    const existing = base.items.find((i) => i.key === key);
    const items = existing
      ? base.items.map((i) => (i.key === key ? { ...i, quantity: Math.min(99, i.quantity + item.quantity) } : i))
      : [...base.items, { ...item, key }];
    write({ ...base, items });
    return "OK" as const;
  }, []);
  const setQty = useCallback((key: string, q: number) => {
    const cur = read();
    const items = q <= 0 ? cur.items.filter((i) => i.key !== key) : cur.items.map((i) => (i.key === key ? { ...i, quantity: Math.min(99, q) } : i));
    write(items.length ? { ...cur, items } : EMPTY);
  }, []);
  const clear = useCallback(() => write(EMPTY), []);
  const count = cart.items.reduce((s, i) => s + i.quantity, 0);
  const subtotal = cart.items.reduce((s, i) => s + unitPrice(i) * i.quantity, 0);
  return { cart, ready, add, setQty, clear, count, subtotal };
}
