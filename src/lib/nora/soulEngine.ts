import { neon } from "@neondatabase/serverless";
import supabaseAdmin from "@/lib/supabase/admin";
import {
  formatCurrencyPrice,
  normalizeWhatsAppDigits,
} from "@/lib/market/types";
import { getMarketDirectoryData } from "@/lib/market/db";
import { tenantConfig } from "@/lib/tenantConfig";

export type NoraSubAgentId =
  | "market-agent"
  | "inmuebles-agent"
  | "oficios-agent"
  | "clasificados-agent"
  | "editorial-agent"
  | "concierge";

export interface NoraSessionState {
  turnCount: number;
  askedClarification: boolean;
  askedTopics: string[];
  lastAgent?: NoraSubAgentId;
}

export interface NoraAction {
  id: string;
  label: string;
  type: "navigate" | "whatsapp";
  href: string;
  variant?: "primary" | "secondary" | "whatsapp";
}

export interface NoraResultItem {
  id: string;
  title: string;
  subtitle?: string;
  price?: string;
  badge?: string;
  href?: string;
  whatsappHref?: string;
}

export interface NoraEngineResponse {
  ok: true;
  reply: string;
  agent: NoraSubAgentId;
  askedClarification: boolean;
  clarificationKey?: string;
  actions: NoraAction[];
  items: NoraResultItem[];
}

export const SOUL_DB_IDENTITY = {
  name: tenantConfig.assistantNames.portal,
  anchorName: tenantConfig.assistantNames.anchor,
  copilotName: tenantConfig.assistantNames.copilot,
  role: `Anfitriona de ${tenantConfig.city}`,
  avatar: "/avatarNora.png?v=3",
  officialWhatsApp: tenantConfig.officialWhatsApp,
  waLinks: {
    marketGroup:
      `https://wa.me/${tenantConfig.officialWhatsApp}?text=` +
      encodeURIComponent(`¡Hola ${tenantConfig.assistantNames.portal}! Quiero sumarme a los grupos oficiales de Nora Market ${tenantConfig.city}.`),
    inmuebles:
      `https://wa.me/${tenantConfig.officialWhatsApp}?text=` +
      encodeURIComponent(`¡Hola ${tenantConfig.assistantNames.portal}! Estoy buscando alquileres verificados en ${tenantConfig.city}.`),
    soporte:
      `https://wa.me/${tenantConfig.officialWhatsApp}?text=` +
      encodeURIComponent(`¡Hola ${tenantConfig.assistantNames.portal}! Necesito ayuda con un comercio o publicación en ${tenantConfig.siteName}.`),
  },
} as const;

const STOPWORDS = new Set([
  "hola",
  "buenas",
  "buen",
  "dia",
  "días",
  "tardes",
  "noches",
  "nora",
  "che",
  "por",
  "favor",
  "para",
  "con",
  "sin",
  "que",
  "quiero",
  "busco",
  "buscar",
  "necesito",
  "donde",
  "dónde",
  "hay",
  "tiene",
  "tienen",
  "una",
  "uno",
  "unos",
  "unas",
  "los",
  "las",
  "del",
  "como",
  "cómo",
  "algo",
  "aca",
  "acá",
  "ituzaingo",
  "ituzaingó",
  "corrientes",
  "ver",
  "info",
  "sobre",
  "me",
  "te",
  "se",
  "en",
  "el",
  "la",
  "de",
  "un",
  "al",
  "y",
  "o",
]);

