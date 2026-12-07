import { Suspense } from "react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Bike, Clock3, Store } from "lucide-react";
import { StoresBackLink } from "@/components/stores-back-link";
import { createClient } from "@/lib/supabase/server";
import { pesos } from "@/lib/catalog";
import Catalog from "@/components/catalog";

type StorePageProps = { params: Promise<{ id: string }> };

export default function StorePage({ params }: StorePageProps) {
  return (
    <main className="mx-auto max-w-4xl overflow-x-clip px-5 py-8">
      <StoresBackLink />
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
    .select("id,name,description,delivery_fee_cop,estimated_delivery_minutes,logo_path,banner_path,is_open")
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
  const bucket = db.storage.from("product-images");
  const bannerUrl = store.banner_path ? bucket.getPublicUrl(store.banner_path).data.publicUrl : null;
  return (
    <>
      <header id={`store-banner-${store.id}`} className="market-hero relative isolate my-6 overflow-hidden p-7 sm:p-9">
        {bannerUrl && (
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
            <Image src={bannerUrl} alt="" fill unoptimized
              sizes="(min-width: 896px) 856px, 100vw" className="scale-110 object-cover blur-2xl brightness-50" />
            <Image src={bannerUrl} alt="" fill unoptimized
              sizes="(min-width: 896px) 856px, 100vw" className="object-contain opacity-90" />
            <div className="absolute inset-0 bg-black/40 bg-linear-to-r from-black/75 via-black/45 to-black/25" />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <span className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl border-2 border-white/80 bg-emerald-900 text-emerald-100 shadow-md">
            {store.logo_path ? (
              <Image src={bucket.getPublicUrl(store.logo_path).data.publicUrl} alt="" fill unoptimized
                sizes="64px" className="object-cover" />
            ) : <Store size={28} aria-hidden />}
          </span>
          <h1 className="min-w-0 text-3xl font-bold tracking-tight wrap-anywhere sm:text-5xl">{store.name}</h1>
        </div>
        <p className="my-3 text-emerald-100">{store.description}</p>
        <div className="flex flex-wrap gap-2">
          <span className="status-badge status-green"><Clock3 size={15} aria-hidden /> {store.estimated_delivery_minutes} min</span>
          <span className="status-badge status-amber"><Bike size={15} aria-hidden /> Envío {pesos(store.delivery_fee_cop)}</span>
        </div>
        {store.is_open === false && (
          <p className="status-badge status-amber !mt-4">
            <Clock3 size={15} aria-hidden /> Esta tienda está cerrada en este momento y no recibe pedidos
          </p>
        )}
      </header>
      {products.error ? (
        <p role="alert">
          No pudimos cargar los productos. Recarga para reintentar.
        </p>
      ) : (
        <Catalog
          key={store.id}
          storeId={store.id}
          storeName={store.name}
          isOpen={store.is_open !== false}
          products={products.data.map((p) => ({
            ...p,
            imageUrl: p.image_path
              ? bucket.getPublicUrl(p.image_path)
                  .data.publicUrl
              : null,
          }))}
        />
      )}
    </>
  );
}
