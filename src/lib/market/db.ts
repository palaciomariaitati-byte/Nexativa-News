import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import QRCode from "qrcode";
import crypto from "crypto";
import supabaseAdmin from "@/lib/supabase/admin";
import {
  ExistingStoreSummary,
  MarketListing,
  MarketStore,
  MarketStoreSource,
  buildPortalStoreSlug,
  buildStoreUrl,
  normalizeWhatsAppDigits,
  slugifyStoreName,
} from "./types";

export interface SyncSellerInput {
  id?: string;
  sellerId?: string;
  seller_id?: string;
  name?: string;
  businessName?: string;
  business_name?: string;
  storeName?: string;
  store_name?: string;
  ownerName?: string;
  owner_name?: string;
  slug?: string;
  description?: string;
  category?: string;
  city?: string;
  neighborhood?: string;
  barrio?: string;
  location?: string;
  address?: string;
  whatsapp?: string;
  phone?: string;
  phoneNormalized?: string;
  phone_normalized?: string;
  email?: string;
  instagram?: string;
  logoUrl?: string;
  logo_url?: string;
  bannerUrl?: string;
  banner_url?: string;
  taxId?: string;
  tax_id?: string;
  cuit?: string;
  cuil?: string;
}

export interface SyncListingInput {
  id?: string | number;
  externalId?: string | number;
  external_id?: string | number;
  title?: string;
  name?: string;
  description?: string;
  price?: number | string;
  currency?: string;
  category?: string;
  condition?: string;
  imageUrl?: string;
  image_url?: string;
  images?: string[];
  whatsapp?: string;
  location?: string;
  isFeatured?: boolean;
  is_featured?: boolean;
  status?: string;
  externalUrl?: string;
  external_url?: string;
}

export type MarketSyncMode = "merge" | "create_secondary";

export interface UpsertMarketStoreParams {
  seller: SyncSellerInput;
  listings: SyncListingInput[];
  approvedCount: number;
  activationSource: string;
  mode?: MarketSyncMode;
  targetSlug?: string;
  sourceOrigin?: MarketStoreSource;
  portalStoreId?: string | null;
}

type NeonSql = NeonQueryFunction<false, false>;

function getNeonSql(): NeonSql | null {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl || !dbUrl.trim()) return null;
  return neon(dbUrl.trim());
}

let schemaInitialized = false;