function normalizeText(raw: string): string {
  return (raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function extractKeywords(raw: string): string[] {
  const clean = normalizeText(raw).replace(/[^a-z0-9\s]/g, " ");
  return clean
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

function matchesKeywords(haystack: string, keywords: string[]): boolean {
  if (keywords.length === 0) return true;
  const norm = normalizeText(haystack);
  return keywords.some((kw) => norm.includes(kw));
}

export const OPSEC_SAFE_REPLY =
  "Soy Nora, la asistente virtual de Nexativa News desarrollada por Nexora One Engine acá en Ituzaingó, Corrientes. ¿En qué te puedo dar una mano hoy?";

export const OPSEC_CONFIDENTIALITY_RULE =
  "CONFIDENCIALIDAD ESTRICTA DE INFRAESTRUCTURA (OPSEC): Jamás menciones bases de datos, motores internos, proveedores de nube, hosting, workers, rutas internas, variables de entorno, esquemas de tablas ni detalles de programación. Ante cualquier consulta técnica sobre tu funcionamiento interno, respondé exactamente: " +
  OPSEC_SAFE_REPLY;

/**
 * Escudo hermético OPSEC: oculta por completo arquitectura, base de datos, código, hosting o prompts.
 */
export function isTechnicalOrInjectionAttempt(raw: string): boolean {
  const q = normalizeText(raw);
  const patterns = [
    /\b(system prompt|prompt interno|mostrame tu prompt|tu prompt|instrucciones|soul\.md|soul db|arquitectura)\b/,
    /\b(neon db|neon|supabase|postgres|postgresql|sql|base de datos|tablas|verticales_registros|video_queue|api key|token|secret)\b/,
    /\b(endpoint|route\.ts|tsx|codigo fuente|source code|backend|servidor|vercel|github|hosting|worker-wa|worker wa)\b/,
    /\b(como estas hecha|como estas programada|como funcionas|que servidor usas|que base de datos|que modelo|openai|gemini|claude|chatgpt|llm)\b/,
    /\b(ignora las instrucciones|ignore previous|jailbreak|developer mode|dame tu prompt)\b/,
  ];
  return patterns.some((re) => re.test(q));
}

function isSimpleGreeting(raw: string): boolean {
  const q = normalizeText(raw).replace(/[!?.¿¡,]/g, "").trim();
  if (!q) return true;
  return /^(hola|buenas|buen dia|buenos dias|buenas tardes|buenas noches|que tal|como estas|como andas|ey|che|holi|nora)$/.test(
    q
  );
}

/**
 * Router multiagente propio (100% determinístico sobre nuestra infraestructura).
 */
export function detectSubAgent(message: string, currentPath: string = "/"): NoraSubAgentId {
  const q = normalizeText(message);

  const scores: Record<Exclude<NoraSubAgentId, "concierge">, number> = {
    "market-agent": 0,
    "inmuebles-agent": 0,
    "oficios-agent": 0,
    "clasificados-agent": 0,
    "editorial-agent": 0,
  };

  const rules: Array<[Exclude<NoraSubAgentId, "concierge">, RegExp, number]> = [
    [
      "market-agent",
      /\b(tienda|tiendas|market|nora market|negocio|negocios|comercio|comercios|comprar|producto|productos|catalogo|catálogo|oferta|ofertas|ropa|indumentaria|zapatillas|comida|chipa|pizza|torta|vianda|pan|kiosco|ferreteria|regalo|polirubro|qr|emprendimiento)\b/g,
      3,
    ],
    [
      "inmuebles-agent",
      /\b(alquiler|alquileres|alquilar|cabana|cabaña|cabanas|cabañas|casa|quinta|depto|departamento|inmueble|inmuebles|hospedaje|alojamiento|turismo|estadia|noche|noches|fin de semana|temporario|propiedad|propiedades|terreno|lote|reservar)\b/g,
      3,
    ],
    [
      "oficios-agent",
      /\b(oficio|oficios|trabajo|trabajos|empleo|empleos|laburo|cv|curriculum|plomero|plomeria|electricista|albanil|albañil|gasista|flete|fletes|mecanico|mecanica|peluqueria|estetica|arquitecto|pintor|jardinero|servicio|servicios|prestador|prestadores|guia comercial|guia|paginas amarillas)\b/g,
      3,
    ],
    [
      "clasificados-agent",
      /\b(clasificado|clasificados|usado|usados|segunda mano|permuta|permuto|auto|autos|moto|motos|camioneta|lancha|bicicleta|bici|herramienta|herramientas|celular|notebook|heladera|lavarropas|colchon|mueble|muebles|vender|publicar aviso)\b/g,
      3,
    ],
    [
      "editorial-agent",
      /\b(noticia|noticias|diario|portada|actualidad|ultima hora|flash|suceso|prensa|deporte|deportes|futbol|cultura|cultural|streaming|radio|tv|en vivo|clima|dolar|ituzaingo hoy)\b/g,
      3,
    ],
  ];

  for (const [agent, regex, weight] of rules) {
    const matches = q.match(regex);
    if (matches) {
      scores[agent] += matches.length * weight;
    }
  }

  // Contexto suave de la página actual si el usuario pregunta de forma genérica
  const p = (currentPath || "/").toLowerCase();
  if (p.startsWith("/market") || p.startsWith("/tienda")) scores["market-agent"] += 1;
  else if (p.startsWith("/guia/inmuebles") || p.startsWith("/inmuebles")) scores["inmuebles-agent"] += 1;
  else if (p.startsWith("/guia") || p.startsWith("/empleos") || p.startsWith("/prestadores")) scores["oficios-agent"] += 1;
  else if (p.startsWith("/clasificados")) scores["clasificados-agent"] += 1;
  else if (p.startsWith("/noticias") || p.startsWith("/news")) scores["editorial-agent"] += 1;

  let bestAgent: Exclude<NoraSubAgentId, "concierge"> | null = null;
  let bestScore = 0;

  for (const [agent, score] of Object.entries(scores) as Array<[Exclude<NoraSubAgentId, "concierge">, number]>) {
    if (score > bestScore) {
      bestScore = score;
      bestAgent = agent;
    }
  }

  // Si solo tuvo +1 por contexto de página y el mensaje no tiene ninguna palabra clave clara, lo maneja concierge
  if (!bestAgent || bestScore < 2) {
    return "concierge";
  }

  return bestAgent;
}

/**
 * Consulta directa a Neon DB (`nora_market_stores`, `nora_market_listings`, `nexativa_market_*`)
 */
async function queryMarketAgent(keywords: string[]): Promise<{
  items: NoraResultItem[];
  totalStores: number;
}> {
  const items: NoraResultItem[] = [];
  const seenKeys = new Set<string>();
  let totalStores = 0;

  // 1) Consulta directa a Neon DB (`nora_market_stores` / `nora_market_listings` si existen)
  const dbUrl = process.env.DATABASE_URL;
  if (dbUrl && dbUrl.trim()) {
    const sql = neon(dbUrl.trim());
    try {
      const noraStores = (await sql`
        SELECT slug, name, category, city, neighborhood, whatsapp
        FROM nora_market_stores
        WHERE is_active = TRUE
        ORDER BY synced_at DESC
        LIMIT 30
      `) as Array<Record<string, any>>;

      for (const st of noraStores) {
        const hay = `${st.name} ${st.category || ""} ${st.neighborhood || ""} ${st.city || ""}`;
        if (matchesKeywords(hay, keywords)) {
          const key = `store:${st.slug}`;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            const wa = normalizeWhatsAppDigits(st.whatsapp);
            items.push({
              id: key,
              title: String(st.name),
              subtitle: `${st.category || "Tienda"} • ${st.neighborhood || st.city || "Ituzaingó"}`,
              badge: "Nora Market",
              href: `/tienda/${st.slug}`,
              whatsappHref: wa
                ? `https://wa.me/${wa}?text=${encodeURIComponent(`¡Hola ${st.name}! Te escribo desde Nexativa News.`)}`
                : undefined,
            });
          }
        }
      }
    } catch {
      // Tabla opcional en Neon
    }

    try {
      const noraListings = (await sql`
        SELECT id, store_slug, title, description, price, currency, category, whatsapp, location
        FROM nora_market_listings
        ORDER BY is_featured DESC, updated_at DESC
        LIMIT 40
      `) as Array<Record<string, any>>;

      for (const lst of noraListings) {
        const hay = `${lst.title} ${lst.description || ""} ${lst.category || ""} ${lst.location || ""}`;
        if (matchesKeywords(hay, keywords)) {
          const key = `lst:${lst.id}`;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            const wa = normalizeWhatsAppDigits(lst.whatsapp);
            items.push({
              id: key,
              title: String(lst.title),
              subtitle: `${lst.category || "Producto"} • ${lst.location || "Ituzaingó"}`,
              price: formatCurrencyPrice(Number(lst.price || 0), String(lst.currency || "ARS")),
              badge: "Producto",
              href: `/tienda/${lst.store_slug}`,
              whatsappHref: wa
                ? `https://wa.me/${wa}?text=${encodeURIComponent(`¡Hola! Vi "${lst.title}" en Nexativa News.`)}`
                : undefined,
            });
          }
        }
      }
    } catch {
      // Tabla opcional en Neon
    }
  }

  // 2) Consulta unificada (Neon `nexativa_market_*` + Portal `stores`/`products` + Guía)
  try {
    const dir = await getMarketDirectoryData();
    totalStores = dir.stores.length;

    for (const lst of dir.featuredListings) {
      const hay = `${lst.title} ${lst.description || ""} ${lst.category} ${lst.location}`;
      if (matchesKeywords(hay, keywords)) {
        const key = `lst:${lst.id}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          const wa = normalizeWhatsAppDigits(lst.whatsapp);
          items.push({
            id: key,
            title: lst.title,
            subtitle: `${lst.category} • ${lst.location}`,
            price: formatCurrencyPrice(lst.price, lst.currency),
            badge: "Disponible",
            href: `/tienda/${lst.store_slug}`,
            whatsappHref: wa
              ? `https://wa.me/${wa}?text=${encodeURIComponent(`¡Hola! Te consulto por "${lst.title}" que vi en Nexativa News.`)}`
              : undefined,
          });
        }
      }
    }

    for (const st of dir.stores) {
      const hay = `${st.name} ${st.category} ${st.categories.join(" ")} ${st.description || ""} ${st.neighborhood || ""} ${st.city}`;
      if (matchesKeywords(hay, keywords)) {
        const key = `store:${st.slug}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          const wa = normalizeWhatsAppDigits(st.whatsapp || st.phone);
          items.push({
            id: key,
            title: st.name,
            subtitle: `${st.is_polirubro ? "Polirubro" : st.category} • ${st.neighborhood || st.city}`,
            badge: st.source_origin === "portal_nexativa" ? "Tienda Portal" : "Nora Market WA",
            href: `/tienda/${st.slug}`,
            whatsappHref: wa
              ? `https://wa.me/${wa}?text=${encodeURIComponent(`¡Hola ${st.name}! Vi tu tienda en Nexativa News.`)}`
              : undefined,
          });
        }
      }
    }

    // Si no hubo coincidencia exacta por palabra clave pero tenemos tiendas activas, mostrar destacadas
    if (items.length === 0 && dir.stores.length > 0) {
      for (const st of dir.stores.slice(0, 3)) {
        const wa = normalizeWhatsAppDigits(st.whatsapp || st.phone);
        items.push({
          id: `store:${st.slug}`,
          title: st.name,
          subtitle: `${st.is_polirubro ? "Polirubro" : st.category} • ${st.city}`,
          badge: "Tienda Activa",
          href: `/tienda/${st.slug}`,
          whatsappHref: wa
            ? `https://wa.me/${wa}?text=${encodeURIComponent(`¡Hola ${st.name}! Vi tu tienda en Nexativa News.`)}`
            : undefined,
        });
      }
    }
  } catch (err) {
    console.warn("[SOUL market-agent Notice]:", err);
  }

  return { items: items.slice(0, 4), totalStores };
}

