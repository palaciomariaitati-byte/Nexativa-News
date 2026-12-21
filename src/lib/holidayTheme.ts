export type HolidayThemeMode = "xmas" | "off";

/**
 * Controla el tema estacional del portal mediante NEXT_PUBLIC_HOLIDAY_THEME.
 * Por defecto activo en "xmas". Para revertir al tema habitual: NEXT_PUBLIC_HOLIDAY_THEME=off
 */
export function getHolidayTheme(): HolidayThemeMode {
  const raw = (process.env.NEXT_PUBLIC_HOLIDAY_THEME ?? "xmas").trim().toLowerCase();
  if (raw === "off" || raw === "none" || raw === "false" || raw === "0") {
    return "off";
  }
  return "xmas";
}

export function isXmasThemeEnabled(): boolean {
  return getHolidayTheme() === "xmas";
}

export const WHATSAPP_CHANNEL_URL = "https://whatsapp.com/channel/0029Vb7NoraMarket";
