"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { pesos } from "@/lib/catalog";

type StoreInfo = { id: string; name: string; slug: string; is_active: boolean };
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
  category: string;
  price_cop: number;
  stock_qty: number;
  is_active: boolean;
};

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
  const [tab, setTab] = useState<"orders" | "products">("orders");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [selectedDrivers, setSelectedDrivers] = useState<Record<string, string>>({});
  const [productsState, setProductsState] = useState<ProductRow[]>(initialProducts);

  const storeOrders = initialOrders.filter((o) => o.store_id === selectedStore);
  const storeProducts = productsState.filter((p) => p.store_id === selectedStore);
  const availableDrivers = driversByStore[selectedStore] ?? [];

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
    setBusyId(product.id);
    setFeedback(null);
    const { error } = await db
      .from("products")
      .update({
        price_cop: Number(product.price_cop),
        stock_qty: Number(product.stock_qty),
        is_active: product.is_active,
      })
      .eq("id", product.id);
    setBusyId(null);

    if (error) {
      setFeedback({ type: "err", text: error.message });
      return;
    }
    setFeedback({ type: "ok", text: `Producto "${product.name}" actualizado.` });
    router.refresh();
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-6">
      <div className="panel !max-w-none">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-4">
          <div>
            <p className="muted uppercase tracking-wide text-xs">Panel Operativo de Tienda</p>
            <h1 className="!my-1">{stores.find((s) => s.id === selectedStore)?.name}</h1>
          </div>

          {stores.length > 1 && (
            <select
              aria-label="Seleccionar tienda"
              value={selectedStore}
              onChange={(e) => setSelectedStore(e.target.value)}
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

        <div className="mt-4 flex gap-3">
          <button
            type="button"
            onClick={() => setTab("orders")}
            className={tab === "orders" ? "primary !my-0 !w-auto" : "secondary"}
          >
            Pedidos ({storeOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("products")}
            className={tab === "products" ? "primary !my-0 !w-auto" : "secondary"}
          >
            Catálogo y Stock ({storeProducts.length})
          </button>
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
                    className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-stone-200 pb-3">
                      <div>
                        <span className="font-bold text-lg">Pedido #{order.order_number}</span>
                        <span className="ml-2 rounded-full bg-emerald-900 px-2.5 py-0.5 text-xs font-semibold text-white uppercase">
                          {order.status.replace("_", " ")}
                        </span>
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
                          Pago: <strong>{order.payment_status.replace("_", " ")}</strong>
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
                              Aceptar y preparar (Contraentrega)
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAdvanceOrder(order.id, "preparando", true)}
                              className="primary !my-0 !w-auto text-sm"
                            >
                              Confirmar abono y preparar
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
                          Despachar (En camino)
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
        ) : (
          <div className="mt-6 space-y-3">
            {storeProducts.map((prod) => {
              const isBusy = busyId === prod.id;
              return (
                <div
                  key={prod.id}
                  className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-stone-200 p-3"
                >
                  <div className="min-w-[12rem] flex-1">
                    <span className="muted text-xs">{prod.category}</span>
                    <p className="font-bold !my-0">{prod.name}</p>
                  </div>

                  <label className="!my-0 w-28 text-xs">
                    Precio (COP)
                    <input
                      type="number"
                      min={1}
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

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleSaveProduct(prod)}
                    className="secondary !py-2 text-sm"
                  >
                    {isBusy ? "Guardando..." : "Guardar"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}