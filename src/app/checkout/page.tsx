import { Suspense } from "react";
import Basket from "@/components/basket";
import { requireCustomerSession } from "@/lib/account";

export default function Page() {
  return (
    <Suspense fallback={<p className="panel">Cargando checkout…</p>}>
      <Checkout />
    </Suspense>
  );
}
async function Checkout() {
  const { db, user } = await requireCustomerSession("/cart");
  const [profile, addresses] = await Promise.all([
    db
      .from("profiles")
      .select("full_name,whatsapp_phone,role")
      .eq("id", user.id)
      .single(),
    db
      .from("addresses")
      .select("*")
      .eq("user_id", user.id)
      .order("is_default", { ascending: false })
      .order("label"),
  ]);
  if (!profile.data || addresses.error)
    throw new Error("No pudimos cargar tus datos de entrega.");
  return (
    <Basket
      buyer={{
        id: user.id,
        complete: !!(
          profile.data.full_name.trim() && profile.data.whatsapp_phone
        ),
        role: profile.data.role,
        addresses: addresses.data,
      }}
    />
  );
}
