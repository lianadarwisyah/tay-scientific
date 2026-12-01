import Link from "next/link";

/**
 * Page numbers: ‹ 1 … 7 8 [9] 10 ›
 * Always shows the first and last page and the pages next to the current one.
 * Each "…" opens a small list of the pages it hides, so you can jump straight to any page (e.g. from 9 to 4).
 * Works without JavaScript.
 */
export default function Pagination({ page, pages, hrefFor }: { page: number; pages: number; hrefFor: (p: number) => string }) {
  if (pages <= 1) return null;

  // Which numbers to show; null = a "…" gap
  const shown = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  if (pages <= 7) for (let n = 1; n <= pages; n++) shown.add(n);
  const sorted = [...shown].sort((a, b) => a - b);
  const items: (number | { from: number; to: number })[] = [];
  sorted.forEach((n, i) => {
    const prev = sorted[i - 1];
    if (prev !== undefined && n - prev === 2) items.push(prev + 1);            // a gap of one page: just show it
    else if (prev !== undefined && n - prev > 2) items.push({ from: prev + 1, to: n - 1 });
    items.push(n);
  });

  const box = "inline-flex h-10 min-w-10 items-center justify-center rounded-md border px-3 text-sm font-semibold";
  return (
    <nav className="mt-10 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2" aria-label="Pages">
      {page > 1
        ? <Link className={`${box} border-line bg-white hover:border-ink`} href={hrefFor(page - 1)} aria-label="Previous page">‹<span className="ml-1 hidden sm:inline">Previous</span></Link>
        : <span className={`${box} border-line bg-white opacity-40`} aria-hidden="true">‹<span className="ml-1 hidden sm:inline">Previous</span></span>}

      {items.map((it) =>
        typeof it === "number" ? (
          it === page
            ? <span key={it} className={`${box} border-ink bg-ink text-white`} aria-current="page">{it}</span>
            : <Link key={it} className={`${box} border-line bg-white hover:border-ink`} href={hrefFor(it)} aria-label={`Page ${it}`}>{it}</Link>
        ) : (
          <details key={`gap-${it.from}`} className="group relative">
            <summary className={`${box} cursor-pointer list-none border-line bg-white hover:border-ink [&::-webkit-details-marker]:hidden`}
              aria-label={`Show pages ${it.from} to ${it.to}`} title={`Pages ${it.from}–${it.to}`}>…</summary>
            <div className="absolute bottom-12 left-1/2 z-20 w-56 -translate-x-1/2 rounded-lg border border-line bg-white p-2 shadow-lg">
              <p className="px-1 pb-1.5 text-xs text-slate">Go to page</p>
              <div className="grid max-h-48 grid-cols-5 gap-1 overflow-y-auto">
                {Array.from({ length: it.to - it.from + 1 }, (_, i) => it.from + i).map((n) => (
                  <Link key={n} href={hrefFor(n)} className="rounded-md py-1.5 text-center text-sm font-semibold hover:bg-mist">{n}</Link>
                ))}
              </div>
            </div>
          </details>
        ),
      )}

      {page < pages
        ? <Link className={`${box} border-line bg-white hover:border-ink`} href={hrefFor(page + 1)} aria-label="Next page"><span className="mr-1 hidden sm:inline">Next</span>›</Link>
        : <span className={`${box} border-line bg-white opacity-40`} aria-hidden="true"><span className="mr-1 hidden sm:inline">Next</span>›</span>}
    </nav>
  );
}
