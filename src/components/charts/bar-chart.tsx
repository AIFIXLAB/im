/** Minimal accessible SVG bar chart (no chart library needed) */
export function BarChart({ data, format = (v) => String(v), height = 180, color = "#FF5A00" }: { data: { label: string; value: number }[]; format?: (v: number) => string; height?: number; color?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <figure>
      <div className="flex items-end gap-1.5" style={{ height }} role="img" aria-label={data.map((d) => `${d.label}: ${format(d.value)}`).join(", ")}>
        {data.map((d) => (
          <div key={d.label} className="group flex h-full flex-1 flex-col justify-end">
            <span className="mb-1 text-center text-[10px] text-ink-muted opacity-0 group-hover:opacity-100">{format(d.value)}</span>
            <div className="w-full rounded-t-md transition-all" style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 3 : 1, background: d.value ? color : "#ECEEF1" }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5">{data.map((d) => <span key={d.label} className="flex-1 truncate text-center text-[10px] text-ink-muted">{d.label}</span>)}</div>
    </figure>
  );
}
