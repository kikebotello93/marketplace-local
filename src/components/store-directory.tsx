"use client";

import {
  ArrowUpRight, Beef, Bike, ChevronRight, CircleCheck, Clock3, Grid2X2,
  MapPin, MessageCircle, Plus, Search, ShoppingBasket, Store, Wine, X, Zap,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/components/cart-context";
import { pesos } from "@/lib/catalog";

type DirectoryStore = {
  id: string;
  name: string;
  description: string | null;
  delivery_fee_cop: number;
  estimated_delivery_minutes: number;
  whatsapp_phone: string | null;
  is_open: boolean | null;
  bannerUrl: string | null;
  logoUrl: string | null;
  products: { id: string; name: string; description: string | null; category: string | null }[];
};

export type FeaturedProduct = {
  id: string;
  name: string;
  imageUrl: string;
  price_cop: number;
  stock_qty: number;
  storeId: string;
  storeName: string;
};

const largeCategories = [
  { id: "carnicos", label: "Cárnicos", Icon: Beef, colors: "border-rose-100 bg-rose-50/80 text-rose-950" },
  { id: "rapida", label: "Entrega Rápida", Icon: Zap, colors: "border-emerald-100 bg-emerald-50 text-emerald-950" },
] as const;

const smallCategories = [
  { id: "mercado", label: "Mercado", Icon: ShoppingBasket, colors: "bg-emerald-100 text-emerald-800" },
  { id: "licoreria", label: "Licorería", Icon: Wine, colors: "bg-amber-100 text-amber-900" },
  { id: "todas", label: "Todas", Icon: Grid2X2, colors: "bg-stone-100 text-emerald-900" },
] as const;

type Category = (typeof largeCategories | typeof smallCategories)[number]["id"];
const categoryTerms = {
  carnicos: /\b(?:carnic(?:os?|as?|erias?|er[oa]s?)?|carnes?|cortes?|cerdos?|res(?:es)?|pollos?|chorizos?|embutidos?|asados?)\b/,
  mercado: /\b(?:(?:super)?mercados?|mini[ -]?super(?:es|mercados?)?|surtidor(?:es)?|despensas?|frutas?|verduras?|abarrotes?)\b/,
  licoreria: /\b(?:licor(?:es|erias?)?|cervezas?|vinos?|whisk(?:y|ies|ys)|ron(?:es)?|aguardientes?|coctel(?:es)?|bebidas?)\b/,
};

function searchable(text: string) {
  return text.toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function StoreDirectory({ stores, featured, loadFailed }: {
  stores: DirectoryStore[];
  featured: FeaturedProduct[];
  loadFailed: boolean;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category>("todas");
  const terms = searchable(query).trim().split(/\s+/).filter(Boolean);
  const filtering = terms.length > 0 || category !== "todas";
  const activeCategory = [...largeCategories, ...smallCategories].find((item) => item.id === category);
  const matchesQuery = (text: string) => terms.every((term) => text.includes(term));
  const matchesCategory = (text: string) =>
    category === "todas" || category === "rapida" || categoryTerms[category].test(text);
  const results = stores.flatMap((store) => {
    if (category === "rapida" && !(Number.isFinite(store.estimated_delivery_minutes) &&
      store.estimated_delivery_minutes >= 0 && store.estimated_delivery_minutes <= 45)) return [];
    const storeText = searchable(`${store.name} ${store.description ?? ""}`);
    const storeMatchesQuery = matchesQuery(storeText);
    const storeMatchesCategory = matchesCategory(storeText);
    const topicalCategory = category !== "todas" && category !== "rapida";
    const productMatches = terms.length || topicalCategory
      ? store.products.filter((p) => {
          const text = searchable(`${p.name} ${p.description ?? ""} ${p.category ?? ""}`);
          const productMatchesCategory = topicalCategory && matchesCategory(searchable(p.category ?? ""));
          return (terms.length > 0 && matchesQuery(text) && (storeMatchesCategory || productMatchesCategory))
            || (productMatchesCategory && storeMatchesQuery);
        })
      : [];
    return (storeMatchesQuery && storeMatchesCategory) || productMatches.length
      ? [{ store, productMatches }]
      : [];
  });
  const availableStores = new Map(results.filter(({ store }) => store.is_open !== false)
    .map((result) => [result.store.id, result]));
  const featuredMatches = featured.filter((product) => {
    const result = availableStores.get(product.storeId);
    if (!result) return false;
    if (result.productMatches.some((match) => match.id === product.id)) return true;
    const { store, productMatches } = result;
    if (terms.length) return productMatches.length === 0;
    if (category === "todas" || category === "rapida") return true;
    const productCategory = searchable(store.products.find(({ id }) => id === product.id)?.category ?? "");
    return matchesCategory(searchable(`${store.name} ${store.description ?? ""}`))
      && !Object.values(categoryTerms).some((pattern) => pattern.test(productCategory));
  }).slice(0, 8);

  function clearFilters() {
    setQuery("");
    setCategory("todas");
  }

  return (
    <>
      <header className="rounded-3xl border border-emerald-100 bg-linear-to-b from-emerald-50 via-emerald-50/60 to-transparent p-5 sm:p-7">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-800">
          <MapPin size={17} aria-hidden /> Entrega a domicilio · Tu barrio
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-emerald-950 sm:text-5xl">¿Qué se te antoja hoy?</h1>
        <label htmlFor="store-search" className="sr-only">Busca tiendas o productos</label>
        <div className="relative mt-4 flex max-w-2xl items-center rounded-full border border-stone-200 bg-white text-emerald-950 shadow-md">
          <Search size={20} className="pointer-events-none absolute left-4 text-emerald-700" aria-hidden />
          <input id="store-search" type="search" value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Busca tiendas o productos..."
            className="w-full rounded-full py-3.5 pr-4 pl-12 placeholder:text-stone-600" />
        </div>
        {filtering ? (
          <button type="button" onClick={clearFilters} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-900 hover:underline">
            <X size={16} aria-hidden /> Limpiar filtros
          </button>
        ) : (
          <a href="#tiendas" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-emerald-900 hover:underline">
            Ver todas las tiendas <ChevronRight size={17} aria-hidden />
          </a>
        )}
      </header>

      <section aria-label="Categorías rápidas" className="mt-4 space-y-2.5">
        <div className="grid grid-cols-2 gap-3">
          {largeCategories.map(({ id, label, Icon, colors }) => (
            <button key={id} type="button" aria-pressed={category === id} onClick={() => setCategory(id)}
              className={`relative flex min-h-28 min-w-0 flex-col items-start justify-between gap-2 overflow-hidden rounded-2xl border p-3 text-left shadow-sm transition hover:shadow-md aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-emerald-700 sm:min-h-32 sm:p-4 ${colors}`}>
              <Icon className="size-7 sm:size-9" aria-hidden />
              <span className="relative max-w-full text-sm leading-tight font-bold sm:text-lg">{label}</span>
              {id === "carnicos" && <span className="text-xs font-medium text-rose-900">Cortes frescos y pollo</span>}
              {id === "rapida" && <span className="rounded-full bg-white px-2 py-0.5 text-[0.65rem] font-semibold text-emerald-900 sm:text-xs">30-45 min</span>}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {smallCategories.map(({ id, label, Icon, colors }) => (
            <button key={id} type="button" aria-pressed={category === id} onClick={id === "todas" ? clearFilters : () => setCategory(id)}
              className="flex min-w-0 flex-col items-center gap-2 rounded-2xl border border-stone-100 bg-white px-0.5 py-3 text-center text-xs font-semibold text-stone-800 shadow-sm transition hover:border-emerald-300 aria-pressed:ring-2 aria-pressed:ring-inset aria-pressed:ring-emerald-700 sm:text-sm">
              <span className={`grid size-9 place-items-center rounded-xl sm:size-11 ${colors}`}><Icon size={21} aria-hidden /></span>
              <span className="break-words">{label}</span>
            </button>
          ))}
        </div>
      </section>

      {featuredMatches.length > 0 && <NeighborhoodHighlights products={featuredMatches} />}
      <aside className="mt-6 flex items-center justify-between gap-3 rounded-2xl bg-linear-to-r from-emerald-900 to-emerald-800 p-4 text-white sm:px-5">
        <p className="text-sm text-emerald-50 sm:text-base"><strong className="text-white">Apoya el comercio local</strong> · Pide directo sin intermediarios</p>
        <Store size={25} className="shrink-0 text-emerald-100" aria-hidden />
      </aside>

      <section id="tiendas" aria-labelledby="stores-heading" className="mt-8 scroll-mt-4">
        <h2 id="stores-heading" className="mb-3 text-2xl font-bold tracking-tight text-emerald-950">
          {category === "todas" ? "Tiendas de tu barrio" : activeCategory?.label}
        </h2>
        {loadFailed ? (
          <p role="alert">No pudimos cargar las tiendas. Recarga la página para reintentar.</p>
        ) : !results.length ? (
          <div className="market-card p-5 text-sm text-stone-700">
            <p role="status">{stores.length ? "Por ahora no encontramos tiendas ni productos para esta búsqueda." : "Aún no hay tiendas activas."}</p>
            {filtering && <button type="button" onClick={clearFilters} className="secondary mt-3 !py-2">Ver todas las tiendas</button>}
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {results.map(({ store: s, productMatches }) => {
              const phone = s.whatsapp_phone?.replace(/[\s()+.-]/g, "");
              const closed = s.is_open === false;
              return (
                <li key={s.id} className={`market-card flex flex-col rounded-2xl transition-colors hover:border-emerald-400 focus-within:border-emerald-400 ${closed ? "opacity-85" : ""}`}>
                  <Link href={`/store/${s.id}`} aria-label={`Ver catálogo de ${s.name}`}
                    className="group flex flex-1 cursor-pointer flex-col rounded-t-2xl focus-visible:!-outline-offset-4">
                    <div className="relative h-36 rounded-t-2xl bg-linear-to-br from-emerald-950 via-emerald-800 to-emerald-600">
                      {s.bannerUrl && (
                        <div className="relative h-36 w-full overflow-hidden rounded-t-2xl">
                          <Image src={s.bannerUrl} alt="" aria-hidden fill unoptimized
                            sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw"
                            className="scale-110 object-cover blur-xl brightness-75 motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.14]" />
                          <Image src={s.bannerUrl} alt={s.name} fill unoptimized
                            sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw"
                            className="z-10 object-contain" />
                        </div>
                      )}
                      <span className={`status-badge absolute top-3 right-3 z-20 ${closed ? "status-amber" : "status-green"}`}>
                        {closed ? <><Clock3 size={14} aria-hidden /> Cerrada · Fuera de horario</>
                          : <><CircleCheck size={14} aria-hidden /> Abierta</>}
                      </span>
                      <span className="absolute bottom-0 left-5 z-20 grid h-14 w-14 translate-y-1/3 place-items-center overflow-hidden rounded-2xl border-2 border-white bg-emerald-900 text-white shadow-md">
                        {s.logoUrl ? <Image src={s.logoUrl} alt="" fill unoptimized sizes="56px" className="object-cover" /> : <Store size={23} aria-hidden />}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col px-5 pt-7 pb-5">
                      <h3 className="text-xl font-bold tracking-tight text-emerald-950 group-hover:text-emerald-700">{s.name}</h3>
                      <p className="mt-1 mb-4 text-sm leading-relaxed text-stone-600">{s.description}</p>
                      <div className="mt-auto flex flex-wrap gap-2">
                        <span className="status-badge status-neutral"><Clock3 size={15} aria-hidden /> {s.estimated_delivery_minutes} min</span>
                        <span className="status-badge status-amber"><Bike size={15} aria-hidden /> Envío {pesos(s.delivery_fee_cop)}</span>
                      </div>
                      <div className="mt-4 border-t border-stone-100 pt-4">
                        <span className="primary !my-0 !inline-flex !w-auto !px-3 !py-2 text-sm group-hover:bg-emerald-700">
                          Ver catálogo <ArrowUpRight size={16} aria-hidden />
                        </span>
                      </div>
                    </div>
                  </Link>
                  {phone && /^[1-9]\d{6,14}$/.test(phone) && (
                    <div className="border-t border-stone-100 px-5 py-3">
                      <a href={`https://wa.me/${phone}`} target="_blank" rel="noopener noreferrer"
                        className="secondary !px-3 !py-2 text-sm" aria-label={`WhatsApp de ${s.name}`}>
                        <MessageCircle size={16} aria-hidden /> WhatsApp
                      </a>
                    </div>
                  )}
                  {productMatches.length > 0 && (
                    <div className="rounded-b-2xl border-t border-emerald-100 bg-emerald-50 px-5 py-3 text-sm text-emerald-950">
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

function NeighborhoodHighlights({ products }: { products: FeaturedProduct[] }) {
  const { cart, change } = useCart();

  return (
    <section aria-labelledby="highlights-heading" className="mt-7">
      <h2 id="highlights-heading" className="mb-3 text-2xl font-bold tracking-tight text-emerald-950">Destacados del barrio</h2>
      <ul className="flex snap-x gap-3 overflow-x-auto px-1 pb-2">
        {products.map((product) => {
          const quantity = cart?.storeId === product.storeId ? cart.quantities[product.id] ?? 0 : 0;
          const soldOut = product.stock_qty <= 0;
          return (
            <li key={product.id} className="market-card flex w-40 shrink-0 snap-start flex-col overflow-hidden sm:w-48">
              <Link href={`/store/${product.storeId}`} aria-label={`Ver ${product.name} en ${product.storeName}`}
                className="relative block aspect-square overflow-hidden bg-stone-100 focus-visible:!-outline-offset-4">
                <Image src={product.imageUrl} alt={product.name} fill unoptimized
                  sizes="(min-width: 640px) 192px, 160px" className="object-cover" />
              </Link>
              <div className="flex flex-1 flex-col p-3">
                <h3 className="text-sm leading-tight font-semibold text-emerald-950">{product.name}</h3>
                <p className="mt-1 text-xs text-stone-600">{product.storeName}</p>
                <div className="mt-auto flex items-center justify-between gap-1 pt-3">
                  <strong className="text-sm text-emerald-900">{pesos(product.price_cop)}</strong>
                  <button type="button" aria-label={soldOut ? `${product.name} agotado` : `Agregar ${product.name} al carrito`}
                    title={soldOut ? "Agotado" : undefined}
                    disabled={quantity >= Math.min(product.stock_qty, 999)}
                    onClick={() => change(product.storeId, product.id, 1, product.stock_qty)}
                    className="grid size-10 shrink-0 place-items-center rounded-full bg-emerald-900 text-white enabled:hover:bg-emerald-700 disabled:bg-stone-100 disabled:text-stone-500">
                    <Plus size={19} aria-hidden />
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
