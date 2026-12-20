import { Bike, Home, Store } from "lucide-react";
import type { LatLng } from "@/lib/maps/provider";

/**
 * Lightweight route sketch (no map tiles / API key needed). Positions are projected from real coordinates.
 * Replace with Google Maps / Mapbox via MapProvider in Phase 7.
 */
export function MiniMap({ from, to, rider, height = 180 }: { from: LatLng; to: LatLng; rider?: LatLng | null; height?: number }) {
  const pts = [from, to, ...(rider ? [rider] : [])];
  const minLat = Math.min(...pts.map((p) => p.lat)), maxLat = Math.max(...pts.map((p) => p.lat));
  const minLng = Math.min(...pts.map((p) => p.lng)), maxLng = Math.max(...pts.map((p) => p.lng));
  const span = Math.max(maxLat - minLat, maxLng - minLng, 0.002);
  const pos = (p: LatLng) => ({ x: 12 + ((p.lng - minLng) / span) * 76, y: 88 - ((p.lat - minLat) / span) * 76 });
  const a = pos(from), b = pos(to), r = rider ? pos(rider) : null;
  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#EEF2F5]" style={{ height }} aria-label="แผนที่เส้นทางโดยประมาณ">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        {[20, 40, 60, 80].map((v) => <g key={v}><line x1={v} y1="0" x2={v} y2="100" stroke="#fff" strokeWidth="1.2" /><line x1="0" y1={v} x2="100" y2={v} stroke="#fff" strokeWidth="1.2" /></g>)}
        <polyline points={`${a.x},${a.y} ${(a.x + b.x) / 2},${a.y} ${(a.x + b.x) / 2},${b.y} ${b.x},${b.y}`} fill="none" stroke="#FF5A00" strokeWidth="1.6" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <Pin x={a.x} y={a.y} className="bg-brand"><Store className="h-4 w-4" /></Pin>
      <Pin x={b.x} y={b.y} className="bg-danger"><Home className="h-4 w-4" /></Pin>
      {r && <Pin x={r.x} y={r.y} className="bg-purple ring-4 ring-purple/20"><Bike className="h-4 w-4" /></Pin>}
    </div>
  );
}
function Pin({ x, y, className, children }: { x: number; y: number; className: string; children: React.ReactNode }) {
  return <span className={`absolute grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-white shadow-md transition-all duration-700 ${className}`} style={{ left: `${x}%`, top: `${y}%` }}>{children}</span>;
}
