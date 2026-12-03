import { NextRequest, NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { getStaffRole } from "@/app/admin/actions";
import {
  ensureNeonMarketSchema,
  getMarketDirectoryData,
  getMarketStoreBySlug,
  upsertMarketStoreSync,
} from "@/lib/market/db";
import { normalizeWhatsAppDigits } from "@/lib/market/types";
import supabaseAdmin from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const role = await getStaffRole();
  if (!role) {
    return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }

  try {
    const { stores, featuredListings } = await getMarketDirectoryData();
    return NextResponse.json({
      ok: true,
      stores,
      totalListings: featuredListings.length,
    });
  } catch (err: any) {
    console.error("[GET /api/admin/market-stores Error]:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Error cargando tiendas unificadas" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const role = await getStaffRole();
  if (!role) {
    return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const action = String(body.action || "create_store");

    if (action === "create_store" || action === "create_secondary") {
      const name = String(body.name || "").trim();
      if (!name) {
        return NextResponse.json(
          { ok: false, error: "El nombre comercial es obligatorio." },
          { status: 400 }
        );
      }

      const phoneNorm = normalizeWhatsAppDigits(body.whatsapp || body.phone || "");
      const isSecondary = action === "create_secondary" || body.mode === "create_secondary";

      const result = await upsertMarketStoreSync({
        seller: {
          name: body.owner_name || name,
          businessName: name,
          ownerName: body.owner_name || undefined,
          slug: body.slug || undefined,
          category: body.category || "Comercio Local",
          description: body.description || undefined,
          neighborhood: body.neighborhood || undefined,
          city: body.city || "Ituzaingó, Corrientes",
          address: body.address || undefined,
          whatsapp: phoneNorm || body.whatsapp || undefined,
          phone: body.phone || phoneNorm || undefined,
          phoneNormalized: phoneNorm || undefined,
          instagram: body.instagram || undefined,
          logoUrl: body.logo_url || undefined,
          bannerUrl: body.banner_url || undefined,
          taxId: body.tax_id || undefined, // opcional
        },
        listings: [],
        approvedCount: 0,
        activationSource: isSecondary ? "guided_secondary" : "portal_admin",
        mode: isSecondary ? "create_secondary" : undefined,
        sourceOrigin: "portal_nexativa",
      });

      return NextResponse.json({
        ok: true,
        store: result.store,
        storeSlug: result.storeSlug,
        storeUrl: result.storeUrl,
        qrDataUrl: result.qrDataUrl,
      });
    }

    if (action === "add_listing") {
      const storeSlug = String(body.storeSlug || "").trim();
      const title = String(body.title || "").trim();
      if (!storeSlug || !title) {
        return NextResponse.json(
          { ok: false, error: "storeSlug y title son obligatorios." },
          { status: 400 }
        );
      }

      const existing = await getMarketStoreBySlug(storeSlug);
      if (!existing) {
        return NextResponse.json(
          { ok: false, error: "Tienda no encontrada." },
          { status: 404 }
        );
      }

      const result = await upsertMarketStoreSync({
        seller: {
          id: existing.seller_id,
          businessName: existing.name,
          slug: existing.slug,
          category: existing.category,
          whatsapp: existing.whatsapp || undefined,
          phoneNormalized: existing.phone_normalized || undefined,
          city: existing.city,
          neighborhood: existing.neighborhood || undefined,
        },
        listings: [
          {
            externalId: body.externalId || `admin_${Date.now()}`,
            title,
            description: body.description || "",
            price: body.price ?? 0,
            currency: body.currency || "ARS",
            category: body.category || existing.category,
            condition: body.condition || undefined,
            imageUrl: body.image_url || undefined,
            isFeatured: Boolean(body.is_featured),
            status: "approved",
          },
        ],
        approvedCount: (existing.approved_count || 0) + 1,
        activationSource: existing.activation_source || "portal_admin",
        mode: "merge",
        targetSlug: existing.slug,
        sourceOrigin: existing.source_origin,
        portalStoreId: existing.portal_store_id || null,
      });

      return NextResponse.json({
        ok: true,
        store: result.store,
        isPolirubro: result.isPolirubro,
      });
    }

    if (action === "delete_listing") {
      const listingId = String(body.listingId || "").trim();
      const storeSlug = String(body.storeSlug || "").trim();
      if (!listingId) {
        return NextResponse.json({ ok: false, error: "listingId requerido." }, { status: 400 });
      }

      const dbUrl = process.env.DATABASE_URL;
      if (dbUrl && dbUrl.trim()) {
        const sql = neon(dbUrl.trim());
        await ensureNeonMarketSchema(sql);
        await sql`DELETE FROM nexativa_market_listings WHERE id = ${listingId}`;
        if (storeSlug) {
          await sql`
            UPDATE nexativa_market_stores
            SET approved_count = (SELECT COUNT(*)::int FROM nexativa_market_listings WHERE store_slug = ${storeSlug})
            WHERE slug = ${storeSlug}
          `;
        }
      }

      try {
        await supabaseAdmin.from("nora_market_listings").delete().eq("id", listingId);
      } catch {}

      return NextResponse.json({ ok: true });
    }

    if (action === "delete_store") {
      const slug = String(body.slug || "").trim();
      const portalStoreId = body.portalStoreId ? String(body.portalStoreId) : null;

      if (portalStoreId && !portalStoreId.startsWith("guia_")) {
        await supabaseAdmin.from("stores").delete().eq("id", portalStoreId);
      }

      const dbUrl = process.env.DATABASE_URL;
      if (dbUrl && dbUrl.trim() && slug) {
        const sql = neon(dbUrl.trim());
        await ensureNeonMarketSchema(sql);
        await sql`DELETE FROM nexativa_market_stores WHERE slug = ${slug}`;
      }

      if (slug) {
        try {
          await supabaseAdmin.from("nora_market_stores").delete().eq("slug", slug);
        } catch {}
      }

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: "Acción no reconocida." }, { status: 400 });
  } catch (err: any) {
    console.error("[POST /api/admin/market-stores Error]:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Error procesando acción de tienda." },
      { status: 500 }
    );
  }
}
