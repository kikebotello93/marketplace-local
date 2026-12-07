"use client";

import { CircleCheck, Circle, Truck } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useLiveOrders } from "@/lib/supabase/use-live-orders";
import { pesos } from "@/lib/catalog";

type DeliveryRow = {
  order_id: string;
  order_number: number;
  status: string;
  store_name: string;
  pickup_address: string;
  customer_name: string;
  customer_phone: string;
  delivery_address: { city?: string; neighborhood?: string; address_line?: string; reference?: string };
  cash_due_cop: number;
};

export default function DriverClient({
  driverName,
  driverRecord,
  initialDeliveries,
}: {
  driverName: string;
  driverRecord: { user_id: string; is_active: boolean; is_available: boolean } | null;
  initialDeliveries: DeliveryRow[];
}) {
  const db = createClient();
  const router = useRouter();
  useLiveOrders("driver");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [cashConfirmed, setCashConfirmed] = useState<Record<string, boolean>>({});

  async function toggleAvailability() {
    if (!driverRecord) return;
    setBusyId("availability");
    setFeedback(null);
    const { error } = await db.rpc("set_driver_availability", {
      p_available: !driverRecord.is_available,
    });
    setBusyId(null);

    if (error) {
      setFeedback({ type: "err", text: error.message });
      return;
    }
    setFeedback({
      type: "ok",
      text: !driverRecord.is_available
        ? "Ahora estás disponible para recibir domicilios."
        : "Te marcaste como no disponible.",
    });
    router.refresh();
  }

  async function handleDeliver(item: DeliveryRow) {
    const needsCash = Number(item.cash_due_cop) > 0;
    const confirmed = Boolean(cashConfirmed[item.order_id]);

    if (needsCash && !confirmed) {
      setFeedback({
        type: "err",
        text: "Marca la casilla confirmando que recibiste el efectivo antes de entregar.",
      });
      return;
    }

    setBusyId(item.order_id);
    setFeedback(null);
    const { error } = await db.rpc("advance_order", {
      p_order: item.order_id,
      p_next: "entregado",
      p_payment_confirmed: needsCash ? confirmed : false,
      p_reason: null,
    });
    setBusyId(null);

    if (error) {
      setFeedback({ type: "err", text: error.message });
      return;
    }
    setFeedback({ type: "ok", text: `Pedido #${item.order_number} marcado como entregado.` });
    router.refresh();
  }

  return (
    <main className="panel">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
        <div>
          <p className="muted uppercase tracking-wide text-xs">Panel de Reparto</p>
          <h1 className="heading-icon !my-1"><Truck aria-hidden /> {driverName}</h1>
        </div>

        {driverRecord ? (
          <button
            type="button"
            disabled={busyId === "availability" || !driverRecord.is_active}
            onClick={toggleAvailability}
            className={driverRecord.is_available ? "primary !my-0 !w-auto text-sm" : "secondary text-sm"}
          >
            <Circle size={13} aria-hidden className={driverRecord.is_available ? "fill-emerald-300 text-emerald-300" : ""} />
            {driverRecord.is_available ? "Disponible" : "No disponible"}
          </button>
        ) : (
          <span className="muted text-xs">Sin registro en tabla drivers</span>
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

      <h2 className="mt-6">Mis entregas asignadas ({initialDeliveries.length})</h2>

      {!initialDeliveries.length ? (
        <p className="muted">
          No tienes pedidos asignados en este momento. Cuando una tienda te asigne un pedido, aparecerá aquí.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {initialDeliveries.map((item) => {
            const addr = item.delivery_address ?? {};
            const needsCash = Number(item.cash_due_cop) > 0;
            const isBusy = busyId === item.order_id;

            return (
              <article
                key={item.order_id}
                className="market-card p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-lg">Pedido #{item.order_number}</span>
                  <StatusBadge status={item.status} />
                </div>

                <div className="mt-3 space-y-1 text-sm">
                  <p>
                    <strong>1. Recoger en:</strong> {item.store_name} ({item.pickup_address})
                  </p>
                  <p>
                    <strong>2. Entregar a:</strong> {item.customer_name} ·{" "}
                    <a
                      href={`https://wa.me/${item.customer_phone}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-link !p-0"
                    >
                      WhatsApp +{item.customer_phone}
                    </a>
                  </p>
                  <p>
                    <strong>Dirección:</strong> {addr.address_line}
                    {addr.neighborhood ? `, ${addr.neighborhood}` : ""}
                    {addr.city ? ` (${addr.city})` : ""}
                    {addr.reference ? ` · Ref: ${addr.reference}` : ""}
                  </p>
                </div>

                {needsCash ? (
                  <div className="pay-info mt-3">
                    <p className="font-bold text-sm">
                      Cobrar en efectivo al cliente: {pesos(item.cash_due_cop)}
                    </p>
                    {item.status === "en_camino" && (
                      <label className="!my-2 !flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={Boolean(cashConfirmed[item.order_id])}
                          onChange={(e) =>
                            setCashConfirmed((prev) => ({
                              ...prev,
                              [item.order_id]: e.target.checked,
                            }))
                          }
                          className="!w-4 !h-4"
                        />
                        Confirmo que recibí el pago en efectivo
                      </label>
                    )}
                  </div>
                ) : (
                  <p className="muted mt-2 text-xs">Pedido ya pagado electrónicamente ($ 0 por cobrar).</p>
                )}

                <div className="mt-4">
                  {item.status === "en_camino" ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeliver(item)}
                      className="primary !my-0"
                    >
                      <CircleCheck size={17} aria-hidden />
                      {isBusy ? "Registrando..." : "Marcar como entregado"}
                    </button>
                  ) : (
                    <p className="muted text-xs">
                      Esperando a que la tienda marque el pedido como <strong>en camino</strong> para habilitar la entrega.
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
