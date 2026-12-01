export const methodNames = {
  bank_transfer: "Transferencia Bancolombia",
  nequi: "Nequi",
  daviplata: "DaviPlata",
  cash: "Efectivo contra entrega",
};
export type Payment = keyof typeof methodNames;
export type Address = {
  id: string;
  label: string;
  city: string;
  neighborhood: string;
  address_line: string;
  reference: string;
  is_default: boolean;
};
export function addressText(
  a: Pick<Address, "city" | "neighborhood" | "address_line" | "reference">,
) {
  return [a.address_line, a.neighborhood, a.city, a.reference]
    .filter(Boolean)
    .join(", ");
}
export async function checkoutKey(parts: unknown[]) {
  // El mismo intento produce la misma clave incluso al recargar o abrir otra pestaña.
  const hash = new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(JSON.stringify(parts)),
    ),
  );
  hash[6] = (hash[6] & 15) | 80;
  hash[8] = (hash[8] & 63) | 128;
  const h = Array.from(hash.slice(0, 16), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
  return [
    h.slice(0, 8),
    h.slice(8, 12),
    h.slice(12, 16),
    h.slice(16, 20),
    h.slice(20),
  ].join("-");
}
