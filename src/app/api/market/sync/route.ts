import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import {
  findStoresByPhone,
  getMarketDirectoryData,
  getMarketStoreBySlug,
  MarketSyncMode,
  SyncListingInput,
  SyncSellerInput,
  upsertMarketStoreSync,
} from "@/lib/market/db";
import { normalizeWhatsAppDigits } from "@/lib/market/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AUTO_ACTIVATION_THRESHOLD = 10;

function validateBearerSecret(
  req: NextRequest
): { ok: true } | { ok: false; status: number; error: string } {
  const expectedSecret = process.env.NEXORA_SYNC_SECRET;
  if (!expectedSecret || !expectedSecret.trim()) {
    console.error("[Market Sync] NEXORA_SYNC_SECRET no está configurado en el entorno.");
    return {
      ok: false,
      status: 500,
      error: "NEXORA_SYNC_SECRET no configurado en el servidor.",
    };
  }

  const authHeader = req.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1]) {
    return { ok: false, status: 401, error: "Header Authorization Bearer requerido." };
  }

  const providedBuf = Buffer.from(match[1].trim(), "utf8");
  const expectedBuf = Buffer.from(expectedSecret.trim(), "utf8");

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return { ok: false, status: 401, error: "Token de sincronización inválido." };
  }

  return { ok: true };
}

/**
 * POST /api/market/sync
 * Identidad sin requisitos fiscales (phone_normalized + store_slug).
 * Soporta:
 * - mode: "merge" (vincula nuevos avisos a tienda existente, volviéndola polirubro si suma categorías)
 * - mode: "create_secondary" (alta guiada de tienda secundaria bajo el mismo phone_normalized)
 * - Si el teléfono ya tiene >=1 tienda y llega sin `mode` ni `targetSlug`, devuelve `requiresStoreChoice: true`.
 */
