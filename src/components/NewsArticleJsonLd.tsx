import { tenantConfig } from "@/lib/tenantConfig";

export interface NewsArticleJsonLdProps {
  id: string;
  headline: string;
  description?: string | null;
  image?: string | null;
  datePublished: string;
  dateModified?: string | null;
  articleSection?: string | null;
  authorName?: string | null;
}

export default function NewsArticleJsonLd({
  id,
  headline,
  description,
  image,
  datePublished,
  dateModified,
  articleSection,
  authorName,
}: NewsArticleJsonLdProps) {
  const domain = tenantConfig.domain.replace(/\/+$/, "");
  const articleUrl = `${domain}/noticias/${id}`;
  const resolvedImage = image
    ? image.startsWith("http")
      ? image
      : `${domain}${image.startsWith("/") ? "" : "/"}${image}`
    : `${domain}/og-nexativa-default.jpg`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": articleUrl,
    },
    headline,
    description:
      description ||
      "Lee la noticia completa en Nexativa News, diario digital de Ituzaingó, Corrientes, Argentina y el mundo.",
    image: [resolvedImage],
    datePublished,
    dateModified: dateModified || datePublished,
    articleSection: articleSection || "Noticias",
    inLanguage: "es-AR",
    author: {
      "@type": "Organization",
      name: authorName || "Redacción Nexativa News",
      url: domain,
    },
    publisher: {
      "@type": "NewsMediaOrganization",
      "@id": `${domain}/#organization`,
      name: tenantConfig.siteName,
      url: domain,
      logo: {
        "@type": "ImageObject",
        url: `${domain}/logo.png`,
      },
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}
