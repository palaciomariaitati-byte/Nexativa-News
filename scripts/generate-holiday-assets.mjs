/**
 * Generador autónomo de assets navideños (SVG + PNG) para el Canal de WhatsApp de Nexativa News.
 * Ejecutar con: node scripts/generate-holiday-assets.mjs
 */
import fs from "node:fs/promises";
import path from "node:path";
import zlib from "node:zlib";

const OUT_DIR = path.resolve(process.cwd(), "public", "holiday-kit");

// --- Pure Node PNG encoder (RGBA -> PNG) ---
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function renderFestiveRaster(width, height, isSquare) {
  const buf = Buffer.alloc(width * height * 4);
  const cx = width / 2;
  const cy = height / 2;
  const maxR = Math.hypot(cx, cy);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy) / maxR;

      // Fondo degradado navideño elegante (rojo carmesí profundo -> verde pino nocturno)
      let r = lerp(74, 10, dist);
      let g = lerp(16, 28, dist);
      let b = lerp(24, 22, dist);

      // Marco dorado sutil
      const border = Math.min(x, y, width - 1 - x, height - 1 - y);
      const pad = isSquare ? 28 : 24;
      if (border >= pad && border <= pad + 4) {
        r = 212;
        g = 175;
        b = 55;
      }

      // Halo dorado central
      const halo = Math.exp(-Math.pow(dist * 2.4, 2));
      r = Math.min(255, r + halo * 58);
      g = Math.min(255, g + halo * 42);
      b = Math.min(255, b + halo * 12);

      // Estrella / destello navideño superior
      const sx = x - cx;
      const sy = y - (isSquare ? height * 0.24 : height * 0.22);
      const starR = Math.hypot(sx, sy);
      if (starR < 36) {
        const glow = Math.max(0, 1 - starR / 36);
        const cross = Math.abs(sx) < 4 || Math.abs(sy) < 4 ? 1 : 0.4;
        r = Math.min(255, r + 255 * glow * cross);
        g = Math.min(255, g + 220 * glow * cross);
        b = Math.min(255, b + 110 * glow * cross);
      }

      // Emblema circular dorado central
      const ringR = isSquare ? width * 0.28 : height * 0.28;
      const ringDist = Math.abs(Math.hypot(dx, dy) - ringR);
      if (ringDist < 3.5) {
        r = 232;
        g = 196;
        b = 84;
      }

      buf[idx] = Math.round(r);
      buf[idx + 1] = Math.round(g);
      buf[idx + 2] = Math.round(b);
      buf[idx + 3] = 255;
    }
  }
  return encodePng(width, height, buf);
}

const AVATAR_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1080" width="1080" height="1080">
  <defs>
    <radialGradient id="bg" cx="50%" cy="40%" r="70%">
      <stop offset="0%" stop-color="#5b111b"/>
      <stop offset="55%" stop-color="#142920"/>
      <stop offset="100%" stop-color="#09110e"/>
    </radialGradient>
    <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fde68a"/>
      <stop offset="50%" stop-color="#d4af37"/>
      <stop offset="100%" stop-color="#b45309"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="1080" fill="url(#bg)"/>
  <rect x="44" y="44" width="992" height="992" rx="96" fill="none" stroke="url(#gold)" stroke-width="8" opacity="0.85"/>
  <circle cx="540" cy="540" r="340" fill="none" stroke="url(#gold)" stroke-width="4" stroke-dasharray="10 14" opacity="0.55"/>
  <!-- Estrella navideña -->
  <path d="M540 165 L558 222 L615 240 L558 258 L540 315 L522 258 L465 240 L522 222 Z" fill="url(#gold)"/>
  <text x="540" y="510" text-anchor="middle" font-family="Georgia, serif" font-size="112" font-weight="700" letter-spacing="10" fill="url(#gold)">NEXATIVA</text>
  <text x="540" y="610" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="68" font-weight="300" letter-spacing="22" fill="#ffffff">NEWS</text>
  <rect x="310" y="675" width="460" height="58" rx="29" fill="#991b1b" stroke="#facc15" stroke-width="2.5"/>
  <text x="540" y="714" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="28" font-weight="700" letter-spacing="4" fill="#fef3c7">EDICIÓN NAVIDAD 2026</text>
  <text x="540" y="840" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="26" fill="#d1fae5" opacity="0.85">ITUZAINGÓ · CORRIENTES · NEA</text>
</svg>`;

const BANNER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900">
  <defs>
    <linearGradient id="bgH" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#3f0c14"/>
      <stop offset="50%" stop-color="#0f241b"/>
      <stop offset="100%" stop-color="#1b1408"/>
    </linearGradient>
    <linearGradient id="goldH" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#fef08a"/>
      <stop offset="50%" stop-color="#d4af37"/>
      <stop offset="100%" stop-color="#f59e0b"/>
    </linearGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#bgH)"/>
  <rect x="36" y="36" width="1528" height="828" rx="40" fill="none" stroke="url(#goldH)" stroke-width="5" opacity="0.75"/>
  <path d="M800 110 L814 156 L860 170 L814 184 L800 230 L786 184 L740 170 L786 156 Z" fill="url(#goldH)"/>
  <text x="800" y="355" text-anchor="middle" font-family="Georgia, serif" font-size="116" font-weight="700" letter-spacing="14" fill="url(#goldH)">NEXATIVA NEWS</text>
  <text x="800" y="435" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="38" font-weight="600" letter-spacing="6" fill="#fef3c7">CANAL OFICIAL DE WHATSAPP · EDICIÓN NAVIDAD</text>
  <rect x="430" y="505" width="740" height="74" rx="37" fill="#991b1b" stroke="#facc15" stroke-width="2.5"/>
  <text x="800" y="553" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="30" font-weight="700" fill="#ffffff">Noticias de Ituzaingó, Corrientes, NEA y Especial Fiestas</text>
  <text x="800" y="675" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="28" fill="#a7f3d0">Creá tu motivo navideño 9:16 gratis en www.nexativanews.com.ar/especiales/motivos-navidad</text>
  <text x="800" y="750" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="24" fill="#fde68a" opacity="0.85">whatsapp.com/channel/0029Vb7NoraMarket</text>
</svg>`;

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.writeFile(path.join(OUT_DIR, "avatar-navidad-nexativa.svg"), AVATAR_SVG, "utf8");
  await fs.writeFile(path.join(OUT_DIR, "banner-canal-navidad-nexativa.svg"), BANNER_SVG, "utf8");

  const avatarPng = renderFestiveRaster(512, 512, true);
  const bannerPng = renderFestiveRaster(1200, 630, false);
  await fs.writeFile(path.join(OUT_DIR, "avatar-navidad-nexativa.png"), avatarPng);
  await fs.writeFile(path.join(OUT_DIR, "banner-canal-navidad-nexativa.png"), bannerPng);

  console.log("[Holiday Kit] Assets generados en:", OUT_DIR);
}

main().catch((err) => {
  console.error("[Holiday Kit] Error:", err);
  process.exit(1);
});
