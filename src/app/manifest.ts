import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Nexativa News — Ituzaingó y Litoral",
    short_name: "Nexativa",
    description:
      "Portal de noticias, Nora Market Ituzaingó, alquileres verificados, empleos y guía comercial regional.",
    id: "/",
    scope: "/",
    start_url: "/",
    display: "standalone",
    background_color: "#090d16",
    theme_color: "#0f172a",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icons/main-icon.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/main-icon.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
    shortcuts: [
      {
        name: "Nora Market Ituzaingó",
        short_name: "Market",
        description: "Tiendas oficiales, catálogos con QR y avisos de Ituzaingó.",
        url: "/market",
        icons: [{ src: "/icons/main-icon.png", sizes: "192x192" }],
      },
      {
        name: "Alquileres Verificados",
        short_name: "Inmuebles",
        description: "Alquileres temporarios verificados en Ituzaingó.",
        url: "/guia/inmuebles",
        icons: [{ src: "/icons/main-icon.png", sizes: "192x192" }],
      },
    ],
  };
}