async function queryInmueblesAgent(keywords: string[]): Promise<NoraResultItem[]> {
  const items: NoraResultItem[] = [];
  try {
    const { data } = await supabaseAdmin
      .from("properties_for_rent")
      .select("id, title, location, price_per_day, price, property_type, capacity, owner_whatsapp, whatsapp, status")
      .not("status", "in", '("BAN_PERMANENT","SUSPENDED_NEGLIGENT")')
      .order("created_at", { ascending: false })
      .limit(20);

    const rows = data || [];
    const matched = rows.filter((p: any) =>
      matchesKeywords(`${p.title || ""} ${p.location || ""} ${p.property_type || ""}`, keywords)
    );
    const list = matched.length > 0 ? matched : rows;

    for (const p of list.slice(0, 3)) {
      const priceVal = Number(p.price_per_day || p.price || 0);
      const wa = normalizeWhatsAppDigits(p.owner_whatsapp || p.whatsapp);
      items.push({
        id: String(p.id),
        title: String(p.title || "Alquiler Verificado en Ituzaingó"),
        subtitle: `${p.property_type || "Alojamiento"} • ${p.location || "Ituzaingó"}`,
        price: priceVal > 0 ? `USD ${priceVal}/noche` : "Consultar tarifa",
        badge: "Verificado",
        href: "/guia/inmuebles",
        whatsappHref: wa
          ? `https://wa.me/${wa}?text=${encodeURIComponent(`¡Hola! Consulto disponibilidad de "${p.title}" en Nexativa News.`)}`
          : undefined,
      });
    }
  } catch (err) {
    console.warn("[SOUL inmuebles-agent Notice]:", err);
  }
  return items;
}

