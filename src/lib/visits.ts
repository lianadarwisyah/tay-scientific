import { createHash, createHmac } from "node:crypto";

/**
 * Website visitor counter (server side). Nothing personal is stored:
 * the visitor code is a one-way scramble of (IP + browser + a secret that changes every day),
 * so the same person on another day gets a different code and nobody can work out who they are.
 */

/** Public pages that are counted (first part of the address). Anything else is ignored. */
const COUNTED = new Set(["", "products", "brands", "services", "events", "careers", "cart", "enquiry", "check-service", "service-report"]);

/** Clean page address, or null if it should not be counted (admin, API, unknown...). */
export function cleanPath(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.startsWith("/") || raw.length > 300) return null;
  let path = raw.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  try { path = decodeURI(path); } catch { return null; }
  const parts = path.split("/").filter(Boolean);
  if (!COUNTED.has(parts[0] ?? "")) return null;
  if (parts[0] === "service-report") return "/service-report";   // the private report code is never stored
  if (parts.length > 2) path = "/" + parts.slice(0, 2).join("/");
  return path.slice(0, 200);
}

/** Search engines, link previews, monitoring tools and headless browsers are not people. */
export const isBot = (ua: string) =>
  !ua || /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|preview|facebookexternalhit|^whatsapp\/|curl|wget|python|axios|node-fetch|go-http/i.test(ua);

export function deviceOf(ua: string): "phone" | "tablet" | "computer" {
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) return "tablet";
  if (/Mobi|iPhone|iPod|Android|BlackBerry|Opera Mini|IEMobile/i.test(ua)) return "phone";
  return "computer";
}

/** Where the visitor came from, from the previous page's address (only for the first page of a visit). */
export function sourceOf(referrer: unknown, ownHost: string): string | null {
  if (typeof referrer !== "string" || !referrer) return "direct";
  let host: string;
  try { host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, ""); } catch { return "direct"; }
  if (host === ownHost.toLowerCase().replace(/^www\./, "").split(":")[0]) return null; // moving inside our own site
  const rules: [RegExp, string][] = [
    [/(^|\.)google\./, "google"], [/(^|\.)bing\.com$/, "bing"], [/(^|\.)yahoo\./, "yahoo"],
    [/(^|\.)(facebook\.com|fb\.com|fb\.me)$/, "facebook"], [/(^|\.)instagram\.com$/, "instagram"],
    [/(^|\.)(whatsapp\.com|wa\.me)$/, "whatsapp"], [/(^|\.)(linkedin\.com|lnkd\.in)$/, "linkedin"],
    [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"], [/(^|\.)tiktok\.com$/, "tiktok"], [/(^|\.)(t\.co|twitter\.com|x\.com)$/, "x / twitter"],
    [/(^|\.)(chatgpt\.com|openai\.com|claude\.ai|perplexity\.ai|gemini\.google\.com)$/, "ai assistant"],
  ];
  return rules.find(([re]) => re.test(host))?.[1] ?? "other website";
}

/** The visitor's IP as seen by our own server / proxy (only used inside the scramble, never stored). */
export function clientIp(h: Headers): string {
  const real = h.get("x-real-ip");
  if (real) return real.trim();
  const fwd = (h.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return fwd[fwd.length - 1] ?? ""; // the last entry is added by our own proxy, so it cannot be faked
}

/** Scrambled visitor code for today (Malaysia date). */
export function visitorCode(ip: string, ua: string, secret: string): string {
  const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);
  const dailySalt = createHmac("sha256", secret).update(`visitors|${today}`).digest();
  return createHash("sha256").update(dailySalt).update(`${ip}|${ua}`).digest("base64url").slice(0, 32);
}

/** Actions the browser may report. Form submissions are recorded by the server itself (cannot be faked). */
export const BROWSER_ACTIONS = ["add_to_cart", "whatsapp", "phone", "email", "search"] as const;
export type VisitAction = (typeof BROWSER_ACTIONS)[number] | "quotation_sent" | "enquiry_sent" | "service_request_sent" | "application_sent";

/** Search words, or null if they look personal (email / phone number) or are too short. */
export function cleanSearch(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const q = raw.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 60);
  if (q.length < 2 || q.includes("@") || /\d[\d\s+()-]{6,}\d/.test(q)) return null;
  return q;
}

/** Product code from the address, e.g. "mettler-toledo-ms204ts". */
export const cleanSlug = (raw: unknown) => (typeof raw === "string" && /^[a-z0-9][a-z0-9-]{0,119}$/i.test(raw) ? raw.toLowerCase() : null);

/** True if the request comes from a signed-in admin (staff are not counted). */
export async function isStaffRequest(req: Request): Promise<boolean> {
  const cookie = req.headers.get("cookie") ?? "";
  if (!/sb-[^=]*-auth-token/.test(cookie)) return false;
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  if (!supabase) return false;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase.rpc("is_admin");
  return !!data;
}

/**
 * Record one visitor action. Never throws and never slows the page down noticeably.
 * Used by /api/track (browser actions) and by the form routes (quotation / enquiry / service request / job application sent).
 */
export async function recordVisitAction(req: Request, kind: VisitAction, label: string | null = null, path: string | null = null) {
  try {
    const ua = req.headers.get("user-agent") ?? "";
    const secret = process.env.CHECK_SERVICE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
    if (isBot(ua) || !secret || (await isStaffRequest(req))) return;
    const { createAdminClient } = await import("@/lib/supabase/admin");
    const db = createAdminClient();
    if (!db) return;
    const { error } = await db.rpc("record_visit_event", {
      p_visitor: visitorCode(clientIp(req.headers), ua, secret), p_kind: kind, p_label: label ?? "", p_path: path ?? "",
    });
    if (error) console.error("Visitor actions: run supabase-new-project-10-visitor-actions.sql", error.message);
  } catch (e) {
    console.error("Visitor actions:", e);
  }
}
