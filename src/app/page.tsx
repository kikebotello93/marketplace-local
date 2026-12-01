import { Suspense } from "react";
import Link from "next/link";
import { ArrowUpRight, Bike, Clock3, Store } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { pesos } from "@/lib/catalog";

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-8 sm:py-14">
      <header className="mb-8 rounded-3xl bg-emerald-950 p-7 text-white sm:p-12">
        <div className="flex items-center gap-2 font-bold">
          <Store /> Mercado Local
        </div>
        <h1 className="mt-8 text-4xl font-bold tracking-tight sm:text-6xl">
          Tiendas de tu barrio
        </h1>
        <p className="mt-3 text-emerald-100">
          Elige una tienda para ver su catálogo y pedir a domicilio.
        </p>
      </header>
      <Suspense fallback={<p role="status">Cargando tiendas…</p>}>
        <StoreList />
      </Suspense>
    </main>
  );
}

async function StoreList() {
  const db = await createClient();
  const { data, error } = await db
    .from("stores")
    .select("id,name,description,delivery_fee_cop,estimated_delivery_minutes")
    .eq("is_active", true)
    .order("name");
  return error ? (
    <p role="alert">
      No pudimos cargar las tiendas. Recarga la página para reintentar.
    </p>
  ) : !data?.length ? (
    <p>Aún no hay tiendas activas.</p>
  ) : (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {data.map((s) => (
        <li key={s.id}>
          <Link
            href={`/store/${s.id}`}
            className="block h-full rounded-2xl border border-stone-200 bg-white p-5 hover:border-emerald-600"
          >
            <ArrowUpRight aria-hidden className="ml-auto text-emerald-700" />
            <h2 className="mt-3 text-xl font-bold">{s.name}</h2>
            <p className="my-2 text-stone-600">{s.description}</p>
            <div className="mt-5 flex flex-wrap gap-4 text-sm">
              <span className="flex items-center gap-1">
                <Clock3 size={16} /> {s.estimated_delivery_minutes} min
              </span>
              <span className="flex items-center gap-1">
                <Bike size={16} /> Envío {pesos(s.delivery_fee_cop)}
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
