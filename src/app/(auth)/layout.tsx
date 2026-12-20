import Link from "next/link";
import { Logo } from "@/components/common/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-gradient-to-b from-brand-light via-white to-surface">
      <div className="mx-auto flex min-h-screen max-w-md flex-col px-5 py-8">
        <Link href="/" className="mx-auto mb-6"><Logo size={72} /></Link>
        {children}
      </div>
    </main>
  );
}
