import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import StoreAdminClient from "./store-admin-client";

export default async function StoreAdminPage() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await db
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", user.id)
    .single();

  if (!profile || (profile.role !== "store_admin" && profile.role !== "super_admin")) {
    return (
      <main className="panel">
        <h1>Acceso restringido</h1>
        <p className="muted">
          Esta sección es exclusiva para administradores de tienda. Tu rol actual es:{" "}
          <strong>{profile?.role ?? "customer"}</strong>.
        </p>
        <Link href="/profile" className="secondary mt-4">
          Volver a mi cuenta
        </Link>
      </main>
    );
  }

  // Cargar tiendas asignadas al admin (o todas si es super_admin)
  let stores: { id: string; name: string; slug: string; is_active: boolean }[] = [];

  if (profile.role === "super_admin") {
    const { data } = await db
      .from("stores")
      .select("id, name, slug, is_active")
      .order("name");
    stores = data ?? [];
  } else {
    const { data: memberships } = await db
      .from("store_admins")
      .select("store_id, stores(id, name, slug, is_active)")
      .eq("user_id", user.id);

    stores = (memberships ?? [])
      .map((m) => (Array.isArray(m.stores) ? m.stores[0] : m.stores))
      .filter((s): s is { id: string; name: string; slug: string; is_active: boolean } => Boolean(s));
  }

  if (!stores.length) {
    return (
      <main className="panel">
        <h1>Panel de Tienda</h1>
        <p className="muted">
          Tu cuenta tiene rol <strong>{profile.role}</strong>, pero aún no está vinculada a ninguna tienda en{" "}
          <code>store_admins</code>.
        </p>
        <Link href="/profile" className="secondary mt-4">
          Volver a mi cuenta
        </Link>
      </main>
    );
  }

  const storeIds = stores.map((s) => s.id);

  const [{ data: orders }, { data: products }] = await Promise.all([
    db
      .from("orders")
      .select(
        "id, order_number, store_id, store_name, driver_id, customer_name, customer_phone, delivery_address, payment_method, payment_status, status, subtotal_cop, delivery_fee_cop, total_cop, created_at, order_items(id, product_name, quantity, unit_price_cop)"
      )
      .in("store_id", storeIds)
      .order("created_at", { ascending: false })
      .limit(50),
    db
      .from("products")
      .select("id, store_id, name, category, price_cop, stock_qty, is_active, image_path")
      .in("store_id", storeIds)
      .order("category")
      .order("name"),
  ]);

  // Obtener domiciliarios disponibles por tienda usando el RPC oficial
  const driversByStore: Record<string, { driver_id: string; full_name: string }[]> = {};
  for (const s of stores) {
    const { data: avail } = await db.rpc("available_drivers", { p_store: s.id });
    driversByStore[s.id] = avail ?? [];
  }

  return (
    <StoreAdminClient
      stores={stores}
      initialOrders={orders ?? []}
      initialProducts={products ?? []}
      driversByStore={driversByStore}
    />
  );
}
