/**
 * Product options: the same product in different sizes / models (e.g. Intura H2 100 / 250 / 500 / 1000 / 1500)
 * shows as ONE card in product lists, and the product page lets the customer choose the option.
 * Each option is still its own product (own page, SKU, photo, description and quote-cart line).
 * Set by supabase-new-project-11-product-options.sql, and in Admin -> Products ("Option group", "Option name").
 */
export type ProductOption = { slug: string; label: string; name: string; sku: string };
export type OptionRow = { slug: string; name: string; sku: string; brand_id: string | null; variant_group: string | null; variant_label: string | null; variant_sort: number | null };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Supa = { from: (t: string) => any };

/** Key for a group (the same name can only be grouped within one brand). */
export const groupKey = (brandId: string | null | undefined, group: string) => `${brandId ?? ""}|${group}`;

/** True if the error means "the option columns don't exist yet" (SQL file not run): then the site works as before. */
export const missingColumn = (e: { code?: string; message?: string } | null | undefined) =>
  !!e && (e.code === "42703" || /variant_/.test(e.message ?? ""));

/**
 * All options for the groups of these products, smallest first.
 * Returns a map: groupKey -> options. Products without a group are not in the map.
 */
export async function optionsFor(supabase: Supa, products: { brand_id?: string | null; variant_group?: string | null }[]) {
  const groups = [...new Set(products.map((p) => p.variant_group).filter((g): g is string => !!g))];
  const map = new Map<string, ProductOption[]>();
  if (groups.length === 0) return map;
  const { data, error } = await supabase.from("products")
    .select("slug,name,sku,brand_id,variant_group,variant_label,variant_sort")
    .eq("is_active", true).in("variant_group", groups)
    .order("variant_sort", { ascending: true, nullsFirst: false }).order("variant_label").limit(2000);
  if (error) return map;
  for (const r of (data ?? []) as OptionRow[]) {
    if (!r.variant_group) continue;
    const k = groupKey(r.brand_id, r.variant_group);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push({ slug: r.slug, label: r.variant_label || r.sku || r.name, name: r.name, sku: r.sku });
  }
  return map;
}

/** The options of one product (empty if it is not in a group, or the group has only itself). */
export function optionsOf(map: Map<string, ProductOption[]>, p: { brand_id?: string | null; variant_group?: string | null }) {
  if (!p.variant_group) return [];
  const list = map.get(groupKey(p.brand_id, p.variant_group)) ?? [];
  return list.length > 1 ? list : [];
}

/** Search results: keep only the best-matching option of each group (the list is already best-first). */
export function onePerGroup<T extends { brand_id?: string | null; variant_group?: string | null }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((p) => {
    if (!p.variant_group) return true;
    const k = groupKey(p.brand_id, p.variant_group);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** "100 · 250 · 500 · 1000 · 1500" (at most `max` shown, then "+ 3 more"). */
export function optionSummary(options: ProductOption[], max = 5) {
  const shown = options.slice(0, max).map((o) => o.label.split(" (")[0]).join(" · ");
  return options.length > max ? `${shown} + ${options.length - max} more` : shown;
}
