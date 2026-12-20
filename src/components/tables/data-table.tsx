import type { ReactNode } from "react";
import { EmptyState } from "@/components/common/states";

export interface Column<T> { key: string; header: ReactNode; cell: (row: T) => ReactNode; className?: string }
export function DataTable<T>({ rows, columns, empty = "ไม่พบข้อมูล", rowKey }: { rows: T[]; columns: Column<T>[]; empty?: string; rowKey: (r: T) => string }) {
  if (!rows.length) return <EmptyState title={empty} />;
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white shadow-card">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="bg-surface text-left text-xs uppercase tracking-wide text-ink-muted">
          <tr>{columns.map((c) => <th key={c.key} className={`px-4 py-3 font-medium ${c.className ?? ""}`}>{c.header}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => <tr key={rowKey(r)} className="hover:bg-surface/60">{columns.map((c) => <td key={c.key} className={`px-4 py-3 align-middle ${c.className ?? ""}`}>{c.cell(r)}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

export function SearchBar({ action, q, children, placeholder = "ค้นหา" }: { action: string; q?: string; children?: ReactNode; placeholder?: string }) {
  return (
    <form action={action} className="mb-4 flex flex-wrap gap-2">
      <input name="q" defaultValue={q} placeholder={placeholder} className="h-11 min-w-[240px] flex-1 rounded-xl border border-line bg-white px-4 focus:border-brand focus:outline-none" />
      {children}
      <button className="h-11 rounded-xl bg-brand px-5 font-medium text-white hover:bg-brand-600">ค้นหา</button>
    </form>
  );
}
