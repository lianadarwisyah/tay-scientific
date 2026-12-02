import type { Product } from "@/lib/types";

/**
 * Home page "Our Products" strip: a good mix instead of only the newest products.
 * 1) Products ticked "Featured" in Admin -> Products come first.
 * 2) Then one product from each brand in turn, starting with the brands that have the nicest photos.
 *    Within a brand the product changes every day, so the strip stays fresh.
 * Products with the same photo, or options of the same product, are shown once.
 */
const BRAND_ORDER = [
  "peak-scientific", "stier", "precisa", "horiba", "dlab", "lachoi", "innova", "mettler-toledo", "drawell",
  "eutech-instruments", "merck", "fstest", "hyperpurex", "mantech", "quantek-instruments", "viavi-solutions",
  "steroglass", "newstar", "bwb",
];

export function pickShowcase(all: Product[], count = 16): Product[] {
  const seen = new Set<string>();
  const usable = all.filter((p) => {
    if (!p.image_url) return false;
    const keys = [p.image_url, p.variant_group ? `g|${p.brand_id}|${p.variant_group}` : ""].filter(Boolean);
    if (keys.some((k) => seen.has(k))) return false;
    keys.forEach((k) => seen.add(k));
    return true;
  });

  const picked = usable.filter((p) => p.is_featured).slice(0, count);
  const byBrand = new Map<string, Product[]>();
  for (const p of usable) {
    if (p.is_featured) continue;
    const b = p.brand?.slug ?? "";
    if (!byBrand.has(b)) byBrand.set(b, []);
    byBrand.get(b)!.push(p);
  }
  const rank = (b: string) => (BRAND_ORDER.indexOf(b) === -1 ? 999 : BRAND_ORDER.indexOf(b));
  const brands = [...byBrand.keys()].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));

  // A different product of each brand every day
  const day = Math.floor(Date.now() / 86_400_000);
  const queues = brands.map((b) => {
    const list = byBrand.get(b)!;
    const start = day % list.length;
    return [...list.slice(start), ...list.slice(0, start)];
  });
  for (let round = 0; picked.length < count && queues.some((q) => q.length > round); round++) {
    for (const q of queues) {
      if (picked.length >= count) break;
      if (q[round]) picked.push(q[round]);
    }
  }
  return picked;
}
