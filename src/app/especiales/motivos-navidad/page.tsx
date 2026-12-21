import type { Metadata } from "next";
import MotivosNavidadClientLoader from "@/components/Holiday/MotivosNavidadClientLoader";

export const metadata: Metadata = {
  title: "Creador de Motivos Navideños 9:16 para Estados de WhatsApp",
  description:
    "Diseñá gratis tu placa navideña vertical 9:16 (1080×1920) con plantillas de Ituzaingó, stickers festivos arrastrables y descarga directa para Estados de WhatsApp y comercios locales.",
  alternates: {
    canonical: "/especiales/motivos-navidad",
  },
  openGraph: {
    title: "Creador de Motivos Navideños 9:16 | Nexativa News",
    description:
      "Creá tu saludo o promo navideña 1080×1920 lista para Estados de WhatsApp en segundos.",
    images: ["/holiday-kit/banner-canal-navidad-nexativa.png"],
  },
};

export default function MotivosNavidadPage() {
  return <MotivosNavidadClientLoader />;
}
