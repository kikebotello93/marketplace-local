"use client";

import { CircleCheck, MessageSquare, Plus, ShieldCheck, Store, Users } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { StoreIdentityEditor, type StoreIdentity } from "@/components/store-identity-editor";
import { StoreOpenToggle } from "@/components/store-open-toggle";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useLiveOrders } from "@/lib/supabase/use-live-orders";
import { pesos } from "@/lib/catalog";

type StoreRow = StoreIdentity & {
  slug: string;
  name: string;
  description: string;
  pickup_address: string | null;
  whatsapp_phone: string | null;
  delivery_fee_cop: number;
  estimated_delivery_minutes: number;
  is_active: boolean;
  is_open: boolean | null;
};
type UserRow = {
  id: string;
  full_name: string;
  whatsapp_phone: string | null;
  role: string;
  created_at: string;
};
type MembershipRow = { store_id: string; user_id: string };
const initialPaymentMethods = [
  { method: "cash", label: "Efectivo", enabled: true },
  { method: "nequi", label: "Nequi", enabled: false },
] as const;
type TicketRow = {
  id: string;
  order_id: string;
  reason: string;
  description: string;
  evidence_path: string | null;
  evidenceUrl?: string | null;
  status: string;
  admin_response: string | null;
  created_at: string;
  orders:
    | { order_number: number; store_name: string; customer_name: string }
    | { order_number: number; store_name: string; customer_name: string }[]
    | null;
};

