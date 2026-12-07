import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mercado Local",
    short_name: "Mercado Local",
    description: "Tiendas de tu barrio con entrega a domicilio.",
    start_url: "/",
    display: "standalone",
    background_color: "#fafaf9",
    theme_color: "#064e3b",
    lang: "es-CO",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png" },
      { src: "/icon-192", sizes: "192x192", type: "image/png" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
