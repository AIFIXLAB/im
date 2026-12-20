import Link from "next/link";
export const metadata = { title: "ข้อกำหนดการใช้งาน" };
export default function Terms() {
  return (
    <main className="mx-auto max-w-2xl space-y-3 p-6 text-sm leading-7">
      <h1 className="text-2xl font-bold">ข้อกำหนดการใช้งาน IM (ฉบับร่างสำหรับช่วงทดสอบ)</h1>
      <p className="rounded-xl bg-warn-light p-3">เอกสารนี้เป็นฉบับร่างสำหรับระยะทดสอบระบบเท่านั้น ต้องได้รับการตรวจสอบโดยที่ปรึกษากฎหมายก่อนเปิดให้บริการจริง</p>
      <p>ลูกค้าใช้บริการโดยไม่มีค่าบริการแพลตฟอร์มต่อออเดอร์ ชำระเฉพาะค่าอาหารและค่าส่ง ร้านค้าชำระค่าสมาชิกรายเดือนตามที่ประกาศ โดยไม่มีการหัก GP จากยอดขายอาหาร ไรเดอร์ใช้บริการฟรี และได้รับค่ารอบเต็มจำนวนตามสูตรที่ประกาศ</p>
      <p>ในระยะทดสอบ ธุรกรรมทั้งหมดเป็นธุรกรรมจำลอง (Mock) และไม่มีการเรียกเก็บเงินจริง</p>
      <Link href="/register" className="text-brand">กลับ</Link>
    </main>
  );
}
