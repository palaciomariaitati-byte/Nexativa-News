export type MarketStoreSource = "portal_nexativa" | "nora_market_wa";

export interface MarketListing {
  id: string;
  external_id: string;
  store_slug: string;
  seller_id: string;
  title: string;
  description: string | null;
  price: number;
  currency: "ARS" | "USD";
  category: string;
  condition: string | null;
  image_url: string | null;
  images: string[];
  whatsapp: string | null;
  location: string;
  is_featured: boolean;
  status: string;
  external_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface MarketStore {
  id: string;
  seller_id: string;
  slug: string;
  name: string;
  owner_name: string | null;
  description: string | null;
  category: string;
  categories: string[];
  is_polirubro: boolean;
  city: string;
  neighborhood: string | null;
  address: string | null;
  whatsapp: string | null;
  phone: string | null;
  phone_normalized: string | null;
  email: string | null;
  instagram: string | null;
  logo_url: string | null;
  banner_url: string | null;
  tax_id: string | null; // CUIT/CUIL estrictamente opcional
  source_origin: MarketStoreSource;
  portal_store_id?: string | null;
  approved_count: number;
  activation_source: "auto_10_listings" | "copilot_manual" | "portal_admin" | "guided_secondary" | string;
  is_active: boolean;
  qr_data_url: string | null;
  store_url: string;
  synced_at: string;
  created_at: string;
  updated_at: string;
  listings?: MarketListing[];
}

export interface ExistingStoreSummary {
  slug: string;
  name: string;
  category: string;
  categories: string[];
  isPolirubro: boolean;
  city: string;
  neighborhood: string | null;
  storeUrl: string;
  approvedCount: number;
  sourceOrigin: MarketStoreSource;
}

export const SITE_BASE_URL = "https://www.nexativanews.com.ar";

export function buildStoreUrl(slug: string): string {
  return `${SITE_BASE_URL}/tienda/${slug}`;
}

export function slugifyStoreName(raw: string): string {
  const normalized = (raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);

  return normalized || "tienda-ituzaingo";
}

export function buildPortalStoreSlug(name: string, id: string): string {
  const base = slugifyStoreName(name);
  const suffix = String(id || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 6);
  return suffix ? `${base}-${suffix}` : base;
}

export function normalizeWhatsAppDigits(raw?: string | null): string {
  let digits = (raw || "").replace(/\D/g, "");
  if (!digits) return "";

  // Limpiar 0 inicial nacional (ej. 03786... -> 3786...)
  if (digits.startsWith("0") && digits.length >= 11) {
    digits = digits.slice(1);
  }
  // Limpiar 540... -> 54...
  if (digits.startsWith("540")) {
    digits = `54${digits.slice(3)}`;
  }
  // Si es número argentino de 10 dígitos sin código país, anteponer 549
  if (digits.length === 10 && !digits.startsWith("54")) {
    return `549${digits}`;
  }
  // Si empieza con 54 + código de área + número (12 dígitos sin el 9 móvil) -> normalizar si aplica, o devolver tal cual
  if (digits.length === 12 && digits.startsWith("54") && !digits.startsWith("549")) {
    return `549${digits.slice(2)}`;
  }
  return digits;
}

export function formatCurrencyPrice(price: number, currency: string = "ARS"): string {
  if (!price || Number(price) <= 0) return "Consultar precio";
  const num = Number(price);
  if (currency.toUpperCase() === "USD") {
    return `USD ${num.toLocaleString("es-AR", { maximumFractionDigits: 2 })}`;
  }
  return `$ ${num.toLocaleString("es-AR", { maximumFractionDigits: 0 })}`;
}

export function getStoreOriginInfo(sourceOrigin?: string | null): {
  label: string;
  isPortal: boolean;
} {
  if (sourceOrigin === "portal_nexativa") {
    return { label: "Verificada en Portal", isPortal: true };
  }
  return { label: "Nora Market WA", isPortal: false };
}