export async function POST(req: NextRequest) {
  const auth = validateBearerSecret(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ ok: false, error: "Cuerpo JSON inválido." }, { status: 400 });
    }

    const seller: SyncSellerInput =
      body.seller && typeof body.seller === "object"
        ? body.seller
        : {
            id: body.sellerId ?? body.seller_id ?? body.id,
            sellerId: body.sellerId ?? body.seller_id,
            name: body.sellerName ?? body.seller_name ?? body.name,
            businessName:
              body.businessName ?? body.business_name ?? body.storeName ?? body.store_name,
            ownerName: body.ownerName ?? body.owner_name,
            slug: body.slug ?? body.storeSlug ?? body.store_slug,
            description: body.description,
            category: body.category ?? body.rubro,
            city: body.city ?? body.location,
            neighborhood: body.neighborhood ?? body.barrio,
            address: body.address,
            whatsapp: body.whatsapp ?? body.phone,
            phone: body.phone,
            phoneNormalized: body.phoneNormalized ?? body.phone_normalized,
            email: body.email,
            instagram: body.instagram,
            logoUrl: body.logoUrl ?? body.logo_url,
            bannerUrl: body.bannerUrl ?? body.banner_url,
            taxId: body.taxId ?? body.tax_id ?? body.cuit ?? body.cuil,
          };

    const rawPhone =
      seller.phoneNormalized ||
      seller.phone_normalized ||
      seller.whatsapp ||
      seller.phone ||
      body.phoneNormalized ||
      body.phone_normalized ||
      body.whatsapp ||
      body.phone ||
      "";
    const phoneNormalized = normalizeWhatsAppDigits(rawPhone);

    const rawMode = String(body.mode || "").trim().toLowerCase();
    const mode: MarketSyncMode | undefined =
      rawMode === "merge"
        ? "merge"
        : rawMode === "create_secondary"
        ? "create_secondary"
        : undefined;

    const targetSlug = String(
      body.targetSlug || body.target_slug || body.storeSlug || body.store_slug || ""
    ).trim();

    // Verificar tiendas existentes asociadas a este teléfono
    const existingStores = phoneNormalized ? await findStoresByPhone(phoneNormalized) : [];

    // Si el teléfono ya tiene 1 o más tiendas y llega sin `mode` ni `targetSlug`, pedir elección a Nora
    if (existingStores.length >= 1 && !mode && !targetSlug) {
      return NextResponse.json({
        ok: true,
        requiresStoreChoice: true,
        phoneNormalized,
        existingStores,
      });
    }

    const rawListings: SyncListingInput[] = Array.isArray(body.listings)
      ? body.listings
      : Array.isArray(body.publications)
      ? body.publications
      : Array.isArray(body.products)
      ? body.products
      : Array.isArray(body.items)
      ? body.items
      : [];

    const approvedListings = rawListings.filter((item) => {
      if (!item || typeof item !== "object") return false;
      const st = String(item.status || "approved").toLowerCase();
      return !["rejected", "deleted", "archived", "draft", "pending", "suspended"].includes(st);
    });

    const explicitCount =
      body.approvedCount ??
      body.approved_count ??
      body.publicationsCount ??
      body.publications_count ??
      body.count ??
      body.totalApproved;

    const approvedCount =
      typeof explicitCount === "number" && Number.isFinite(explicitCount)
        ? explicitCount
        : typeof explicitCount === "string" && !Number.isNaN(Number(explicitCount))
        ? Number(explicitCount)
        : approvedListings.length;

    const manualActivation = Boolean(
      body.manualActivation ??
        body.manual_activation ??
        body.forceActivate ??
        body.force_activate ??
        body.activatedByCopilot ??
        body.activated_by_copilot ??
        body.copilotOverride
    );

    const sellerDisplayName =
      seller.businessName ||
      seller.business_name ||
      seller.storeName ||
      seller.store_name ||
      seller.name ||
      (mode === "merge" && existingStores[0]?.name) ||
      "";

    if (!sellerDisplayName.trim() && mode !== "merge") {
      return NextResponse.json(
        { ok: false, error: "Se requiere el nombre comercial del vendedor o tienda." },
        { status: 400 }
      );
    }

    // Para nueva primera tienda sin modo guiado ni merge, exigir >=10 publicaciones o activación manual
    if (
      mode !== "create_secondary" &&
      mode !== "merge" &&
      !targetSlug &&
      approvedCount < AUTO_ACTIVATION_THRESHOLD &&
      !manualActivation
    ) {
      return NextResponse.json(
        {
          ok: false,
          activated: false,
          approvedCount,
          requiredCount: AUTO_ACTIVATION_THRESHOLD,
          remaining: AUTO_ACTIVATION_THRESHOLD - approvedCount,
          message: `El vendedor tiene ${approvedCount}/${AUTO_ACTIVATION_THRESHOLD} publicaciones aprobadas. Alcanza ${AUTO_ACTIVATION_THRESHOLD} publicaciones o activa manualmente desde el Copiloto para habilitar la tienda pública.`,
        },
        { status: 200 }
      );
    }

    const resolvedMode: MarketSyncMode | undefined =
      mode || (targetSlug ? "merge" : undefined);

    const activationSource =
      resolvedMode === "create_secondary"
        ? "guided_secondary"
        : manualActivation
        ? "copilot_manual"
        : "auto_10_listings";

    const result = await upsertMarketStoreSync({
      seller: {
        ...seller,
        phoneNormalized: phoneNormalized || seller.phoneNormalized,
        whatsapp: phoneNormalized || seller.whatsapp,
      },
      listings: approvedListings,
      approvedCount,
      activationSource,
      mode: resolvedMode,
      targetSlug: targetSlug || (resolvedMode === "merge" ? existingStores[0]?.slug : undefined),
      sourceOrigin: "nora_market_wa",
    });

    return NextResponse.json({
      ok: true,
      activated: true,
      mode: resolvedMode || "default",
      storeSlug: result.storeSlug,
      slug: result.storeSlug,
      storeUrl: result.storeUrl,
      qrDataUrl: result.qrDataUrl,
      phoneNormalized: result.store.phone_normalized,
      isPolirubro: result.isPolirubro,
      categories: result.categories,
      approvedCount: result.store.approved_count,
      listingsSynced: result.listingsSynced,
      activationSource,
      persistedTo: result.persistedTo,
    });
  } catch (err: any) {
    console.error("[POST /api/market/sync Error]:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Error interno sincronizando tienda." },
      { status: 500 }
    );
  }
}

/**
 * GET /api/market/sync?slug=... | ?phone=...
 * Consulta autenticada de tiendas por teléfono normalizado, slug o listado general.
 */
export async function GET(req: NextRequest) {
  const auth = validateBearerSecret(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  try {
    const phone = req.nextUrl.searchParams.get("phone");
    if (phone) {
      const phoneNormalized = normalizeWhatsAppDigits(phone);
      const existingStores = await findStoresByPhone(phoneNormalized);
      return NextResponse.json({
        ok: true,
        phoneNormalized,
        existingStores,
      });
    }

    const slug = req.nextUrl.searchParams.get("slug");
    if (slug) {
      const store = await getMarketStoreBySlug(slug);
      if (!store) {
        return NextResponse.json({ ok: false, error: "Tienda no encontrada." }, { status: 404 });
      }
      return NextResponse.json({
        ok: true,
        storeSlug: store.slug,
        storeUrl: store.store_url,
        qrDataUrl: store.qr_data_url,
        store,
      });
    }

    const directory = await getMarketDirectoryData();
    return NextResponse.json({
      ok: true,
      totalStores: directory.stores.length,
      totalListings: directory.featuredListings.length,
      stores: directory.stores.map((s) => ({
        slug: s.slug,
        name: s.name,
        phoneNormalized: s.phone_normalized,
        sourceOrigin: s.source_origin,
        isPolirubro: s.is_polirubro,
        approvedCount: s.approved_count,
        storeUrl: s.store_url,
        syncedAt: s.synced_at,
      })),
    });
  } catch (err: any) {
    console.error("[GET /api/market/sync Error]:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Error consultando sincronización." },
      { status: 500 }
    );
  }
}
