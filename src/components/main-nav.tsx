import Link from "next/link";
import { Package, ShieldCheck, ShoppingBag, Store, Truck, User } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { StoresNavLink } from "./stores-nav-link";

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
    <header className="site-header">
      <nav aria-label="Principal" className="main-nav">
        <Link href="/" className="nav-brand">
          <span className="grid size-9 place-items-center rounded-xl bg-emerald-900 text-white">
            <Store size={19} aria-hidden />
          </span>
          Mercado Local
        </Link>
        <div className="nav-links">
          <StoresNavLink />
          {user && <Link href="/orders"><Package size={17} aria-hidden /> Mis pedidos</Link>}

          {(role === "store_admin" || role === "super_admin") && (
            <Link href="/store-admin"><Store size={17} aria-hidden /> Mi tienda</Link>
          )}

          {(role === "driver" || role === "super_admin") && (
            <Link href="/driver"><Truck size={17} aria-hidden /> Reparto</Link>
          )}

          {role === "super_admin" && <Link href="/admin"><ShieldCheck size={17} aria-hidden /> Admin</Link>}

          <Link href={user ? "/profile" : "/login"}>
            <User size={17} aria-hidden /> {user ? "Mi cuenta" : "Ingresar"}
          </Link>
          <Link href="/cart" className="bg-emerald-50"><ShoppingBag size={17} aria-hidden /> Carrito</Link>
        </div>
      </nav>
    </header>
  );
}
