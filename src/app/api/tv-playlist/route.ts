import { NextRequest, NextResponse } from "next/server";
import { assertAdminOrInternalAuth } from "@/lib/securityHardening";
import {
  addNewsVideoToPlaylist,
  ensureTvPurgeScheduler,
  getTvPlaylistSnapshot,
  purgeExpiredTvVideos,
  removeNewsVideoById,
  replaceOfficialSpot,
  type TvNewsCategory,
} from "@/lib/tvPlaylist";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  ensureTvPurgeScheduler();
  try {
    const snapshot = await getTvPlaylistSnapshot();
    return NextResponse.json(snapshot, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: (err as Error).message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const denied = await assertAdminOrInternalAuth(req);
  if (denied) return denied;
  ensureTvPurgeScheduler();
  try {
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      const body = await req.json().catch(() => ({}));
      if (body?.action === "purge") {
        const purge = await purgeExpiredTvVideos();
        const snapshot = await getTvPlaylistSnapshot();
        return NextResponse.json({ ok: true, purge, snapshot });
      }
      return NextResponse.json({ ok: false, error: "Acción JSON inválida" }, { status: 400 });
    }

    const form = await req.formData();
    const action = String(form.get("action") || "upload-news");

    if (action === "purge") {
      const purge = await purgeExpiredTvVideos();
      const snapshot = await getTvPlaylistSnapshot();
      return NextResponse.json({ ok: true, purge, snapshot });
    }

    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "Falta adjuntar un archivo de video (.mp4 o .webm)." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    if (buffer.length === 0) {
      return NextResponse.json({ ok: false, error: "El archivo está vacío." }, { status: 400 });
    }

    if (action === "replace-spot") {
      await replaceOfficialSpot({
        originalFileName: file.name,
        mimeType: file.type,
        buffer,
      });
      const snapshot = await getTvPlaylistSnapshot();
      return NextResponse.json({ ok: true, action, snapshot });
    }

    const title = String(form.get("title") || "").trim();
    if (!title) {
      return NextResponse.json(
        { ok: false, error: "Ingresá el título de la noticia." },
        { status: 400 }
      );
    }
    const rawCat = String(form.get("category") || "Local");
    const category: TvNewsCategory = rawCat === "Provincial" ? "Provincial" : "Local";

    const item = await addNewsVideoToPlaylist({
      title,
      category,
      originalFileName: file.name,
      mimeType: file.type,
      buffer,
    });
    const snapshot = await getTvPlaylistSnapshot();
    return NextResponse.json({ ok: true, action: "upload-news", item, snapshot });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: (err as Error).message },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const denied = await assertAdminOrInternalAuth(req);
  if (denied) return denied;
  try {
    let id = req.nextUrl.searchParams.get("id") || "";
    if (!id) {
      const body = await req.json().catch(() => ({}));
      id = String(body?.id || "");
    }
    if (!id) {
      return NextResponse.json({ ok: false, error: "Falta id del video." }, { status: 400 });
    }
    const result = await removeNewsVideoById(id);
    const snapshot = await getTvPlaylistSnapshot();
    return NextResponse.json({ ok: result.removed, ...result, snapshot });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: (err as Error).message },
      { status: 500 }
    );
  }
}
