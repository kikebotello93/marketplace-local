import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CartProvider } from "@/components/cart-context";
import { MainNav } from "@/components/main-nav";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mercado Local",
  description: "Tiendas de tu barrio con entrega a domicilio.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CO">
      <body>
        <MainNav />
        <CartProvider>{children}</CartProvider>
      </body>
    </html>
  );
}