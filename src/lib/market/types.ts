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
  city: string;
  address: string | null;
  whatsapp: string | null;
  phone: string | null;
  email: string | null;
  instagram: string | null;
  logo_url: string | null;
  banner_url: string | null;
  approved_count: number;
  activation_source: "auto_10_listings" | "copilot_manual" | string;
  is_active: boolean;
  qr_data_url: string | null;
  store_url: string;
  synced_at: string;
  created_at: string;
  updated_at: string;
  listings?: MarketListing[];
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

export function normalizeWhatsAppDigits(raw?: string | null): string {
  const digits = (raw || "").replace(/\D/g, "");
  if (!digits) return "";
  // Si es número argentino de 10 dígitos (ej. 3786XXXXXX), anteponer 549
  if (digits.length === 10 && !digits.startsWith("54")) {
    return `549${digits}`;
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
