import Link from "next/link";
import { ChevronLeft } from "lucide-react";
export function BackButton({ href }: { href: string }) {
  return <Link href={href} aria-label="ย้อนกลับ" className="grid h-10 w-10 place-items-center rounded-full bg-white shadow-card hover:bg-surface"><ChevronLeft className="h-5 w-5" /></Link>;
}
