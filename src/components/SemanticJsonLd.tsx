import { tenantConfig } from "@/lib/tenantConfig";

export default function SemanticJsonLd() {
  const domain = tenantConfig.domain.replace(/\/+$/, "");
  const whatsappChannel = tenantConfig.socialLinks?.whatsappChannel;

  const sameAs = [
    whatsappChannel,
    tenantConfig.socialLinks?.instagram,
    tenantConfig.socialLinks?.facebook,
    tenantConfig.socialLinks?.youtube,
  ].filter((v): v is string => typeof v === "string" && v.trim().length > 0);

  const newsMediaOrg = {
    "@context": "https://schema.org",
    "@type": "NewsMediaOrganization",
    "@id": `${domain}/#organization`,
    name: tenantConfig.siteName,
    alternateName: ["Nexativa", "Diario Nexativa News"],
    url: domain,
    description:
      "Diario digital con las últimas noticias de Ituzaingó y la región (Corrientes, Misiones, NEA), actualidad nacional de Argentina e información internacional.",
    logo: {
      "@type": "ImageObject",
      url: `${domain}/logo.png`,
    },
    foundingLocation: {
      "@type": "Place",
      name: `${tenantConfig.city}, ${tenantConfig.province}, Argentina`,
      address: {
        "@type": "PostalAddress",
        addressLocality: tenantConfig.city,
        addressRegion: tenantConfig.province,
        addressCountry: "AR",
      },
    },
    areaServed: [
      { "@type": "City", name: tenantConfig.city },
      { "@type": "AdministrativeArea", name: tenantConfig.province },
      { "@type": "AdministrativeArea", name: "Nordeste Argentino" },
      { "@type": "Country", name: tenantConfig.country },
    ],
    geo: {
      "@type": "GeoCoordinates",
      latitude: tenantConfig.weatherCoords.lat,
      longitude: tenantConfig.weatherCoords.lon,
    },
    sameAs,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "editorial desk",
      email: "redaccion@nexativanews.com.ar",
      ...(whatsappChannel ? { url: whatsappChannel } : {}),
      areaServed: "AR",
      availableLanguage: ["es-AR", "es"],
    },
    knowsAbout: [
      `Noticias de ${tenantConfig.city}`,
      tenantConfig.province,
      "Nordeste Argentino",
      "Misiones",
      "Actualidad Argentina",
      "Noticias Internacionales",
      "Yacyretá",
      "Turismo Paraná",
    ],
  };

  const webSite = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${domain}/#website`,
    url: domain,
    name: tenantConfig.siteName,
    alternateName: ["Nexativa", "Diario Nexativa News"],
    description:
      "Diario digital de Ituzaingó, Corrientes, el NEA, Argentina y el mundo.",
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
        name: `¿Cómo recibir las últimas noticias de ${tenantConfig.city}, ${tenantConfig.province} y Argentina en el celular?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `Podés sumarte al Canal Oficial de WhatsApp de ${tenantConfig.siteName}${whatsappChannel ? ` (${whatsappChannel})` : ""} para recibir alertas, titulares de ${tenantConfig.city}, ${tenantConfig.province}, el NEA, actualidad nacional e internacional en tiempo real.`,
        },
      },
      {
        "@type": "Question",
        name: `¿Dónde consultar las noticias, el clima y la actualidad de ${tenantConfig.city}, ${tenantConfig.province}?`,
        acceptedAnswer: {
          "@type": "Answer",
          text: `${tenantConfig.siteName} (${domain}) ofrece cobertura periodística las 24 horas con noticias de ${tenantConfig.city}, ${tenantConfig.province}, Misiones, el Nordeste Argentino, Argentina y el mundo.`,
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
