import { signOutAction } from "@/features/auth/actions";
export default function Suspended() {
  return (
    <main className="mx-auto grid min-h-screen max-w-md place-items-center p-6 text-center">
      <div>
        <h1 className="text-xl font-bold">บัญชีถูกระงับชั่วคราว</h1>
        <p className="mt-2 text-sm text-ink-muted">กรุณาติดต่อทีม IM เพื่อตรวจสอบ</p>
        <form action={signOutAction}><button className="mt-5 rounded-xl border border-line px-5 py-3">ออกจากระบบ</button></form>
      </div>
    </main>
  );
}
