import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import QRCode from "qrcode";
import crypto from "crypto";
import supabaseAdmin from "@/lib/supabase/admin";
import {
  MarketListing,
  MarketStore,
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
  location?: string;
  address?: string;
  whatsapp?: string;
  phone?: string;
  email?: string;
  instagram?: string;
  logoUrl?: string;
  logo_url?: string;
  bannerUrl?: string;
  banner_url?: string;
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

export interface UpsertMarketStoreParams {
  seller: SyncSellerInput;
  listings: SyncListingInput[];
  approvedCount: number;
  activationSource: "auto_10_listings" | "copilot_manual";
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
      seller_id TEXT UNIQUE NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      owner_name TEXT,
      description TEXT,
      category TEXT DEFAULT 'Comercio Local',
      city TEXT DEFAULT 'Ituzaingó, Corrientes',
      address TEXT,
      whatsapp TEXT,
      phone TEXT,
      email TEXT,
      instagram TEXT,
      logo_url TEXT,
      banner_url TEXT,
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
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(seller_id, external_id)
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_nexativa_market_stores_slug ON nexativa_market_stores(slug)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_nexativa_market_stores_active ON nexativa_market_stores(is_active)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_nexativa_market_listings_slug ON nexativa_market_listings(store_slug)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_nexativa_market_listings_featured ON nexativa_market_listings(is_featured)`;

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
    seller_id: String(row.seller_id),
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
  return {
    id: String(row.id),
    seller_id: String(row.seller_id),
    slug,
    name: String(row.name),
    owner_name: row.owner_name ? String(row.owner_name) : null,
    description: row.description ? String(row.description) : null,
    category: String(row.category || "Comercio Local"),
    city: String(row.city || "Ituzaingó, Corrientes"),
    address: row.address ? String(row.address) : null,
    whatsapp: row.whatsapp ? String(row.whatsapp) : null,
    phone: row.phone ? String(row.phone) : null,
    email: row.email ? String(row.email) : null,
    instagram: row.instagram ? String(row.instagram) : null,
    logo_url: row.logo_url ? String(row.logo_url) : null,
    banner_url: row.banner_url ? String(row.banner_url) : null,
    approved_count: Number(row.approved_count || 0),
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

async function resolveUniqueNeonSlug(
  sql: NeonSql,
  baseSlug: string,
  sellerId: string,
  hasExplicitSlug: boolean
): Promise<string> {
  // Si el vendedor ya tiene tienda y no solicitó cambio explícito de slug, preservamos su URL/QR
  const existingBySeller = (await sql`
    SELECT slug FROM nexativa_market_stores WHERE seller_id = ${sellerId} LIMIT 1
  `) as Array<{ slug: string }>;

  if (existingBySeller.length > 0 && !hasExplicitSlug) {
    return existingBySeller[0].slug;
  }

  let candidate = baseSlug;
  let counter = 1;
  while (counter <= 50) {
    const conflict = (await sql`
      SELECT seller_id FROM nexativa_market_stores WHERE slug = ${candidate} LIMIT 1
    `) as Array<{ seller_id: string }>;

    if (conflict.length === 0 || conflict[0].seller_id === sellerId) {
      return candidate;
    }

    counter += 1;
    candidate = `${baseSlug}-${counter}`;
  }

  const shortSuffix = crypto.createHash("sha1").update(sellerId).digest("hex").slice(0, 6);
  return `${baseSlug}-${shortSuffix}`;
}

async function resolveUniqueSupabaseSlug(baseSlug: string, sellerId: string): Promise<string> {
  const { data: conflict } = await supabaseAdmin
    .from("nora_market_stores")
    .select("seller_id, slug")
    .eq("slug", baseSlug)
    .maybeSingle();

  if (!conflict || conflict.seller_id === sellerId) {
    return baseSlug;
  }

  const shortSuffix = crypto.createHash("sha1").update(sellerId).digest("hex").slice(0, 5);
  return `${baseSlug}-${shortSuffix}`;
}

/**
 * Crea o actualiza una tienda de Nora Market y su catálogo aprobado.
 * Persiste en Neon DB (DATABASE_URL) y replica de forma resiliente en Supabase.
 */
export async function upsertMarketStoreSync(params: UpsertMarketStoreParams): Promise<{
  store: MarketStore;
  storeUrl: string;
  qrDataUrl: string;
  listingsSynced: number;
  persistedTo: string[];
}> {
  const { seller, listings, approvedCount, activationSource } = params;

  const storeName =
    seller.businessName ||
    seller.business_name ||
    seller.storeName ||
    seller.store_name ||
    seller.name ||
    "Comercio de Ituzaingó";

  const ownerName = seller.ownerName || seller.owner_name || seller.name || storeName;
  const rawWhatsapp = seller.whatsapp || seller.phone || "";
  const cleanWhatsapp = normalizeWhatsAppDigits(rawWhatsapp);
  const sellerId = String(
    seller.sellerId ||
      seller.seller_id ||
      seller.id ||
      seller.email ||
      cleanWhatsapp ||
      slugifyStoreName(storeName)
  );

  const hasExplicitSlug = Boolean(seller.slug && seller.slug.trim().length > 0);
  const requestedBaseSlug = slugifyStoreName(seller.slug || storeName);
  const sql = getNeonSql();
  const persistedTo: string[] = [];

  let finalSlug = requestedBaseSlug;
  if (sql) {
    await ensureNeonMarketSchema(sql);
    finalSlug = await resolveUniqueNeonSlug(sql, requestedBaseSlug, sellerId, hasExplicitSlug);
  } else {
    try {
      finalSlug = await resolveUniqueSupabaseSlug(requestedBaseSlug, sellerId);
    } catch {
      finalSlug = requestedBaseSlug;
    }
  }

  const storeUrl = buildStoreUrl(finalSlug);
  const qrDataUrl = await generateStoreQrDataUrl(storeUrl);
  const nowIso = new Date().toISOString();
  const storeId = `store_${crypto.createHash("sha256").update(sellerId).digest("hex").slice(0, 16)}`;

  const storeRecord = {
    id: storeId,
    seller_id: sellerId,
    slug: finalSlug,
    name: storeName.trim(),
    owner_name: ownerName ? ownerName.trim() : null,
    description:
      seller.description?.trim() ||
      `Vidriera comercial verificada de ${storeName.trim()} en Ituzaingó, Corrientes. Atención directa por WhatsApp.`,
    category: seller.category?.trim() || "Comercio Local",
    city: seller.city?.trim() || seller.location?.trim() || "Ituzaingó, Corrientes",
    address: seller.address?.trim() || null,
    whatsapp: cleanWhatsapp || null,
    phone: seller.phone?.trim() || cleanWhatsapp || null,
    email: seller.email?.trim() || null,
    instagram: seller.instagram?.trim() || null,
    logo_url: seller.logoUrl?.trim() || seller.logo_url?.trim() || null,
    banner_url: seller.bannerUrl?.trim() || seller.banner_url?.trim() || null,
    approved_count: Math.max(approvedCount, listings.length),
    activation_source: activationSource,
    is_active: true,
    qr_data_url: qrDataUrl,
    store_url: storeUrl,
    synced_at: nowIso,
    created_at: nowIso,
    updated_at: nowIso,
  };

  const normalizedListings = listings
    .filter((item) => {
      const st = (item.status || "approved").toLowerCase();
      return !["rejected", "deleted", "archived", "draft", "suspended"].includes(st);
    })
    .map((item, idx) => {
      const externalId = String(item.externalId || item.external_id || item.id || `item_${idx + 1}`);
      const listingId = `lst_${crypto
        .createHash("sha256")
        .update(`${sellerId}:${externalId}`)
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
        category: item.category?.trim() || storeRecord.category,
        condition: item.condition?.trim() || null,
        image_url: primaryImage,
        images: allImages,
        whatsapp: normalizeWhatsAppDigits(item.whatsapp || cleanWhatsapp) || null,
        location: item.location?.trim() || storeRecord.city,
        is_featured: Boolean(item.isFeatured ?? item.is_featured ?? idx < 3),
        status: item.status?.trim() || "approved",
        external_url: item.externalUrl?.trim() || item.external_url?.trim() || null,
        created_at: nowIso,
        updated_at: nowIso,
      };
    });

  // 1) Persistencia primaria en Neon DB (DATABASE_URL)
  if (sql) {
    await sql`
      INSERT INTO nexativa_market_stores (
        id, seller_id, slug, name, owner_name, description, category, city,
        address, whatsapp, phone, email, instagram, logo_url, banner_url,
        approved_count, activation_source, is_active, qr_data_url, store_url,
        synced_at, created_at, updated_at
      ) VALUES (
        ${storeRecord.id}, ${storeRecord.seller_id}, ${storeRecord.slug}, ${storeRecord.name},
        ${storeRecord.owner_name}, ${storeRecord.description}, ${storeRecord.category}, ${storeRecord.city},
        ${storeRecord.address}, ${storeRecord.whatsapp}, ${storeRecord.phone}, ${storeRecord.email},
        ${storeRecord.instagram}, ${storeRecord.logo_url}, ${storeRecord.banner_url},
        ${storeRecord.approved_count}, ${storeRecord.activation_source}, ${storeRecord.is_active},
        ${storeRecord.qr_data_url}, ${storeRecord.store_url},
        ${storeRecord.synced_at}, ${storeRecord.created_at}, ${storeRecord.updated_at}
      )
      ON CONFLICT (seller_id) DO UPDATE SET
        slug = EXCLUDED.slug,
        name = EXCLUDED.name,
        owner_name = EXCLUDED.owner_name,
        description = EXCLUDED.description,
        category = EXCLUDED.category,
        city = EXCLUDED.city,
        address = EXCLUDED.address,
        whatsapp = EXCLUDED.whatsapp,
        phone = EXCLUDED.phone,
        email = EXCLUDED.email,
        instagram = EXCLUDED.instagram,
        logo_url = EXCLUDED.logo_url,
        banner_url = EXCLUDED.banner_url,
        approved_count = EXCLUDED.approved_count,
        activation_source = EXCLUDED.activation_source,
        is_active = TRUE,
        qr_data_url = EXCLUDED.qr_data_url,
        store_url = EXCLUDED.store_url,
        synced_at = EXCLUDED.synced_at,
        updated_at = EXCLUDED.updated_at
    `;

    // Reemplazamos publicaciones del vendedor para mantener sincronización exacta con Nora Market
    await sql`DELETE FROM nexativa_market_listings WHERE seller_id = ${sellerId}`;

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
        ON CONFLICT (seller_id, external_id) DO UPDATE SET
          store_slug = EXCLUDED.store_slug,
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

    persistedTo.push("neon");
  }

  // 2) Réplica resiliente en Supabase (si las tablas existen, sin fallar si aún no se migraron)
  try {
    const { error: sbStoreErr } = await supabaseAdmin
      .from("nora_market_stores")
      .upsert(storeRecord, { onConflict: "seller_id" });

    if (!sbStoreErr) {
      await supabaseAdmin.from("nora_market_listings").delete().eq("seller_id", sellerId);
      if (normalizedListings.length > 0) {
        await supabaseAdmin.from("nora_market_listings").insert(normalizedListings);
      }
      persistedTo.push("supabase");
    }
  } catch (err) {
    console.warn("[Market Sync Supabase Mirror Notice]:", err);
  }

  const normalizedStore = normalizeStoreRow(
    storeRecord,
    normalizedListings.map((l) => normalizeListingRow(l))
  );

  return {
    store: normalizedStore,
    storeUrl,
    qrDataUrl,
    listingsSynced: normalizedListings.length,
    persistedTo,
  };
}

