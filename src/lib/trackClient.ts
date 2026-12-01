/** Browser side: tell our own server about a visitor action (for Admin -> Website visitors). Never throws. */
export function trackAction(action: "add_to_cart" | "whatsapp" | "phone" | "email" | "search", label?: string) {
  try {
    if (typeof window === "undefined" || window.location.pathname.startsWith("/admin")) return;
    fetch("/api/track", {
      method: "POST", keepalive: true, credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, label: label ?? "", path: window.location.pathname }),
    }).catch(() => {});
  } catch { /* never break the page */ }
}
