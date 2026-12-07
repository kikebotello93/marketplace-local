"use client";
import { ArrowRight, CreditCard, Minus, Plus, Send, ShoppingBag, Trash2, TriangleAlert, User } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import { useCart } from "./cart-context";
import { createClient } from "@/lib/supabase/client";
import { pesos } from "@/lib/catalog";
import {
  addressText,
  checkoutKey,
  methodNames,
  type Address,
  type Payment,
} from "@/lib/purchase";

type Buyer = {
  id: string;
  complete: boolean;
  role: string;
  addresses: Address[];
};
type Listing = {
  id: string;
  name: string;
  price_cop: number;
  stock_qty: number;
};
type Quote = {
  store: { id: string; name: string; delivery_fee_cop: number; is_open: boolean | null } | null;
  products: Listing[];
  methods: Payment[];
};

export default function Basket({ buyer }: { buyer?: Buyer }) {
  const { cart, raw, ready, change, remove, clearPurchased } = useCart();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [failure, setFailure] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);
  const [address, setAddress] = useState(buyer?.addresses[0]?.id ?? "");
  const [method, setMethod] = useState<Payment | "">("");
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const storeId = cart?.storeId;
  const ids = Object.keys(cart?.quantities ?? {})
    .sort()
    .join(",");
  const checkout = !!buyer;
  useEffect(() => {
    let active = true;
    async function load() {
      setFailure("");
      setQuote(null);
      setMethod("");
      if (!storeId || !ids) return;
      const db = createClient();
      const [shop, products, methods] = await Promise.all([
        db
          .from("stores")
          .select("id,name,delivery_fee_cop,is_open")
          .eq("id", storeId)
          .eq("is_active", true)
          .maybeSingle(),
        db
          .from("products")
          .select("id,name,price_cop,stock_qty")
          .eq("store_id", storeId)
          .eq("is_active", true)
          .in("id", ids.split(",")),
        checkout
          ? db
              .from("store_payment_methods")
              .select("method")
              .eq("store_id", storeId)
              .eq("is_active", true)
              .order("method")
          : Promise.resolve({ data: [], error: null }),
      ]);
      if (shop.error || products.error || methods.error) throw new Error();
      if (active)
        setQuote({
          store: shop.data,
          products: products.data,
          methods: (methods.data ?? []).map((x) => x.method as Payment),
        });
    }
    load().catch(() => {
      if (active) setFailure("No pudimos actualizar el carrito.");
    });
    return () => {
      active = false;
    };
  }, [storeId, ids, checkout, reload]);
  if (!ready) return <main className="panel">Cargando carrito…</main>;
  if (!cart)
    return (
      <main className="panel">
        <h1 className="heading-icon"><ShoppingBag aria-hidden /> Tu carrito está vacío</h1>
        <Link className="primary" href="/">
          Explorar tiendas <ArrowRight size={17} aria-hidden />
        </Link>
      </main>
    );
  if (failure)
    return (
      <main className="panel">
        <p role="alert">{failure}</p>
        <button className="secondary" onClick={() => setReload((n) => n + 1)}>
          Reintentar
        </button>
      </main>
    );
  if (!quote || (quote.store && quote.store.id !== storeId))
    return <main className="panel">Consultando precios y existencias…</main>;
  const rows = Object.entries(cart.quantities).map(([id, qty]) => ({
    id,
    qty,
    p: quote.products.find((p) => p.id === id),
  }));
  const closed = quote.store?.is_open === false;
  const invalid =
    !quote.store ||
    closed ||
    rows.length > 100 ||
    rows.some(({ p, qty }) => !p || p.stock_qty < qty);
  const subtotal = rows.reduce(
    (sum, { p, qty }) => sum + (p?.price_cop ?? 0) * qty,
    0,
  );
  const fee = quote.store?.delivery_fee_cop ?? 0;
  async function confirm() {
    if (locked.current || !buyer || !cart || !address || !method || invalid)
      return;
    locked.current = true;
    setBusy(true);
    setNotice("");
    try {
      const db = createClient();
      const { data: auth, error: authError } = await db.auth.getUser();
      if (authError || auth.user?.id !== buyer.id) {
        window.location.assign("/login?next=/cart");
        return;
      }
      const items = Object.entries(cart.quantities)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([product_id, quantity]) => ({ product_id, quantity }));
      const key = await checkoutKey([
        buyer.id,
        cart.revision ?? "fase3",
        cart.storeId,
        items,
        address,
        method,
      ]);
      const { data: shop, error: shopError } = await db.from("stores")
        .select("is_open").eq("id", cart.storeId).eq("is_active", true).maybeSingle();
      if (shopError || !shop) throw new Error("No pudimos verificar si la tienda está disponible.");
      if (shop.is_open === false) {
        setQuote((current) => current?.store?.id === cart.storeId
          ? { ...current, store: { ...current.store, is_open: false } }
          : current);
        locked.current = false;
        setBusy(false);
        return;
      }
      const { data: id, error } = await db.rpc("checkout", {
        p_store: cart.storeId,
        p_address: address,
        p_method: method,
        p_items: items,
        p_key: key,
      });
      if (error) throw new Error(error.message);
      if (!id)
        throw new Error(
          "No recibimos el comprobante. Reintenta con los mismos datos.",
        );
      try {
        clearPurchased(raw);
      } finally {
        window.location.assign("/checkout/pedido/" + id);
      }
    } catch (e) {
      setNotice(
        e instanceof Error
          ? e.message
          : "No pudimos confirmar. Revisa tus pedidos recientes antes de modificar el carrito.",
      );
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <main className="panel">
      <h1 className="heading-icon">
        {buyer ? <CreditCard aria-hidden /> : <ShoppingBag aria-hidden />}
        {buyer ? "Confirmar pedido" : "Tu carrito"}
      </h1>
      <h2>{quote.store?.name ?? "Tienda no disponible"}</h2>
      <fieldset disabled={busy}>
        <ul>
          {rows.map(({ id, qty, p }) => (
            <li key={id} className="line">
              <div>
                <strong>{p?.name ?? "Producto retirado"}</strong>
                <p>
                  {p
                    ? pesos(p.price_cop) + " por unidad"
                    : "Retíralo para continuar."}
                </p>
                {p && qty > p.stock_qty && (
                  <span role="alert" className="status-badge status-amber">
                    <TriangleAlert size={14} aria-hidden /> Disponibles: {p.stock_qty}
                  </span>
                )}
              </div>
              <div className="controls">
                <button
                  aria-label={"Restar " + (p?.name ?? "producto")}
                  onClick={() => change(cart.storeId, id, -1, 0)}
                >
                  <Minus size={16} aria-hidden />
                </button>
                <span>{qty}</span>
                <button
                  aria-label={"Sumar " + (p?.name ?? "producto")}
                  disabled={closed || !p || qty >= Math.min(999, p.stock_qty)}
                  onClick={() => change(cart.storeId, id, 1, p?.stock_qty ?? 0)}
                >
                  <Plus size={16} aria-hidden />
                </button>
                <button
                  className="text-link"
                  onClick={() => remove(cart.storeId, id)}
                >
                  <Trash2 size={15} aria-hidden className="mr-1 inline" /> Quitar
                </button>
              </div>
            </li>
          ))}
        </ul>
      </fieldset>
      <div className="row">
        Subtotal<strong>{pesos(subtotal)}</strong>
      </div>
      <div className="row">
        Domicilio<strong>{pesos(fee)}</strong>
      </div>
      <div className="row total">
        Total<strong>{pesos(subtotal + fee)}</strong>
      </div>
      {invalid && (
        <p role="alert">
          {closed ? "Esta tienda está cerrada en este momento y no recibe pedidos."
            : "Ajusta el carrito según la disponibilidad de la tienda."}
        </p>
      )}
      {!buyer ? (
        <>
          {!invalid && (
            <Link className="primary" href="/checkout">
              Continuar al checkout <ArrowRight size={17} aria-hidden />
            </Link>
          )}
          <Link className="text-link" href="/">
            Seguir comprando
          </Link>
        </>
      ) : buyer.role !== "customer" ? (
        <p>Los pedidos requieren una cuenta de cliente.</p>
      ) : !buyer.complete || !buyer.addresses.length ? (
        <Link className="primary" href="/profile">
          <User size={17} aria-hidden /> Completar contacto y dirección
        </Link>
      ) : (
        <fieldset disabled={busy}>
          <label>
            Dirección de entrega
            <select
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            >
              {buyer.addresses.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label} · {addressText(a)}
                </option>
              ))}
            </select>
          </label>
          <Link className="text-link" href="/profile">
            Editar mis datos
          </Link>
          <label>
            Método de pago
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as Payment)}
            >
              <option value="">Selecciona un método</option>
              {quote.methods.map((m) => (
                <option key={m} value={m}>
                  {methodNames[m]}
                </option>
              ))}
            </select>
          </label>
          {!quote.methods.length && (
            <p>Esta tienda aún no tiene métodos de pago activos.</p>
          )}
          <button
            className="primary"
            disabled={
              invalid ||
              !method ||
              !address ||
              !quote.methods.includes(method as Payment)
            }
            onClick={confirm}
          >
            <Send size={17} aria-hidden /> {busy ? "Guardando pedido…" : "Confirmar pedido"}
          </button>
        </fieldset>
      )}
      <p role="alert">{notice}</p>
      {notice && (
        <>
          <Link className="text-link" href="/profile">
            Ver pedidos recientes
          </Link>
          <button className="secondary" onClick={() => setReload((n) => n + 1)}>
            Actualizar existencias
          </button>
        </>
      )}
    </main>
  );
}
