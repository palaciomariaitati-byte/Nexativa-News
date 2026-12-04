import fs from "node:fs/promises";
import { createReadStream } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { NextRequest, NextResponse } from "next/server";
import { resolveNexativaMediaRoot } from "@/lib/tvPlaylist";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_FOLDERS = new Set(["spot-oficial", "tv-playlist"]);

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ folder: string; filename: string }> }
) {
  const { folder, filename } = await context.params;
  if (!ALLOWED_FOLDERS.has(folder)) {
    return NextResponse.json({ error: "Carpeta inválida" }, { status: 404 });
  }

  const rawFile = decodeURIComponent(filename || "");
  if (!rawFile || rawFile.includes("..") || rawFile.includes("\\") || rawFile.includes("/")) {
    return NextResponse.json({ error: "Ruta inválida" }, { status: 400 });
  }
  const safeFile = path.basename(rawFile);
  if (!/\.(mp4|webm)$/i.test(safeFile)) {
    return NextResponse.json({ error: "Formato inválido" }, { status: 404 });
  }

  const folderRoot = path.resolve(resolveNexativaMediaRoot(), folder);
  const fullPath = path.resolve(folderRoot, safeFile);
  if (!fullPath.startsWith(`${folderRoot}${path.sep}`)) {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }
  const stat = await fs.stat(fullPath).catch(() => null);
  if (!stat || !stat.isFile()) {
    return NextResponse.json({ error: "Video no encontrado" }, { status: 404 });
  }

  const contentType = safeFile.toLowerCase().endsWith(".webm") ? "video/webm" : "video/mp4";
  const fileSize = stat.size;
  const range = req.headers.get("range");

  if (range) {
    const match = range.match(/bytes=(\d+)-(\d*)/);
    if (match) {
      const start = Math.min(Number(match[1]), Math.max(0, fileSize - 1));
      const end = match[2] ? Math.min(Number(match[2]), fileSize - 1) : fileSize - 1;
      const chunkSize = end - start + 1;
      const nodeStream = createReadStream(fullPath, { start, end });
      const webStream = Readable.toWeb(nodeStream) as ReadableStream;
      return new NextResponse(webStream, {
        status: 206,
        headers: {
          "Content-Range": `bytes ${start}-${end}/${fileSize}`,
          "Accept-Ranges": "bytes",
          "Content-Length": String(chunkSize),
          "Content-Type": contentType,
          "Cache-Control": "no-store",
        },
      });
    }
  }

  const nodeStream = createReadStream(fullPath);
  const webStream = Readable.toWeb(nodeStream) as ReadableStream;
  return new NextResponse(webStream, {
    status: 200,
    headers: {
      "Content-Length": String(fileSize),
      "Accept-Ranges": "bytes",
      "Content-Type": contentType,
      "Cache-Control": "no-store",
    },
  });
}
