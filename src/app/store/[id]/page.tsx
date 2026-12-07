import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Bike, Clock3, Store } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { pesos } from "@/lib/catalog";
import Catalog from "@/components/catalog";

type StorePageProps = { params: Promise<{ id: string }> };

export default function StorePage({ params }: StorePageProps) {
  return (
    <main className="mx-auto max-w-4xl px-5 py-8">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-emerald-800"
      >
        <ArrowLeft size={18} /> Todas las tiendas
      </Link>
      <Suspense fallback={<p role="status">Cargando catálogo…</p>}>
        <StoreDetail params={params} />
      </Suspense>
    </main>
  );
}

async function StoreDetail({ params }: StorePageProps) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const db = await createClient();
  const { data: store, error } = await db
    .from("stores")
    .select("id,name,description,delivery_fee_cop,estimated_delivery_minutes")
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw new Error("No se pudo consultar la tienda.");
  if (!store) notFound();
  const products = await db
    .from("products")
    .select("id,name,category,description,price_cop,stock_qty,image_path")
    .eq("store_id", store.id)
    .eq("is_active", true)
    .order("category")
    .order("name");
  return (
    <>
      <header className="market-hero my-6 p-7 sm:p-9">
        <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight sm:text-5xl">
          <Store className="size-7 shrink-0 text-emerald-200 sm:size-9" aria-hidden />
          {store.name}
        </h1>
        <p className="my-3 text-emerald-100">{store.description}</p>
        <div className="flex flex-wrap gap-2">
          <span className="status-badge status-green"><Clock3 size={15} aria-hidden /> {store.estimated_delivery_minutes} min</span>
          <span className="status-badge status-amber"><Bike size={15} aria-hidden /> Envío {pesos(store.delivery_fee_cop)}</span>
        </div>
      </header>
      {products.error ? (
        <p role="alert">
          No pudimos cargar los productos. Recarga para reintentar.
        </p>
      ) : (
        <Catalog
          key={store.id}
          storeId={store.id}
          products={products.data.map((p) => ({
            ...p,
            imageUrl: p.image_path
              ? db.storage.from("product-images").getPublicUrl(p.image_path)
                  .data.publicUrl
              : null,
          }))}
        />
      )}
    </>
  );
}
