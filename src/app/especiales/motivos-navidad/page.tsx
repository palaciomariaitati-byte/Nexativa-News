import type { Metadata } from "next";
import {
  Playfair_Display,
  Inter,
  Great_Vibes,
  Oswald,
  Lora,
  Montserrat,
} from "next/font/google";
import MotivosNavidadClientLoader from "@/components/Holiday/MotivosNavidadClientLoader";

const fontInter = Inter({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-holiday-sans",
  display: "swap",
});

const fontPlayfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-holiday-serif",
  display: "swap",
});

const fontScript = Great_Vibes({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-holiday-script",
  display: "swap",
});

const fontImpact = Oswald({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-holiday-impact",
  display: "swap",
});

const fontClassic = Lora({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-holiday-classic",
  display: "swap",
});

const fontModern = Montserrat({
  subsets: ["latin"],
  weight: ["500", "700", "800"],
  variable: "--font-holiday-modern",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Creador de Motivos Navideños 9:16 para Estados de WhatsApp",
  description:
    "Diseñá gratis tu placa navideña vertical 9:16 (1080×1920) con 8 plantillas, paletas de colores, tipografías festivas, stickers arrastrables y descarga directa para Estados de WhatsApp y comercios locales.",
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
  return (
    <div
      className={`${fontInter.variable} ${fontPlayfair.variable} ${fontScript.variable} ${fontImpact.variable} ${fontClassic.variable} ${fontModern.variable}`}
    >
      <MotivosNavidadClientLoader />
    </div>
  );
}
