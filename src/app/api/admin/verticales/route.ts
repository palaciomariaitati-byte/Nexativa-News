import { NextRequest, NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { getStaffRole } from "@/app/admin/actions";
import supabaseAdmin from "@/lib/supabase/admin";
import { normalizeWhatsAppDigits } from "@/lib/market/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export interface VerticalRecord {
  id: string;
  vertical: string;
  title: string;
  contact_name: string;
  whatsapp: string;
  zone: string;
  price?: string | null;
  description?: string | null;
  status?: string;
  created_at?: string;
}

export async function GET() {
  const role = await getStaffRole();
  if (!role) {
    return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }

  const oficios: VerticalRecord[] = [];
  const alquileres: VerticalRecord[] = [];
  let groupsConfig: Record<string, { jid: string; inviteUrl: string; label: string }> = {
    market: { jid: "", inviteUrl: "", label: "Nora Market Ituzaingó" },
    oficios: { jid: "", inviteUrl: "", label: "Oficios y Empleos Ituzaingó" },
    alquileres: { jid: "", inviteUrl: "", label: "Alquileres Verificados Ituzaingó" },
  };

  // 1) Leer verticales_registros desde Neon DB (si existe)
  const dbUrl = process.env.DATABASE_URL;
  if (dbUrl && dbUrl.trim()) {
    const sql = neon(dbUrl.trim());
    try {
      const rows = (await sql`
        SELECT * FROM verticales_registros
        ORDER BY created_at DESC
        LIMIT 80
      `) as Array<Record<string, any>>;

      for (const r of rows) {
        const vert = String(r.vertical || r.tipo || "").toLowerCase();
        const item: VerticalRecord = {
          id: String(r.id),
          vertical: vert || "oficios",
          title: String(r.titulo || r.title || r.oficio || r.nombre || "Registro WhatsApp"),
          contact_name: String(r.nombre || r.contact_name || r.vendedor_nombre || "Vecino de Ituzaingó"),
          whatsapp: normalizeWhatsAppDigits(r.whatsapp || r.telefono || r.phone || ""),
          zone: String(r.zona || r.barrio || r.location || "Ituzaingó, Corrientes"),
          price: r.precio ? String(r.precio) : null,
          description: r.descripcion || r.description || null,
          status: String(r.estado || r.status || "pendiente"),
          created_at: r.created_at ? new Date(r.created_at).toISOString() : undefined,
        };

        if (vert.includes("alquiler") || vert.includes("inmueble") || vert.includes("cabana")) {
          alquileres.push(item);
        } else {
          oficios.push(item);
        }
      }
    } catch {
      // Tabla opcional aún no creada en Neon
    }
  }

  // 2) Leer configuración persistida de grupos WhatsApp desde Supabase agency_settings
  try {
    const { data: settingsRow } = await supabaseAdmin
      .from("agency_settings")
      .select("value")
      .eq("key", "nora_wa_groups_config")
      .maybeSingle();

    if (settingsRow?.value) {
      const parsed = JSON.parse(settingsRow.value);
      if (parsed && typeof parsed === "object") {
        groupsConfig = { ...groupsConfig, ...parsed };
      }
    }
  } catch {}

  // 3) Conteos actuales del portal
  let counts = {
    jobProfiles: 0,
    directoryBusinesses: 0,
    properties: 0,
  };

  try {
    const [jp, dbiz, props] = await Promise.all([
      supabaseAdmin.from("job_profiles").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("directory_businesses").select("id", { count: "exact", head: true }).eq("status", "ACTIVE"),
      supabaseAdmin.from("properties_for_rent").select("id", { count: "exact", head: true }),
    ]);
    counts = {
      jobProfiles: jp.count || 0,
      directoryBusinesses: dbiz.count || 0,
      properties: props.count || 0,
    };
  } catch {}

  return NextResponse.json({
    ok: true,
    oficios,
    alquileres,
    groupsConfig,
    counts,
  });
}

export async function POST(req: NextRequest) {
  const role = await getStaffRole();
  if (!role) {
    return NextResponse.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const action = String(body.action || "");

    if (action === "sync_oficio") {
      const item: VerticalRecord = body.item;
      if (!item || !item.title) {
        return NextResponse.json({ ok: false, error: "Datos de oficio incompletos." }, { status: 400 });
      }

      await supabaseAdmin.from("directory_businesses").insert([
        {
          name: item.contact_name || item.title,
          category: item.title,
          description: item.description || `Prestador de ${item.title} en ${item.zone}.`,
          address: item.zone,
          city: "Ituzaingó",
          province: "Corrientes",
          whatsapp: item.whatsapp,
          phone: item.whatsapp,
          tier: "BRONCE",
          status: "ACTIVE",
          is_verified: true,
        },
      ]);

      return NextResponse.json({ ok: true, message: "Sincronizado con Guía Comercial y Oficios." });
    }

    if (action === "sync_alquiler") {
      const item: VerticalRecord = body.item;
      if (!item || !item.title) {
        return NextResponse.json({ ok: false, error: "Datos de alquiler incompletos." }, { status: 400 });
      }

      const parsedPrice = parseFloat(String(item.price || "0").replace(/[^\d.]/g, "")) || 0;

      await supabaseAdmin.from("properties_for_rent").insert([
        {
          title: item.title,
          description: item.description || `Propiedad publicada vía Nora WhatsApp en ${item.zone}.`,
          location: item.zone || "Ituzaingó, Corrientes",
          price_per_day: parsedPrice,
          owner_name: item.contact_name,
          owner_whatsapp: item.whatsapp,
          status: "verified",
          property_type: "Alquiler",
        },
      ]);

      return NextResponse.json({ ok: true, message: "Propiedad sincronizada con /guia/inmuebles." });
    }

    if (action === "save_groups") {
      const groups = body.groupsConfig;
      if (!groups || typeof groups !== "object") {
        return NextResponse.json({ ok: false, error: "Configuración inválida." }, { status: 400 });
      }

      await supabaseAdmin
        .from("agency_settings")
        .upsert({ key: "nora_wa_groups_config", value: JSON.stringify(groups) });

      return NextResponse.json({ ok: true, message: "Grupos de WhatsApp guardados." });
    }

    return NextResponse.json({ ok: false, error: "Acción no reconocida." }, { status: 400 });
  } catch (err: any) {
    console.error("[POST /api/admin/verticales Error]:", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Error procesando sincronización." },
      { status: 500 }
    );
  }
}
