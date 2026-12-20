import { ResetForm } from "@/features/auth/simple-forms";
export const metadata = { title: "ตั้งรหัสผ่านใหม่" };
export default function Page() {
  return (<>
    <h1 className="mb-6 text-center text-2xl font-bold">ตั้งรหัสผ่านใหม่</h1>
    <ResetForm />
  </>);
}
