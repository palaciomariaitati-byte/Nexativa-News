import tenantJson from "../../config/tenant.config.json";

export interface TenantWeatherCoords {
  lat: number;
  lon: number;
}

export interface TenantSocialLinks {
  instagram?: string;
  facebook?: string;
  youtube?: string;
  whatsappChannel?: string;
}

export interface TenantAssistantNames {
  portal: string;
  anchor: string;
  copilot: string;
}

export interface TenantConfig {
  tenantId: string;
  siteName: string;
  tagline: string;
  city: string;
  province: string;
  country: string;
  weatherCoords: TenantWeatherCoords;
  domain: string;
  officialWhatsApp: string;
  socialLinks: TenantSocialLinks;
  assistantNames: TenantAssistantNames;
}

export const tenantConfig: TenantConfig = {
  tenantId: tenantJson.tenantId || "nexativa_default",
  siteName: tenantJson.siteName || "Nexativa News",
  tagline: tenantJson.tagline || "Portal Informativo • Edición Federal & Regional",
  city: tenantJson.city || "Ituzaingó",
  province: tenantJson.province || "Corrientes",
  country: tenantJson.country || "Argentina",
  weatherCoords: {
    lat: tenantJson.weatherCoords?.lat ?? -27.5814,
    lon: tenantJson.weatherCoords?.lon ?? -56.6881,
  },
  domain: tenantJson.domain || "https://www.nexativanews.com.ar",
  officialWhatsApp: tenantJson.officialWhatsApp || "5493786611250",
  socialLinks: tenantJson.socialLinks || {},
  assistantNames: {
    portal: tenantJson.assistantNames?.portal || "Nora Portal",
    anchor: tenantJson.assistantNames?.anchor || "Nora Periodista",
    copilot: tenantJson.assistantNames?.copilot || "Valen",
  },
};

export function getTenantLocationLabel(): string {
  return `${tenantConfig.city}, ${tenantConfig.province}, ${tenantConfig.country}`;
}
