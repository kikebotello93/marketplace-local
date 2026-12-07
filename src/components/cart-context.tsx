"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Suspense,
  createContext,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

const KEY = "mercado-local:cart:v1";
const EVENT = "mercado-local:cart-change";
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
type Cart = {
  storeId: string;
  quantities: Record<string, number>;
  revision?: string;
};

function snapshot() {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}
function subscribe(fn: () => void) {
  window.addEventListener("storage", fn);
  window.addEventListener(EVENT, fn);
  return () => {
    window.removeEventListener("storage", fn);
    window.removeEventListener(EVENT, fn);
  };
}
function parse(raw: string): Cart | null {
  try {
    const cart = JSON.parse(raw);
    if (
      !cart ||
      !uuid.test(cart.storeId) ||
      typeof cart.quantities !== "object" ||
      !cart.quantities
    )
      return null;
    const entries = Object.entries(cart.quantities);
    if (
      !entries.length ||
      !entries.every(
        ([id, n]) =>
          uuid.test(id) &&
          typeof n === "number" &&
          Number.isInteger(n) &&
          n > 0 &&
          n <= 999,
      )
    )
      return null;
    return cart;
  } catch {
    return null;
  }
}
function save(cart: Cart | null) {
  if (cart) localStorage.setItem(KEY, JSON.stringify(cart));
  else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(EVENT));
}
type CartState = {
  cart: Cart | null;
  raw: string;
  ready: boolean;
  change: (store: string, id: string, delta: number, stock: number) => void;
  remove: (store: string, id: string) => void;
  clearPurchased: (expected: string) => void;
};
const Context = createContext<CartState | null>(null);
export function useCart() {
  const value = useContext(Context);
  if (!value) throw new Error("Falta CartProvider");
  return value;
}
export function CartProvider({ children }: { children: ReactNode }) {
  const value = useSyncExternalStore(subscribe, snapshot, () => null);
  const raw = value ?? "";
  const cart = useMemo(() => parse(raw), [raw]);
  const [notice, setNotice] = useState("");
  function change(store: string, id: string, delta: number, stock: number) {
    const current = parse(snapshot());
    if (current && current.storeId !== store) {
      if (
        delta <= 0 ||
        !window.confirm(
          "Tu carrito contiene productos de otra tienda. ¿Quieres vaciarlo y comenzar este pedido?",
        )
      )
        return;
    }
    const quantities =
      current?.storeId === store ? { ...current.quantities } : {};
    const next = Math.max(0, (quantities[id] ?? 0) + delta);
    if (
      delta > 0 &&
      (next > Math.min(999, stock) ||
        (!quantities[id] && Object.keys(quantities).length >= 100))
    ) {
      setNotice("Alcanzaste las existencias o el límite del pedido.");
      return;
    }
    if (next) quantities[id] = next;
    else delete quantities[id];
    try {
      save(
        Object.keys(quantities).length
          ? { storeId: store, quantities, revision: crypto.randomUUID() }
          : null,
      );
      setNotice("");
    } catch {
      setNotice("No pudimos guardar tu carrito en este navegador.");
    }
  }
  function clearPurchased(expected: string) {
    if (snapshot() === expected) save(null);
  }
  const count = Object.values(cart?.quantities ?? {}).reduce(
    (sum, n) => sum + n,
    0,
  );
  return (
    <Context.Provider
      value={{
        cart,
        raw,
        ready: value !== null,
        change,
        remove: (s, id) => change(s, id, -999, 0),
        clearPurchased,
      }}
    >
      {children}
      {notice && (
        <p className="cart-notice" role="alert">
          {notice}
        </p>
      )}
      {count > 0 && (
        <Suspense fallback={null}>
          <CartBar count={count} />
        </Suspense>
      )}
    </Context.Provider>
  );
}
function trackCartBarHeight(bar: HTMLAnchorElement | null) {
  if (!bar) return;

  const update = () => {
    document.body.style.setProperty("--cart-bar-height", `${bar.getBoundingClientRect().height}px`);
  };
  update();
  const observer = new ResizeObserver(update);
  observer.observe(bar);
  return () => {
    observer.disconnect();
    document.body.style.removeProperty("--cart-bar-height");
  };
}

function CartBar({ count }: { count: number }) {
  const path = usePathname();
  if (!(path === "/" || path.startsWith("/store/") || path === "/profile"))
    return null;
  return (
    <Link ref={trackCartBarHeight} className="cart-bar z-40!" href="/cart">
      <span>Ver carrito</span>
      <span>
        {count} {count === 1 ? "unidad" : "unidades"} →
      </span>
    </Link>
  );
}