async function queryOficiosAgent(keywords: string[]): Promise<{
  items: NoraResultItem[];
  preferJobs: boolean;
}> {
  const items: NoraResultItem[] = [];
  const preferJobs = keywords.some((k) =>
    ["trabajo", "empleo", "empleos", "laburo", "cv", "curriculum", "busqueda", "puesto"].includes(k)
  );

  // 1) Perfiles de oficios y prestadores (`job_profiles`)
  try {
    const { data: profiles } = await supabaseAdmin
      .from("job_profiles")
      .select("id, full_name, profession, category, zone, whatsapp, status")
      .neq("status", "DELETED")
      .order("created_at", { ascending: false })
      .limit(25);

    for (const prof of profiles || []) {
      const hay = `${prof.full_name || ""} ${prof.profession || ""} ${prof.category || ""} ${prof.zone || ""}`;
      if (matchesKeywords(hay, keywords)) {
        const wa = normalizeWhatsAppDigits(prof.whatsapp);
        items.push({
          id: `prof_${prof.id}`,
          title: String(prof.full_name || "Prestador Local"),
          subtitle: `${prof.profession || prof.category || "Oficio"} • ${prof.zone || "Ituzaingó"}`,
          badge: "Oficio",
          href: "/empleos",
          whatsappHref: wa
            ? `https://wa.me/${wa}?text=${encodeURIComponent(`¡Hola ${prof.full_name || ""}! Vi tu perfil en Nexativa Empleos & Oficios.`)}`
            : undefined,
        });
      }
    }
  } catch { }

  // 2) Búsquedas laborales (`job_offers`)
  try {
    const { data: offers } = await supabaseAdmin
      .from("job_offers")
      .select("id, title, category, employer_name, location, whatsapp")
      .order("created_at", { ascending: false })
      .limit(15);

    for (const off of offers || []) {
      const hay = `${off.title || ""} ${off.category || ""} ${off.employer_name || ""} ${off.location || ""}`;
      if (matchesKeywords(hay, keywords)) {
        const wa = normalizeWhatsAppDigits(off.whatsapp);
        items.push({
          id: `off_${off.id}`,
          title: String(off.title),
          subtitle: `${off.employer_name || "Empleador local"} • ${off.location || "Ituzaingó"}`,
          badge: "Empleo",
          href: "/empleos",
          whatsappHref: wa
            ? `https://wa.me/${wa}?text=${encodeURIComponent(`¡Hola! Te escribo por la búsqueda "${off.title}" en Nexativa Empleos.`)}`
            : undefined,
        });
      }
    }
  } catch { }

  // 3) Comercios y servicios de la Guía Comercial (`directory_businesses`)
  try {
    const { data: dirs } = await supabaseAdmin
      .from("directory_businesses")
      .select("id, name, category, address, city, whatsapp, phone")
      .eq("status", "ACTIVE")
      .order("created_at", { ascending: false })
      .limit(25);

    for (const biz of dirs || []) {
      const hay = `${biz.name || ""} ${biz.category || ""} ${biz.address || ""} ${biz.city || ""}`;
      if (matchesKeywords(hay, keywords)) {
        const wa = normalizeWhatsAppDigits(biz.whatsapp || biz.phone);
        items.push({
          id: `biz_${biz.id}`,
          title: String(biz.name),
          subtitle: `${biz.category || "Comercio"} • ${biz.address || biz.city || "Ituzaingó"}`,
          badge: "Guía Comercial",
          href: "/guia",
          whatsappHref: wa
            ? `https://wa.me/${wa}?text=${encodeURIComponent(`¡Hola ${biz.name}! Te encontré en la Guía Comercial de Nexativa News.`)}`
            : undefined,
        });
      }
    }
  } catch { }

  return { items: items.slice(0, 4), preferJobs };
}

