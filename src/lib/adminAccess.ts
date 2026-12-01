import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** The three admin areas. Which ones each admin may open is set in Supabase -> admin_users (can_sales, can_finance, can_services). */
export type AreaSlug = "sales" | "finance" | "services";
export type AdminAccess = Record<AreaSlug, boolean>;

/**
 * What the signed-in admin may open, or null if they are not an admin.
 * Cached per request, so the layout and the page share one database call.
 */
export const getAdminAccess = cache(async (): Promise<AdminAccess | null> => {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("my_admin_access");
  if (!error) {
    if (!data) return null;
    const a = data as Partial<AdminAccess>;
    return { sales: !!a.sales, finance: !!a.finance, services: !!a.services };
  }
  // Any problem reading access = no access (safe side). Shown in the terminal so it can be fixed.
  console.error("Admin access: could not read my_admin_access(). Run supabase-new-project-8-admin-access.sql.", error.message);
  return null;
});

/** True if the signed-in admin may open at least one of these areas. */
export async function canOpen(areas: AreaSlug[]) {
  const access = await getAdminAccess();
  return !!access && areas.some((a) => access[a]);
}
