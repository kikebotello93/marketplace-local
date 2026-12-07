import { Package } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import OrdersClient from "./orders-client";

export default async function OrdersPage() {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: orders }, { data: tickets }] = await Promise.all([
    db
      .from("orders")
      .select(
        "id, order_number, store_name, store_whatsapp, status, payment_method, payment_status, subtotal_cop, delivery_fee_cop, total_cop, expected_by, created_at, delivered_at, order_items(id, product_name, quantity, unit_price_cop)"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    db
      .from("tickets")
      .select("id, order_id, reason, description, evidence_path, status, admin_response, created_at, resolved_at")
      .order("created_at", { ascending: false }),
  ]);

  const nowIso = new Date().toISOString();

  return (
    <main className="mx-auto max-w-3xl px-4 py-6">
      <div className="panel !max-w-none">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-4">
          <div>
            <p className="muted uppercase tracking-wide text-xs">Historial y Soporte</p>
            <h1 className="heading-icon !my-1"><Package aria-hidden /> Mis pedidos y reclamos</h1>
          </div>
          <Link href="/profile" className="secondary text-sm">
            Volver a mi perfil
          </Link>
        </div>

        <OrdersClient
          initialOrders={orders ?? []}
          initialTickets={tickets ?? []}
          nowIso={nowIso}
        />
      </div>
    </main>
  );
}