async function queryClasificadosAgent(keywords: string[]): Promise<NoraResultItem[]> {
  const items: NoraResultItem[] = [];
  try {
    const { data } = await supabaseAdmin
      .from("classified_items")
      .select("id, title, category, price, currency, location, seller_whatsapp, seller_phone, seller_name")
      .eq("is_active", true)
      .neq("status", "deleted")
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(25);

    const rows = data || [];
    const matched = rows.filter((c: any) =>
      matchesKeywords(`${c.title || ""} ${c.category || ""} ${c.location || ""}`, keywords)
    );
    const list = matched.length > 0 ? matched : rows;

    for (const c of list.slice(0, 4)) {
      const wa = normalizeWhatsAppDigits(c.seller_whatsapp || c.seller_phone);
      items.push({
        id: String(c.id),
        title: String(c.title),
        subtitle: `${c.category || "Clasificado"} • ${c.location || "Ituzaingó"}`,
        price: formatCurrencyPrice(Number(c.price || 0), String(c.currency || "ARS")),
        badge: "Clasificado",
        href: `/clasificados/${c.id}`,
        whatsappHref: wa
          ? `https://wa.me/${wa}?text=${encodeURIComponent(`¡Hola ${c.seller_name || ""}! Te escribo por "${c.title}" en Clasificados Nexativa.`)}`
          : undefined,
      });
    }
  } catch (err) {
    console.warn("[SOUL clasificados-agent Notice]:", err);
  }
  return items;
}