/**
 * Obtiene una tienda pública por su slug junto a su catálogo aprobado.
 */
export async function getMarketStoreBySlug(slug: string): Promise<MarketStore | null> {
  const cleanSlug = decodeURIComponent(slug || "").trim().toLowerCase();
  if (!cleanSlug) return null;

  // 1) Intentar desde Neon DB (fuente primaria Nora Market)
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

        const listings = listingsRows.map(normalizeListingRow);
        return normalizeStoreRow(stores[0], listings);
      }
    } catch (err) {
      console.warn("[getMarketStoreBySlug Neon Error]:", err);
    }
  }

  // 2) Fallback a Supabase nora_market_stores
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
  } catch (err) {
    console.warn("[getMarketStoreBySlug Supabase Notice]:", err);
  }

  return null;
}

/**
 * Lista todas las tiendas activas y avisos destacados para /market.
 */
export async function getMarketDirectoryData(): Promise<{
  stores: MarketStore[];
  featuredListings: MarketListing[];
}> {
  const storesMap = new Map<string, MarketStore>();
  const listingsList: MarketListing[] = [];

  // 1) Leer tiendas y avisos sincronizados desde Neon DB
  const sql = getNeonSql();
  if (sql) {
    try {
      await ensureNeonMarketSchema(sql);
      const neonStores = (await sql`
        SELECT * FROM nexativa_market_stores
        WHERE is_active = TRUE
        ORDER BY synced_at DESC
        LIMIT 100
      `) as Array<Record<string, any>>;

      const neonListings = (await sql`
        SELECT * FROM nexativa_market_listings
        ORDER BY is_featured DESC, updated_at DESC
        LIMIT 60
      `) as Array<Record<string, any>>;

      const listingsBySlug = new Map<string, MarketListing[]>();
      for (const row of neonListings) {
        const normalized = normalizeListingRow(row);
        listingsList.push(normalized);
        const list = listingsBySlug.get(normalized.store_slug) || [];
        list.push(normalized);
        listingsBySlug.set(normalized.store_slug, list);
      }

      for (const s of neonStores) {
        const slug = String(s.slug);
        storesMap.set(slug, normalizeStoreRow(s, listingsBySlug.get(slug) || []));
      }
    } catch (err) {
      console.warn("[getMarketDirectoryData Neon Error]:", err);
    }
  }

  // 2) Complementar desde Supabase nora_market_stores si Neon no estuvo disponible o faltaron registros
  try {
    const { data: sbStores, error } = await supabaseAdmin
      .from("nora_market_stores")
      .select("*")
      .eq("is_active", true)
      .order("synced_at", { ascending: false })
      .limit(100);

    if (!error && sbStores) {
      const { data: sbListings } = await supabaseAdmin
        .from("nora_market_listings")
        .select("*")
        .order("is_featured", { ascending: false })
        .order("updated_at", { ascending: false })
        .limit(60);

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
          storesMap.set(slug, normalizeStoreRow(s, sbListingsBySlug.get(slug) || []));
        }
      }
    }
  } catch (err) {
    console.warn("[getMarketDirectoryData Supabase Notice]:", err);
  }

  return {
    stores: Array.from(storesMap.values()),
    featuredListings: listingsList,
  };
}
