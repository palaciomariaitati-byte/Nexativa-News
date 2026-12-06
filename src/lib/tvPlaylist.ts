import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

export const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;
const PURGE_INTERVAL_MS = 15 * 60 * 1000;
const DEFAULT_SPOT_FILENAME = "Spot-20s-NexativaNews-NoraIA.webm";
const ALLOWED_EXT_REGEX = /\.(mp4|webm)$/i;

export type TvNewsCategory = "Local" | "Provincial";

export interface TvPlaylistItem {
  id: string;
  order?: number;
  title: string;
  category: TvNewsCategory;
  fileName: string;
  uploadedAt: string;
  expiresAt: string;
  sizeBytes?: number;
}

export interface TvPlaylistManifest {
  spotFileName: string;
  spotUpdatedAt: string;
  spotVersion?: number;
  items: TvPlaylistItem[];
}

export function resolveNexativaMediaRoot(baseRoot?: string): string {
  const envRoot = process.env.NEXATIVA_MEDIA_ROOT || process.env.NEXATIVA_NEWS_ROOT;
  if (envRoot) {
    return path.resolve(envRoot, "public", "media");
  }
  if (baseRoot) {
    return path.resolve(baseRoot, "public", "media");
  }
  return path.resolve(process.cwd(), "public", "media");
}

function getPaths(mediaRoot?: string) {
  const root = mediaRoot || resolveNexativaMediaRoot();
  const spotDir = path.join(root, "spot-oficial");
  const playlistDir = path.join(root, "tv-playlist");
  const manifestPath = path.join(playlistDir, "playlist.json");
  return { root, spotDir, playlistDir, manifestPath };
}

function resolveVideoExtension(originalFileName: string, mimeType = ""): string | null {
  const extMatch = String(originalFileName || "").match(ALLOWED_EXT_REGEX);
  if (extMatch) return `.${extMatch[1].toLowerCase()}`;
  const mime = String(mimeType || "").toLowerCase();
  if (mime.includes("webm")) return ".webm";
  if (mime.includes("mp4")) return ".mp4";
  return null;
}

function sanitizeBaseFileName(rawName: string, fallbackExt = ".mp4"): string {
  const extMatch = String(rawName || "").match(ALLOWED_EXT_REGEX);
  const ext = extMatch ? `.${extMatch[1].toLowerCase()}` : fallbackExt;
  const stem = path
    .basename(String(rawName || "video"), path.extname(String(rawName || "")))
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `${stem || "noticia"}-${Date.now()}${ext}`;
}

function normalizeOrderedItems(items: TvPlaylistItem[]): TvPlaylistItem[] {
  return [...items]
    .sort((a, b) => {
      const oa = Number.isFinite(Number(a.order)) ? Number(a.order) : Number.MAX_SAFE_INTEGER;
      const ob = Number.isFinite(Number(b.order)) ? Number(b.order) : Number.MAX_SAFE_INTEGER;
      if (oa !== ob) return oa - ob;
      return Date.parse(a.uploadedAt || "") - Date.parse(b.uploadedAt || "");
    })
    .map((item, idx) => ({
      ...item,
      order: Number.isFinite(Number(item.order)) && Number(item.order) > 0 ? Number(item.order) : idx + 1,
    }));
}

export async function ensureTvMediaDirs(mediaRoot?: string) {
  const { spotDir, playlistDir } = getPaths(mediaRoot);
  await fs.mkdir(spotDir, { recursive: true });
  await fs.mkdir(playlistDir, { recursive: true });
}

async function detectSpotFileName(spotDir: string, preferred?: string): Promise<string> {
  try {
    const files = await fs.readdir(spotDir);
    if (preferred && files.includes(preferred)) return preferred;
    const videoFile = files.find((f) => ALLOWED_EXT_REGEX.test(f));
    return videoFile || preferred || DEFAULT_SPOT_FILENAME;
  } catch {
    return preferred || DEFAULT_SPOT_FILENAME;
  }
}

