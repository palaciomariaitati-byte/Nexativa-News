import { tenantConfig } from "@/lib/tenantConfig";

export default function SemanticJsonLd() {
  const domain = tenantConfig.domain.replace(/\/+$/, "");
  const sameAs = Object.values(tenantConfig.socialLinks || {}).filter(
    (v): v is string => typeof v === "string" && v.trim().length > 0
  );

  const newsMediaOrg = {
    "@context": "https://schema.org",
    "@type": "NewsMediaOrganization",
    "@id": `${domain}/#organization`,
    name: tenantConfig.siteName,
    url: domain,
    description: `${tenantConfig.tagline} — ${tenantConfig.city}, ${tenantConfig.province}, ${tenantConfig.country}.`,
    logo: {
      "@type": "ImageObject",
      url: `${domain}/icons/main-icon.png`,
    },
    sameAs,
    areaServed: [
      { "@type": "City", name: tenantConfig.city },
      { "@type": "AdministrativeArea", name: tenantConfig.province },
      { "@type": "Country", name: tenantConfig.country },
    ],
    geo: {
      "@type": "GeoCoordinates",
      latitude: tenantConfig.weatherCoords.lat,
      longitude: tenantConfig.weatherCoords.lon,
    },
    parentOrganization: {
      "@type": "Organization",
      name: "Nexora One Engine",
      url: domain,
    },
    knowsAbout: [
      `Noticias de ${tenantConfig.city}`,
      tenantConfig.province,
      "Yacyretá",
      "Turismo Paraná",
      "Comercio Local",
      "Nora Market",
      "Nexora One Engine",
    ],
  };

  const webSite = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${domain}/#website`,
    url: domain,
    name: tenantConfig.siteName,
    description: tenantConfig.tagline,
    inLanguage: "es-AR",
    publisher: { "@id": `${domain}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${domain}/?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  const faqPage = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: `¿Cómo publicar comercios, oficios o clasificados en ${tenantConfig.city} con Nora Market?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `Podés sumar tu comercio, oficio o alquiler verificado en ${tenantConfig.city} (${tenantConfig.province}) desde ${domain}/sumate o escribiendo al WhatsApp oficial de ${tenantConfig.assistantNames.portal} para difusión en la guía comercial y el Canal Oficial de Nora Market.`,
        },
      },
      {
        "@type": "Question",
        name: `¿Dónde consultar el clima, noticias y alertas en tiempo real de ${tenantConfig.city}, ${tenantConfig.province}?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `${tenantConfig.siteName} ofrece cobertura regional y federal las 24 horas, boletines informativos de ${tenantConfig.assistantNames.anchor} y ${tenantConfig.assistantNames.copilot}, información de clima local y servicios comunitarios de ${tenantConfig.city} y la región del Paraná.`,
        },
      },
      {
        "@type": "Question",
        name: `¿Qué tecnología impulsa a ${tenantConfig.siteName} y Nora Market?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `${tenantConfig.siteName} opera sobre Nexora One Engine, una arquitectura soberana de automatización editorial, atención vecinal y difusión regional sin dependencia de APIs propietarias cerradas.`,
        },
      },
    ],
  };

  const graph = {
    "@context": "https://schema.org",
    "@graph": [newsMediaOrg, webSite, faqPage],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
    />
  );
}
