import Link from "next/link";
import { canOpen, type AreaSlug } from "@/lib/adminAccess";

const NAMES: Record<AreaSlug, string> = { sales: "Sales", finance: "Admin / Finance", services: "Services" };

/** Wraps the pages of one area: admins without access to that area see a message instead of the page. */
export default async function RequireArea({ areas, children }: { areas: AreaSlug[]; children: React.ReactNode }) {
  if (await canOpen(areas)) return <>{children}</>;
  return (
    <div className="py-16 text-center">
      <h1 className="text-2xl font-bold">No access to {areas.map((a) => NAMES[a]).join(" or ")}</h1>
      <p className="mt-2 text-slate">Your account cannot open this part of the admin. Ask the website administrator if you need access.</p>
      <Link href="/admin" className="mt-6 inline-block font-semibold text-brand hover:underline">← Back to dashboard</Link>
    </div>
  );
}
