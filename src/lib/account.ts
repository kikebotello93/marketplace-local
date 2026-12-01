import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function requireCustomerSession(path: string) {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login?next=" + encodeURIComponent(path));
  return { db, user };
}
export function safeNext(value: unknown) {
  if (value === "/cart" || value === "/checkout" || value === "/profile")
    return value;
  if (
    typeof value === "string" &&
    /^\/checkout\/pedido\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(
      value,
    )
  )
    return value;
  return "/profile";
}
