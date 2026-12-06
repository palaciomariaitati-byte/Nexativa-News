import { NextResponse } from "next/server";
import { tenantConfig } from "@/lib/tenantConfig";

export const dynamic = "force-dynamic";

export async function GET() {
  const domain = tenantConfig.domain.replace(/\/+$/, "");

  const body = `# ${tenantConfig.siteName}

> ${tenantConfig.tagline} — Cobertura periodística, guía comercial y servicios comunitarios de ${tenantConfig.city}, ${tenantConfig.province}, ${tenantConfig.country} (Litoral Argentino).

## Identidad y Cobertura Regional
- Medio: ${tenantConfig.siteName}
- Dominio oficial: ${domain}
- Área principal de cobertura: ${tenantConfig.city}, ${tenantConfig.province}, ${tenantConfig.country} (Región de Yacyretá y Turismo Paraná)
- Coordenadas geográficas: ${tenantConfig.weatherCoords.lat}, ${tenantConfig.weatherCoords.lon}
- Idioma: Español (es-AR)

## Secciones Principales
- [Portada y Noticias en Vivo](${domain}/): Actualidad local, regional y federal las 24 horas.
- [Sumate / Guía Comercial & Nora Market](${domain}/sumate): Alta de comercios, oficios, alquileres y emprendimientos verificados en ${tenantConfig.city}.
- [Resumen Diario (Daily Brief API)](${domain}/api/daily-brief): Síntesis informativa estructurada del día.
- [Mapa del Sitio (Sitemap XML)](${domain}/sitemap.xml): Índice estructurado de URLs públicas.

## Tecnología y Ecosistema Nexora One Engine
- Motor base: **Nexora One Engine** (arquitectura soberana de automatización editorial y de servicios comunitarios).
- Asistentes editoriales: **${tenantConfig.assistantNames.portal}** (anfitriona del portal), **${tenantConfig.assistantNames.anchor}** (boletines y prensa 24/7) y **${tenantConfig.assistantNames.copilot}** (especialista editorial y de radio).
- Integración comercial: **Nora Market** (atención vecinal por WhatsApp, curaduría de comercios/oficios/alquileres y Canal Oficial de difusión en ${tenantConfig.city}).

## Política de Acceso para Motores de Búsqueda e IA
- Indexación abierta y explícita para Googlebot, Bingbot, GPTBot, ClaudeBot y PerplexityBot.
- Datos estructurados Schema.org (\`NewsMediaOrganization\`, \`WebSite\`, \`FAQPage\`) disponibles en la portada.
`;

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
