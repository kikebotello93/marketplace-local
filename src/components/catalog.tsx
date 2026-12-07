"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Apple, ArrowLeft, Coffee, Minus, Package, Plus, Sandwich, Search, ShoppingBasket } from "lucide-react";
import { useCart } from "@/components/cart-context";
import { pesos, type Product } from "@/lib/catalog";

function categoryIcon(category: string) {
  const text = category.toLocaleLowerCase("es");
  if (/bebida|café|jugo/.test(text)) return Coffee;
  if (/fruta|verdura/.test(text)) return Apple;
  if (/comida|pan|snack/.test(text)) return Sandwich;
  if (/mercado|despensa/.test(text)) return ShoppingBasket;
  return Package;
}

export default function Catalog({
  storeId,
  storeName,
  products,
}: {
  storeId: string;
  storeName: string;
  products: Product[];
}) {
  const { cart, change } = useCart();
  const quantities = cart?.storeId === storeId ? cart.quantities : {};
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("");
  const [showCompactHeader, setShowCompactHeader] = useState(false);
  const catalogRef = useRef<HTMLElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLElement>(null);
  const search = query.trim().toLocaleLowerCase("es");
  const groups = new Map<string, Product[]>();
  for (const product of products) {
    const category = product.category?.trim() || "General";
    if (!`${product.name} ${category}`.toLocaleLowerCase("es").includes(search)) continue;
    const group = groups.get(category);
    if (group) group.push(product);
    else groups.set(category, [product]);
  }
  const categories = Array.from(groups, ([name, items]) => ({
    name, items, id: `category-${storeId}-${encodeURIComponent(name)}`,
  }));
  const selectedId = categories.some(({ id }) => id === activeCategory) ? activeCategory : categories[0]?.id;

  useEffect(() => {
    const catalog = catalogRef.current;
    const toolbar = toolbarRef.current;
    if (!catalog || !toolbar) return;

    const banner = document.getElementById(`store-banner-${storeId}`);
    const header = document.querySelector<HTMLElement>("header.site-header");
    let navHeight = 0;
    let toolbarHeight = 0;
    let frame = 0;

    function update() {
      frame = 0;
      if (!catalog) return;
      setShowCompactHeader(!!banner && banner.getBoundingClientRect().bottom <= navHeight);

      const sections = Array.from(catalog.querySelectorAll<HTMLElement>("[data-category-section]"));
      const selectionLine = navHeight + toolbarHeight + 12;
      let current = sections[0];
      for (const section of sections) {
        if (section.getBoundingClientRect().top > selectionLine) break;
        current = section;
      }
      const last = sections.at(-1);
      const atBottom = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      if (atBottom && last && last.getBoundingClientRect().top < window.innerHeight) current = last;
      setActiveCategory(current?.id ?? "");
    }

    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }

    function measure() {
      if (!catalog || !toolbar) return;
      const position = header && window.getComputedStyle(header).position;
      navHeight = header && (position === "fixed" || position === "sticky")
        ? header.offsetHeight
        : 0;
      toolbarHeight = toolbar.offsetHeight;
      const rootPadding = parseFloat(window.getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      catalog.style.setProperty("--nav-height", `${navHeight}px`);
      catalog.style.setProperty("--category-bar-height", `${toolbarHeight}px`);
      // scrollIntoView también aplica el scroll-padding de la página.
      catalog.style.setProperty("--page-scroll-padding", `${rootPadding}px`);
      schedule();
    }

    const resize = new ResizeObserver(measure);
    for (const element of [catalog, toolbar, header, banner]) {
      if (element) resize.observe(element);
    }
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", measure);
    measure();
    return () => {
      window.cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", measure);
    };
  }, [storeId, query, products]);

  useEffect(() => {
    const tabs = tabsRef.current;
    const active = tabs?.querySelector('[aria-current="location"]');
    if (!tabs || !active) return;
    const bounds = tabs.getBoundingClientRect();
    const tab = active.getBoundingClientRect();
    if (tab.left < bounds.left) tabs.scrollLeft += tab.left - bounds.left;
    else if (tab.right > bounds.right) tabs.scrollLeft += tab.right - bounds.right;
  }, [selectedId]);

  function goToCategory(id: string) {
    const section = document.getElementById(id);
    if (!section) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    section.scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth", block: "start" });
  }

  return (
    <section ref={catalogRef} aria-label="Catálogo" className="[overflow-anchor:none]">
      {/* El contenedor sticky debe compartir padre con todas las secciones de productos. */}
      <div ref={toolbarRef} style={{ top: "var(--nav-height, 0px)" }}
        className="sticky z-30 bg-white/95 backdrop-blur">
        {showCompactHeader && (
          <div className="flex h-11 items-center gap-3 border-b border-stone-100 px-2 text-emerald-950">
            <Link href="/" aria-label="Volver a todas las tiendas"
              className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-emerald-50">
              <ArrowLeft size={18} aria-hidden />
            </Link>
            <p className="truncate font-bold">{storeName}</p>
          </div>
        )}
        {categories.length > 0 && (
          <nav ref={tabsRef} aria-label="Categorías del catálogo"
            className="flex gap-2 overflow-x-auto border-b border-stone-200 px-2">
            {categories.map(({ id, name }) => (
              <button key={id} type="button" aria-current={id === selectedId ? "location" : undefined}
                aria-controls={id} onClick={() => goToCategory(id)}
                className={`min-h-11 shrink-0 border-b-2 px-3 text-sm whitespace-nowrap focus-visible:!-outline-offset-4 ${id === selectedId
                  ? "border-emerald-700 font-bold text-emerald-900"
                  : "border-transparent font-medium text-stone-700 hover:text-emerald-800"}`}>
                {name}
              </button>
            ))}
          </nav>
        )}
      </div>
      <div className={categories.length ? "mt-5" : undefined}>
        <label className="flex items-center gap-2 font-semibold text-emerald-950" htmlFor="filter">
          <Search size={18} aria-hidden />
          Buscar producto o categoría
        </label>
        <input
          id="filter"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="mt-2 mb-5 w-full rounded-xl border border-stone-300 bg-white px-4 py-3"
        />
      </div>
      {!categories.length && (
        <p>
          {products.length
            ? "Sin coincidencias."
            : "Esta tienda aún no tiene productos activos."}
        </p>
      )}
      {categories.map(({ id, name, items }) => (
        <section key={id} id={id} data-category-section aria-labelledby={`heading-${id}`} className="mb-8"
          style={{ scrollMarginTop: "max(0px, var(--nav-height, 0px) + var(--category-bar-height, 0px) + 8px - var(--page-scroll-padding, 0px))" }}>
          <h2 id={`heading-${id}`} className="mb-3 text-xl font-bold text-emerald-950">{name}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {items.map((p) => {
              const qty = quantities[p.id] ?? 0;
              const CategoryIcon = categoryIcon(name);
              return (
                <li
                  key={p.id}
                  className="market-card flex flex-col overflow-hidden"
                >
                  <div className="relative aspect-[16/9] border-b border-stone-100 bg-stone-100">
                    {p.imageUrl ? (
                      <Image
                        src={p.imageUrl}
                        alt={p.name}
                        fill
                        unoptimized
                        sizes="(min-width: 896px) 422px, (min-width: 640px) 50vw, 100vw"
                        className="object-cover"
                      />
                    ) : (
                      <div className="grid h-full place-items-center bg-linear-to-br from-amber-50 to-stone-100">
                        <span className="grid size-16 place-items-center rounded-2xl border border-amber-200 bg-amber-100 text-amber-900 shadow-sm">
                          <CategoryIcon size={30} aria-hidden />
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="px-4 pt-4">
                    <p className="text-xs font-semibold text-emerald-800">{name}</p>
                    <h3 className="mt-1 text-lg font-bold text-emerald-950">{p.name}</h3>
                    <p className="mt-1 text-sm text-stone-600">{p.description}</p>
                  </div>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 p-4">
                    <strong className="text-lg text-emerald-950">{pesos(p.price_cop)}</strong>
                    <div className="flex items-center gap-2">
                      {qty > 0 && (
                        <>
                          <button
                            aria-label={`Quitar una unidad de ${p.name}`}
                            onClick={() => change(storeId, p.id, -1, p.stock_qty)}
                            className="grid size-11 place-items-center rounded-full border border-stone-300 text-emerald-900 hover:bg-emerald-50"
                          >
                            <Minus size={16} />
                          </button>
                          <span>{qty}</span>
                        </>
                      )}
                      <button
                        onClick={() => change(storeId, p.id, 1, p.stock_qty)}
                        disabled={qty >= Math.min(p.stock_qty, 999)}
                        aria-label={`Agregar ${p.name} al carrito`}
                        className="flex min-h-11 items-center gap-1 rounded-full bg-emerald-900 px-3 text-sm font-semibold text-white enabled:hover:bg-emerald-700 disabled:bg-stone-200 disabled:text-stone-700"
                      >
                        <Plus size={16} />
                        {p.stock_qty === 0 ? "Agotado" : "Agregar"}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </section>
  );
}
