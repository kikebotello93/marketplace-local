"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireCustomerSession } from "@/lib/account";

const field = (data: FormData, key: string) =>
  String(data.get(key) ?? "").trim();
export async function saveProfile(_: string, data: FormData) {
  const { db, user } = await requireCustomerSession("/profile");
  const name = field(data, "name");
  let phone = field(data, "phone").replace(/[\s+()-]/g, "");
  if (/^3\d{9}$/.test(phone)) phone = "57" + phone;
  if (!name || name.length > 120 || !/^[1-9]\d{7,14}$/.test(phone))
    return "Revisa el nombre y el WhatsApp con indicativo.";
  const { error } = await db
    .from("profiles")
    .update({ full_name: name, whatsapp_phone: phone })
    .eq("id", user.id)
    .select("id")
    .single();
  if (error) return "No se pudieron guardar los datos de contacto.";
  revalidatePath("/profile");
  return "Datos de contacto guardados.";
}
export async function saveAddress(_: string, data: FormData) {
  const { db, user } = await requireCustomerSession("/profile");
  const id = field(data, "id");
  const address = {
    label: field(data, "label"),
    city: field(data, "city"),
    neighborhood: field(data, "neighborhood"),
    address_line: field(data, "address_line"),
    reference: field(data, "reference"),
  };
  if (
    !address.label ||
    !address.city ||
    !address.neighborhood ||
    !address.address_line
  )
    return "Completa los campos de la dirección.";
  const result = id
    ? await db
        .from("addresses")
        .update(address)
        .eq("id", id)
        .eq("user_id", user.id)
        .select("id")
        .single()
    : await db.from("addresses").insert({ ...address, user_id: user.id });
  if (result.error) return "No pudimos guardar esta dirección.";
  revalidatePath("/profile");
  return "Dirección guardada.";
}
export async function logout() {
  const { db } = await requireCustomerSession("/profile");
  const { error } = await db.auth.signOut({ scope: "local" });
  if (error) throw new Error("No pudimos cerrar la sesión. Intenta de nuevo.");
  redirect("/");
}
