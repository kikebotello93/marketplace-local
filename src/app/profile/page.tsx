import Link from "next/link";
import { Suspense } from "react";
import { requireCustomerSession } from "@/lib/account";
import { addressText } from "@/lib/purchase";
import { pesos } from "@/lib/catalog";
import { ContactForm, AddressForm } from "./forms";
import { logout } from "./actions";

export default function Page() {
  return (
    <Suspense fallback={<p className="panel">Cargando perfil…</p>}>
      <Profile />
    </Suspense>
  );
}
async function Profile() {
  const { db, user } = await requireCustomerSession("/profile");
  const [profile, addresses, orders] = await Promise.all([
    db
      .from("profiles")
      .select("full_name,whatsapp_phone")
      .eq("id", user.id)
      .single(),
    db.from("addresses").select("*").eq("user_id", user.id).order("label"),
    db
      .from("orders")
      .select("id,order_number,store_name,total_cop")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  if (!profile.data || addresses.error || orders.error)
    throw new Error("No pudimos consultar tu perfil.");
  return (
    <main className="panel">
      <h1>Mi perfil</h1>
      <p>{user.email}</p>
      <ContactForm
        name={profile.data.full_name}
        phone={profile.data.whatsapp_phone ?? ""}
      />
      <h2>Mis direcciones</h2>
      {addresses.data.map((a) => (
        <details key={a.id}>
          <summary>
            {a.label} · {addressText(a)}
          </summary>
          <AddressForm address={a} />
        </details>
      ))}
      <details open={!addresses.data.length}>
        <summary>Agregar dirección</summary>
        <AddressForm />
      </details>
      <Link className="primary" href="/cart">
        Volver al carrito
      </Link>
      {!!orders.data.length && (
        <section>
          <h2>Pedidos recientes</h2>
          {orders.data.map((o) => (
            <Link className="row" href={"/checkout/pedido/" + o.id} key={o.id}>
              #{o.order_number} · {o.store_name}
              <strong>{pesos(o.total_cop)}</strong>
            </Link>
          ))}
        </section>
      )}
      <form action={logout}>
        <button className="text-link">Cerrar sesión</button>
      </form>
    </main>
  );
}
