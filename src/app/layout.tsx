import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { CartProvider } from "@/components/cart-context";
import { InstallPwaBanner } from "@/components/install-pwa-banner";
import { MainNav } from "@/components/main-nav";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mercado Local",
  description: "Tiendas de tu barrio con entrega a domicilio.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Mercado Local",
  },
};

export const viewport: Viewport = {
  themeColor: "#064e3b",
  width: "device-width",
  initialScale: 1,
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CO">
      <body>
        <MainNav />
        <CartProvider>{children}</CartProvider>
        <InstallPwaBanner />
      </body>
    </html>
  );
}
