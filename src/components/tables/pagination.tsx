import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Pagination({ page, total, pageSize, href }: { page: number; total: number; pageSize: number; href: (p: number) => string }) {
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;
  const cls = "grid h-10 w-10 place-items-center rounded-xl border border-line bg-white";
  return (
    <nav aria-label="แบ่งหน้า" className="mt-4 flex items-center justify-center gap-2 text-sm">
      {page > 1 ? <Link className={cls} href={href(page - 1)} aria-label="หน้าก่อน"><ChevronLeft className="h-4 w-4" /></Link> : <span className={`${cls} opacity-40`}><ChevronLeft className="h-4 w-4" /></span>}
      <span className="px-2 text-ink-muted">หน้า {page} / {pages}</span>
      {page < pages ? <Link className={cls} href={href(page + 1)} aria-label="หน้าถัดไป"><ChevronRight className="h-4 w-4" /></Link> : <span className={`${cls} opacity-40`}><ChevronRight className="h-4 w-4" /></span>}
    </nav>
  );
}
