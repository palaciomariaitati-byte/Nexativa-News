export interface DailyBriefSign {
  key: string;
  name: string;
  icon: string;
  advice: string;
  keyTip: string;
  luckyNumber: number;
  luckyColor: string;
}

export interface ForecastDayItem {
  date: string;
  dayLabel: string;
  minC: number | null;
  maxC: number | null;
  rainProb: number | null;
  condition: string;
}

export interface DailyBriefPayload {
  ok: true;
  dateKey: string;
  displayDate: string;
  updatedAt: string;
  weather: {
    city: string;
    tempC: number | null;
    feelsLikeC: number | null;
    humidity: number | null;
    windKmh: number | null;
    minC: number | null;
    maxC: number | null;
    rainProb: number | null;
    condition: string;
    forecast3Days: ForecastDayItem[];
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
  "Buen envión astral para cerrar acuerdos pendientes y poner orden en tus finanzas personales. Una charla franca por la tarde aclara un malentendido reciente y te devuelve impulso para tus proyectos en Ituzaingó.",
  "Tu capacidad de organización marca el ritmo del día: resolvé primero lo urgente antes del mediodía. En lo laboral o comercial aparece una propuesta práctica que conviene evaluar con serenidad y números claros.",
  "Jornada ideal para la comunicación fluida, negociaciones y encuentros cercanos con familia o clientes. Escuchá nuevas ideas sin apresurar respuestas y anotá ese pendiente creativo que venís postergando.",
  "Tu intuición financiera y emocional está muy afinada hoy para detectar lo que realmente suma. Cuidá tus tiempos de descanso y apoyate en personas de confianza antes de tomar una decisión importante.",
  "Brillás con iniciativa y liderazgo natural: momento propicio para mostrar tu trabajo, publicar un aviso o presentar una propuesta. Recibís reconocimiento por un esfuerzo sostenido en las últimas semanas.",
  "Los detalles y la constancia juegan a tu favor hoy. Revisá presupuestos, confirmá horarios con anticipación y date un respiro breve al atardecer para recargar energía mental.",
  "El equilibrio entre tus metas laborales y tu vida afectiva será tu mejor aliado. Un contacto inesperado o mensaje a tiempo abre una puerta interesante para los próximos días.",
  "Energía firme y decidida para destrabar trámites o compromisos que venían demorados. Evitá gastos impulsivos y priorizá inversiones duraderas que cuiden tu tranquilidad.",
  "Se expanden tus horizontes gracias a nuevas conexiones en tu barrio o entorno profesional. Compartí tus objetivos con entusiasmo: alguien cercano tiene el dato exacto que estabas buscando.",
  "Tu perseverancia empieza a mostrar resultados concretos y medibles. Mantené el foco en tus objetivos de largo plazo sin dejar que distracciones menores desvíen tu agenda.",
  "Llegan ideas frescas e innovadoras para renovar tu rutina, emprendimiento o servicio. Animate a probar un enfoque distinto hoy y aprovechá la tarde para intercambiar opiniones valiosas.",
  "Sensibilidad y empatía en alza para fortalecer lazos familiares y laborales. Agradecé lo construido hasta acá y dejá fluir las conversaciones pendientes desde la calma.",
];

const HOROSCOPE_KEY_TIPS = [
  "Priorizá una tarea clave antes de las 14 hs y evitá responder en caliente.",
  "Revisá precios o presupuestos dos veces antes de confirmar un gasto.",
  "Mandá ese mensaje pendiente: una palabra amable hoy abre grandes puertas.",
  "Elegí la calma frente al apuro; lo que es para vos avanza sin forzarlo.",
  "Mostrá tu proyecto o producto con confianza: hoy tu presencia convence.",
  "Ordená tu escritorio o lista de tareas para ganar claridad inmediata.",
  "Cuidá tus horas de sueño y reservá 20 minutos para caminar o despejarte.",
  "Guardá un margen de ahorro y enfocá tu energía en lo que sí podés controlar.",
  "Escuchá una recomendación de alguien con experiencia antes de decidir.",
  "Paso firme y constante vale más que correr sin dirección hoy.",
  "Actualizá un hábito o herramienta diaria para ahorrar tiempo toda la semana.",
  "Celebrá un pequeño avance del día y compartí buena onda en tu casa.",
];

const LUCKY_COLORS = [
  "Dorado",
  "Azul Cobalto",
  "Verde Esmeralda",
  "Turquesa",
  "Terracota",
  "Violeta",
  "Blanco Perla",
  "Ámbar",
  "Rojo Coral",
  "Celeste",
  "Plata",
  "Verde Oliva",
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
    // gcd(5, 12) === 1 garantiza 12 predicciones, consejos y colores únicos sin repeticiones
    const poolIdx = Math.abs((seed * 7 + idx * 5) % HOROSCOPE_DAILY_POOL.length);
    const tipIdx = Math.abs((seed * 11 + idx * 5 + 3) % HOROSCOPE_KEY_TIPS.length);
    const colorIdx = Math.abs((seed * 13 + idx * 5 + 7) % LUCKY_COLORS.length);
    const luckyNumber = ((seed * 3 + idx * 17 + 7) % 89) + 10;
    return {
      key: sign.key,
      name: sign.name,
      icon: sign.icon,
      advice: HOROSCOPE_DAILY_POOL[poolIdx],
      keyTip: HOROSCOPE_KEY_TIPS[tipIdx],
      luckyNumber,
      luckyColor: LUCKY_COLORS[colorIdx],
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

function formatDayShortLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00-03:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  }).format(d);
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
      "https://api.open-meteo.com/v1/forecast?latitude=-27.5906&longitude=-56.6939&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=America%2FArgentina%2FBuenos_Aires&forecast_days=4"
    ),
    fetchJsonSafe("https://dolarapi.com/v1/dolares"),
    fetchJsonSafe("https://api.argentinadatos.com/v1/finanzas/indices/riesgo-pais/ultimo"),
  ]);

  let weather: DailyBriefPayload["weather"] = {
    city: "Ituzaingó, Corrientes",
    tempC: null,
    feelsLikeC: null,
    humidity: null,
    windKmh: null,
    minC: null,
    maxC: null,
    rainProb: null,
    condition: "Señal activa",
    forecast3Days: [],
    source: "fallback",
  };

  if (wxRes.status === "fulfilled" && wxRes.value?.current) {
    const cur = wxRes.value.current;
    const daily = wxRes.value.daily || {};
    const curTemp = cur.temperature_2m;
    const feelsTemp = cur.apparent_temperature;
    const humidityRaw = cur.relative_humidity_2m;
    const windRaw = cur.wind_speed_10m;
    const minTemp = daily.temperature_2m_min?.[0];
    const maxTemp = daily.temperature_2m_max?.[0];
    const rainProb = daily.precipitation_probability_max?.[0];

    const forecast3Days: ForecastDayItem[] = [];
    const dates: string[] = Array.isArray(daily.time) ? daily.time : [];
    for (let i = 1; i <= 3 && i < dates.length; i += 1) {
      const iso = dates[i];
      const dMin = daily.temperature_2m_min?.[i];
      const dMax = daily.temperature_2m_max?.[i];
      const dRain = daily.precipitation_probability_max?.[i];
      const dCode = daily.weather_code?.[i];
      forecast3Days.push({
        date: iso,
        dayLabel: formatDayShortLabel(iso),
        minC: Number.isFinite(Number(dMin)) ? Math.round(Number(dMin)) : null,
        maxC: Number.isFinite(Number(dMax)) ? Math.round(Number(dMax)) : null,
        rainProb: Number.isFinite(Number(dRain)) ? Math.round(Number(dRain)) : null,
        condition: mapWmoWeatherLabel(dCode),
      });
    }

    if (Number.isFinite(Number(curTemp))) {
      weather = {
        city: "Ituzaingó, Corrientes",
        tempC: Math.round(Number(curTemp)),
        feelsLikeC: Number.isFinite(Number(feelsTemp)) ? Math.round(Number(feelsTemp)) : null,
        humidity: Number.isFinite(Number(humidityRaw)) ? Math.round(Number(humidityRaw)) : null,
        windKmh: Number.isFinite(Number(windRaw)) ? Math.round(Number(windRaw)) : null,
        minC: Number.isFinite(Number(minTemp)) ? Math.round(Number(minTemp)) : null,
        maxC: Number.isFinite(Number(maxTemp)) ? Math.round(Number(maxTemp)) : null,
        rainProb: Number.isFinite(Number(rainProb)) ? Math.round(Number(rainProb)) : null,
        condition: mapWmoWeatherLabel(cur.weather_code),
        forecast3Days,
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
