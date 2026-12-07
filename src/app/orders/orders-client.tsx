"use client";

import { MessageCircle, Send } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useLiveOrders } from "@/lib/supabase/use-live-orders";
import { pesos } from "@/lib/catalog";

type OrderItem = { id: string; product_name: string; quantity: number; unit_price_cop: number };
type OrderRow = {
  id: string;
  order_number: number;
  store_name: string;
  store_whatsapp: string;
  status: string;
  payment_method: string;
  payment_status: string;
  subtotal_cop: number;
  delivery_fee_cop: number;
  total_cop: number;
  expected_by: string;
  created_at: string;
  delivered_at: string | null;
  order_items: OrderItem[];
};
type TicketRow = {
  id: string;
  order_id: string;
  reason: string;
  description: string;
  evidence_path: string | null;
  status: string;
  admin_response: string | null;
  created_at: string;
  resolved_at: string | null;
};

const REASON_LABELS: Record<string, string> = {
  producto_faltante: "Producto faltante",
  mal_estado: "Producto en mal estado",
  demora: "Demora excesiva en la entrega",
  problema_pago: "Problema con el pago o cobro",
};

export default function OrdersClient({
  initialOrders,
  initialTickets,
  nowIso,
}: {
  initialOrders: OrderRow[];
  initialTickets: TicketRow[];
  nowIso: string;
}) {
  const db = createClient();
  const router = useRouter();
  useLiveOrders("orders", true);
  const [openFormOrderId, setOpenFormOrderId] = useState<string | null>(null);
  const [reason, setReason] = useState<string>("producto_faltante");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [replyTextByTicket, setReplyTextByTicket] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  function canClaim(order: OrderRow) {
    if (order.status === "entregado") return true;
    if (["pendiente", "preparando", "en_camino"].includes(order.status)) {
      return new Date(order.expected_by).getTime() < new Date(nowIso).getTime();
    }
    return false;
  }

  async function handleSubmitClaim(e: React.FormEvent, orderId: string) {
    e.preventDefault();
    if (!description.trim()) {
      setFeedback({ type: "err", text: "Describe brevemente qué ocurrió con tu pedido." });
      return;
    }

    let ext: "jpg" | "png" | "webp" | null = null;
    if (file) {
      const rawExt = file.name.split(".").pop()?.toLowerCase();
      if (rawExt === "jpeg" || rawExt === "jpg") ext = "jpg";
      else if (rawExt === "png") ext = "png";
      else if (rawExt === "webp") ext = "webp";
      else {
        setFeedback({ type: "err", text: "Formato de imagen inválido. Usa JPG, PNG o WEBP." });
        return;
      }
    }

    setBusy(true);
    setFeedback(null);

    const { data: ticketId, error } = await db.rpc("open_ticket", {
      p_order: orderId,
      p_reason: reason,
      p_description: description.trim(),
      p_extension: ext,
    });

    if (error || !ticketId) {
      setBusy(false);
      setFeedback({ type: "err", text: error?.message ?? "No se pudo crear el reclamo." });
      return;
    }

    if (file && ext) {
      const path = `${ticketId}/evidencia.${ext}`;
      const { error: uploadError } = await db.storage
        .from("claim-evidence")
        .upload(path, file, { upsert: true });

      if (uploadError) {
        setBusy(false);
        setFeedback({
          type: "err",
          text: `Reclamo creado, pero falló la subida de foto: ${uploadError.message}`,
        });
        router.refresh();
        return;
      }
    }

    setBusy(false);
    setOpenFormOrderId(null);
    setDescription("");
    setFile(null);
    setFeedback({ type: "ok", text: "Reclamo enviado correctamente. La tienda o administración lo revisará." });
    router.refresh();
  }

  async function handleCustomerReply(ticketId: string) {
    const msg = (replyTextByTicket[ticketId] ?? "").trim();
    if (!msg) return;

    setBusy(true);
    setFeedback(null);
    const { error } = await db.rpc("reply_ticket_customer", {
      p_ticket: ticketId,
      p_message: msg,
    });
    setBusy(false);

    if (error) {
      setFeedback({ type: "err", text: error.message });
      return;
    }

    setReplyTextByTicket((prev) => ({ ...prev, [ticketId]: "" }));
    setFeedback({ type: "ok", text: "Mensaje enviado a soporte." });
    router.refresh();
  }

  if (!initialOrders.length) {
    return <p className="muted mt-4">Aún no has realizado pedidos en Mercado Local.</p>;
  }

  return (
    <div className="mt-6 space-y-5">
      {feedback && (
        <p
          role="status"
          className={`rounded-xl p-3 text-sm font-medium ${
            feedback.type === "ok"
              ? "bg-emerald-50 text-emerald-900 border border-emerald-200"
              : "bg-red-50 text-red-900 border border-red-200"
          }`}
        >
          {feedback.text}
        </p>
      )}

      {initialOrders.map((order) => {
        const orderTickets = initialTickets.filter((t) => t.order_id === order.id);
        const eligible = canClaim(order);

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
                  Tienda: <strong>{order.store_name}</strong> · Pago:{" "}
                  <StatusBadge status={order.payment_status} />
                </p>
              </div>
              <div className="text-right">
                <p className="font-bold text-base">{pesos(order.total_cop)}</p>
                <a
                  href={`https://wa.me/${order.store_whatsapp}?text=${encodeURIComponent(
                    `Hola ${order.store_name}, consulto por mi Pedido #${order.order_number}`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-link !p-0 text-xs"
                >
                  <MessageCircle size={15} aria-hidden className="mr-1 inline" /> Escribir a la tienda por WhatsApp
                </a>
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

            {orderTickets.length > 0 && (
              <div className="mt-3 space-y-2 border-t border-stone-200 pt-3">
                <p className="text-xs font-bold uppercase text-stone-600">Reclamos registrados</p>
                {orderTickets.map((t) => (
                  <div key={t.id} className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <strong>{REASON_LABELS[t.reason] ?? t.reason}</strong>
                      <StatusBadge status={t.status} />
                    </div>
                    <p className="mt-1 text-stone-700">{t.description}</p>

                    {t.admin_response && (
                      <div className="mt-2 rounded-lg bg-white p-2.5 border border-amber-200 whitespace-pre-line">
                        <p className="text-xs font-bold text-emerald-900">Conversación:</p>
                        <p className="text-sm mt-1">{t.admin_response}</p>
                      </div>
                    )}

                    {t.status !== "resuelto" && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <input
                          type="text"
                          placeholder="Responder a soporte..."
                          value={replyTextByTicket[t.id] ?? ""}
                          onChange={(e) =>
                            setReplyTextByTicket((prev) => ({
                              ...prev,
                              [t.id]: e.target.value,
                            }))
                          }
                          className="flex-1 rounded-xl border border-stone-400 bg-white px-3 py-1.5 text-sm"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleCustomerReply(t.id)}
                          className="secondary !py-1.5 text-sm"
                        >
                          Enviar
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="mt-3 pt-2 border-t border-stone-200">
              {openFormOrderId === order.id ? (
                <form onSubmit={(e) => handleSubmitClaim(e, order.id)} className="space-y-3 mt-2">
                  <label className="!my-0 text-sm">
                    Motivo del reclamo
                    <select value={reason} onChange={(e) => setReason(e.target.value)}>
                      <option value="producto_faltante">Producto faltante</option>
                      <option value="mal_estado">Producto en mal estado</option>
                      <option value="demora">Demora excesiva en la entrega</option>
                      <option value="problema_pago">Problema con el pago o cobro</option>
                    </select>
                  </label>

                  <label className="!my-0 text-sm">
                    Descripción del problema
                    <textarea
                      rows={3}
                      required
                      maxLength={4000}
                      placeholder="Cuéntanos qué pasó con tu pedido..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full rounded-xl border border-stone-400 bg-white p-2.5 font-normal"
                    />
                  </label>

                  <label className="!my-0 text-sm">
                    Foto de evidencia (opcional · JPG, PNG o WEBP)
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    />
                  </label>

                  <div className="flex gap-2">
                    <button type="submit" disabled={busy} className="primary !my-0 !w-auto text-sm">
                      <Send size={16} aria-hidden />
                      {busy ? "Enviando..." : "Enviar reclamo"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setOpenFormOrderId(null);
                        setFile(null);
                      }}
                      className="secondary text-sm"
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              ) : eligible ? (
                <button
                  type="button"
                  onClick={() => {
                    setOpenFormOrderId(order.id);
                    setFeedback(null);
                  }}
                  className="secondary !py-1.5 text-sm"
                >
                  Reportar un problema / Reclamo
                </button>
              ) : (
                <p className="muted text-xs">
                  Podrás abrir un reclamo cuando el pedido sea entregado o si supera la hora estimada de entrega.
                </p>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