export default function AdminClient({
  currentUserId,
  initialStores,
  initialUsers,
  initialMemberships,
  initialTickets,
}: {
  currentUserId: string;
  initialStores: StoreRow[];
  initialUsers: UserRow[];
  initialMemberships: MembershipRow[];
  initialTickets: TicketRow[];
}) {
  const db = createClient();
  const router = useRouter();
  useLiveOrders("admin", true);
  const [tab, setTab] = useState<"tickets" | "users" | "stores">("tickets");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [storeSelectByUser, setStoreSelectByUser] = useState<Record<string, string>>({});
  const [editingStoreId, setEditingStoreId] = useState<string | null>(null);
  const [savingStore, setSavingStore] = useState(false);
  const [unconfiguredStore, setUnconfiguredStore] = useState<{ id: string; name: string } | null>(null);

  async function handleSaveStore(event: FormEvent<HTMLFormElement>, store?: StoreRow) {
    event.preventDefault();
    if (savingStore) return;

    const form = event.currentTarget;
    const fields = new FormData(form);
    const value = (key: string) => String(fields.get(key) ?? "").trim();
    const details = {
      name: value("name"),
      pickup_address: value("pickup_address"),
      whatsapp_phone: value("whatsapp_phone"),
      delivery_fee_cop: Number(value("delivery_fee_cop")),
    };
    const methods = initialPaymentMethods.map(({ method }) => ({
      method,
      is_active: fields.has(`${method}_active`),
      recipient_name: value(`${method}_recipient`),
      account_or_key: value(`${method}_account`),
      instructions: value(`${method}_instructions`),
    }));

    setFeedback(null);
    if ((store || !unconfiguredStore) && (!details.name || !details.pickup_address)) {
      setFeedback({ type: "err", text: "Escribe el nombre y la dirección de recogida." });
      return;
    }
    if (!store && methods.some((method) =>
      method.method === "nequi" && method.is_active && (!method.recipient_name || !method.account_or_key)
    )) {
      setFeedback({ type: "err", text: "Para activar Nequi, ingresa el titular y el número de cuenta." });
      return;
    }

    setSavingStore(true);
    try {
      if (store) {
        const { data, error } = await db.from("stores")
          .update(details).eq("id", store.id).select("id").single();
        if (error || !data) throw new Error(error?.message ?? "No se pudo actualizar la tienda.");
        setEditingStoreId(null);
        setFeedback({ type: "ok", text: "Datos de la tienda actualizados." });
      } else {
        let created = unconfiguredStore;
        if (!created) {
          const { data, error } = await db.from("stores").insert({
            ...details,
            slug: value("slug"),
            description: value("description"),
            estimated_delivery_minutes: Number(value("estimated_delivery_minutes")),
          }).select("id, name").single();
          if (error || !data) throw new Error(error?.message ?? "No se pudo crear la tienda.");
          created = data;
          setUnconfiguredStore(created);
        }

        const { error } = await db.from("store_payment_methods").insert(
          methods.map((method) => ({ ...method, store_id: created.id })),
        );
        if (error) {
          router.refresh();
          throw new Error(`Se creó «${created.name}». Reintenta guardar sus métodos de pago. ${error.message}`);
        }
        setUnconfiguredStore(null);
        form.reset();
        setFeedback({ type: "ok", text: "Tienda creada con sus métodos de pago." });
      }
      router.refresh();
    } catch (error) {
      setFeedback({ type: "err", text: error instanceof Error ? error.message : "No se pudo guardar la tienda." });
    } finally {
      setSavingStore(false);
    }
  }

  function storeFields(store?: StoreRow) {
    return (
      <div className="grid gap-x-4 sm:grid-cols-2">
        <label>Nombre<input name="name" defaultValue={store?.name} required /></label>
        <label>
          WhatsApp con indicativo
          <input name="whatsapp_phone" type="tel" inputMode="numeric" pattern="[0-9]{1,15}"
            defaultValue={store?.whatsapp_phone ?? ""} required />
        </label>
        <label>
          Dirección de recogida
          <input name="pickup_address" defaultValue={store?.pickup_address ?? ""} required />
        </label>
        <label>
          Tarifa de envío (COP)
          <input name="delivery_fee_cop" type="number" min={0} max={2147483647}
            defaultValue={store?.delivery_fee_cop ?? 0} required />
        </label>
      </div>
    );
  }

  async function handleTakeInReview(ticketId: string) {
    setBusyId(ticketId);
    setFeedback(null);
    const { error } = await db.rpc("review_ticket", {
      p_ticket: ticketId,
      p_next: "en_revision",
      p_response: null,
    });
    setBusyId(null);

    if (error) {
      setFeedback({ type: "err", text: error.message });
      return;
    }
    setFeedback({ type: "ok", text: "Reclamo en revisión." });
    router.refresh();
  }

  async function handleSendReply(ticket: TicketRow) {
    const text = (responses[ticket.id] ?? "").trim();
    if (!text) {
      setFeedback({ type: "err", text: "Escribe un mensaje antes de enviar respuesta." });
      return;
    }

    setBusyId(ticket.id);
    setFeedback(null);

    if (ticket.status === "abierto") {
      const { error: step1Error } = await db.rpc("review_ticket", {
        p_ticket: ticket.id,
        p_next: "en_revision",
        p_response: null,
      });
      if (step1Error) {
        setBusyId(null);
        setFeedback({ type: "err", text: step1Error.message });
        return;
      }
    }

    const { error } = await db.rpc("review_ticket", {
      p_ticket: ticket.id,
      p_next: "en_revision",
      p_response: text,
    });
    setBusyId(null);

    if (error) {
      setFeedback({ type: "err", text: error.message });
      return;
    }

    setResponses((prev) => ({ ...prev, [ticket.id]: "" }));
    setFeedback({ type: "ok", text: "Respuesta enviada al cliente (el reclamo sigue abierto para chatear)." });
    router.refresh();
  }

  async function handleResolveTicket(ticket: TicketRow) {
    const text = (responses[ticket.id] ?? "").trim();
    if (!text && !ticket.admin_response) {
      setFeedback({
        type: "err",
        text: "Envía al menos una respuesta o escribe un mensaje final antes de resolver.",
      });
      return;
    }

    setBusyId(ticket.id);
    setFeedback(null);

    if (ticket.status === "abierto") {
      const { error: step1Error } = await db.rpc("review_ticket", {
        p_ticket: ticket.id,
        p_next: "en_revision",
        p_response: null,
      });
      if (step1Error) {
        setBusyId(null);
        setFeedback({ type: "err", text: step1Error.message });
        return;
      }
    }

    const { error } = await db.rpc("review_ticket", {
      p_ticket: ticket.id,
      p_next: "resuelto",
      p_response: text || null,
    });
    setBusyId(null);

    if (error) {
      setFeedback({ type: "err", text: error.message });
      return;
    }

    setResponses((prev) => ({ ...prev, [ticket.id]: "" }));
    setFeedback({ type: "ok", text: "Reclamo marcado como resuelto." });
    router.refresh();
  }

  async function handleRoleChange(userId: string, newRole: string) {
    setBusyId(userId);
    setFeedback(null);
    const { error } = await db.rpc("set_user_role", {
      p_user: userId,
      p_role: newRole,
    });
    setBusyId(null);

    if (error) {
      setFeedback({ type: "err", text: error.message });
      return;
    }
    setFeedback({ type: "ok", text: `Rol actualizado a "${newRole}".` });
    router.refresh();
  }

  async function handleAssignStoreAdmin(userId: string) {
    const storeId = storeSelectByUser[userId];
    if (!storeId) {
      setFeedback({ type: "err", text: "Selecciona primero una tienda para vincular." });
      return;
    }
    setBusyId(userId);
    setFeedback(null);
    const { error } = await db
      .from("store_admins")
      .insert({ store_id: storeId, user_id: userId });
    setBusyId(null);

    if (error) {
      setFeedback({ type: "err", text: error.message });
      return;
    }
    setFeedback({ type: "ok", text: "Administrador vinculado a la tienda." });
    router.refresh();
  }

  async function handleToggleStore(store: StoreRow) {
    setBusyId(store.id);
    setFeedback(null);
    const { error } = await db
      .from("stores")
      .update({ is_active: !store.is_active })
      .eq("id", store.id);
    setBusyId(null);

    if (error) {
      setFeedback({ type: "err", text: error.message });
      return;
    }
    setFeedback({
      type: "ok",
      text: `Tienda "${store.name}" ${!store.is_active ? "activada" : "desactivada"}.`,
    });
    router.refresh();
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-6">
      <div className="panel !max-w-none">
        <div className="border-b border-stone-200 pb-4">
          <p className="muted uppercase tracking-wide text-xs">Consola Central</p>
          <h1 className="heading-icon !my-1"><ShieldCheck aria-hidden /> Super Administración</h1>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setTab("tickets")}
            className={tab === "tickets" ? "primary !my-0 !w-auto" : "secondary"}
          >
            <MessageSquare size={17} aria-hidden /> Reclamos ({initialTickets.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("users")}
            className={tab === "users" ? "primary !my-0 !w-auto" : "secondary"}
          >
            <Users size={17} aria-hidden /> Usuarios y Roles ({initialUsers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("stores")}
            className={tab === "stores" ? "primary !my-0 !w-auto" : "secondary"}
          >
            <Store size={17} aria-hidden /> Tiendas ({initialStores.length})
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

        {tab === "tickets" && (
          <div className="mt-6 space-y-4">
            {!initialTickets.length ? (
              <p className="muted">No hay reclamos registrados en la plataforma.</p>
            ) : (
              initialTickets.map((t) => {
                const orderInfo = Array.isArray(t.orders) ? t.orders[0] : t.orders;
                const isBusy = busyId === t.id;

                return (
                  <article
                    key={t.id}
                    className="market-card p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-2">
                      <div>
                        <span className="font-bold">
                          Pedido #{orderInfo?.order_number ?? "?"} · {orderInfo?.store_name}
                        </span>
                        <p className="muted text-xs">
                          Cliente: {orderInfo?.customer_name} · Motivo: <strong>{t.reason}</strong>
                        </p>
                      </div>
                      <StatusBadge status={t.status} />
                    </div>

                    <p className="mt-3 text-sm">{t.description}</p>

                    {t.evidenceUrl && (
                      <div className="mt-3">
                        <p className="muted text-xs mb-1">Evidencia adjunta:</p>
                        <a href={t.evidenceUrl} target="_blank" rel="noreferrer">
                          <img
                            src={t.evidenceUrl}
                            alt="Evidencia del reclamo"
                            className="max-h-56 rounded-xl border border-stone-300 object-contain bg-white"
                          />
                        </a>
                      </div>
                    )}

                    {t.admin_response && (
                      <div className="pay-info mt-3 text-sm whitespace-pre-line">
                        <strong>Conversación del caso:</strong>
                        <p className="mt-1">{t.admin_response}</p>
                      </div>
                    )}

                    {t.status !== "resuelto" && (
                      <div className="mt-4 pt-3 border-t border-stone-200 space-y-3">
                        {t.status === "abierto" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleTakeInReview(t.id)}
                            className="secondary text-sm"
                          >
                            Tomar en revisión
                          </button>
                        )}

                        <div className="space-y-2">
                          <textarea
                            rows={2}
                            placeholder="Escribe un mensaje para el cliente..."
                            value={responses[t.id] ?? ""}
                            onChange={(e) =>
                              setResponses((prev) => ({ ...prev, [t.id]: e.target.value }))
                            }
                            className="w-full rounded-xl border border-stone-400 bg-white p-2.5 text-sm"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSendReply(t)}
                              className="secondary text-sm"
                            >
                              {isBusy ? "Enviando..." : "Responder (seguir conversando)"}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleResolveTicket(t)}
                              className="primary !my-0 !w-auto text-sm"
                            >
                              <CircleCheck size={16} aria-hidden /> Marcar como resuelto
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        )}

        {tab === "users" && (
          <div className="mt-6 space-y-3">
            {initialUsers.map((u) => {
              const isSelf = u.id === currentUserId;
              const isBusy = busyId === u.id;
              const userStores = initialMemberships
                .filter((m) => m.user_id === u.id)
                .map((m) => initialStores.find((s) => s.id === m.store_id)?.name)
                .filter(Boolean);

              return (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 p-3"
                >
                  <div>
                    <p className="font-bold !my-0">
                      {u.full_name || "Sin nombre"}{" "}
                      {isSelf && <span className="muted text-xs">(Tú)</span>}
                    </p>
                    <p className="muted text-xs">
                      ID: {u.id.slice(0, 8)}… · Tel: {u.whatsapp_phone ?? "N/A"}
                    </p>
                    {userStores.length > 0 && (
                      <p className="text-xs text-emerald-900 mt-1">
                        Tiendas asignadas: <strong>{userStores.join(", ")}</strong>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Rol de usuario"
                      disabled={isSelf || isBusy}
                      value={u.role}
                      onChange={(e) => handleRoleChange(u.id, e.target.value)}
                      className="!w-auto !py-2 text-sm"
                    >
                      <option value="customer">customer</option>
                      <option value="store_admin">store_admin</option>
                      <option value="driver">driver</option>
                      <option value="super_admin">super_admin</option>
                    </select>

                    {u.role === "store_admin" && (
                      <>
                        <select
                          aria-label="Asignar tienda"
                          value={storeSelectByUser[u.id] ?? ""}
                          onChange={(e) =>
                            setStoreSelectByUser((prev) => ({
                              ...prev,
                              [u.id]: e.target.value,
                            }))
                          }
                          className="!w-auto !py-2 text-sm"
                        >
                          <option value="">+ Vincular tienda</option>
                          {initialStores.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleAssignStoreAdmin(u.id)}
                          className="secondary !py-2 text-sm"
                        >
                          Asignar
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div hidden={tab !== "stores"} className="mt-6 space-y-3">
          <form onSubmit={handleSaveStore} className="rounded-xl border border-stone-200 p-4">
            <h2>Nueva tienda</h2>
            <fieldset disabled={savingStore || !!unconfiguredStore}>
              {storeFields()}
              <div className="grid gap-x-4 sm:grid-cols-2">
                <label>
                  Identificador (slug)
                  <input name="slug" pattern={"[a-z0-9]+(?:-[a-z0-9]+)*"} placeholder="mi-tienda" required />
                </label>
                <label>
                  Tiempo estimado de entrega (min)
                  <input name="estimated_delivery_minutes" type="number" min={1} max={2147483647} required />
                </label>
              </div>
              <label>
                Descripción
                <textarea name="description" rows={2} className="rounded-xl border border-stone-400 p-3" required />
              </label>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              {initialPaymentMethods.map(({ method, label, enabled }) => (
                <fieldset key={method} disabled={savingStore} className="rounded-xl border border-stone-200 px-3">
                  <legend className="font-semibold">{label}</legend>
                  <label className="!flex items-center gap-2">
                    <input type="checkbox" name={`${method}_active`} defaultChecked={enabled} className="!size-4" />
                    Habilitar {label.toLowerCase()}
                  </label>
                  {method === "nequi" && (
                    <>
                      <label>Titular<input name="nequi_recipient" /></label>
                      <label>Número de cuenta<input name="nequi_account" type="tel" /></label>
                    </>
                  )}
                  <label>Instrucciones<input name={`${method}_instructions`} /></label>
                </fieldset>
              ))}
            </div>
            <button className="primary !w-auto" disabled={savingStore}>
              <Plus size={17} aria-hidden />
              {savingStore ? "Guardando..." : unconfiguredStore ? "Guardar métodos de pago" : "Crear tienda"}
            </button>
          </form>
          {initialStores.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 p-3"
            >
              <div>
                <p className="font-bold !my-0">{s.name}</p>
                <p className="muted text-xs">
                  {s.description} · Envío {pesos(s.delivery_fee_cop)} ·{" "}
                  {s.estimated_delivery_minutes} min
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={savingStore}
                  className="secondary text-sm"
                  onClick={() => setEditingStoreId(editingStoreId === s.id ? null : s.id)}
                >
                  {editingStoreId === s.id ? "Cancelar edición" : "Editar tienda"}
                </button>
                <button
                  type="button"
                  disabled={busyId === s.id}
                  onClick={() => handleToggleStore(s)}
                  className={s.is_active ? "secondary text-sm" : "primary !my-0 !w-auto text-sm"}
                >
                  {s.is_active ? "Activa (Desactivar)" : "Inactiva (Activar)"}
                </button>
              </div>
              {editingStoreId === s.id && (
                <div className="w-full border-t border-stone-200">
                  <form onSubmit={(event) => handleSaveStore(event, s)}>
                    <fieldset disabled={savingStore}>
                      {storeFields(s)}
                      <button className="primary !w-auto">Guardar cambios</button>
                    </fieldset>
                  </form>
                  <StoreOpenToggle store={s} />
                  <StoreIdentityEditor store={s} />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