export async function readManifest(mediaRoot?: string): Promise<TvPlaylistManifest> {
  await ensureTvMediaDirs(mediaRoot);
  const { spotDir, manifestPath } = getPaths(mediaRoot);

  try {
    const raw = await fs.readFile(manifestPath, "utf8");
    const parsed = JSON.parse(raw) as Partial<TvPlaylistManifest>;
    const spotFileName = await detectSpotFileName(spotDir, parsed.spotFileName);
    const spotUpdatedAt = parsed.spotUpdatedAt || new Date().toISOString();
    return {
      spotFileName,
      spotUpdatedAt,
      spotVersion: Number(parsed.spotVersion) || Date.parse(spotUpdatedAt) || Date.now(),
      items: normalizeOrderedItems(Array.isArray(parsed.items) ? parsed.items : []),
    };
  } catch {
    const spotFileName = await detectSpotFileName(spotDir, DEFAULT_SPOT_FILENAME);
    const nowIso = new Date().toISOString();
    const initial: TvPlaylistManifest = {
      spotFileName,
      spotUpdatedAt: nowIso,
      spotVersion: Date.now(),
      items: [],
    };
    await writeManifest(initial, mediaRoot);
    return initial;
  }
}

const snapshotCache = new Map<string, { ts: number; data: any }>();
const snapshotInFlight = new Map<string, Promise<any>>();
const SNAPSHOT_TTL_MS = 3000;

function invalidateTvSnapshotCache() {
  snapshotCache.clear();
}

