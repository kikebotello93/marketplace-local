"use client";

import { CircleCheck, ImagePlus, Package, Plus, Store, Trash2, Truck, Volume2, VolumeX } from "lucide-react";
import { StoreIdentityEditor, type StoreIdentity } from "@/components/store-identity-editor";
import { StoreOpenToggle } from "@/components/store-open-toggle";
import { StatusBadge } from "@/components/status-badge";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { pesos } from "@/lib/catalog";
import { catalogImageAccept, catalogImageFormat } from "@/lib/catalog-image";

export type StoreInfo = StoreIdentity & { name: string; slug: string; is_active: boolean; is_open: boolean | null };
type OrderItem = { id: string; product_name: string; quantity: number; unit_price_cop: number };
type OrderRow = {
  id: string;
  order_number: number;
  store_id: string;
  store_name: string;
  driver_id: string | null;
  customer_name: string;
  customer_phone: string;
  delivery_address: { city?: string; neighborhood?: string; address_line?: string; reference?: string };
  payment_method: string;
  payment_status: string;
  status: string;
  subtotal_cop: number;
  delivery_fee_cop: number;
  total_cop: number;
  created_at: string;
  order_items: OrderItem[];
};
type ProductRow = {
  id: string;
  store_id: string;
  name: string;
  category: string | null;
  price_cop: number;
  stock_qty: number;
  is_active: boolean;
  image_path: string | null;
};
const productColumns = "id, store_id, name, category, price_cop, stock_qty, is_active, image_path";
const categoryOptionsId = "store-product-categories";

function categoryKey(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("es");
}

function storeCategoryOptions(products: ProductRow[]) {
  const options = new Map<string, string>();
  for (const { category } of products) {
    const label = category?.trim();
    if (!label) continue;
    const key = categoryKey(label);
    if (!options.has(key)) options.set(key, label);
  }
  return options;
}

function categoryForSave(value: string | null, options: Map<string, string>) {
  const label = value?.trim();
  return label ? options.get(categoryKey(label)) ?? label : null;
}

function productImageUpload(storeId: string, photo: File) {
  const { extensionStart, extension, contentType } = catalogImageFormat(photo);
  const baseName = photo.name.slice(0, extensionStart)
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 100) || "foto";
  return { path: `${storeId}/${Date.now()}-${baseName}.${extension}`, contentType };
}

function playNewOrderSound(audio: AudioContext | null) {
  if (!audio || audio.state !== "running") return;

  const start = audio.currentTime;
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  tone.frequency.setValueAtTime(660, start);
  tone.frequency.setValueAtTime(880, start + 0.08);
  volume.gain.setValueAtTime(0.001, start);
  volume.gain.exponentialRampToValueAtTime(0.10, start + 0.02);
  volume.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
  tone.connect(volume).connect(audio.destination);
  tone.onended = () => {
    tone.disconnect();
    volume.disconnect();
  };
  tone.start(start);
  tone.stop(start + 0.23);
}

