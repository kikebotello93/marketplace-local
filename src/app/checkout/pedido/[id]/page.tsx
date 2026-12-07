import { Suspense } from "react";
import { MessageCircle, PackageCheck } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCustomerSession } from "@/lib/account";
import { pesos } from "@/lib/catalog";
import { addressText, methodNames, type Payment } from "@/lib/purchase";

type Props = { params: Promise<{ id: string }> };
export default function Page(props: Props) {
  return (
    <Suspense fallback={<p className="panel">Cargando comprobante…</p>}>
      <Receipt {...props} />
    </Suspense>
  );
}
async function Receipt({ params }: Props) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) notFound();
  const { db, user } = await requireCustomerSession("/checkout/pedido/" + id);
  const { data: o, error } = await db
    .from("orders")
    .select(
      "id,order_number,store_name,store_whatsapp,customer_name,customer_phone,delivery_address,payment_method,payment_details,subtotal_cop,delivery_fee_cop,total_cop,order_items(product_name,quantity,unit_price_cop)",
    )
    .eq("user_id", user.id)
    .eq("id", id)
    .maybeSingle();
  if (error)
    throw new Error(
      "No pudimos cargar el comprobante. Recarga para volver a consultarlo.",
    );
  if (!o) notFound();
  const address = addressText(o.delivery_address);
  const method = methodNames[o.payment_method as Payment];
  const lines = o.order_items.map(
    (item) =>
      item.quantity +
      " × " +
      item.product_name +
      " · " +
      pesos(item.quantity * item.unit_price_cop),
  );
  const message = [
    "Pedido #" + o.order_number,
    "ID: " + o.id,
    "Tienda: " + o.store_name,
    "Cliente: " + o.customer_name,
    "WhatsApp: +" + o.customer_phone,
    "",
    "Productos:",
    ...lines,
    "",
    "Dirección: " + address,
    "Subtotal: " + pesos(o.subtotal_cop),
    "Domicilio: " + pesos(o.delivery_fee_cop),
    "Total: " + pesos(o.total_cop),
    "Método de pago: " + method,
  ].join("\n");
  const url =
    "https://wa.me/" +
    o.store_whatsapp +
    "?text=" +
    encodeURIComponent(message);
  return (
    <main className="panel">
      <h1 className="heading-icon"><PackageCheck aria-hidden /> Pedido #{o.order_number}</h1>
      <p>Guardado en {o.store_name}</p>
      <p className="muted">ID: {o.id}</p>
      <ul>
        {lines.map((line, i) => (
          <li className="row" key={i}>
            {line}
          </li>
        ))}
      </ul>
      <p>
        <strong>Entrega</strong>
        <br />
        {address}
      </p>
      <div className="row">
        Subtotal<strong>{pesos(o.subtotal_cop)}</strong>
      </div>
      <div className="row">
        Domicilio<strong>{pesos(o.delivery_fee_cop)}</strong>
      </div>
      <div className="row total">
        Total<strong>{pesos(o.total_cop)}</strong>
      </div>
      <section className="pay-info">
        <h2>{method}</h2>
        {o.payment_method === "cash" ? (
          <p>Paga {pesos(o.total_cop)} al recibir.</p>
        ) : (
          <>
            <p>
              Titular: <strong>{o.payment_details.recipient_name}</strong>
            </p>
            <p>
              Cuenta o llave:{" "}
              <strong>{o.payment_details.account_or_key}</strong>
            </p>
          </>
        )}
        {o.payment_details.instructions && (
          <p>{o.payment_details.instructions}</p>
        )}
      </section>
      <a
        href={url}
        className="primary"
        target="_blank"
        rel="noopener noreferrer"
      >
        <MessageCircle size={17} aria-hidden /> Abrir pedido en WhatsApp
      </a>
      <p className="muted">
        WhatsApp abrirá el resumen listo para enviarlo a la tienda.
      </p>
      <Link className="text-link" href="/profile">
        Mis pedidos recientes
      </Link>
    </main>
  );
}
