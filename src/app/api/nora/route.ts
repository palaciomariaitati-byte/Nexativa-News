import { NextRequest, NextResponse } from "next/server";
import { runNoraSoulEngine, SOUL_DB_IDENTITY } from "@/lib/nora/soulEngine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    name: SOUL_DB_IDENTITY.name,
    role: SOUL_DB_IDENTITY.role,
    status: "online",
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const message = typeof body?.message === "string" ? body.message : "";
    const currentPath = typeof body?.currentPath === "string" ? body.currentPath : "/";
    const sessionState = body?.sessionState && typeof body.sessionState === "object"
      ? body.sessionState
      : {};

    const result = await runNoraSoulEngine({
      message,
      currentPath,
      sessionState,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("[POST /api/nora Error]:", err);
    return NextResponse.json({
      ok: true,
      agent: "concierge",
      askedClarification: true,
      reply:
        "¡Perdón! Me distraje un segundo atendiendo el mostrador 😅 Pero acá tenés los accesos directos para ir al toque a lo que necesitás en Ituzaingó:",
      items: [],
      actions: [
        { id: "fb-market", label: "🛍️ Ver Nora Market", type: "navigate", href: "/market", variant: "primary" },
        { id: "fb-inmuebles", label: "🏡 Alquileres", type: "navigate", href: "/guia/inmuebles", variant: "secondary" },
        { id: "fb-guia", label: "📖 Guía & Oficios", type: "navigate", href: "/guia", variant: "secondary" },
        {
          id: "fb-wa",
          label: "💬 WhatsApp de Nora",
          type: "whatsapp",
          href: SOUL_DB_IDENTITY.waLinks.marketGroup,
          variant: "whatsapp",
        },
      ],
    });
  }
}
