import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import ProductForm from "../ProductForm";

/** Existing option group names (suggestions in the "Option group" box). Empty if options are not set up yet. */
async function optionGroups(supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>) {
  const { data } = await supabase.from("products").select("variant_group").not("variant_group", "is", null).limit(3000);
  return [...new Set(((data ?? []) as { variant_group: string }[]).map((r) => r.variant_group))].sort();
}

export default async function NewProduct() {
  const supabase = (await createClient())!;
  const [{ data: brands }, { data: categories }, groups] = await Promise.all([
    supabase.from("brands").select("id,name").order("name"),
    supabase.from("categories").select("id,name").order("sort_order"),
    optionGroups(supabase),
  ]);
  return (
    <>
      <Link href="/admin/products" className="text-sm text-brand hover:underline">← All products</Link>
      <h1 className="mt-2 text-4xl font-bold">Add product</h1>
      <ProductForm brands={brands ?? []} categories={categories ?? []} groups={groups} />
    </>
  );
}