export default function StoreAdminClient({
  stores,
  initialOrders,
  initialProducts,
  driversByStore,
}: {
  stores: StoreInfo[];
  initialOrders: OrderRow[];
  initialProducts: ProductRow[];
  driversByStore: Record<string, { driver_id: string; full_name: string }[]>;
}) {
  const db = createClient();
  const router = useRouter();
  const [selectedStore, setSelectedStore] = useState(stores[0].id);
  const [tab, setTab] = useState<"orders" | "products" | "identity">("orders");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [liveNoticeStore, setLiveNoticeStore] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const audioRef = useRef<AudioContext | null>(null);
  const [selectedDrivers, setSelectedDrivers] = useState<Record<string, string>>({});
  const [productsState, setProductsState] = useState<ProductRow[]>(initialProducts);
  const [categoryDrafts, setCategoryDrafts] = useState<Record<string, string>>({});
  const [catalogOperation, setCatalogOperation] = useState<{
    kind: "create" | "photo" | "save" | "delete";
    productId?: string;
  } | null>(null);

  const currentStore = stores.find((store) => store.id === selectedStore);
  const storeOrders = initialOrders.filter((o) => o.store_id === selectedStore);
  const storeProducts = productsState.filter((p) => p.store_id === selectedStore);
  const categoryOptions = storeCategoryOptions(storeProducts);
  const availableDrivers = driversByStore[selectedStore] ?? [];

  useEffect(() => {
    let active = true;
    let noticeTimer: number | undefined;
    const filter = `store_id=eq.${selectedStore}`;

    function updateOrders(isNewOrder: boolean) {
      if (!active) return;
      router.refresh();
      setLiveNoticeStore(selectedStore);
      window.clearTimeout(noticeTimer);
      noticeTimer = window.setTimeout(() => setLiveNoticeStore(null), 4500);
      if (isNewOrder) playNewOrderSound(audioRef.current);
    }

    const channel = db.channel(`store-orders:${selectedStore}:${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders", filter }, () => updateOrders(true))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders", filter }, () => updateOrders(false))
      .subscribe((status) => {
        if (active && status === "SUBSCRIBED") router.refresh();
      });

    return () => {
      active = false;
      window.clearTimeout(noticeTimer);
      void db.removeChannel(channel);
    };
  }, [db, router, selectedStore]);

  useEffect(() => {
    return () => {
      const audio = audioRef.current;
      audioRef.current = null;
      if (audio) void audio.close().catch(() => {});
    };
  }, []);

  async function toggleOrderSound() {
    const previous = audioRef.current;
    if (previous) {
      audioRef.current = null;
      setSoundEnabled(false);
      void previous.close().catch(() => {});
      return;
    }

    let audio: AudioContext | undefined;
    try {
      audio = new AudioContext();
      audioRef.current = audio;
      await audio.resume();
      if (audioRef.current === audio) setSoundEnabled(true);
    } catch {
      if (audio && audioRef.current !== audio) return;
      audioRef.current = null;
      if (audio) void audio.close().catch(() => {});
      setFeedback({ type: "err", text: "Este navegador no pudo activar el sonido de pedidos." });
    }
  }

  async function handleAdvanceOrder(
    orderId: string,
    nextStatus: "preparando" | "en_camino" | "entregado" | "cancelado",
    paymentConfirmed = false,
    reason: string | null = null
  ) {
    setBusyId(orderId);
    setFeedback(null);
    const { error } = await db.rpc("advance_order", {
      p_order: orderId,
      p_next: nextStatus,
      p_payment_confirmed: paymentConfirmed,
      p_reason: reason,
    });
    setBusyId(null);

    if (error) {
      setFeedback({ type: "err", text: error.message });
      return;
    }
    setFeedback({ type: "ok", text: `Pedido actualizado a "${nextStatus}".` });
    router.refresh();
  }

  async function handleAssignDriver(orderId: string) {
    const driverId = selectedDrivers[orderId];
    if (!driverId) {
      setFeedback({ type: "err", text: "Selecciona un domiciliario disponible primero." });
      return;
    }
    setBusyId(orderId);
    setFeedback(null);
    const { error } = await db.rpc("assign_driver", {
      p_order: orderId,
      p_driver: driverId,
    });
    setBusyId(null);

    if (error) {
      setFeedback({ type: "err", text: error.message });
      return;
    }
    setFeedback({ type: "ok", text: "Domiciliario asignado correctamente." });
    router.refresh();
  }

  async function handleConfirmRefund(orderId: string) {
    setBusyId(orderId);
    setFeedback(null);
    const { error } = await db.rpc("confirm_refund", { p_order: orderId });
    setBusyId(null);

    if (error) {
      setFeedback({ type: "err", text: error.message });
      return;
    }
    setFeedback({ type: "ok", text: "Reembolso marcado como completado." });
    router.refresh();
  }

  async function handleSaveProduct(product: ProductRow) {
    if (catalogOperation) return;
    const category = categoryForSave(categoryDrafts[product.id] ?? product.category, categoryOptions);
    setCatalogOperation({ kind: "save", productId: product.id });
    setFeedback(null);
    const { data, error } = await db
      .from("products")
      .update({
        category,
        price_cop: Number(product.price_cop),
        stock_qty: Number(product.stock_qty),
        is_active: product.is_active,
      })
      .eq("id", product.id)
      .select("category")
      .maybeSingle();
    setCatalogOperation(null);

    if (error || !data) {
      setFeedback({ type: "err", text: error?.message ?? "No se pudo actualizar el producto." });
      return;
    }
    setProductsState((prev) => prev.map((item) => item.id === product.id ? { ...item, category: data.category } : item));
    setCategoryDrafts((prev) => {
      const next = { ...prev };
      delete next[product.id];
      return next;
    });
    setFeedback({ type: "ok", text: `Producto "${product.name}" actualizado.` });
    router.refresh();
  }

  async function handleDeleteProduct(product: ProductRow) {
    if (catalogOperation) return;
    const confirmed = window.confirm(
      `¿Eliminar «${product.name}»? Si Supabase impide el borrado por permisos o pedidos asociados, se desactivará y el stock quedará en cero.`,
    );
    if (!confirmed) return;

    setCatalogOperation({ kind: "delete", productId: product.id });
    setFeedback(null);
    try {
      const { data: deleted, error: deleteError } = await db
        .from("products")
        .delete()
        .eq("id", product.id)
        .eq("store_id", product.store_id)
        .select("id")
        .maybeSingle();

      if (deleted) {
        setProductsState((prev) => prev.filter((item) => item.id !== deleted.id));
        setFeedback({ type: "ok", text: `Producto «${product.name}» eliminado.` });
      } else {
        // Una política RLS de DELETE también puede ocultar la fila sin devolver error.
        if (deleteError && deleteError.code !== "23503" && deleteError.code !== "42501") {
          throw new Error(`No se pudo eliminar el producto. ${deleteError.message}`);
        }

        const { data: retired, error: updateError } = await db
          .from("products")
          .update({ is_active: false, stock_qty: 0 })
          .eq("id", product.id)
          .eq("store_id", product.store_id)
          .select("id, is_active, stock_qty")
          .maybeSingle();
        if (updateError || !retired) {
          throw new Error(updateError
            ? `No se pudo retirar el producto. ${updateError.message}`
            : "No se pudo retirar el producto. Es posible que ya no exista o que no tengas permiso para actualizarlo.");
        }

        setProductsState((prev) => prev.map((item) => item.id === retired.id
          ? { ...item, is_active: retired.is_active, stock_qty: retired.stock_qty }
          : item));
        setFeedback({ type: "ok", text: `Producto «${product.name}» retirado del catálogo. El historial de ventas se conserva.` });
      }
      router.refresh();
    } catch (error) {
      setFeedback({ type: "err", text: error instanceof Error ? error.message : "No se pudo eliminar el producto." });
    } finally {
      setCatalogOperation(null);
    }
  }

  async function handleCatalogSubmit(event: FormEvent<HTMLFormElement>, product?: ProductRow) {
    event.preventDefault();
    if (catalogOperation) return;

    const form = event.currentTarget;
    const fields = new FormData(form);
    const value = (key: string) => String(fields.get(key) ?? "").trim();
    const name = value("name");
    const category = categoryForSave(value("category"), categoryOptions);
    const photo = fields.get("image");
    const hasPhoto = photo instanceof File && photo.name !== "";
    const storeId = product?.store_id ?? selectedStore;

    setFeedback(null);
    if ((!product && !name) || (product && !hasPhoto)) {
      setFeedback({
        type: "err",
        text: product ? "Selecciona una foto." : "Escribe el nombre del producto.",
      });
      return;
    }

    setCatalogOperation(product ? { kind: "photo", productId: product.id } : { kind: "create" });
    const bucket = db.storage.from("product-images");
    try {
      let imagePath: string | null = null;
      if (hasPhoto) {
        if (!photo.size) throw new Error("El archivo de imagen está vacío.");
        const { path, contentType } = productImageUpload(storeId, photo);
        imagePath = path;
        const { error } = await bucket.upload(imagePath, photo, { contentType, upsert: false });
        if (error) throw new Error(`No se pudo subir la foto. ${error.message}`);
      }

      const mutation = product
        ? db.from("products").update({ image_path: imagePath }).eq("id", product.id).eq("store_id", storeId)
        : db.from("products").insert({
            store_id: storeId,
            name,
            description: value("description"),
            category,
            price_cop: Number(value("price_cop")),
            stock_qty: Number(value("stock_qty")),
            ...(imagePath ? { image_path: imagePath } : {}),
          });
      const { data, error } = await mutation.select(productColumns).maybeSingle();
      if (error || !data) {
        // Solo se elimina la subida si la respuesta confirma que no se guardó la fila.
        const cleanup = imagePath && (!error || /^[0-9A-Z]{5}$/.test(error.code))
          ? await bucket.remove([imagePath])
          : null;
        const warning = cleanup?.error ? " No se pudo retirar la foto recién subida." : "";
        throw new Error(`${error?.message ?? "No se pudo guardar el producto."}${warning}`);
      }

      setProductsState((prev) => product
        ? prev.map((item) => item.id === product.id ? { ...item, image_path: data.image_path } : item)
        : [...prev, data].sort((a, b) =>
          (a.category ?? "").localeCompare(b.category ?? "", "es") || a.name.localeCompare(b.name, "es"),
        ));
      form.reset();
      setFeedback({ type: "ok", text: product ? "Foto actualizada." : `Producto «${data.name}» creado.` });
      router.refresh();
    } catch (error) {
      setFeedback({ type: "err", text: error instanceof Error ? error.message : "No se pudo guardar el catálogo." });
    } finally {
      setCatalogOperation(null);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-6">
      <div className="panel !max-w-none">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-4">
          <div>
            <p className="muted uppercase tracking-wide text-xs">Panel Operativo de Tienda</p>
            <h1 className="heading-icon !my-1"><Store aria-hidden /> {currentStore?.name}</h1>
          </div>

          {stores.length > 1 && (
            <select
              aria-label="Seleccionar tienda"
              disabled={catalogOperation !== null}
              value={selectedStore}
              onChange={(e) => {
                setLiveNoticeStore(null);
                setSelectedStore(e.target.value);
              }}
              className="!w-auto"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {currentStore && <StoreOpenToggle key={currentStore.id} store={currentStore} />}

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setTab("orders")}
            className={tab === "orders" ? "primary !my-0 !w-auto" : "secondary"}
          >
            <Truck size={17} aria-hidden /> Pedidos ({storeOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("products")}
            className={tab === "products" ? "primary !my-0 !w-auto" : "secondary"}
          >
            <Package size={17} aria-hidden /> Catálogo y Stock ({storeProducts.length})
          </button>
          <button type="button" onClick={() => setTab("identity")}
            className={tab === "identity" ? "primary !my-0 !w-auto" : "secondary"}>
            <ImagePlus size={17} aria-hidden /> Identidad visual
          </button>
          <button type="button" className="secondary text-sm" aria-pressed={soundEnabled}
            onClick={toggleOrderSound}>
            {soundEnabled ? <Volume2 size={17} aria-hidden /> : <VolumeX size={17} aria-hidden />}
            Sonido de pedidos
          </button>
        </div>

        <div role="status">
          {liveNoticeStore === selectedStore && (
            <p className="status-badge status-green !mt-3">
              <CircleCheck size={14} aria-hidden /> Pedido actualizado en vivo
            </p>
          )}
        </div>

        {feedback && (
          <p
            role="status"
            className={`mt-4 rounded-xl p-3 text-sm font-medium ${
              feedback.type === "ok"
                ? "bg-emerald-50 text-emerald-900 border border-emerald-200"
                : "bg-red-50 text-red-900 border border-red-200"
            }`}
          >
            {feedback.text}
          </p>
        )}

        {tab === "orders" ? (
          <div className="mt-6 space-y-4">
            {!storeOrders.length ? (
              <p className="muted">No hay pedidos registrados en esta tienda todavía.</p>
            ) : (
              storeOrders.map((order) => {
                const isBusy = busyId === order.id;
                const addr = order.delivery_address ?? {};
                return (
                  <article
                    key={order.id}
                    className="market-card p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-200 pb-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-lg">Pedido #{order.order_number}</span>
                          <StatusBadge status={order.status} />
                        </div>
                        <p className="muted text-xs mt-1">
                          Cliente: <strong>{order.customer_name}</strong> · Tel:{" "}
                          <a
                            href={`https://wa.me/${order.customer_phone}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-link !p-0"
                          >
                            +{order.customer_phone}
                          </a>
                        </p>
                        <p className="text-sm mt-1">
                          <strong>Entrega:</strong> {addr.address_line}
                          {addr.neighborhood ? `, ${addr.neighborhood}` : ""}
                          {addr.city ? ` (${addr.city})` : ""}
                          {addr.reference ? ` · Ref: ${addr.reference}` : ""}
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="font-bold text-base">{pesos(order.total_cop)}</p>
                        <p className="muted text-xs">
                          Método: <strong>{order.payment_method}</strong>
                        </p>
                        <p className="muted text-xs">
                          Pago: <StatusBadge status={order.payment_status} />
                        </p>
                      </div>
                    </div>

                    <ul className="my-3 space-y-1 text-sm">
                      {order.order_items?.map((item) => (
                        <li key={item.id} className="flex justify-between">
                          <span>
                            {item.quantity} × {item.product_name}
                          </span>
                          <span>{pesos(item.unit_price_cop * item.quantity)}</span>
                        </li>
                      ))}
                    </ul>

                    {/* Acciones según estado permitido en advance_order */}
                    <div className="mt-4 flex flex-wrap items-center gap-2 pt-2 border-t border-stone-200">
                      {order.status === "pendiente" && (
                        <>
                          {order.payment_method === "cash" ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAdvanceOrder(order.id, "preparando", false)}
                              className="primary !my-0 !w-auto text-sm"
                            >
                              <Package size={16} aria-hidden /> Aceptar y preparar (Contraentrega)
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAdvanceOrder(order.id, "preparando", true)}
                              className="primary !my-0 !w-auto text-sm"
                            >
                              <CircleCheck size={16} aria-hidden /> Confirmar abono y preparar
                            </button>
                          )}
                        </>
                      )}

                      {(order.status === "pendiente" || order.status === "preparando") && (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label="Elegir domiciliario"
                            value={selectedDrivers[order.id] ?? order.driver_id ?? ""}
                            onChange={(e) =>
                              setSelectedDrivers((prev) => ({
                                ...prev,
                                [order.id]: e.target.value,
                              }))
                            }
                            className="!w-auto !py-2 text-sm"
                          >
                            <option value="">-- Asignar domiciliario --</option>
                            {availableDrivers.map((d) => (
                              <option key={d.driver_id} value={d.driver_id}>
                                {d.full_name || d.driver_id.slice(0, 8)}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleAssignDriver(order.id)}
                            className="secondary !py-2 text-sm"
                          >
                            {order.driver_id ? "Reasignar" : "Asignar"}
                          </button>
                        </div>
                      )}

                      {order.status === "preparando" && (
                        <button
                          type="button"
                          disabled={isBusy || !order.driver_id}
                          onClick={() => handleAdvanceOrder(order.id, "en_camino", false)}
                          className="primary !my-0 !w-auto text-sm"
                          title={!order.driver_id ? "Asigna primero un domiciliario" : ""}
                        >
                          <Truck size={16} aria-hidden /> Despachar (En camino)
                        </button>
                      )}

                      {(order.status === "pendiente" || order.status === "preparando") && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            const motivo = window.prompt("Motivo de cancelación:");
                            if (motivo && motivo.trim()) {
                              handleAdvanceOrder(order.id, "cancelado", false, motivo.trim());
                            }
                          }}
                          className="secondary !border-red-700 !text-red-800 !py-2 text-sm ml-auto"
                        >
                          Cancelar pedido
                        </button>
                      )}

                      {order.status === "cancelado" &&
                        order.payment_status === "reembolso_pendiente" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleConfirmRefund(order.id)}
                            className="secondary !py-2 text-sm"
                          >
                            Confirmar reembolso realizado
                          </button>
                        )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        ) : tab === "identity" ? (
          currentStore && <StoreIdentityEditor key={currentStore.id} store={currentStore} />
        ) : (
          <div className="mt-6 space-y-3">
            <datalist id={categoryOptionsId}>
              {[...categoryOptions.values()].sort((a, b) => a.localeCompare(b, "es")).map((category) => (
                <option key={category} value={category} />
              ))}
            </datalist>
            <section className="market-card !border-emerald-200 p-4 sm:p-5" aria-labelledby="new-product-heading">
              <h2 id="new-product-heading" className="heading-icon !mt-0 text-emerald-950">
                <Plus aria-hidden /> Nuevo producto
              </h2>
              <p className="muted">Agregar a {currentStore?.name}</p>
              <form key={selectedStore} onSubmit={handleCatalogSubmit}>
                <fieldset disabled={catalogOperation !== null}>
                  <div className="grid gap-x-4 sm:grid-cols-2">
                    <label>Nombre<input name="name" required /></label>
                    <label>Categoría<input name="category" list={categoryOptionsId} /></label>
                    <label>
                      Precio (COP)
                      <input name="price_cop" type="number" min={1} max={2147483647} required />
                    </label>
                    <label>
                      Stock
                      <input name="stock_qty" type="number" min={0} max={2147483647} defaultValue={0} required />
                    </label>
                  </div>
                  <label>
                    Descripción
                    <textarea name="description" rows={2} className="rounded-xl border border-stone-400 p-3" />
                  </label>
                  <label>Foto (JPG, PNG o WebP)<input name="image" type="file" accept={catalogImageAccept} /></label>
                  <button className="primary !w-auto">
                    <Plus size={16} aria-hidden /> {catalogOperation?.kind === "create" ? "Guardando..." : "Crear producto"}
                  </button>
                </fieldset>
              </form>
            </section>
            {storeProducts.map((prod) => {
              const rowOperation = catalogOperation?.productId === prod.id ? catalogOperation.kind : null;
              return (
                <div
                  key={prod.id}
                  className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-stone-200 p-3"
                >
                  <div className="min-w-[12rem] flex-1">
                    <p className="font-bold !my-0">{prod.name}</p>
                  </div>

                  <label className="!my-0 w-36 text-xs">
                    Categoría
                    <input
                      name="category"
                      list={categoryOptionsId}
                      disabled={catalogOperation !== null}
                      value={categoryDrafts[prod.id] ?? prod.category ?? ""}
                      onChange={(event) => {
                        const value = event.currentTarget.value;
                        setCategoryDrafts((prev) => ({ ...prev, [prod.id]: value }));
                      }}
                      className="!p-2 text-sm"
                    />
                  </label>

                  <label className="!my-0 w-28 text-xs">
                    Precio (COP)
                    <input
                      type="number"
                      min={1}
                      disabled={catalogOperation !== null}
                      value={prod.price_cop}
                      onChange={(e) =>
                        setProductsState((prev) =>
                          prev.map((item) =>
                            item.id === prod.id
                              ? { ...item, price_cop: Number(e.target.value) }
                              : item
                          )
                        )
                      }
                      className="!p-2 text-sm"
                    />
                  </label>

                  <label className="!my-0 w-24 text-xs">
                    Stock
                    <input
                      type="number"
                      min={0}
                      disabled={catalogOperation !== null}
                      value={prod.stock_qty}
                      onChange={(e) =>
                        setProductsState((prev) =>
                          prev.map((item) =>
                            item.id === prod.id
                              ? { ...item, stock_qty: Number(e.target.value) }
                              : item
                          )
                        )
                      }
                      className="!p-2 text-sm"
                    />
                  </label>

                  <label className="!my-0 !flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      disabled={catalogOperation !== null}
                      checked={prod.is_active}
                      onChange={(e) =>
                        setProductsState((prev) =>
                          prev.map((item) =>
                            item.id === prod.id ? { ...item, is_active: e.target.checked } : item
                          )
                        )
                      }
                      className="!w-4 !h-4"
                    />
                    Activo
                  </label>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={catalogOperation !== null}
                      onClick={() => handleSaveProduct(prod)}
                      className="secondary !py-2 text-sm"
                    >
                      {rowOperation === "save" ? "Guardando..." : "Guardar"}
                    </button>
                    <button
                      type="button"
                      disabled={catalogOperation !== null}
                      onClick={() => handleDeleteProduct(prod)}
                      aria-label={`Eliminar ${prod.name}`}
                      className="secondary !border-red-200 !py-2 !text-red-800 text-sm enabled:hover:!bg-red-50"
                    >
                      <Trash2 size={16} aria-hidden />
                      {rowOperation === "delete" ? "Eliminando..." : "Eliminar"}
                    </button>
                  </div>
                  <form className="w-full border-t border-stone-200" onSubmit={(event) => handleCatalogSubmit(event, prod)}>
                    <fieldset disabled={catalogOperation !== null}>
                      <label>
                        {prod.image_path ? "Cambiar foto" : "Subir foto"} (JPG, PNG o WebP)
                        <input name="image" type="file" accept={catalogImageAccept} required />
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        <button className="secondary !py-2 text-sm">
                          {rowOperation === "photo" ? "Subiendo..." : "Guardar foto"}
                        </button>
                        {prod.image_path && (
                          <a className="text-link text-sm" target="_blank" rel="noreferrer"
                            href={db.storage.from("product-images").getPublicUrl(prod.image_path).data.publicUrl}>
                            Ver foto actual
                          </a>
                        )}
                      </div>
                    </fieldset>
                  </form>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
