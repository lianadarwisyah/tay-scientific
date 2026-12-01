"use client";
import { useState } from "react";

/** Drop-down of product options (used when there are many, e.g. 18 balance models). Opens the chosen option's page. */
export default function OptionDropdown({ options, current }: { options: { slug: string; label: string }[]; current: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <select aria-labelledby="options-label" value={current} disabled={busy}
      onChange={(e) => { setBusy(true); window.location.assign(`/products/${e.target.value}`); }}
      className="field mt-2 w-full max-w-md py-2.5 font-semibold">
      {options.map((o) => <option key={o.slug} value={o.slug}>{o.label}</option>)}
    </select>
  );
}
