import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminClient from "./admin-client";

export default async function SuperAdminPage() {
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

  if (!profile || profile.role !== "super_admin") {
    return (
      <main className="panel">
        <h1>Acceso restringido</h1>
        <p className="muted">
          Esta consola es exclusiva para <strong>super_admin</strong>. Tu rol actual es:{" "}
          <strong>{profile?.role ?? "customer"}</strong>.
        </p>
        <Link href="/profile" className="secondary mt-4">
          Volver a mi cuenta
        </Link>
      </main>
    );
  }

  const [{ data: stores }, { data: users }, { data: memberships }, { data: tickets }] =
    await Promise.all([
      db
        .from("stores")
        .select("id, slug, name, description, pickup_address, whatsapp_phone, delivery_fee_cop, estimated_delivery_minutes, is_active, is_open, logo_path, banner_path")
        .order("name"),
      db
        .from("profiles")
        .select("id, full_name, whatsapp_phone, role, created_at")
        .order("created_at", { ascending: false }),
      db.from("store_admins").select("store_id, user_id"),
      db
        .from("tickets")
        .select(
          "id, order_id, reason, description, evidence_path, status, admin_response, created_at, orders(order_number, store_name, customer_name)"
        )
        .order("created_at", { ascending: false }),
    ]);

  // Generar URLs firmadas (válidas por 1 hora) para las fotos en el bucket privado claim-evidence
  const ticketsWithUrls = await Promise.all(
    (tickets ?? []).map(async (t) => {
      let evidenceUrl: string | null = null;
      if (t.evidence_path) {
        const { data } = await db.storage
          .from("claim-evidence")
          .createSignedUrl(t.evidence_path, 3600);
        evidenceUrl = data?.signedUrl ?? null;
      }
      return { ...t, evidenceUrl };
    })
  );

  return (
    <AdminClient
      currentUserId={user.id}
      initialStores={stores ?? []}
      initialUsers={users ?? []}
      initialMemberships={memberships ?? []}
      initialTickets={ticketsWithUrls}
    />
  );
}
