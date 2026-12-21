"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { DemoError, initialState, now, restoreState, tick, type DemoState } from "./engine";
import { useToast } from "@/components/ui/toast";

const KEY = "im.demo.v6";
const OLD_KEYS = ["im.demo.v5"];
type Ctx = { s: DemoState; run: <T>(fn: (draft: DemoState) => T, ok?: string) => T | undefined; reset: () => void; ready: boolean };
const DemoCtx = createContext<Ctx | null>(null);

function load(): DemoState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const p = restoreState(JSON.parse(raw)); if (p) return p; }
    for (const k of OLD_KEYS) { // data saved by an earlier build
      const old = localStorage.getItem(k);
      if (old) { localStorage.removeItem(k); const p = restoreState(JSON.parse(old)); if (p) return p; }
    }
  } catch { /* corrupted → fresh */ }
  return initialState();
}
function save(s: DemoState) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full/blocked: state lives in memory */ }
}

/** Browser-only state. Tabs share it through localStorage, so customer / merchant / rider tabs stay in sync. */
export function DemoProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<DemoState>(() => initialState());
  const ref = useRef(s);
  const [ready, setReady] = useState(false);
  const toast = useToast();
  const commit = useCallback((next: DemoState, persist = true) => { ref.current = next; if (persist) save(next); setS(next); }, []);

  useEffect(() => {
    commit(load(), false); setReady(true);
    const onStorage = (e: StorageEvent) => { if (e.key === KEY && e.newValue) commit(JSON.parse(e.newValue), false); };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [commit]);

  // expiry checks, provider re-checks, timeouts (the "cron job" of the demo)
  useEffect(() => {
    if (!ready) return;
    const t = setInterval(() => {
      const draft = structuredClone(ref.current);
      if (tick(draft)) commit(draft);
    }, 1000);
    return () => clearInterval(t);
  }, [ready, commit]);

  const run = useCallback(<T,>(fn: (d: DemoState) => T, ok?: string): T | undefined => {
    const draft = structuredClone(ref.current);
    let result: T;
    try { result = fn(draft); } catch (e) {
      const msg = e instanceof Error ? e.message : "เกิดข้อผิดพลาด";
      if (msg !== "OTHER_RESTAURANT") toast("error", msg);
      throw new DemoError(msg);
    }
    tick(draft);
    commit(draft);
    if (ok) toast("success", ok);
    return result;
  }, [toast, commit]);

  const reset = useCallback(() => { commit(initialState()); toast("success", "รีเซ็ตข้อมูลจำลองแล้ว"); }, [toast, commit]);
  return <DemoCtx.Provider value={{ s, run, reset, ready }}>{children}</DemoCtx.Provider>;
}

export function useDemo() {
  const c = useContext(DemoCtx);
  if (!c) throw new Error("useDemo outside DemoProvider");
  return c;
}

/** Safe wrapper for event handlers: swallows the already-toasted error */
export function useAct() {
  const { run } = useDemo();
  return useCallback(<T,>(fn: (d: DemoState) => T, ok?: string): T | undefined => {
    try { return run(fn, ok); } catch { return undefined; }
  }, [run]);
}

/** Re-renders every second for countdowns (demo clock includes the admin time-travel offset) */
export function useClock() {
  const { s } = useDemo();
  const [, setT] = useState(0);
  useEffect(() => { const i = setInterval(() => setT((x) => x + 1), 1000); return () => clearInterval(i); }, []);
  return now(s);
}
