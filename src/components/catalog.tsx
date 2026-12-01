"use client";

import { useState } from "react";
import { Minus, Package, Plus } from "lucide-react";
import { useCart } from "@/components/cart-context";
import { pesos, type Product } from "@/lib/catalog";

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
      <label className="block font-semibold" htmlFor="filter">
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
          return (
            <li
              key={p.id}
              className="flex flex-col rounded-2xl border border-stone-200 bg-white p-4"
            >
              <div className="flex items-start gap-3">
                {p.imageUrl ? (
                  <img
                    src={p.imageUrl}
                    alt=""
                    loading="lazy"
                    width={72}
                    height={72}
                    className="size-18 rounded-xl object-cover"
                  />
                ) : (
                  <span className="grid size-18 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-900">
                    <Package aria-hidden />
                  </span>
                )}
                <div>
                  <p className="text-xs text-stone-600">{p.category}</p>
                  <h2 className="font-bold">{p.name}</h2>
                  <p className="text-sm">{p.description}</p>
                </div>
              </div>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
                <strong>{pesos(p.price_cop)}</strong>
                <div className="flex items-center gap-2">
                  {qty > 0 && (
                    <>
                      <button
                        aria-label={`Quitar una unidad de ${p.name}`}
                        onClick={() => change(storeId, p.id, -1, p.stock_qty)}
                        className="grid size-11 place-items-center rounded-full border"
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
                    className="flex min-h-11 items-center gap-1 rounded-full bg-emerald-800 px-3 text-sm font-semibold text-white disabled:bg-stone-500"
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