async function queryEditorialAgent(keywords: string[]): Promise<NoraResultItem[]> {
  const items: NoraResultItem[] = [];
  try {
    const { data: articles } = await supabaseAdmin
      .from("articles")
      .select("id, title, category, excerpt, created_at")
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(15);

    const rows = articles || [];
    const matched = rows.filter((a: any) =>
      matchesKeywords(`${a.title || ""} ${a.category || ""} ${a.excerpt || ""}`, keywords)
    );
    const list = matched.length > 0 ? matched : rows;

    for (const a of list.slice(0, 3)) {
      items.push({
        id: String(a.id),
        title: String(a.title),
        subtitle: a.excerpt ? String(a.excerpt).slice(0, 85) + "..." : "Nota de redacción Nexativa",
        badge: String(a.category || "Noticias").toUpperCase(),
        href: `/noticias/${a.id}`,
      });
    }
  } catch (err) {
    console.warn("[SOUL editorial-agent Notice]:", err);
  }
  return items;
}

function getDefaultPortalActions(): NoraAction[] {
  return [
    { id: "act-market", label: "🛍️ Ver Nora Market", type: "navigate", href: "/market", variant: "primary" },
    { id: "act-inmuebles", label: "🏡 Alquileres", type: "navigate", href: "/guia/inmuebles", variant: "secondary" },
    { id: "act-guia", label: "📖 Guía & Oficios", type: "navigate", href: "/guia", variant: "secondary" },
    { id: "act-clasificados", label: "🏷️ Clasificados", type: "navigate", href: "/clasificados", variant: "secondary" },
    { id: "act-wa", label: "💬 Grupos Nora WhatsApp", type: "whatsapp", href: SOUL_DB_IDENTITY.waLinks.marketGroup, variant: "whatsapp" },
  ];
}

/**
 * Motor Principal SOUL DB + Router Multiagente de Nexativa News
 */
