"use client";
import { useActionState } from "react";
import { saveAddress, saveProfile } from "./actions";
import type { Address } from "@/lib/purchase";

export function ContactForm({ name, phone }: { name: string; phone: string }) {
  const [message, action, pending] = useActionState(saveProfile, "");
  return (
    <form action={action}>
      <fieldset disabled={pending}>
        <label>
          Nombre completo
          <input
            name="name"
            defaultValue={name}
            required
            maxLength={120}
            autoComplete="name"
          />
        </label>
        <label>
          WhatsApp con indicativo
          <input
            name="phone"
            defaultValue={phone}
            type="tel"
            placeholder="+57 300 123 4567"
            required
            autoComplete="tel"
          />
        </label>
        <button className="secondary">Guardar contacto</button>
      </fieldset>
      <p role="status">{message}</p>
    </form>
  );
}
export function AddressForm({ address }: { address?: Address }) {
  const [message, action, pending] = useActionState(saveAddress, "");
  return (
    <form action={action}>
      <fieldset disabled={pending}>
        <input type="hidden" name="id" value={address?.id ?? ""} />
        <label>
          Nombre de la dirección
          <input
            name="label"
            defaultValue={address?.label}
            required
            placeholder="Casa o trabajo"
          />
        </label>
        <label>
          Ciudad
          <input name="city" required defaultValue={address?.city} />
        </label>
        <label>
          Barrio
          <input
            name="neighborhood"
            required
            defaultValue={address?.neighborhood}
          />
        </label>
        <label>
          Dirección de entrega
          <input
            name="address_line"
            required
            defaultValue={address?.address_line}
            placeholder="Calle, número y apartamento"
          />
        </label>
        <label>
          Indicaciones (opcional)
          <input name="reference" defaultValue={address?.reference} />
        </label>
        <button className="secondary">Guardar dirección</button>
      </fieldset>
      <p role="status">{message}</p>
    </form>
  );
}