export async function ensureNeonMarketSchema(sql: NeonSql): Promise<void> {
  if (schemaInitialized) return;

  await sql`
    CREATE TABLE IF NOT EXISTS nexativa_market_stores (
      id TEXT PRIMARY KEY,
      seller_id TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      owner_name TEXT,
      description TEXT,
      category TEXT DEFAULT 'Comercio Local',
      categories JSONB NOT NULL DEFAULT '[]'::jsonb,
      is_polirubro BOOLEAN NOT NULL DEFAULT FALSE,
      city TEXT DEFAULT 'Ituzaingó, Corrientes',
      neighborhood TEXT,
      address TEXT,
      whatsapp TEXT,
      phone TEXT,
      phone_normalized TEXT,
      email TEXT,
      instagram TEXT,
      logo_url TEXT,
      banner_url TEXT,
      tax_id TEXT,
      source_origin TEXT NOT NULL DEFAULT 'nora_market_wa',
      portal_store_id TEXT,
      approved_count INTEGER NOT NULL DEFAULT 0,
      activation_source TEXT NOT NULL DEFAULT 'auto_10_listings',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      qr_data_url TEXT,
      store_url TEXT NOT NULL,
      synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  // Evolución idempotente si la tabla ya existía sin columnas multi-tienda
  await sql`ALTER TABLE nexativa_market_stores ADD COLUMN IF NOT EXISTS categories JSONB NOT NULL DEFAULT '[]'::jsonb`;
  await sql`ALTER TABLE nexativa_market_stores ADD COLUMN IF NOT EXISTS is_polirubro BOOLEAN NOT NULL DEFAULT FALSE`;
  await sql`ALTER TABLE nexativa_market_stores ADD COLUMN IF NOT EXISTS neighborhood TEXT`;
  await sql`ALTER TABLE nexativa_market_stores ADD COLUMN IF NOT EXISTS phone_normalized TEXT`;
  await sql`ALTER TABLE nexativa_market_stores ADD COLUMN IF NOT EXISTS tax_id TEXT`;
  await sql`ALTER TABLE nexativa_market_stores ADD COLUMN IF NOT EXISTS source_origin TEXT NOT NULL DEFAULT 'nora_market_wa'`;
  await sql`ALTER TABLE nexativa_market_stores ADD COLUMN IF NOT EXISTS portal_store_id TEXT`;
  await sql`ALTER TABLE nexativa_market_stores DROP CONSTRAINT IF EXISTS nexativa_market_stores_seller_id_key`;

  await sql`
    CREATE TABLE IF NOT EXISTS nexativa_market_listings (
      id TEXT PRIMARY KEY,
      external_id TEXT NOT NULL,
      store_slug TEXT NOT NULL REFERENCES nexativa_market_stores(slug) ON DELETE CASCADE ON UPDATE CASCADE,
      seller_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      price NUMERIC(14, 2) NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'ARS',
      category TEXT DEFAULT 'General',
      condition TEXT,
      image_url TEXT,
      images JSONB NOT NULL DEFAULT '[]'::jsonb,
      whatsapp TEXT,
      location TEXT DEFAULT 'Ituzaingó, Corrientes',
      is_featured BOOLEAN NOT NULL DEFAULT FALSE,
      status TEXT NOT NULL DEFAULT 'approved',
      external_url TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`ALTER TABLE nexativa_market_listings DROP CONSTRAINT IF EXISTS nexativa_market_listings_seller_id_external_id_key`;

  await sql`CREATE INDEX IF NOT EXISTS idx_nexativa_market_stores_slug ON nexativa_market_stores(slug)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_nexativa_market_stores_active ON nexativa_market_stores(is_active)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_nexativa_market_stores_phone ON nexativa_market_stores(phone_normalized)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_nexativa_market_listings_slug ON nexativa_market_listings(store_slug)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_nexativa_market_listings_featured ON nexativa_market_listings(is_featured)`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS idx_nexativa_market_listings_slug_ext ON nexativa_market_listings(store_slug, external_id)`;

  // Backfill silencioso de phone_normalized para registros previos
  await sql`
    UPDATE nexativa_market_stores
    SET phone_normalized = regexp_replace(coalesce(whatsapp, phone, ''), '[^0-9]', '', 'g')
    WHERE (phone_normalized IS NULL OR phone_normalized = '')
      AND coalesce(whatsapp, phone, '') <> ''
  `;

  schemaInitialized = true;
}

export async function generateStoreQrDataUrl(storeUrl: string): Promise<string> {
  return QRCode.toDataURL(storeUrl, {
    width: 512,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#0B0F19",
      light: "#FFFFFF",
    },
  });
}

function parseCategoriesArray(raw: any, fallbackCategory?: string): string[] {
  let list: string[] = [];
  if (Array.isArray(raw)) {
    list = raw.filter((c) => typeof c === "string" && c.trim() !== "").map((c) => c.trim());
  } else if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        list = parsed.filter((c) => typeof c === "string" && c.trim() !== "").map((c) => c.trim());
      }
    } catch {}
  }
  if (fallbackCategory && fallbackCategory.trim() && fallbackCategory.trim().toLowerCase() !== "polirubro") {
    if (!list.some((c) => c.toLowerCase() === fallbackCategory.trim().toLowerCase())) {
      list.push(fallbackCategory.trim());
    }
  }
  return Array.from(new Set(list));
}

function normalizeListingRow(row: Record<string, any>): MarketListing {
  let images: string[] = [];
  if (Array.isArray(row.images)) {
    images = row.images.filter((u: any) => typeof u === "string" && u.trim() !== "");
  } else if (typeof row.images === "string") {
    try {
      const parsed = JSON.parse(row.images);
      if (Array.isArray(parsed)) {
        images = parsed.filter((u: any) => typeof u === "string" && u.trim() !== "");
      }
    } catch {
      images = [];
    }
  }

  const primaryImage = row.image_url || images[0] || null;
  if (primaryImage && !images.includes(primaryImage)) {
    images = [primaryImage, ...images];
  }

  return {
    id: String(row.id),
    external_id: String(row.external_id || row.id),
    store_slug: String(row.store_slug),
    seller_id: String(row.seller_id || ""),
    title: String(row.title || "Producto"),
    description: row.description ? String(row.description) : null,
    price: Number(row.price || 0),
    currency: String(row.currency || "ARS").toUpperCase() === "USD" ? "USD" : "ARS",
    category: String(row.category || "General"),
    condition: row.condition ? String(row.condition) : null,
    image_url: primaryImage,
    images,
    whatsapp: row.whatsapp ? String(row.whatsapp) : null,
    location: String(row.location || "Ituzaingó, Corrientes"),
    is_featured: Boolean(row.is_featured),
    status: String(row.status || "approved"),
    external_url: row.external_url ? String(row.external_url) : null,
    created_at: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
  };
}

function normalizeStoreRow(row: Record<string, any>, listings?: MarketListing[]): MarketStore {
  const slug = String(row.slug);
  const category = String(row.category || "Comercio Local");
  const categories = parseCategoriesArray(row.categories, category);
  const isPolirubro = Boolean(row.is_polirubro) || category.toLowerCase() === "polirubro" || categories.length >= 2;
  const phoneNormalized =
    row.phone_normalized
      ? normalizeWhatsAppDigits(String(row.phone_normalized))
      : normalizeWhatsAppDigits(row.whatsapp || row.phone);

  return {
    id: String(row.id),
    seller_id: String(row.seller_id || row.id),
    slug,
    name: String(row.name),
    owner_name: row.owner_name ? String(row.owner_name) : null,
    description: row.description ? String(row.description) : null,
    category: isPolirubro ? "Polirubro" : category,
    categories,
    is_polirubro: isPolirubro,
    city: String(row.city || "Ituzaingó, Corrientes"),
    neighborhood: row.neighborhood ? String(row.neighborhood) : null,
    address: row.address ? String(row.address) : null,
    whatsapp: row.whatsapp ? String(row.whatsapp) : null,
    phone: row.phone ? String(row.phone) : null,
    phone_normalized: phoneNormalized || null,
    email: row.email ? String(row.email) : null,
    instagram: row.instagram ? String(row.instagram) : null,
    logo_url: row.logo_url ? String(row.logo_url) : null,
    banner_url: row.banner_url ? String(row.banner_url) : null,
    tax_id: row.tax_id ? String(row.tax_id) : null,
    source_origin: row.source_origin === "portal_nexativa" ? "portal_nexativa" : "nora_market_wa",
    portal_store_id: row.portal_store_id ? String(row.portal_store_id) : null,
    approved_count: Number(row.approved_count || (listings ? listings.length : 0)),
    activation_source: String(row.activation_source || "auto_10_listings"),
    is_active: row.is_active !== false,
    qr_data_url: row.qr_data_url ? String(row.qr_data_url) : null,
    store_url: String(row.store_url || buildStoreUrl(slug)),
    synced_at: row.synced_at ? new Date(row.synced_at).toISOString() : new Date().toISOString(),
    created_at: row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString(),
    updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : new Date().toISOString(),
    listings,
  };
}

function mapSupabasePortalStore(
  sbStore: Record<string, any>,
  sbProducts: Record<string, any>[]
): MarketStore {
  const slug = buildPortalStoreSlug(String(sbStore.name || "Tienda"), String(sbStore.id));
  const storeUrl = buildStoreUrl(slug);
  const phoneNorm = normalizeWhatsAppDigits(sbStore.whatsapp);

  const listings: MarketListing[] = (sbProducts || []).map((p) => {
    const imgs = [p.image_url, p.image_url_2, p.image_url_3].filter(
      (u) => typeof u === "string" && u.trim() !== ""
    ) as string[];
    return {
      id: String(p.id),
      external_id: String(p.id),
      store_slug: slug,
      seller_id: String(sbStore.id),
      title: String(p.title || "Producto"),
      description: p.description ? String(p.description) : null,
      price: Number(p.price || 0),
      currency: "ARS",
      category: String(sbStore.category || "Tienda Portal"),
      condition: null,
      image_url: imgs[0] || null,
      images: imgs,
      whatsapp: phoneNorm || null,
      location: sbStore.address ? String(sbStore.address) : "Ituzaingó, Corrientes",
      is_featured: false,
      status: "approved",
      external_url: `/product/${p.id}`,
      created_at: p.created_at ? new Date(p.created_at).toISOString() : new Date().toISOString(),
      updated_at: p.updated_at ? new Date(p.updated_at).toISOString() : new Date().toISOString(),
    };
  });

  return {
    id: `portal_${sbStore.id}`,
    seller_id: `portal_${sbStore.id}`,
    slug,
    name: String(sbStore.name || "Tienda Oficial"),
    owner_name: null,
    description: sbStore.description ? String(sbStore.description) : null,
    category: String(sbStore.category || "Comercio Oficial"),
    categories: [String(sbStore.category || "Comercio Oficial")],
    is_polirubro: false,
    city: "Ituzaingó, Corrientes",
    neighborhood: null,
    address: sbStore.address ? String(sbStore.address) : null,
    whatsapp: phoneNorm || (sbStore.whatsapp ? String(sbStore.whatsapp) : null),
    phone: sbStore.whatsapp ? String(sbStore.whatsapp) : null,
    phone_normalized: phoneNorm || null,
    email: null,
    instagram: sbStore.instagram ? String(sbStore.instagram) : null,
    logo_url: sbStore.logo_url ? String(sbStore.logo_url) : null,
    banner_url: sbStore.banner_url ? String(sbStore.banner_url) : null,
    tax_id: null,
    source_origin: "portal_nexativa",
    portal_store_id: String(sbStore.id),
    approved_count: listings.length,
    activation_source: "portal_admin",
    is_active: true,
    qr_data_url: null,
    store_url: storeUrl,
    synced_at: sbStore.created_at ? new Date(sbStore.created_at).toISOString() : new Date().toISOString(),
    created_at: sbStore.created_at ? new Date(sbStore.created_at).toISOString() : new Date().toISOString(),
    updated_at: sbStore.created_at ? new Date(sbStore.created_at).toISOString() : new Date().toISOString(),
    listings,
  };
}

function mapDirectoryBusinessToStore(biz: Record<string, any>): MarketStore {
  const slug = buildPortalStoreSlug(String(biz.name || "Comercio"), String(biz.id));
  const phoneNorm = normalizeWhatsAppDigits(biz.whatsapp || biz.phone);
  const category = String(biz.category || "Servicios");
  const cityParts = [biz.city || "Ituzaingó", biz.province || "Corrientes"].filter(Boolean).join(", ");

  return {
    id: `guia_${biz.id}`,
    seller_id: `guia_${biz.id}`,
    slug,
    name: String(biz.name || "Comercio Local"),
    owner_name: null,
    description: biz.description ? String(biz.description) : `Comercio adherido a la Guía Oficial de ${cityParts}.`,
    category,
    categories: [category],
    is_polirubro: false,
    city: cityParts,
    neighborhood: null,
    address: biz.address ? String(biz.address) : null,
    whatsapp: phoneNorm || null,
    phone: biz.phone ? String(biz.phone) : phoneNorm || null,
    phone_normalized: phoneNorm || null,
    email: biz.email ? String(biz.email) : null,
    instagram: null,
    logo_url: null,
    banner_url: null,
    tax_id: null,
    source_origin: "portal_nexativa",
    portal_store_id: String(biz.id),
    approved_count: 0,
    activation_source: "portal_admin",
    is_active: true,
    qr_data_url: null,
    store_url: buildStoreUrl(slug),
    synced_at: biz.updated_at ? new Date(biz.updated_at).toISOString() : new Date().toISOString(),
    created_at: biz.created_at ? new Date(biz.created_at).toISOString() : new Date().toISOString(),
    updated_at: biz.updated_at ? new Date(biz.updated_at).toISOString() : new Date().toISOString(),
    listings: [],
  };
}

async function generateFreeNeonSlug(sql: NeonSql, baseSlug: string): Promise<string> {
  let candidate = baseSlug;
  let counter = 1;
  while (counter <= 100) {
    const existing = (await sql`
      SELECT slug FROM nexativa_market_stores WHERE slug = ${candidate} LIMIT 1
    `) as Array<{ slug: string }>;
    if (existing.length === 0) return candidate;
    counter += 1;
    candidate = `${baseSlug}-${counter}`;
  }
  const suffix = crypto.randomBytes(3).toString("hex");
  return `${baseSlug}-${suffix}`;
}

async function generateFreeSupabaseSlug(baseSlug: string): Promise<string> {
  let candidate = baseSlug;
  let counter = 1;
  while (counter <= 20) {
    const { data } = await supabaseAdmin
      .from("nora_market_stores")
      .select("slug")
      .eq("slug", candidate)
      .maybeSingle();
    if (!data) return candidate;
    counter += 1;
    candidate = `${baseSlug}-${counter}`;
  }
  return `${baseSlug}-${crypto.randomBytes(3).toString("hex")}`;
}

/**
 * Busca todas las tiendas activas asociadas a un número de teléfono normalizado
 * (unificando Neon DB + Supabase Portal Shop + Guía Comercial).
 */
export async function findStoresByPhone(rawPhone: string): Promise<ExistingStoreSummary[]> {
  const phoneNorm = normalizeWhatsAppDigits(rawPhone);
  if (!phoneNorm) return [];

  const found = new Map<string, ExistingStoreSummary>();

  // 1) Neon DB
  const sql = getNeonSql();
  if (sql) {
    try {
      await ensureNeonMarketSchema(sql);
      const rows = (await sql`
        SELECT * FROM nexativa_market_stores
        WHERE is_active = TRUE
          AND (phone_normalized = ${phoneNorm} OR whatsapp = ${phoneNorm})
        ORDER BY created_at ASC
      `) as Array<Record<string, any>>;

      for (const r of rows) {
        const s = normalizeStoreRow(r);
        found.set(s.slug, {
          slug: s.slug,
          name: s.name,
          category: s.category,
          categories: s.categories,
          isPolirubro: s.is_polirubro,
          city: s.city,
          neighborhood: s.neighborhood,
          storeUrl: s.store_url,
          approvedCount: s.approved_count,
          sourceOrigin: s.source_origin,
        });
      }
    } catch (err) {
      console.warn("[findStoresByPhone Neon Error]:", err);
    }
  }

  // 2) Supabase nora_market_stores
  try {
    const { data: sbNoraStores } = await supabaseAdmin
      .from("nora_market_stores")
      .select("*")
      .eq("is_active", true);

    for (const r of sbNoraStores || []) {
      const rPhone = normalizeWhatsAppDigits(r.phone_normalized || r.whatsapp || r.phone);
      if (rPhone === phoneNorm && !found.has(r.slug)) {
        const s = normalizeStoreRow(r);
        found.set(s.slug, {
          slug: s.slug,
          name: s.name,
          category: s.category,
          categories: s.categories,
          isPolirubro: s.is_polirubro,
          city: s.city,
          neighborhood: s.neighborhood,
          storeUrl: s.store_url,
          approvedCount: s.approved_count,
          sourceOrigin: s.source_origin,
        });
      }
    }
  } catch {}

  // 3) Supabase portal `stores`
  try {
    const { data: portalStores } = await supabaseAdmin.from("stores").select("*, products(id)");
    for (const st of portalStores || []) {
      if (normalizeWhatsAppDigits(st.whatsapp) === phoneNorm) {
        const slug = buildPortalStoreSlug(st.name, st.id);
        if (!found.has(slug)) {
          found.set(slug, {
            slug,
            name: st.name,
            category: "Comercio Oficial",
            categories: ["Comercio Oficial"],
            isPolirubro: false,
            city: "Ituzaingó, Corrientes",
            neighborhood: null,
            storeUrl: buildStoreUrl(slug),
            approvedCount: Array.isArray(st.products) ? st.products.length : 0,
            sourceOrigin: "portal_nexativa",
          });
        }
      }
    }
  } catch {}

  return Array.from(found.values());
}

/**
 * Crea o actualiza una tienda en Neon DB + réplica Supabase.
 * Soporta:
 * - Primera tienda para un `phone_normalized`
 * - `mode: "merge"` (vincula avisos a tienda existente y la vuelve Polirubro si suma rubros)
 * - `mode: "create_secondary"` (alta guiada de tienda secundaria bajo el mismo `phone_normalized`)
 * Sin exigir CUIT ni CUIL.
 */
export async function upsertMarketStoreSync(params: UpsertMarketStoreParams): Promise<{
  store: MarketStore;
  storeSlug: string;
  storeUrl: string;
  qrDataUrl: string;
  listingsSynced: number;
  isPolirubro: boolean;
  categories: string[];
  persistedTo: string[];
}> {
  const {
    seller,
    listings,
    approvedCount,
    activationSource,
    mode,
    targetSlug,
    sourceOrigin = "nora_market_wa",
    portalStoreId = null,
  } = params;

  const storeName =
    seller.businessName ||
    seller.business_name ||
    seller.storeName ||
    seller.store_name ||
    seller.name ||
    "Comercio de Ituzaingó";

  const ownerName = seller.ownerName || seller.owner_name || seller.name || null;
  const rawWhatsapp = seller.phoneNormalized || seller.phone_normalized || seller.whatsapp || seller.phone || "";
  const phoneNormalized = normalizeWhatsAppDigits(rawWhatsapp);
  const sellerId = String(
    seller.sellerId ||
      seller.seller_id ||
      seller.id ||
      phoneNormalized ||
      seller.email ||
      slugifyStoreName(storeName)
  );
  const neighborhood = seller.neighborhood?.trim() || seller.barrio?.trim() || null;
  const city = seller.city?.trim() || seller.location?.trim() || "Ituzaingó, Corrientes";
  const taxId = (seller.taxId || seller.tax_id || seller.cuit || seller.cuil || "").trim() || null;

  const sql = getNeonSql();
  const persistedTo: string[] = [];

  if (sql) {
    await ensureNeonMarketSchema(sql);
  }

  // Resolver si estamos operando sobre una tienda existente (merge) o creando nueva
  let existingStoreRow: Record<string, any> | null = null;
  const cleanTargetSlug = targetSlug ? slugifyStoreName(targetSlug) : "";

  if (mode === "merge" || cleanTargetSlug) {
    if (sql) {
      if (cleanTargetSlug) {
        const bySlug = (await sql`
          SELECT * FROM nexativa_market_stores WHERE slug = ${cleanTargetSlug} LIMIT 1
        `) as Array<Record<string, any>>;
        if (bySlug.length > 0) existingStoreRow = bySlug[0];
      }
      if (!existingStoreRow && mode === "merge" && phoneNormalized) {
        const byPhone = (await sql`
          SELECT * FROM nexativa_market_stores
          WHERE is_active = TRUE AND (phone_normalized = ${phoneNormalized} OR whatsapp = ${phoneNormalized})
          ORDER BY created_at ASC
          LIMIT 1
        `) as Array<Record<string, any>>;
        if (byPhone.length > 0) existingStoreRow = byPhone[0];
      }
    }

    // Si apuntó a una tienda del Portal Supabase que todavía no estaba espejada en Neon, la leemos para promoverla sin duplicar
    if (!existingStoreRow && cleanTargetSlug) {
      const portalMatch = await findPortalStoreBySlug(cleanTargetSlug);
      if (portalMatch) {
        existingStoreRow = {
          id: portalMatch.id,
          seller_id: portalMatch.seller_id,
          slug: portalMatch.slug,
          name: portalMatch.name,
          owner_name: portalMatch.owner_name,
          description: portalMatch.description,
          category: portalMatch.category,
          categories: portalMatch.categories,
          is_polirubro: portalMatch.is_polirubro,
          city: portalMatch.city,
          neighborhood: portalMatch.neighborhood,
          address: portalMatch.address,
          whatsapp: portalMatch.whatsapp,
          phone: portalMatch.phone,
          phone_normalized: portalMatch.phone_normalized,
          email: portalMatch.email,
          instagram: portalMatch.instagram,
          logo_url: portalMatch.logo_url,
          banner_url: portalMatch.banner_url,
          tax_id: portalMatch.tax_id,
          source_origin: "portal_nexativa",
          portal_store_id: portalMatch.portal_store_id,
          approved_count: portalMatch.approved_count,
          activation_source: portalMatch.activation_source,
          created_at: portalMatch.created_at,
        };
      }
    }
  }

  // Determinar store_slug final
  let finalSlug = "";
  if (mode === "create_secondary") {
    const requestedBase = slugifyStoreName(seller.slug || storeName);
    finalSlug = sql
      ? await generateFreeNeonSlug(sql, requestedBase)
      : await generateFreeSupabaseSlug(requestedBase);
  } else if (existingStoreRow) {
    finalSlug = String(existingStoreRow.slug);
  } else {
    const requestedBase = slugifyStoreName(seller.slug || storeName);
    finalSlug = sql
      ? await generateFreeNeonSlug(sql, requestedBase)
      : await generateFreeSupabaseSlug(requestedBase);
  }

  const storeUrl = buildStoreUrl(finalSlug);
  const qrDataUrl = await generateStoreQrDataUrl(storeUrl);
  const nowIso = new Date().toISOString();
  const storeId = existingStoreRow
    ? String(existingStoreRow.id)
    : `store_${crypto.createHash("sha256").update(`${phoneNormalized || sellerId}:${finalSlug}`).digest("hex").slice(0, 16)}`;

  // Normalizar listings entrantes
  const incomingCategory = seller.category?.trim() || existingStoreRow?.category || "Comercio Local";
  const normalizedListings = listings
    .filter((item) => {
      const st = (item.status || "approved").toLowerCase();
      return !["rejected", "deleted", "archived", "draft", "suspended"].includes(st);
    })
    .map((item, idx) => {
      const externalId = String(item.externalId || item.external_id || item.id || `item_${Date.now()}_${idx + 1}`);
      const listingId = `lst_${crypto
        .createHash("sha256")
        .update(`${finalSlug}:${externalId}`)
        .digest("hex")
        .slice(0, 18)}`;

      const rawImages = Array.isArray(item.images)
        ? item.images.filter((u) => typeof u === "string" && u.trim() !== "")
        : [];
      const primaryImage = item.imageUrl || item.image_url || rawImages[0] || null;
      const allImages =
        primaryImage && !rawImages.includes(primaryImage) ? [primaryImage, ...rawImages] : rawImages;

      const parsedPrice =
        typeof item.price === "string"
          ? parseFloat(item.price.replace(/[^\d.,-]/g, "").replace(",", ".")) || 0
          : Number(item.price || 0);

      return {
        id: listingId,
        external_id: externalId,
        store_slug: finalSlug,
        seller_id: sellerId,
        title: (item.title || item.name || "Producto destacado").trim(),
        description: item.description?.trim() || null,
        price: Number.isFinite(parsedPrice) ? parsedPrice : 0,
        currency: (item.currency || "ARS").toUpperCase() === "USD" ? "USD" : "ARS",
        category: item.category?.trim() || incomingCategory,
        condition: item.condition?.trim() || null,
        image_url: primaryImage,
        images: allImages,
        whatsapp: normalizeWhatsAppDigits(item.whatsapp || phoneNormalized) || null,
        location: item.location?.trim() || (neighborhood ? `${neighborhood}, ${city}` : city),
        is_featured: Boolean(item.isFeatured ?? item.is_featured ?? idx < 3),
        status: item.status?.trim() || "approved",
        external_url: item.externalUrl?.trim() || item.external_url?.trim() || null,
        created_at: nowIso,
        updated_at: nowIso,
      };
    });

  // Calcular categorías combinadas para detectar Polirubro en merge
  const existingCategories = existingStoreRow
    ? parseCategoriesArray(existingStoreRow.categories, existingStoreRow.category)
    : [];
  const mergedCategorySet = new Set<string>(existingCategories);
  if (seller.category?.trim() && seller.category.trim().toLowerCase() !== "polirubro") {
    mergedCategorySet.add(seller.category.trim());
  }
  for (const item of normalizedListings) {
    if (item.category && item.category.toLowerCase() !== "polirubro" && item.category.toLowerCase() !== "general") {
      mergedCategorySet.add(item.category);
    }
  }

  // En merge, sumar también las categorías de listings previos guardados en Neon
  if (sql && existingStoreRow) {
    const prevCats = (await sql`
      SELECT DISTINCT category FROM nexativa_market_listings WHERE store_slug = ${finalSlug}
    `) as Array<{ category: string }>;
    for (const row of prevCats) {
      if (row.category && row.category.toLowerCase() !== "polirubro" && row.category.toLowerCase() !== "general") {
        mergedCategorySet.add(row.category);
      }
    }
  }

  const allCategories = Array.from(mergedCategorySet);
  const isPolirubro =
    Boolean(existingStoreRow?.is_polirubro) ||
    allCategories.length >= 2 ||
    incomingCategory.toLowerCase() === "polirubro";
  const resolvedCategory = isPolirubro ? "Polirubro" : allCategories[0] || incomingCategory;

  const resolvedSourceOrigin: MarketStoreSource =
    existingStoreRow?.source_origin === "portal_nexativa" || sourceOrigin === "portal_nexativa"
      ? "portal_nexativa"
      : "nora_market_wa";

  const finalName = existingStoreRow && mode === "merge" && !seller.businessName && !seller.storeName
    ? String(existingStoreRow.name)
    : storeName.trim();

  const finalDescription =
    seller.description?.trim() ||
    existingStoreRow?.description ||
    `Vidriera comercial verificada de ${finalName} en ${neighborhood ? `${neighborhood}, ` : ""}${city}. Atención directa por WhatsApp.`;

  const storeRecord = {
    id: storeId,
    seller_id: sellerId,
    slug: finalSlug,
    name: finalName,
    owner_name: ownerName ? ownerName.trim() : existingStoreRow?.owner_name || null,
    description: finalDescription,
    category: resolvedCategory,
    categories: allCategories.length > 0 ? allCategories : [resolvedCategory],
    is_polirubro: isPolirubro,
    city,
    neighborhood: neighborhood || existingStoreRow?.neighborhood || null,
    address: seller.address?.trim() || existingStoreRow?.address || null,
    whatsapp: phoneNormalized || existingStoreRow?.whatsapp || null,
    phone: seller.phone?.trim() || phoneNormalized || existingStoreRow?.phone || null,
    phone_normalized: phoneNormalized || existingStoreRow?.phone_normalized || null,
    email: seller.email?.trim() || existingStoreRow?.email || null,
    instagram: seller.instagram?.trim() || existingStoreRow?.instagram || null,
    logo_url: seller.logoUrl?.trim() || seller.logo_url?.trim() || existingStoreRow?.logo_url || null,
    banner_url: seller.bannerUrl?.trim() || seller.banner_url?.trim() || existingStoreRow?.banner_url || null,
    tax_id: taxId || existingStoreRow?.tax_id || null,
    source_origin: resolvedSourceOrigin,
    portal_store_id: portalStoreId || existingStoreRow?.portal_store_id || null,
    approved_count: Math.max(
      approvedCount,
      normalizedListings.length,
      Number(existingStoreRow?.approved_count || 0)
    ),
    activation_source: activationSource,
    is_active: true,
    qr_data_url: qrDataUrl,
    store_url: storeUrl,
    synced_at: nowIso,
    created_at: existingStoreRow?.created_at ? new Date(existingStoreRow.created_at).toISOString() : nowIso,
    updated_at: nowIso,
  };

  // 1) Persistencia en Neon DB
  if (sql) {
    await sql`
      INSERT INTO nexativa_market_stores (
        id, seller_id, slug, name, owner_name, description, category, categories, is_polirubro,
        city, neighborhood, address, whatsapp, phone, phone_normalized, email, instagram,
        logo_url, banner_url, tax_id, source_origin, portal_store_id,
        approved_count, activation_source, is_active, qr_data_url, store_url,
        synced_at, created_at, updated_at
      ) VALUES (
        ${storeRecord.id}, ${storeRecord.seller_id}, ${storeRecord.slug}, ${storeRecord.name},
        ${storeRecord.owner_name}, ${storeRecord.description}, ${storeRecord.category},
        ${JSON.stringify(storeRecord.categories)}::jsonb, ${storeRecord.is_polirubro},
        ${storeRecord.city}, ${storeRecord.neighborhood}, ${storeRecord.address},
        ${storeRecord.whatsapp}, ${storeRecord.phone}, ${storeRecord.phone_normalized},
        ${storeRecord.email}, ${storeRecord.instagram}, ${storeRecord.logo_url},
        ${storeRecord.banner_url}, ${storeRecord.tax_id}, ${storeRecord.source_origin},
        ${storeRecord.portal_store_id}, ${storeRecord.approved_count}, ${storeRecord.activation_source},
        ${storeRecord.is_active}, ${storeRecord.qr_data_url}, ${storeRecord.store_url},
        ${storeRecord.synced_at}, ${storeRecord.created_at}, ${storeRecord.updated_at}
      )
      ON CONFLICT (slug) DO UPDATE SET
        name = EXCLUDED.name,
        owner_name = COALESCE(EXCLUDED.owner_name, nexativa_market_stores.owner_name),
        description = COALESCE(EXCLUDED.description, nexativa_market_stores.description),
        category = EXCLUDED.category,
        categories = EXCLUDED.categories,
        is_polirubro = EXCLUDED.is_polirubro,
        city = EXCLUDED.city,
        neighborhood = COALESCE(EXCLUDED.neighborhood, nexativa_market_stores.neighborhood),
        address = COALESCE(EXCLUDED.address, nexativa_market_stores.address),
        whatsapp = COALESCE(EXCLUDED.whatsapp, nexativa_market_stores.whatsapp),
        phone = COALESCE(EXCLUDED.phone, nexativa_market_stores.phone),
        phone_normalized = COALESCE(EXCLUDED.phone_normalized, nexativa_market_stores.phone_normalized),
        email = COALESCE(EXCLUDED.email, nexativa_market_stores.email),
        instagram = COALESCE(EXCLUDED.instagram, nexativa_market_stores.instagram),
        logo_url = COALESCE(EXCLUDED.logo_url, nexativa_market_stores.logo_url),
        banner_url = COALESCE(EXCLUDED.banner_url, nexativa_market_stores.banner_url),
        tax_id = COALESCE(EXCLUDED.tax_id, nexativa_market_stores.tax_id),
        source_origin = nexativa_market_stores.source_origin,
        portal_store_id = COALESCE(EXCLUDED.portal_store_id, nexativa_market_stores.portal_store_id),
        approved_count = GREATEST(nexativa_market_stores.approved_count, EXCLUDED.approved_count),
        activation_source = EXCLUDED.activation_source,
        is_active = TRUE,
        qr_data_url = EXCLUDED.qr_data_url,
        store_url = EXCLUDED.store_url,
        synced_at = EXCLUDED.synced_at,
        updated_at = EXCLUDED.updated_at
    `;

    for (const item of normalizedListings) {
      await sql`
        INSERT INTO nexativa_market_listings (
          id, external_id, store_slug, seller_id, title, description,
          price, currency, category, condition, image_url, images,
          whatsapp, location, is_featured, status, external_url,
          created_at, updated_at
        ) VALUES (
          ${item.id}, ${item.external_id}, ${item.store_slug}, ${item.seller_id},
          ${item.title}, ${item.description}, ${item.price}, ${item.currency},
          ${item.category}, ${item.condition}, ${item.image_url}, ${JSON.stringify(item.images)}::jsonb,
          ${item.whatsapp}, ${item.location}, ${item.is_featured}, ${item.status},
          ${item.external_url}, ${item.created_at}, ${item.updated_at}
        )
        ON CONFLICT (store_slug, external_id) DO UPDATE SET
          title = EXCLUDED.title,
          description = EXCLUDED.description,
          price = EXCLUDED.price,
          currency = EXCLUDED.currency,
          category = EXCLUDED.category,
          condition = EXCLUDED.condition,
          image_url = EXCLUDED.image_url,
          images = EXCLUDED.images,
          whatsapp = EXCLUDED.whatsapp,
          location = EXCLUDED.location,
          is_featured = EXCLUDED.is_featured,
          status = EXCLUDED.status,
          external_url = EXCLUDED.external_url,
          updated_at = EXCLUDED.updated_at
      `;
    }

    // Actualizar conteo total real de avisos en la tienda tras upsert
    const countRes = (await sql`
      SELECT COUNT(*)::int AS total FROM nexativa_market_listings WHERE store_slug = ${finalSlug}
    `) as Array<{ total: number }>;
    const realTotal = countRes[0]?.total || normalizedListings.length;
    if (realTotal > storeRecord.approved_count) {
      storeRecord.approved_count = realTotal;
      await sql`UPDATE nexativa_market_stores SET approved_count = ${realTotal} WHERE slug = ${finalSlug}`;
    }

    persistedTo.push("neon");
  }

  // 2) Réplica opcional en Supabase si la tabla existe
  try {
    const sbPayload = {
      id: storeRecord.id,
      seller_id: storeRecord.seller_id,
      slug: storeRecord.slug,
      name: storeRecord.name,
      owner_name: storeRecord.owner_name,
      description: storeRecord.description,
      category: storeRecord.category,
      city: storeRecord.city,
      address: storeRecord.address,
      whatsapp: storeRecord.whatsapp,
      phone: storeRecord.phone,
      email: storeRecord.email,
      instagram: storeRecord.instagram,
      logo_url: storeRecord.logo_url,
      banner_url: storeRecord.banner_url,
      approved_count: storeRecord.approved_count,
      activation_source: storeRecord.activation_source,
      is_active: true,
      qr_data_url: storeRecord.qr_data_url,
      store_url: storeRecord.store_url,
      synced_at: storeRecord.synced_at,
      created_at: storeRecord.created_at,
      updated_at: storeRecord.updated_at,
    };
    const { error: sbStoreErr } = await supabaseAdmin
      .from("nora_market_stores")
      .upsert(sbPayload, { onConflict: "slug" });

    if (!sbStoreErr && normalizedListings.length > 0) {
      await supabaseAdmin
        .from("nora_market_listings")
        .upsert(normalizedListings, { onConflict: "id" });
      persistedTo.push("supabase");
    }
  } catch {}

  const finalStore = normalizeStoreRow(
    storeRecord,
    normalizedListings.map((l) => normalizeListingRow(l))
  );

  return {
    store: finalStore,
    storeSlug: finalSlug,
    storeUrl,
    qrDataUrl,
    listingsSynced: normalizedListings.length,
    isPolirubro,
    categories: finalStore.categories,
    persistedTo,
  };
}

async function findPortalStoreBySlug(cleanSlug: string): Promise<MarketStore | null> {
  try {
    const { data: sbStores } = await supabaseAdmin
      .from("stores")
      .select("*, products(*)")
      .order("created_at", { ascending: false });

    for (const st of sbStores || []) {
      const deterministicSlug = buildPortalStoreSlug(st.name, st.id);
      if (
        deterministicSlug === cleanSlug ||
        String(st.id).toLowerCase() === cleanSlug ||
        slugifyStoreName(st.name) === cleanSlug
      ) {
        return mapSupabasePortalStore(st, st.products || []);
      }
    }
  } catch {}

  try {
    const { data: dirList } = await supabaseAdmin
      .from("directory_businesses")
      .select("*")
      .eq("status", "ACTIVE");

    for (const biz of dirList || []) {
      const deterministicSlug = buildPortalStoreSlug(biz.name, biz.id);
      if (
        deterministicSlug === cleanSlug ||
        String(biz.id).toLowerCase() === cleanSlug ||
        slugifyStoreName(biz.name) === cleanSlug
      ) {
        return mapDirectoryBusinessToStore(biz);
      }
    }
  } catch {}

  return null;
}

/**
 * Obtiene una tienda pública unificada por slug (Neon Nora Market + Portal Nexativa).
 */
export async function getMarketStoreBySlug(slug: string): Promise<MarketStore | null> {
  const cleanSlug = decodeURIComponent(slug || "").trim().toLowerCase();
  if (!cleanSlug) return null;

  let neonStore: MarketStore | null = null;

  // 1) Intentar desde Neon DB
  const sql = getNeonSql();
  if (sql) {
    try {
      await ensureNeonMarketSchema(sql);
      const stores = (await sql`
        SELECT * FROM nexativa_market_stores
        WHERE slug = ${cleanSlug} AND is_active = TRUE
        LIMIT 1
      `) as Array<Record<string, any>>;

      if (stores.length > 0) {
        const listingsRows = (await sql`
          SELECT * FROM nexativa_market_listings
          WHERE store_slug = ${cleanSlug}
          ORDER BY is_featured DESC, updated_at DESC
        `) as Array<Record<string, any>>;

        neonStore = normalizeStoreRow(stores[0], listingsRows.map(normalizeListingRow));
      }
    } catch (err) {
      console.warn("[getMarketStoreBySlug Neon Error]:", err);
    }
  }

  // Si en Neon existe y tiene portal_store_id, fusionar también sus productos de Supabase `products`
  if (neonStore?.portal_store_id) {
    try {
      const { data: portalProducts } = await supabaseAdmin
        .from("products")
        .select("*")
        .eq("store_id", neonStore.portal_store_id)
        .order("created_at", { ascending: false });

      if (portalProducts && portalProducts.length > 0) {
        const mappedPortal = mapSupabasePortalStore(
          { id: neonStore.portal_store_id, name: neonStore.name, whatsapp: neonStore.whatsapp },
          portalProducts
        );
        const existingIds = new Set((neonStore.listings || []).map((l) => l.external_id));
        const extra = (mappedPortal.listings || []).filter((l) => !existingIds.has(l.external_id));
        neonStore.listings = [...(neonStore.listings || []), ...extra];
      }
    } catch {}
  }

  if (neonStore) return neonStore;

  // 2) Fallback Supabase nora_market_stores
  try {
    const { data: sbStore, error } = await supabaseAdmin
      .from("nora_market_stores")
      .select("*")
      .eq("slug", cleanSlug)
      .eq("is_active", true)
      .maybeSingle();

    if (!error && sbStore) {
      const { data: sbListings } = await supabaseAdmin
        .from("nora_market_listings")
        .select("*")
        .eq("store_slug", cleanSlug)
        .order("is_featured", { ascending: false })
        .order("updated_at", { ascending: false });

      return normalizeStoreRow(
        sbStore,
        (sbListings || []).map((row: any) => normalizeListingRow(row))
      );
    }
  } catch {}

  // 3) Portal Nexativa (`stores` + `directory_businesses`)
  const portalStore = await findPortalStoreBySlug(cleanSlug);
  if (portalStore) {
    try {
      portalStore.qr_data_url = await generateStoreQrDataUrl(portalStore.store_url);
    } catch {}
    return portalStore;
  }

  return null;
}

/**
 * Lista de forma unificada TODAS las tiendas activas y avisos destacados
 * (Nora Market Neon DB + Portal Shop + Guía Comercial) sin duplicados.
 */
export async function getMarketDirectoryData(): Promise<{
  stores: MarketStore[];
  featuredListings: MarketListing[];
}> {
  const storesMap = new Map<string, MarketStore>();
  const seenPortalIds = new Set<string>();
  const seenPhoneNameKeys = new Set<string>();
  const listingsList: MarketListing[] = [];

  const registerStore = (store: MarketStore) => {
    if (storesMap.has(store.slug)) return;
    if (store.portal_store_id) seenPortalIds.add(store.portal_store_id);
    const key = `${store.phone_normalized || "nophone"}::${slugifyStoreName(store.name)}`;
    seenPhoneNameKeys.add(key);
    storesMap.set(store.slug, store);
  };

  // 1) Neon DB (`nexativa_market_stores` + `nexativa_market_listings`)
  const sql = getNeonSql();
  if (sql) {
    try {
      await ensureNeonMarketSchema(sql);
      const neonStores = (await sql`
        SELECT * FROM nexativa_market_stores
        WHERE is_active = TRUE
        ORDER BY synced_at DESC
        LIMIT 150
      `) as Array<Record<string, any>>;

      const neonListings = (await sql`
        SELECT * FROM nexativa_market_listings
        ORDER BY is_featured DESC, updated_at DESC
        LIMIT 120
      `) as Array<Record<string, any>>;

      const listingsBySlug = new Map<string, MarketListing[]>();
      for (const row of neonListings) {
        const normalized = normalizeListingRow(row);
        listingsList.push(normalized);
        const arr = listingsBySlug.get(normalized.store_slug) || [];
        arr.push(normalized);
        listingsBySlug.set(normalized.store_slug, arr);
      }

      for (const s of neonStores) {
        const slug = String(s.slug);
        registerStore(normalizeStoreRow(s, listingsBySlug.get(slug) || []));
      }
    } catch (err) {
      console.warn("[getMarketDirectoryData Neon Error]:", err);
    }
  }

  // 2) Supabase `nora_market_stores` (respaldo si Neon no estuvo disponible)
  try {
    const { data: sbStores } = await supabaseAdmin
      .from("nora_market_stores")
      .select("*")
      .eq("is_active", true)
      .order("synced_at", { ascending: false })
      .limit(100);

    if (sbStores && sbStores.length > 0) {
      const { data: sbListings } = await supabaseAdmin
        .from("nora_market_listings")
        .select("*")
        .order("is_featured", { ascending: false })
        .order("updated_at", { ascending: false })
        .limit(80);

      const sbListingsBySlug = new Map<string, MarketListing[]>();
      for (const row of sbListings || []) {
        const normalized = normalizeListingRow(row);
        if (!listingsList.some((l) => l.id === normalized.id)) {
          listingsList.push(normalized);
        }
        const arr = sbListingsBySlug.get(normalized.store_slug) || [];
        arr.push(normalized);
        sbListingsBySlug.set(normalized.store_slug, arr);
      }

      for (const s of sbStores) {
        const slug = String(s.slug);
        if (!storesMap.has(slug)) {
          registerStore(normalizeStoreRow(s, sbListingsBySlug.get(slug) || []));
        }
      }
    }
  } catch {}

  // 3) Supabase Portal Shop (`stores` + `products`)
  try {
    const { data: portalStores } = await supabaseAdmin
      .from("stores")
      .select("*, products(*)")
      .order("created_at", { ascending: false });

    for (const st of portalStores || []) {
      if (seenPortalIds.has(String(st.id))) continue;
      const mapped = mapSupabasePortalStore(st, st.products || []);
      const dedupeKey = `${mapped.phone_normalized || "nophone"}::${slugifyStoreName(mapped.name)}`;
      if (seenPhoneNameKeys.has(dedupeKey)) continue;

      registerStore(mapped);
      for (const prodListing of mapped.listings || []) {
        if (!listingsList.some((l) => l.id === prodListing.id)) {
          listingsList.push(prodListing);
        }
      }
    }
  } catch (err) {
    console.warn("[getMarketDirectoryData Portal Stores Notice]:", err);
  }

  // 4) Supabase Guía Comercial (`directory_businesses` activas)
  try {
    const { data: dirBusinesses } = await supabaseAdmin
      .from("directory_businesses")
      .select("*")
      .eq("status", "ACTIVE")
      .order("created_at", { ascending: false })
      .limit(100);

    for (const biz of dirBusinesses || []) {
      if (seenPortalIds.has(String(biz.id))) continue;
      const mapped = mapDirectoryBusinessToStore(biz);
      const dedupeKey = `${mapped.phone_normalized || "nophone"}::${slugifyStoreName(mapped.name)}`;
      if (seenPhoneNameKeys.has(dedupeKey)) continue;
      registerStore(mapped);
    }
  } catch (err) {
    console.warn("[getMarketDirectoryData Directory Notice]:", err);
  }

  return {
    stores: Array.from(storesMap.values()),
    featuredListings: listingsList,
  };
}
