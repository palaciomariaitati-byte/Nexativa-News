/* src/app/page.tsx */
export const dynamic = "force-dynamic";

import React from "react";
import {
  getPublishedArticles,
  getProducts,
  getSponsors,
  getLatestNewsFlashes,
  getVerifiedProperties,
  getStores,
} from "@/lib/supabase/serverQueries";
import { getPortalPostales } from "@/lib/postales";
import AutonomousHomePortal from "@/components/Home/AutonomousHomePortal";

export default async function HomePage() {
  const postales = getPortalPostales();

  // Fetch real data in parallel on the server
  const [initialArticles, products, sponsors, newsFlashes, properties, stores] = await Promise.all([
    getPublishedArticles("nacional"),
    getProducts(),
    getSponsors(),
    getLatestNewsFlashes(5),
    getVerifiedProperties(8),
    getStores(),
  ]);

  return (
    <AutonomousHomePortal
      postales={postales}
      initialArticles={initialArticles}
      sponsors={sponsors}
      newsFlashes={newsFlashes}
      products={products}
      properties={properties}
      stores={stores}
    />
  );
}
