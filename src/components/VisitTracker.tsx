"use client";
import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { trackAction } from "@/lib/trackClient";

/**
 * Tells our own server "this page was opened" and a few clicks (WhatsApp, phone, email, product search),
 * for the admin "Website visitors" page. No cookies, nothing stored in the browser, nothing sent to other companies,
 * and nothing the visitor types in forms.
 */
export default function VisitTracker() {
  const pathname = usePathname();
  const params = useSearchParams();
  const first = useRef(true);
  const lastSearch = useRef("");

  // Page views
  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    const isFirst = first.current;
    first.current = false;
    try {
      fetch("/api/track", {
        method: "POST", keepalive: true, credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: pathname, first: isFirst, referrer: isFirst ? document.referrer : "" }),
      }).catch(() => {});
    } catch { /* never break the page */ }
  }, [pathname]);

  // Product searches (?q= on the Products page)
  const q = pathname === "/products" ? (params.get("q") ?? "").trim() : "";
  useEffect(() => {
    if (!q || q === lastSearch.current) return;
    lastSearch.current = q;
    trackAction("search", q);
  }, [q]);

  // WhatsApp / phone / email links anywhere on the site
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a) return;
      const href = a.getAttribute("href") ?? "";
      if (/^(https?:\/\/)?(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)|^whatsapp:/i.test(href)) trackAction("whatsapp");
      else if (href.startsWith("tel:")) trackAction("phone");
      else if (href.startsWith("mailto:")) trackAction("email");
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  return null;
}
