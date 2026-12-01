"use client";
import { useEffect, useRef, useState } from "react";

/** A dashboard box the admin cannot open: looks like the others, but clicking shows a "no access" popup. */
export default function LockedAreaBox({ title, sections }: { title: string; sections: string }) {
  const [open, setOpen] = useState(false);
  const okRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="group rounded-xl border border-line bg-white p-6 text-left transition hover:-translate-y-0.5 hover:border-slate hover:shadow-md">
        <h2 className="text-2xl font-bold text-ink/60">{title}</h2>
        <p className="mt-2 text-slate">{sections}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="rounded-full bg-mist px-3 py-1 text-sm font-semibold text-slate">No access</span>
        </div>
        <span className="mt-4 inline-block text-sm font-semibold text-slate">Open →</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4" onClick={() => setOpen(false)}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="no-access-title" aria-describedby="no-access-text"
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 id="no-access-title" className="text-2xl font-bold">No access to {title}</h3>
            <p id="no-access-text" className="mt-2 text-slate">
              Sorry, your account does not have access to this area. Please contact the website administrator if you need access.
            </p>
            <div className="mt-6 text-right">
              <button ref={okRef} type="button" onClick={() => setOpen(false)}
                className="rounded-md bg-brand px-5 py-2 font-semibold text-white hover:opacity-90">OK</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
