"use client";

import { ImagePlus, Store } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { catalogImageAccept, catalogImageFormat } from "@/lib/catalog-image";
import { createClient } from "@/lib/supabase/client";

export type StoreIdentity = { id: string; logo_path: string | null; banner_path: string | null };

export function StoreIdentityEditor({ store }: { store: StoreIdentity }) {
  return (
    <section className="market-card mt-6 w-full p-4 sm:p-5">
      <h2 className="heading-icon !mt-0"><ImagePlus aria-hidden /> Identidad visual de la tienda (Logo y Banner)</h2>
      <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
        <IdentityUpload storeId={store.id} kind="logo" savedPath={store.logo_path} />
        <IdentityUpload storeId={store.id} kind="banner" savedPath={store.banner_path} />
      </div>
    </section>
  );
}

function IdentityUpload({ storeId, kind, savedPath }: {
  storeId: string;
  kind: "logo" | "banner";
  savedPath: string | null;
}) {
  const router = useRouter();
  const bucket = createClient().storage.from("product-images");
  const [savedOverride, setSavedOverride] = useState<{ previous: string | null; path: string } | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);
  const label = kind === "logo" ? "Logo" : "Banner";
  const path = savedOverride?.previous === savedPath ? savedOverride.path : savedPath;
  const imageUrl = preview ?? (path ? bucket.getPublicUrl(path).data.publicUrl : null);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const file = new FormData(form).get("image");
    if (!(file instanceof File) || !file.size) return;

    setBusy(true);
    setNotice(null);
    try {
      const { extension, contentType } = catalogImageFormat(file);
      const newPath = `${storeId}/${kind}-${Date.now()}.${extension}`;
      const { error: uploadError } = await bucket.upload(newPath, file, { contentType, upsert: false });
      if (uploadError) throw new Error(uploadError.message);

      const { data, error } = await createClient().from("stores")
        .update(kind === "logo" ? { logo_path: newPath } : { banner_path: newPath })
        .eq("id", storeId).select("id").maybeSingle();
      if (error || !data) {
        // Evita borrar una imagen si se perdió la respuesta de una actualización exitosa.
        if (!error || /^[0-9A-Z]{5}$/.test(error.code)) await bucket.remove([newPath]);
        throw new Error(error?.message ?? "No tienes permiso para actualizar esta tienda.");
      }

      setSavedOverride({ previous: savedPath, path: newPath });
      setPreview(null);
      form.reset();
      setNotice({ error: false, text: `${label} actualizado.` });
      router.refresh();
    } catch (error) {
      setNotice({ error: true, text: error instanceof Error ? error.message : `No se pudo guardar el ${kind}.` });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="min-w-0">
      <label>{label} (JPG, PNG o WebP)
        <input name="image" type="file" accept={catalogImageAccept} required disabled={busy}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            setNotice(null);
            try {
              if (file) {
                if (!file.size) throw new Error("El archivo de imagen está vacío.");
                catalogImageFormat(file);
              }
              setPreview(file ? URL.createObjectURL(file) : null);
            } catch (error) {
              event.currentTarget.value = "";
              setPreview(null);
              setNotice({ error: true, text: error instanceof Error ? error.message : "Archivo inválido." });
            }
          }}
        />
      </label>
      <div className={`relative grid place-items-center overflow-hidden border border-emerald-100 bg-linear-to-br from-emerald-50 to-emerald-100 ${kind === "logo" ? "size-32 rounded-3xl" : "h-32 rounded-2xl"}`}>
        {imageUrl ? (
          <Image src={imageUrl} alt={`Vista previa del ${kind}`} fill unoptimized
            sizes={kind === "logo" ? "128px" : "(min-width: 640px) 480px, 90vw"} className="object-cover" />
        ) : <Store size={26} className="text-emerald-700" aria-hidden />}
      </div>
      <button disabled={!preview || busy} className="secondary mt-3 text-sm">
        {busy ? "Guardando…" : `Guardar ${kind}`}
      </button>
      {notice && <p role={notice.error ? "alert" : "status"} className="text-sm">{notice.text}</p>}
    </form>
  );
}
