import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/common/page-header";
import { CATEGORY_IMAGE, FOOD_PLACEHOLDER } from "@/features/customer/category-icons";
import { EmptyState } from "@/components/common/states";
export const metadata = { title: "หมวดหมู่อาหาร" };
export default async function Categories() {
  const supabase = await createClient();
  const { data } = await supabase.from("food_categories").select("id,slug,name_th").eq("is_active", true).order("sort_order");
  return (
    <div className="p-4">
      <PageHeader title="หมวดหมู่อาหาร" back="/customer" />
      {!data?.length ? <EmptyState title="ยังไม่มีหมวดหมู่" /> : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {data.map((c) => (
            <Link key={c.id} href={`/customer/explore?category=${c.id}`} className="flex flex-col items-center gap-2 rounded-2xl bg-white p-3 text-center text-sm shadow-card hover:ring-2 hover:ring-brand/20">
              <Image src={CATEGORY_IMAGE[c.slug] ?? FOOD_PLACEHOLDER} alt="" width={56} height={56} className="h-14 w-14 object-contain" />{c.name_th}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
