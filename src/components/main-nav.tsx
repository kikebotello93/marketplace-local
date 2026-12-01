import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export async function MainNav() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();

  let role: string | null = null;
  if (user) {
    const { data: profile } = await db
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    role = profile?.role ?? "customer";
  }

  return (
    <nav aria-label="Principal" className="main-nav flex-wrap">
      <Link href="/">Mercado Local</Link>

      {user && <Link href="/orders">Mis pedidos</Link>}

      {(role === "store_admin" || role === "super_admin") && (
        <Link href="/store-admin">Mi tienda</Link>
      )}

      {(role === "driver" || role === "super_admin") && (
        <Link href="/driver">Reparto</Link>
      )}

      {role === "super_admin" && <Link href="/admin">Admin</Link>}

      <Link href={user ? "/profile" : "/login"}>
        {user ? "Mi cuenta" : "Ingresar"}
      </Link>
      <Link href="/cart">Carrito</Link>
    </nav>
  );
}