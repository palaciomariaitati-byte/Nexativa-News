import fs from "fs";
import path from "path";

export interface PostalScene {
  id: string;
  url: string;
  label: string;
  atmosphere: string;
  isLocal: boolean;
}

const DEFAULT_DEMO_SCENES: PostalScene[] = [
  {
    id: "demo-parana",
    url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1920&q=80",
    label: "Atardecer en el Río Paraná",
    atmosphere: "Luz cálida ribereña • Ituzaingó, Corrientes",
    isLocal: false,
  },
  {
    id: "demo-humedales",
    url: "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1920&q=80",
    label: "Humedales y Horizontes del Litoral",
    atmosphere: "Horizonte abierto • Corredor Esteros del Iberá",
    isLocal: false,
  },
  {
    id: "demo-fauna",
    url: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1920&q=80",
    label: "Fauna y Reserva Natural",
    atmosphere: "Biodiversidad protegida • Naturaleza Correntina",
    isLocal: false,
  },
  {
    id: "demo-agua-energia",
    url: "https://images.unsplash.com/photo-1505118380757-91f5f5632de0?auto=format&fit=crop&w=1920&q=80",
    label: "Agua y Energía del Alto Paraná",
    atmosphere: "Fuerza fluvial • Capital de la Energía",
    isLocal: false,
  },
  {
    id: "demo-colores",
    url: "https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=1920&q=80",
    label: "Colores Naturales del Norte",
    atmosphere: "Brisa y cielos diáfanos • Litoral Argentino",
    isLocal: false,
  },
];

const VALID_EXTENSIONS = new Set([".jpg", ".jpeg", ".webp", ".png"]);

function formatFilenameLabel(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, "");
  const words = base
    .replace(/[-_]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  return words.length > 0 ? words.join(" ") : "Postal de Ituzaingó";
}

/**
 * Lee dinámicamente `public/postales/` en el servidor.
 * Si aún no hay imágenes locales, devuelve las 5 escenas luminosas de respaldo.
 */
export function getPortalPostales(): PostalScene[] {
  try {
    const postalesDir = path.join(process.cwd(), "public", "postales");
    if (!fs.existsSync(postalesDir)) {
      return DEFAULT_DEMO_SCENES;
    }

    const files = fs
      .readdirSync(postalesDir)
      .filter((f) => {
        const ext = path.extname(f).toLowerCase();
        return VALID_EXTENSIONS.has(ext) && !f.startsWith(".");
      })
      .sort((a, b) => a.localeCompare(b));

    if (files.length === 0) {
      return DEFAULT_DEMO_SCENES;
    }

    return files.map((file, idx) => ({
      id: `local-${idx}-${file}`,
      url: `/postales/${encodeURIComponent(file)}`,
      label: formatFilenameLabel(file),
      atmosphere: "Postal real • Ituzaingó, Corrientes",
      isLocal: true,
    }));
  } catch (err) {
    console.warn("[getPortalPostales Fallback]:", err);
    return DEFAULT_DEMO_SCENES;
  }
}
