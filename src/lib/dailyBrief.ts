export interface DailyBriefSign {
  key: string;
  name: string;
  icon: string;
  advice: string;
}

export interface DailyBriefPayload {
  ok: true;
  dateKey: string;
  displayDate: string;
  updatedAt: string;
  weather: {
    city: string;
    tempC: number | null;
    minC: number | null;
    maxC: number | null;
    rainProb: number | null;
    condition: string;
    source: string;
  };
  dolares: {
    blue: { compra: number | null; venta: number | null } | null;
    oficial: { compra: number | null; venta: number | null } | null;
    mep: { compra: number | null; venta: number | null } | null;
  };
  riesgoPais: number | null;
  horoscope: DailyBriefSign[];
}

const CACHE_TTL_MS = 30 * 60 * 1000;
let memCache: { expiresAt: number; payload: DailyBriefPayload } | null = null;

const ZODIAC_SIGNS = [
  { key: "aries", name: "Aries", icon: "♈" },
  { key: "tauro", name: "Tauro", icon: "♉" },
  { key: "geminis", name: "Géminis", icon: "♊" },
  { key: "cancer", name: "Cáncer", icon: "♋" },
  { key: "leo", name: "Leo", icon: "♌" },
  { key: "virgo", name: "Virgo", icon: "♍" },
  { key: "libra", name: "Libra", icon: "♎" },
  { key: "escorpio", name: "Escorpio", icon: "♏" },
  { key: "sagitario", name: "Sagitario", icon: "♐" },
  { key: "capricornio", name: "Capricornio", icon: "♑" },
  { key: "acuario", name: "Acuario", icon: "♒" },
  { key: "piscis", name: "Piscis", icon: "♓" },
] as const;

const HOROSCOPE_DAILY_POOL = [
  "Buen envión para cerrar acuerdos y cobrar pendientes; evitá discusiones innecesarias.",
  "Ordená tus prioridades antes del mediodía y aparecerá una oportunidad comercial útil.",
  "Excelente jornada para dialogar en familia o concretar una compra práctica sin gastar de más.",
  "Escuchá tu intuición en decisiones laborales; una charla breve te destraba el día.",
  "Brillás con iniciativa propia: momento ideal para publicar o mostrar lo que ofrecés.",
  "Los detalles marcan la diferencia hoy; revisá cuentas y respondé mensajes clave.",
  "Buscá equilibrio entre trabajo y descanso; una noticia agradable llega por la tarde.",
  "Energía firme para resolver trámites atrasados; cuidá el bolsillo de gastos impulsivos.",
  "Se abren contactos valiosos en tu entorno cercano; compartí tus proyectos con confianza.",
  "Tu constancia rinde frutos: consolidá un hábito sano y avanzá paso a paso.",
  "Ideas frescas para mejorar tu rutina o negocio; animate a probar algo distinto hoy.",
  "Sensibilidad positiva para fortalecer vínculos y agradecer a quienes te acompañan.",
];

export function getArgentinaDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || "01";
  const yyyy = get("year");
  const mm = get("month");
  const dd = get("day");
  return {
    dateKey: `${yyyy}-${mm}-${dd}`,
    displayDate: `${dd}/${mm}/${yyyy}`,
  };
}

export function buildDailyHoroscope(dateKey: string): DailyBriefSign[] {
  const seed = Number(dateKey.replace(/\D/g, "")) || 20261205;
  return ZODIAC_SIGNS.map((sign, idx) => {
    // gcd(5, 12) === 1 garantiza 12 consejos únicos sin repetidos cada día
    const hash = (seed * 7 + idx * 5) % HOROSCOPE_DAILY_POOL.length;
    return {
      key: sign.key,
      name: sign.name,
      icon: sign.icon,
      advice: HOROSCOPE_DAILY_POOL[Math.abs(hash)],
    };
  });
}

function mapWmoWeatherLabel(code: unknown): string {
  const c = Number(code);
  if (c === 0) return "Despejado";
  if (c >= 1 && c <= 3) return "Parcialmente nublado";
  if (c === 45 || c === 48) return "Niebla";
  if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return "Llovizna / Lluvia";
  if (c >= 95) return "Tormenta";
  return "Tiempo variable";
}

function pickDollarQuote(rows: unknown, casa: string) {
  if (!Array.isArray(rows)) return null;
  const hit = rows.find((item: any) => item?.casa === casa);
  if (!hit) return null;
  return {
    compra: Number.isFinite(Number(hit.compra)) ? Number(hit.compra) : null,
    venta: Number.isFinite(Number(hit.venta)) ? Number(hit.venta) : null,
  };
}

async function fetchJsonSafe(url: string) {
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(4500),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function getDailyBriefData(): Promise<DailyBriefPayload> {
  if (memCache && Date.now() < memCache.expiresAt) {
    return memCache.payload;
  }

  const { dateKey, displayDate } = getArgentinaDateParts(new Date());

  const [wxRes, dolaresRes, riesgoRes] = await Promise.allSettled([
    fetchJsonSafe(
      "https://api.open-meteo.com/v1/forecast?latitude=-27.5906&longitude=-56.6939&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=America%2FArgentina%2FBuenos_Aires&forecast_days=1"
    ),
    fetchJsonSafe("https://dolarapi.com/v1/dolares"),
    fetchJsonSafe("https://api.argentinadatos.com/v1/finanzas/indices/riesgo-pais/ultimo"),
  ]);

  let weather: DailyBriefPayload["weather"] = {
    city: "Ituzaingó, Corrientes",
    tempC: null,
    minC: null,
    maxC: null,
    rainProb: null,
    condition: "Señal activa",
    source: "fallback",
  };

  if (wxRes.status === "fulfilled" && wxRes.value?.current) {
    const curTemp = wxRes.value.current.temperature_2m;
    const minTemp = wxRes.value.daily?.temperature_2m_min?.[0];
    const maxTemp = wxRes.value.daily?.temperature_2m_max?.[0];
    const rainProb = wxRes.value.daily?.precipitation_probability_max?.[0];
    if (Number.isFinite(Number(curTemp))) {
      weather = {
        city: "Ituzaingó, Corrientes",
        tempC: Math.round(Number(curTemp)),
        minC: Number.isFinite(Number(minTemp)) ? Math.round(Number(minTemp)) : null,
        maxC: Number.isFinite(Number(maxTemp)) ? Math.round(Number(maxTemp)) : null,
        rainProb: Number.isFinite(Number(rainProb)) ? Math.round(Number(rainProb)) : null,
        condition: mapWmoWeatherLabel(wxRes.value.current.weather_code),
        source: "open-meteo",
      };
    }
  }

  const dolaresRaw = dolaresRes.status === "fulfilled" ? dolaresRes.value : [];
  const riesgoVal =
    riesgoRes.status === "fulfilled" && Number.isFinite(Number(riesgoRes.value?.valor))
      ? Math.round(Number(riesgoRes.value.valor))
      : null;

  const payload: DailyBriefPayload = {
    ok: true,
    dateKey,
    displayDate,
    updatedAt: new Date().toISOString(),
    weather,
    dolares: {
      blue: pickDollarQuote(dolaresRaw, "blue"),
      oficial: pickDollarQuote(dolaresRaw, "oficial"),
      mep: pickDollarQuote(dolaresRaw, "bolsa"),
    },
    riesgoPais: riesgoVal,
    horoscope: buildDailyHoroscope(dateKey),
  };

  memCache = {
    expiresAt: Date.now() + CACHE_TTL_MS,
    payload,
  };
  return payload;
}