export async function writeManifest(manifest: TvPlaylistManifest, mediaRoot?: string): Promise<void> {
  await ensureTvMediaDirs(mediaRoot);
  const { manifestPath } = getPaths(mediaRoot);
  const tmpPath = `${manifestPath}.${process.pid}.${crypto.randomBytes(3).toString("hex")}.tmp`;
  await fs.writeFile(tmpPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  await fs.rename(tmpPath, manifestPath);
  invalidateTvSnapshotCache();
}

/**
 * Elimina automáticamente videos de noticias en `tv-playlist/` que superaron las 24h.
 * Nunca toca `spot-oficial/`.
 */
export async function purgeExpiredTvVideos(mediaRoot?: string): Promise<{
  purgedCount: number;
  activeCount: number;
  removedFiles: string[];
}> {
  const { playlistDir } = getPaths(mediaRoot);
  const manifest = await readManifest(mediaRoot);
  const nowMs = Date.now();
  const kept: TvPlaylistItem[] = [];
  const removedFiles: string[] = [];

  for (const item of manifest.items) {
    const uploadedMs = Date.parse(item.uploadedAt || "");
    const expiresMs = Date.parse(item.expiresAt || "") || (Number.isFinite(uploadedMs) ? uploadedMs + TWENTY_FOUR_HOURS_MS : 0);

    if (!expiresMs || expiresMs <= nowMs) {
      if (item.fileName && ALLOWED_EXT_REGEX.test(item.fileName)) {
        const target = path.join(playlistDir, path.basename(item.fileName));
        await fs.rm(target, { force: true }).catch(() => {});
        removedFiles.push(path.basename(item.fileName));
      }
      continue;
    }

    // Si el archivo ya no existe en disco, descartarlo también del manifest
    const fullPath = path.join(playlistDir, path.basename(item.fileName));
    try {
      await fs.access(fullPath);
      kept.push(item);
    } catch {
      removedFiles.push(path.basename(item.fileName));
    }
  }

  // Limpiar archivos huérfanos en tv-playlist/ con más de 24h (sin tocar playlist.json ni spot-oficial/)
  const keptNames = new Set(kept.map((k) => path.basename(k.fileName)));
  try {
    const entries = await fs.readdir(playlistDir);
    for (const file of entries) {
      if (file === "playlist.json") continue;
      if (!ALLOWED_EXT_REGEX.test(file)) continue;
      if (keptNames.has(file)) continue;
      const fullPath = path.join(playlistDir, file);
      const stat = await fs.stat(fullPath).catch(() => null);
      if (stat && nowMs - stat.mtimeMs >= TWENTY_FOUR_HOURS_MS) {
        await fs.rm(fullPath, { force: true }).catch(() => {});
        removedFiles.push(file);
      }
    }
  } catch {
    // Ignore readdir errors
  }

  const renumbered = kept.map((item, idx) => ({ ...item, order: idx + 1 }));
  if (removedFiles.length > 0 || kept.length !== manifest.items.length) {
    try {
      await writeManifest({ ...manifest, items: renumbered }, mediaRoot);
      console.info(`[TV-AutoPurge] Eliminados ${removedFiles.length} video(s) vencidos (>24h):`, removedFiles);
    } catch {
      // En entornos read-only (ej. Vercel serverless) ignoramos escritura en disco
    }
  }

  return {
    purgedCount: removedFiles.length,
    activeCount: renumbered.length,
    removedFiles,
  };
}

export async function getTvPlaylistSnapshot(mediaRoot?: string, apiMediaPrefix = "/api/tv-media") {
  const cacheKey = `${mediaRoot || "default"}|${apiMediaPrefix}`;
  const cached = snapshotCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < SNAPSHOT_TTL_MS) {
    return cached.data;
  }
  const existingFlight = snapshotInFlight.get(cacheKey);
  if (existingFlight) {
    return existingFlight;
  }

  const job = (async () => {
    const purge = await purgeExpiredTvVideos(mediaRoot);
    const manifest = await readManifest(mediaRoot);
    const { spotDir } = getPaths(mediaRoot);

    let spotExists = false;
    let spotSizeBytes = 0;
    try {
      const stat = await fs.stat(path.join(spotDir, path.basename(manifest.spotFileName)));
      spotExists = stat.isFile();
      spotSizeBytes = stat.size;
    } catch {
      spotExists = false;
    }

    const nowMs = Date.now();
    const spotV = Number(manifest.spotVersion || Date.parse(manifest.spotUpdatedAt || "") || nowMs);
    const items = normalizeOrderedItems(manifest.items)
      .map((item, idx) => {
        const expiresMs = Date.parse(item.expiresAt);
        const remainingMs = Math.max(0, expiresMs - nowMs);
        const itemV = Date.parse(item.uploadedAt || "") || nowMs;
        return {
          ...item,
          order: idx + 1,
          url: `${apiMediaPrefix}/tv-playlist/${encodeURIComponent(path.basename(item.fileName))}?v=${itemV}`,
          publicUrl: `/media/tv-playlist/${encodeURIComponent(path.basename(item.fileName))}?v=${itemV}`,
          remainingMs,
        };
      })
      .filter((i) => i.remainingMs > 0);

    const payload = {
      ok: true,
      spot: {
        fileName: manifest.spotFileName,
        exists: spotExists,
        sizeBytes: spotSizeBytes,
        updatedAt: manifest.spotUpdatedAt,
        spotVersion: spotV,
        url: spotExists
          ? `${apiMediaPrefix}/spot-oficial/${encodeURIComponent(path.basename(manifest.spotFileName))}?v=${spotV}`
          : null,
        publicUrl: spotExists
          ? `/media/spot-oficial/${encodeURIComponent(path.basename(manifest.spotFileName))}?v=${spotV}`
          : null,
      },
      items,
      activeCount: items.length,
      lastPurge: purge,
      serverTime: new Date(nowMs).toISOString(),
    };
    snapshotCache.set(cacheKey, { ts: Date.now(), data: payload });
    return payload;
  })().finally(() => {
    snapshotInFlight.delete(cacheKey);
  });

  snapshotInFlight.set(cacheKey, job);
  return job;
}

