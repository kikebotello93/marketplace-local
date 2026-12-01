import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CartProvider } from "@/components/cart-context";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mercado Local",
  description: "Tiendas de tu barrio con entrega a domicilio.",
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CO">
      <body>
        <nav aria-label="Principal" className="main-nav">
          <Link href="/">Mercado Local</Link>
          <Link href="/profile">Mi cuenta</Link>
          <Link href="/cart">Carrito</Link>
          <Link href="/orders">Mis pedidos</Link>
        </nav>
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}
