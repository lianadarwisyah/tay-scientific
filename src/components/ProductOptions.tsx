import Link from "next/link";
import type { ProductOption } from "@/lib/productOptions";
import OptionDropdown from "./OptionDropdown";

/**
 * "Choose option" on a product page: buttons (100 · 250 · 500 · 1000 · 1500), or a drop-down when there are many.
 * Each option is its own page, so the photo, SKU, description and quote cart always match the chosen option.
 */
export default function ProductOptions({ options, current }: { options: ProductOption[]; current: string }) {
  if (options.length < 2) return null;
  const many = options.length > 12 || options.some((o) => o.label.length > 22);
  return (
    <div className="mt-6">
      <p className="text-sm font-semibold" id="options-label">
        Choose option <span className="font-normal text-slate">({options.length} available)</span>
      </p>
      {many ? (
        <OptionDropdown options={options.map((o) => ({ slug: o.slug, label: o.label }))} current={current} />
      ) : (
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="options-label">
          {options.map((o) =>
            o.slug === current ? (
              <span key={o.slug} aria-current="true" className="rounded-md border-2 border-ink bg-ink px-4 py-2 text-sm font-semibold text-white">{o.label}</span>
            ) : (
              <Link key={o.slug} href={`/products/${o.slug}`} title={o.name} scroll={false}
                className="rounded-md border-2 border-line bg-white px-4 py-2 text-sm font-semibold hover:border-ink">{o.label}</Link>
            ),
          )}
        </div>
      )}
    </div>
  );
}
