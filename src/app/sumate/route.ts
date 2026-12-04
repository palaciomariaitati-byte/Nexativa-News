import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const DEFAULT_NORA_WA_NUMBER = "5492994620854";

function normalizeWaPhone(raw?: string | null): string {
  const digits = String(raw || "").replace(/\D/g, "");
  return digits.length >= 10 ? digits : DEFAULT_NORA_WA_NUMBER;
}

/**
 * Redirección HTTP limpia del Enlace Único Inteligente hacia el chat privado de Nora en WhatsApp.
 */
export async function GET(request: NextRequest) {
  const noraPhone = normalizeWaPhone(
    process.env.NORA_WA_NUMBER || process.env.NEXT_PUBLIC_NORA_WA_NUMBER
  );

  const customText = request.nextUrl.searchParams.get("text")?.trim();
  const targetUrl = customText
    ? `https://wa.me/${noraPhone}?text=${encodeURIComponent(customText.slice(0, 180))}`
    : `https://wa.me/${noraPhone}?text=Hola%20Nora,%20quiero%20sumarme`;

  return NextResponse.redirect(targetUrl, {
    status: 307,
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