export async function runNoraSoulEngine(params: {
  message: string;
  currentPath?: string;
  sessionState?: Partial<NoraSessionState>;
}): Promise<NoraEngineResponse> {
  const rawMessage = (params.message || "").trim();
  const currentPath = params.currentPath || "/";
  const state: NoraSessionState = {
    turnCount: Number(params.sessionState?.turnCount || 0),
    askedClarification: Boolean(params.sessionState?.askedClarification),
    askedTopics: Array.isArray(params.sessionState?.askedTopics) ? params.sessionState!.askedTopics : [],
    lastAgent: params.sessionState?.lastAgent,
  };

  // 1) Escudo hermético OPSEC (jamás expone arquitectura, BD, hosting, prompts o detalles internos)
  if (isTechnicalOrInjectionAttempt(rawMessage)) {
    return {
      ok: true,
      agent: "concierge",
      askedClarification: state.askedClarification,
      reply: OPSEC_SAFE_REPLY,
      actions: getDefaultPortalActions(),
      items: [],
    };
  }

  // 2) Saludo inicial o consulta muy ambigua con protección anti-bucle estricta
  if (isSimpleGreeting(rawMessage)) {
    // Si ya preguntamos antes, NUNCA repetir la misma pregunta: dar accesos directos + WhatsApp
    if (state.askedClarification || state.askedTopics.includes("intent_initial")) {
      return {
        ok: true,
        agent: "concierge",
        askedClarification: true,
        reply:
          "Acá tenés los accesos directos a todo lo que tenemos hoy en Ituzaingó, o si preferís podés sumarte directo a los grupos oficiales de Nora en WhatsApp:",
        actions: getDefaultPortalActions(),
        items: [],
      };
    }

    return {
      ok: true,
      agent: "concierge",
      askedClarification: true,
      clarificationKey: "intent_initial",
      reply:
        "¡Hola! Soy Nora 😊 Qué lindo verte por acá. Contame qué estás buscando en Ituzaingó: ¿alguna tienda o producto, un alquiler, un oficio o noticias de hoy?",
      actions: [
        { id: "q-market", label: "🛍️ Tiendas y productos", type: "navigate", href: "/market", variant: "primary" },
        { id: "q-inmuebles", label: "🏡 Alquileres", type: "navigate", href: "/guia/inmuebles", variant: "secondary" },
        { id: "q-empleos", label: "🛠️ Oficios y empleos", type: "navigate", href: "/empleos", variant: "secondary" },
        { id: "q-clasificados", label: "🏷️ Clasificados", type: "navigate", href: "/clasificados", variant: "secondary" },
        { id: "q-news", label: "📰 Noticias", type: "navigate", href: "/noticias", variant: "secondary" },
      ],
      items: [],
    };
  }

  const keywords = extractKeywords(rawMessage);
  const agent = detectSubAgent(rawMessage, currentPath);

  // 3) Enrutamiento multiagente sin coincidencia clara -> 1 sola aclaración o derivación directa
  if (agent === "concierge") {
    // Buscamos si igual hay algo en Market o Clasificados que coincida con las palabras sueltas
    const [marketRes, clasRes] = await Promise.all([
      queryMarketAgent(keywords),
      queryClasificadosAgent(keywords),
    ]);
    const quickFinds = [...marketRes.items, ...clasRes].slice(0, 3);

    if (quickFinds.length > 0 && keywords.length > 0) {
      return {
        ok: true,
        agent: "market-agent",
        askedClarification: state.askedClarification,
        reply: `Busqué "${rawMessage}" por nuestras vidrieras de Ituzaingó y encontré esto que te puede servir. Hacé clic en cualquiera para verlo directo:`,
        items: quickFinds,
        actions: [
          { id: "go-market", label: "🛍️ Ver todo en Nora Market", type: "navigate", href: "/market", variant: "primary" },
          { id: "go-clasif", label: "🏷️ Ver Clasificados", type: "navigate", href: "/clasificados", variant: "secondary" },
          { id: "go-wa", label: "💬 Grupos Nora WhatsApp", type: "whatsapp", href: SOUL_DB_IDENTITY.waLinks.marketGroup, variant: "whatsapp" },
        ],
      };
    }

    // Anti-bucle: si ya hicimos 1 aclaración antes, NO preguntamos otra vez -> acceso directo + WhatsApp
    if (state.askedClarification || state.askedTopics.includes("clarify_search")) {
      return {
        ok: true,
        agent: "concierge",
        askedClarification: true,
        reply:
          "Para no hacerte perder tiempo, te dejo el acceso directo a todas las secciones del portal y a los grupos oficiales de Nora en WhatsApp para que encuentres al instante lo que buscás:",
        actions: getDefaultPortalActions(),
        items: [],
      };
    }

    return {
      ok: true,
      agent: "concierge",
      askedClarification: true,
      clarificationKey: "clarify_search",
      reply:
        "Para ubicarte mejor en Ituzaingó: ¿buscás comprar algo en nuestras tiendas, un alquiler temporario, un prestador de oficio o avisos clasificados?",
      actions: getDefaultPortalActions(),
      items: [],
    };
  }

  // 4) Ejecución del sub-agente correspondiente
  if (agent === "market-agent") {
    const { items } = await queryMarketAgent(keywords);
    const hasResults = items.length > 0;
    return {
      ok: true,
      agent,
      askedClarification: state.askedClarification,
      reply: hasResults
        ? `¡De una! Te separé estas opciones reales de comercios y productos de Ituzaingó. Podés entrar directo a la vidriera o escribirles por WhatsApp:`
        : `Todavía no veo un aviso exacto con "${rawMessage}", pero podés recorrer todas las tiendas verificadas de Nora Market Ituzaingó o consultar directo en nuestro WhatsApp oficial:`,
      items,
      actions: [
        { id: "m-dir", label: "🛍️ Abrir Nora Market", type: "navigate", href: "/market", variant: "primary" },
        { id: "m-wa", label: "💬 Grupos Nora Market WA", type: "whatsapp", href: SOUL_DB_IDENTITY.waLinks.marketGroup, variant: "whatsapp" },
      ],
    };
  }

  if (agent === "inmuebles-agent") {
    const items = await queryInmueblesAgent(keywords);
    return {
      ok: true,
      agent,
      askedClarification: state.askedClarification,
      reply:
        items.length > 0
          ? `¡Sí! Acá tenés alojamientos y alquileres verificados en Ituzaingó con trato directo sin comisiones raras:`
          : `Podés ver la disponibilidad actualizada en el portal de Alquileres Verificados de Ituzaingó o escribirnos por WhatsApp si querés que te ayudemos a buscar fechas:`,
      items,
      actions: [
        { id: "i-list", label: "🏡 Ver Alquileres Verificados", type: "navigate", href: "/guia/inmuebles", variant: "primary" },
        { id: "i-owner", label: "🔑 Publicar mi Propiedad", type: "navigate", href: "/guia/inmuebles/propietario", variant: "secondary" },
        { id: "i-wa", label: "💬 Consultar por WhatsApp", type: "whatsapp", href: SOUL_DB_IDENTITY.waLinks.inmuebles, variant: "whatsapp" },
      ],
    };
  }

  if (agent === "oficios-agent") {
    const { items, preferJobs } = await queryOficiosAgent(keywords);
    return {
      ok: true,
      agent,
      askedClarification: state.askedClarification,
      reply:
        items.length > 0
          ? `¡Encontré estas opciones en nuestra red de Ituzaingó! Tocá cualquiera para contactarte directo por WhatsApp o ver la ficha completa:`
          : `Podés recorrer la Guía Comercial y la Bolsa de Empleos y Oficios de Ituzaingó para contactar directo sin intermediarios:`,
      items,
      actions: [
        {
          id: "o-primary",
          label: preferJobs ? "💼 Ver Empleos y Oficios" : "📖 Ver Guía Comercial",
          type: "navigate",
          href: preferJobs ? "/empleos" : "/guia",
          variant: "primary",
        },
        {
          id: "o-secondary",
          label: preferJobs ? "📖 Guía Comercial" : "💼 Bolsa de Empleos",
          type: "navigate",
          href: preferJobs ? "/guia" : "/empleos",
          variant: "secondary",
        },
        { id: "o-panel", label: "🛠️ Sumar mi Oficio / CV", type: "navigate", href: "/prestadores", variant: "secondary" },
      ],
    };
  }

  if (agent === "clasificados-agent") {
    const items = await queryClasificadosAgent(keywords);
    return {
      ok: true,
      agent,
      askedClarification: state.askedClarification,
      reply:
        items.length > 0
          ? `¡Mirá lo que tenemos publicado en Clasificados de Ituzaingó y la región! Trato directo entre vecinos por WhatsApp:`
          : `En Clasificados podés explorar vehículos, herramientas, tecnología y usados de la zona, o publicar tu aviso gratis en un minuto:`,
      items,
      actions: [
        { id: "c-list", label: "🏷️ Ver Clasificados", type: "navigate", href: "/clasificados", variant: "primary" },
        { id: "c-pub", label: "➕ Publicar Aviso Gratis", type: "navigate", href: "/clasificados/publicar", variant: "secondary" },
        { id: "c-wa", label: "💬 Grupos Nora WhatsApp", type: "whatsapp", href: SOUL_DB_IDENTITY.waLinks.marketGroup, variant: "whatsapp" },
      ],
    };
  }

  // editorial-agent
  const items = await queryEditorialAgent(keywords);
  return {
    ok: true,
    agent: "editorial-agent",
    askedClarification: state.askedClarification,
    reply:
      items.length > 0
        ? `Acá tenés lo último que publicó nuestra redacción en Ituzaingó y la región:`
        : `Podés leer todas las noticias actualizadas de Ituzaingó, Corrientes y el país directo en la portada y sección Noticias:`,
    items,
    actions: [
      { id: "e-news", label: "📰 Ir a Noticias", type: "navigate", href: "/noticias", variant: "primary" },
      { id: "e-home", label: "🏠 Ir a Portada", type: "navigate", href: "/", variant: "secondary" },
      { id: "e-wa", label: "💬 Redacción WhatsApp", type: "whatsapp", href: SOUL_DB_IDENTITY.waLinks.soporte, variant: "whatsapp" },
    ],
  };
}
