import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProductForm, { type ProductInput } from "../ProductForm";

/** Existing option group names (suggestions in the "Option group" box). Empty if options are not set up yet. */
async function optionGroups(supabase: NonNullable<Awaited<ReturnType<typeof createClient>>>) {
  const { data } = await supabase.from("products").select("variant_group").not("variant_group", "is", null).limit(3000);
  return [...new Set(((data ?? []) as { variant_group: string }[]).map((r) => r.variant_group))].sort();
}

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = (await createClient())!;
  const [{ data: product }, { data: brands }, { data: categories }, groups] = await Promise.all([
    supabase.from("products").select("*").eq("id", id).maybeSingle(),
    supabase.from("brands").select("id,name").order("name"),
    supabase.from("categories").select("id,name").order("sort_order"),
    optionGroups(supabase),
  ]);
  if (!product) notFound();
  return (
    <>
      <Link href="/admin/products" className="text-sm text-brand hover:underline">← All products</Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-4xl font-bold">Edit product</h1>
        <a href={`/products/${product.slug}`} target="_blank" rel="noopener" className="text-sm font-semibold text-brand hover:underline">View on website ↗</a>
      </div>
      <ProductForm brands={brands ?? []} categories={categories ?? []} initial={product as ProductInput} groups={groups} />
    </>
  );
}
