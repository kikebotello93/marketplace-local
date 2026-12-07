import Link from "next/link";
import { Store } from "lucide-react";
import { Suspense } from "react";
import { StoreDirectory, type FeaturedProduct } from "@/components/store-directory";
import { createClient } from "@/lib/supabase/server";

export default function Home() {
  const year = new Intl.DateTimeFormat("es-CO", {
    year: "numeric",
    timeZone: "America/Bogota",
  }).format(new Date());

  return (
    <main className="mx-auto max-w-5xl px-5 pt-8 pb-28 sm:pt-14">
      <Suspense fallback={<p role="status">Cargando tiendas…</p>}>
        <Stores />
      </Suspense>
      <footer className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-stone-200 pt-6 text-sm">
        <p className="flex items-center gap-2 font-semibold text-emerald-950">
          <Store size={18} aria-hidden /> Mercado Local <span className="font-normal text-stone-600">© {year}</span>
        </p>
        <nav aria-label="Enlaces rápidos" className="flex flex-wrap gap-x-4 gap-y-2 text-emerald-900">
          <a className="hover:underline" href="#tiendas">Tiendas</a>
          <Link className="hover:underline" href="/cart">Carrito</Link>
          <Link className="hover:underline" href="/profile">Mi cuenta</Link>
        </nav>
      </footer>
    </main>
  );
}

async function Stores() {
  const db = await createClient();
  const { data, error } = await db.from("stores")
    .select("id,name,description,delivery_fee_cop,estimated_delivery_minutes,whatsapp_phone,logo_path,banner_path,products(id,name,description,category,image_path)")
    .eq("is_active", true)
    .eq("products.is_active", true)
    .order("name")
    .order("name", { referencedTable: "products" });

  const bucket = db.storage.from("product-images");
  const publicUrl = (path: string | null) => path ? bucket.getPublicUrl(path).data.publicUrl : null;
  const stores = (data ?? []).map(({ logo_path, banner_path, products, ...store }) => {
    const fallback = products.find((product) => product.image_path)?.image_path ?? null;
    return {
      ...store,
      logoUrl: publicUrl(logo_path ?? fallback),
      bannerUrl: publicUrl(banner_path ?? fallback),
      products: products.map(({ id, name, description, category }) => ({ id, name, description, category })),
    };
  });

  const featured: FeaturedProduct[] = [];
  const candidates = (data ?? []).flatMap((store) => store.products
    .filter((product) => product.image_path)
    .map((product) => ({ ...product, storeId: store.id, storeName: store.name })))
    .slice(0, 8);

  if (candidates.length) {
    const { data: inventory } = await db.from("products")
      .select("id,price_cop,stock_qty")
      .in("id", candidates.map(({ id }) => id))
      .eq("is_active", true);
    const byId = new Map(inventory?.map((product) => [product.id, product]));
    for (const candidate of candidates) {
      const product = byId.get(candidate.id);
      const imageUrl = publicUrl(candidate.image_path);
      if (product && imageUrl) {
        featured.push({
          ...product,
          imageUrl,
          name: candidate.name,
          storeId: candidate.storeId,
          storeName: candidate.storeName,
        });
      }
    }
  }

  return <StoreDirectory stores={stores} featured={featured} loadFailed={!!error} />;
}
