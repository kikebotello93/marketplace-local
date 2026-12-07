import { Suspense } from "react";
import Link from "next/link";
import { ArrowUpRight, Bike, CircleCheck, Clock3, MessageCircle, Store } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { pesos } from "@/lib/catalog";

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-5 py-8 sm:py-14">
      <header className="market-hero relative mb-8 overflow-hidden p-7 sm:p-12">
        <Store aria-hidden className="pointer-events-none absolute -right-7 -bottom-14 size-56 rotate-[-12deg] text-white/10 sm:right-4 sm:size-72" />
        <h1 className="relative max-w-xl text-4xl font-bold tracking-tight sm:text-6xl">
          Tiendas de tu barrio
        </h1>
        <p className="relative mt-4 max-w-md text-emerald-100 sm:text-lg">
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
    .select("id,name,description,delivery_fee_cop,estimated_delivery_minutes,whatsapp_phone")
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
      {data.map((s) => {
        const phone = s.whatsapp_phone?.replace(/[\s()+.-]/g, "");
        return (
          <li key={s.id} className="market-card flex flex-col p-5 transition-colors hover:border-emerald-400">
            <div className="flex items-start justify-between gap-2">
              <span className="grid size-11 place-items-center rounded-xl bg-emerald-100 text-emerald-900">
                <Store size={22} aria-hidden />
              </span>
              <span className="status-badge status-green"><CircleCheck size={14} aria-hidden /> Abierta</span>
            </div>
            <h2 className="mt-4 text-xl font-bold tracking-tight text-emerald-950">{s.name}</h2>
            <p className="mt-1 mb-4 text-sm leading-relaxed text-stone-600">{s.description}</p>
            <div className="mt-auto flex flex-wrap gap-2">
              <span className="status-badge status-neutral"><Clock3 size={15} aria-hidden /> {s.estimated_delivery_minutes} min</span>
              <span className="status-badge status-amber"><Bike size={15} aria-hidden /> Envío {pesos(s.delivery_fee_cop)}</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-stone-100 pt-4">
              <Link href={`/store/${s.id}`} className="primary !my-0 !w-auto !px-3 !py-2 text-sm" aria-label={`Ver catálogo de ${s.name}`}>
                Ver catálogo <ArrowUpRight size={16} aria-hidden />
              </Link>
              {phone && /^[1-9]\d{6,14}$/.test(phone) && (
                <a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer"
                  className="secondary !px-3 !py-2 text-sm" aria-label={`WhatsApp de ${s.name}`}>
                  <MessageCircle size={16} aria-hidden /> WhatsApp
                </a>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
