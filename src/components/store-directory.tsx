"use client";

import { ArrowUpRight, Bike, CircleCheck, Clock3, MessageCircle, Search, Store } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { pesos } from "@/lib/catalog";

type DirectoryStore = {
  id: string;
  name: string;
  description: string | null;
  delivery_fee_cop: number;
  estimated_delivery_minutes: number;
  whatsapp_phone: string | null;
  bannerUrl: string | null;
  logoUrl: string | null;
  products: { id: string; name: string; description: string | null; category: string | null }[];
};

function searchable(text: string) {
  return text.toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function StoreDirectory({ stores, loadFailed }: { stores: DirectoryStore[]; loadFailed: boolean }) {
  const [query, setQuery] = useState("");
  const terms = searchable(query).trim().split(/\s+/).filter(Boolean);
  const matches = (text: string) => {
    const normalized = searchable(text);
    return terms.every((term) => normalized.includes(term));
  };
  const results = stores.flatMap((store) => {
    const productMatches = terms.length
      ? store.products.filter((p) => matches(`${p.name} ${p.description ?? ""} ${p.category ?? ""}`))
      : [];
    return matches(`${store.name} ${store.description ?? ""}`) || productMatches.length
      ? [{ store, productMatches }]
      : [];
  });

  return (
    <>
      <header className="market-hero relative mb-8 overflow-hidden p-7 sm:p-12">
        <Store aria-hidden className="pointer-events-none absolute -right-7 -bottom-14 size-56 -rotate-12 text-white/10 sm:right-4 sm:size-72" />
        <h1 className="relative max-w-xl text-4xl font-bold tracking-tight sm:text-6xl">Tiendas de tu barrio</h1>
        <label htmlFor="store-search" className="relative mt-5 block font-semibold text-emerald-100">
          ¿Qué se te antoja hoy?
        </label>
        <div className="relative mt-2 flex max-w-lg items-center rounded-xl bg-white text-emerald-950">
          <Search size={20} className="pointer-events-none absolute left-3 text-emerald-700" aria-hidden />
          <input id="store-search" type="search" value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Busca tiendas o productos..."
            className="w-full rounded-xl py-3 pr-3 pl-10 placeholder:text-stone-600" />
        </div>
      </header>

      <section id="tiendas" aria-label="Tiendas" className="scroll-mt-4">
        {loadFailed ? (
          <p role="alert">No pudimos cargar las tiendas. Recarga la página para reintentar.</p>
        ) : !results.length ? (
          <p role="status">{stores.length ? "No encontramos tiendas ni productos que coincidan." : "Aún no hay tiendas activas."}</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {results.map(({ store: s, productMatches }) => {
              const phone = s.whatsapp_phone?.replace(/[\s()+.-]/g, "");
              return (
                <li key={s.id} className="market-card flex flex-col overflow-hidden transition-colors hover:border-emerald-400">
                  <div className="relative h-36 bg-linear-to-br from-emerald-950 via-emerald-800 to-emerald-600">
                    {s.bannerUrl && <Image src={s.bannerUrl} alt="" fill unoptimized sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw" className="h-36 w-full object-cover" />}
                    <span className="status-badge status-green absolute top-3 right-3"><CircleCheck size={14} aria-hidden /> Abierta</span>
                    <span className="absolute bottom-0 left-5 grid h-14 w-14 translate-y-1/3 place-items-center overflow-hidden rounded-2xl border-2 border-white bg-emerald-900 text-white shadow-md">
                      {s.logoUrl ? <Image src={s.logoUrl} alt="" fill unoptimized sizes="56px" className="object-cover" /> : <Store size={23} aria-hidden />}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col px-5 pt-7 pb-5">
                    <h2 className="text-xl font-bold tracking-tight text-emerald-950">{s.name}</h2>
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
                  </div>
                  {productMatches.length > 0 && (
                    <div className="border-t border-emerald-100 bg-emerald-50 px-5 py-3 text-sm text-emerald-950">
                      <p className="font-semibold">Productos que coinciden</p>
                      <ul className="mt-1 list-disc space-y-1 pl-5">
                        {productMatches.map((p) => <li key={p.id}>{p.name}</li>)}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
