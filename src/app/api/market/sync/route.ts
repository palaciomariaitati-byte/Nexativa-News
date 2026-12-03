import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import {
  getMarketDirectoryData,
  getMarketStoreBySlug,
  SyncListingInput,
  SyncSellerInput,
  upsertMarketStoreSync,
} from "@/lib/market/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AUTO_ACTIVATION_THRESHOLD = 10;

function validateBearerSecret(req: NextRequest): { ok: true } | { ok: false; status: number; error: string } {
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

  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return { ok: false, status: 401, error: "Token de sincronización inválido." };
  }

  return { ok: true };
}

/**
 * POST /api/market/sync
 * Recibe datos del vendedor, publicaciones aprobadas y conteo desde Nora Market (Neon DB).
 * Cuando alcanza 10 publicaciones (o recibe activación manual desde el Copiloto),
 * crea/actualiza la tienda con su slug único y devuelve { ok: true, storeUrl, qrDataUrl }.
 */
export async function POST(req: NextRequest) {
  const auth = validateBearerSecret(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { ok: false, error: "Cuerpo JSON inválido." },
        { status: 400 }
      );
    }

    // Soportar payload anidado (`seller: {...}`) o plano desde Nora Market / Copiloto
    const seller: SyncSellerInput =
      body.seller && typeof body.seller === "object"
        ? body.seller
        : {
            id: body.sellerId ?? body.seller_id ?? body.id,
            sellerId: body.sellerId ?? body.seller_id,
            name: body.sellerName ?? body.seller_name ?? body.name,
            businessName: body.businessName ?? body.business_name ?? body.storeName ?? body.store_name,
            ownerName: body.ownerName ?? body.owner_name,
            slug: body.slug ?? body.storeSlug ?? body.store_slug,
            description: body.description,
            category: body.category,
            city: body.city ?? body.location,
            address: body.address,
            whatsapp: body.whatsapp ?? body.phone,
            phone: body.phone,
            email: body.email,
            instagram: body.instagram,
            logoUrl: body.logoUrl ?? body.logo_url,
            bannerUrl: body.bannerUrl ?? body.banner_url,
          };

    const sellerDisplayName =
      seller.businessName ||
      seller.business_name ||
      seller.storeName ||
      seller.store_name ||
      seller.name;

    if (!sellerDisplayName || !sellerDisplayName.trim()) {
      return NextResponse.json(
        { ok: false, error: "Se requiere el nombre del vendedor o comercio." },
        { status: 400 }
      );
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

    if (approvedCount < AUTO_ACTIVATION_THRESHOLD && !manualActivation) {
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

    const activationSource = manualActivation ? "copilot_manual" : "auto_10_listings";

    const result = await upsertMarketStoreSync({
      seller,
      listings: approvedListings,
      approvedCount,
      activationSource,
    });

    return NextResponse.json({
      ok: true,
      activated: true,
      slug: result.store.slug,
      storeUrl: result.storeUrl,
      qrDataUrl: result.qrDataUrl,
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
 * GET /api/market/sync?slug=...
 * Consulta autenticada del estado de sincronización de una tienda o listado general.
 */
export async function GET(req: NextRequest) {
  const auth = validateBearerSecret(req);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  try {
    const slug = req.nextUrl.searchParams.get("slug");
    if (slug) {
      const store = await getMarketStoreBySlug(slug);
      if (!store) {
        return NextResponse.json({ ok: false, error: "Tienda no encontrada." }, { status: 404 });
      }
      return NextResponse.json({
        ok: true,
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
