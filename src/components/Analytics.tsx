"use client";
import { useEffect, useState } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";

/**
 * Google Analytics 4 (visitor statistics) with a cookie notice.
 * - Loads ONLY after the visitor clicks "Accept" (PDPA good practice). "Decline" = nothing is sent to Google.
 * - Never counts the admin pages (/admin...).
 * - See the numbers at analytics.google.com -> Reports.
 */
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID || "G-570Q0LM6MQ";
const KEY = "tsi-cookie-consent";
export const OPEN_COOKIE_SETTINGS = "tsi-open-cookie-settings";

type Choice = "yes" | "no" | null;
const readChoice = (): Choice => { try { const v = localStorage.getItem(KEY); return v === "yes" || v === "no" ? v : null; } catch { return null; } };
const saveChoice = (v: "yes" | "no") => { try { localStorage.setItem(KEY, v); } catch { /* private mode: ask again next visit */ } };

/** Remove Google Analytics cookies (after "Decline"). */
function clearGaCookies() {
  const host = location.hostname.replace(/^www\./, "");
  document.cookie.split(";").map((c) => c.split("=")[0].trim()).filter((n) => n === "_ga" || n.startsWith("_ga_")).forEach((n) => {
    for (const d of ["", `; domain=${host}`, `; domain=.${host}`]) document.cookie = `${n}=; Max-Age=0; path=/${d}`;
  });
}

export default function Analytics() {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");
  const [choice, setChoice] = useState<Choice>(null);
  const [ready, setReady] = useState(false);      // localStorage read (avoids the notice flashing)
  const [show, setShow] = useState(false);        // notice visible
  const [loaded, setLoaded] = useState(false);    // GA script added to the page

  useEffect(() => {
    const c = readChoice();
    setChoice(c); setShow(c === null); setReady(true);
    const open = () => setShow(true);
    window.addEventListener(OPEN_COOKIE_SETTINGS, open);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS, open);
  }, []);

  // Add GA the first time we are on a public page with consent; switch it off on admin pages or after "Decline"
  useEffect(() => {
    if (choice === "yes" && !isAdmin) setLoaded(true);
    (window as unknown as Record<string, boolean>)[`ga-disable-${GA_ID}`] = choice !== "yes" || isAdmin;
  }, [choice, isAdmin]);

  function decide(v: "yes" | "no") {
    saveChoice(v); setChoice(v); setShow(false);
    if (v === "no") clearGaCookies();
  }

  return (
    <>
      {loaded && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
          <Script id="ga-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');`}
          </Script>
        </>
      )}

      {ready && show && !isAdmin && (
        <div role="region" aria-label="Cookie notice"
          className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur">
          <div className="container-x flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate">
              We use Google Analytics cookies to count visits and see which pages are popular, so we can improve this website.
              No personal details you type in our forms are shared. You can change this later under <strong>Cookie settings</strong> at the bottom of the page.
            </p>
            <div className="flex shrink-0 gap-2">
              <button type="button" onClick={() => decide("no")} className="btn-line">Decline</button>
              <button type="button" onClick={() => decide("yes")} className="btn-main">Accept</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** "Cookie settings" link for the footer: opens the notice again so the visitor can change their choice. */
export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS))}>
      Cookie settings
    </button>
  );
}
