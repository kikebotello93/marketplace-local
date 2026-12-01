import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import DriverClient from "./driver-client";

export default async function DriverPage() {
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

  if (!profile || (profile.role !== "driver" && profile.role !== "super_admin")) {
    return (
      <main className="panel">
        <h1>Acceso restringido</h1>
        <p className="muted">
          Esta sección es exclusiva para domiciliarios activos. Tu rol actual es:{" "}
          <strong>{profile?.role ?? "customer"}</strong>.
        </p>
        <Link href="/profile" className="secondary mt-4">
          Volver a mi cuenta
        </Link>
      </main>
    );
  }

  const [{ data: driverRecord }, { data: deliveries }] = await Promise.all([
    db
      .from("drivers")
      .select("user_id, is_active, is_available")
      .eq("user_id", user.id)
      .maybeSingle(),
    db.rpc("my_deliveries"),
  ]);

  return (
    <DriverClient
      driverName={profile.full_name || "Domiciliario"}
      driverRecord={driverRecord}
      initialDeliveries={deliveries ?? []}
    />
  );
}