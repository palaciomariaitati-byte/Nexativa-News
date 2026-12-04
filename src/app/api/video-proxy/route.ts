import { NextResponse } from "next/server";
import {
  assertSafePublicHttpUrl,
  checkRateLimit,
  getClientIp,
} from "@/lib/securityHardening";

export const dynamic = "force-dynamic";

const MAX_PROXY_BYTES = 25 * 1024 * 1024; // 25 MB máx

export async function GET(request: Request) {
  const rl = checkRateLimit(`video-proxy:${getClientIp(request)}`, 40, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: "Límite de solicitudes excedido." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const videoUrl = searchParams.get("url");

    if (!videoUrl) {
      return NextResponse.json(
        { success: false, error: "La URL del video es requerida (?url=...)." },
        { status: 400 }
      );
    }

    const safety = await assertSafePublicHttpUrl(videoUrl);
    if (!safety.safe) {
      return NextResponse.json(
        { success: false, error: `URL bloqueada por seguridad: ${safety.reason}` },
        { status: 403 }
      );
    }

    const response = await fetch(safety.url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });

    if (response.status >= 300 && response.status < 400) {
      return NextResponse.json(
        { success: false, error: "Redirección bloqueada por política anti-SSRF." },
        { status: 403 }
      );
    }

    if (!response.ok) {
      return NextResponse.json(
        { success: false, error: `No se pudo descargar el video original (${response.status}).` },
        { status: response.status }
      );
    }

    const contentLength = Number(response.headers.get("content-length") || 0);
    if (Number.isFinite(contentLength) && contentLength > MAX_PROXY_BYTES) {
      return NextResponse.json(
        { success: false, error: "El archivo supera el límite permitido (25 MB)." },
        { status: 413 }
      );
    }

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_PROXY_BYTES) {
      return NextResponse.json(
        { success: false, error: "El archivo supera el límite permitido (25 MB)." },
        { status: 413 }
      );
    }

    const contentType = response.headers.get("Content-Type") || "video/mp4";
    const headers = new Headers();
    headers.set("Content-Type", contentType);
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Cache-Control", "public, max-age=3600");
    headers.set("Content-Length", arrayBuffer.byteLength.toString());

    return new Response(arrayBuffer, { status: 200, headers });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.name === "TimeoutError" ? "Timeout obteniendo video remoto." : err?.message || "Error interno." },
      { status: 502 }
    );
  }
}