export async function addNewsVideoToPlaylist({
  title,
  category,
  originalFileName,
  mimeType = "",
  buffer,
  mediaRoot,
}: {
  title: string;
  category: TvNewsCategory;
  originalFileName: string;
  mimeType?: string;
  buffer: Buffer;
  mediaRoot?: string;
}) {
  const resolvedExt = resolveVideoExtension(originalFileName, mimeType);
  if (!resolvedExt) {
    throw new Error("Solo se permiten videos en formato .mp4 o .webm.");
  }
  await ensureTvMediaDirs(mediaRoot);
  const { playlistDir } = getPaths(mediaRoot);
  const safeName = sanitizeBaseFileName(originalFileName, resolvedExt);
  const fullPath = path.join(playlistDir, safeName);
  await fs.writeFile(fullPath, buffer);

  const manifest = await readManifest(mediaRoot);
  const existingOrdered = normalizeOrderedItems(manifest.items);
  const nextOrder =
    existingOrdered.length > 0
      ? Math.max(...existingOrdered.map((it, idx) => Number(it.order) || idx + 1)) + 1
      : 1;

  const now = new Date();
  const expires = new Date(now.getTime() + TWENTY_FOUR_HOURS_MS);
  const item: TvPlaylistItem = {
    id: crypto.randomUUID(),
    order: nextOrder,
    title: String(title || "Informe Nora Periodista").trim().slice(0, 120),
    category: category === "Provincial" ? "Provincial" : "Local",
    fileName: safeName,
    uploadedAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    sizeBytes: buffer.length,
  };

  manifest.items = [...existingOrdered, item];
  await writeManifest(manifest, mediaRoot);
  return item;
}

export async function replaceOfficialSpot({
  originalFileName,
  mimeType = "",
  buffer,
  mediaRoot,
}: {
  originalFileName: string;
  mimeType?: string;
  buffer: Buffer;
  mediaRoot?: string;
}) {
  const ext = resolveVideoExtension(originalFileName, mimeType);
  if (!ext) {
    throw new Error("El Spot Oficial debe estar en formato .mp4 o .webm.");
  }
  await ensureTvMediaDirs(mediaRoot);
  const { spotDir } = getPaths(mediaRoot);
  const safeSpotName = `Spot-Oficial-NexativaNews-NoraIA${ext}`;

  // Limpiar spots anteriores para no acumular archivos pesados sin uso
  const existingFiles = await fs.readdir(spotDir).catch(() => []);
  for (const oldFile of existingFiles) {
    if (oldFile !== safeSpotName && ALLOWED_EXT_REGEX.test(oldFile)) {
      await fs.rm(path.join(spotDir, oldFile), { force: true }).catch(() => {});
    }
  }

  await fs.writeFile(path.join(spotDir, safeSpotName), buffer);
  const manifest = await readManifest(mediaRoot);
  manifest.spotFileName = safeSpotName;
  manifest.spotUpdatedAt = new Date().toISOString();
  manifest.spotVersion = Date.now();
  await writeManifest(manifest, mediaRoot);
  return manifest;
}

export async function removeNewsVideoById(id: string, mediaRoot?: string) {
  const { playlistDir } = getPaths(mediaRoot);
  const manifest = await readManifest(mediaRoot);
  const target = manifest.items.find((i) => i.id === id);
  if (!target) {
    return { removed: false };
  }

  await fs.rm(path.join(playlistDir, path.basename(target.fileName)), { force: true }).catch(() => {});
  manifest.items = normalizeOrderedItems(manifest.items.filter((i) => i.id !== id)).map((it, idx) => ({
    ...it,
    order: idx + 1,
  }));
  await writeManifest(manifest, mediaRoot);
  return { removed: true, item: target };
}

export function ensureTvPurgeScheduler(mediaRoot?: string) {
  const g = globalThis as typeof globalThis & { __nexativaTvPurgeInterval?: NodeJS.Timeout };
  if (g.__nexativaTvPurgeInterval) return;

  const initTimer = setTimeout(() => {
    void purgeExpiredTvVideos(mediaRoot).catch((e) =>
      console.warn("[TV-AutoPurge] Error en limpieza inicial:", e?.message)
    );
  }, 1500);
  initTimer.unref?.();

  g.__nexativaTvPurgeInterval = setInterval(() => {
    void purgeExpiredTvVideos(mediaRoot).catch((e) =>
      console.warn("[TV-AutoPurge] Error en ciclo 15m:", e?.message)
    );
  }, PURGE_INTERVAL_MS);
  g.__nexativaTvPurgeInterval.unref?.();
}
