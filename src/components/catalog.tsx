"use client";

import { useState } from "react";
import Image from "next/image";
import { Apple, Coffee, Minus, Package, Plus, Sandwich, Search, ShoppingBasket } from "lucide-react";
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
  products,
}: {
  storeId: string;
  products: Product[];
}) {
  const { cart, change } = useCart();
  const quantities = cart?.storeId === storeId ? cart.quantities : {};
  const [query, setQuery] = useState("");
  const filtered = products.filter((p) =>
    (p.name + " " + p.category)
      .toLocaleLowerCase("es")
      .includes(query.trim().toLocaleLowerCase("es")),
  );
  return (
    <section aria-label="Catálogo">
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
      {!filtered.length && (
        <p>
          {products.length
            ? "Sin coincidencias."
            : "Esta tienda aún no tiene productos activos."}
        </p>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        {filtered.map((p) => {
          const qty = quantities[p.id] ?? 0;
          const CategoryIcon = categoryIcon(p.category);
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
                <p className="text-xs font-semibold text-emerald-800">{p.category}</p>
                <h2 className="mt-1 text-lg font-bold text-emerald-950">{p.name}</h2>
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
  );
}
