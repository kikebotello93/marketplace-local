"use client";

import { Clock3, Store } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function StoreOpenToggle({ store }: { store: { id: string; is_open: boolean | null } }) {
  const router = useRouter();
  const [override, setOverride] = useState<{ previous: boolean | null; open: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const open = override?.previous === store.is_open ? override.open : store.is_open !== false;

  async function toggle() {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const { data, error } = await createClient().from("stores")
        .update({ is_open: !open })
        .eq("id", store.id)
        .select("is_open")
        .maybeSingle();
      if (error || !data) throw new Error(error?.message ?? "No tienes permiso para cambiar el estado del local.");
      setOverride({ previous: store.is_open, open: data.is_open !== false });
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "No se pudo cambiar el estado del local.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="market-card mt-4 flex flex-wrap items-center justify-between gap-3 p-4">
      <div>
        <p className="flex items-center gap-2 font-semibold"><Store size={17} aria-hidden /> Estado del local</p>
        <span role="status" className={`status-badge ${open ? "status-green" : "status-amber"}`}>
          {open ? "Abierta" : <><Clock3 size={14} aria-hidden /> Cerrada (fuera de horario)</>}
        </span>
      </div>
      <button type="button" role="switch" aria-label="Abrir local" aria-checked={open}
        disabled={saving} onClick={toggle} className="secondary min-h-11 !py-2 text-sm">
        <span aria-hidden className={`inline-flex h-5 w-9 items-center rounded-full p-0.5 ${open ? "justify-end bg-emerald-700" : "bg-stone-400"}`}>
          <span className="size-4 rounded-full bg-white shadow-sm" />
        </span>
        {saving ? "Guardando…" : open ? "Cerrar local" : "Abrir local"}
      </button>
      {error && <p role="alert" className="w-full text-sm">{error}</p>}
    </div>
  );
}
