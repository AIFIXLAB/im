import { isTestEnv } from "@/config/env";
/** Always-visible banner so nobody mistakes the test system for the live service */
export function TestModeBar() {
  if (!isTestEnv()) return null;
  return <div className="bg-warn px-3 py-1 text-center text-[11px] font-semibold text-white">TEST MODE · ข้อมูลจำลอง · ไม่มีการชำระเงินจริง</div>;
}
