-- ========================================================================
-- 🛍️ NORA MARKET ITUZAINGÓ — VIDRIERA BIDIRECCIONAL NEXATIVA NEWS
-- Ubicación: supabase/migrations/20261202_nora_market_stores.sql
-- ========================================================================

CREATE TABLE IF NOT EXISTS public.nora_market_stores (
  id TEXT PRIMARY KEY,
  seller_id TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  owner_name TEXT,
  description TEXT,
  category TEXT DEFAULT 'Comercio Local',
  city TEXT DEFAULT 'Ituzaingó, Corrientes',
  address TEXT,
  whatsapp TEXT,
  phone TEXT,
  email TEXT,
  instagram TEXT,
  logo_url TEXT,
  banner_url TEXT,
  approved_count INTEGER NOT NULL DEFAULT 0,
  activation_source TEXT NOT NULL DEFAULT 'auto_10_listings',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  qr_data_url TEXT,
  store_url TEXT NOT NULL,
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.nora_market_listings (
  id TEXT PRIMARY KEY,
  external_id TEXT NOT NULL,
  store_slug TEXT NOT NULL REFERENCES public.nora_market_stores(slug) ON DELETE CASCADE ON UPDATE CASCADE,
  seller_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  price NUMERIC(14, 2) NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'ARS',
  category TEXT DEFAULT 'General',
  condition TEXT,
  image_url TEXT,
  images JSONB NOT NULL DEFAULT '[]'::jsonb,
  whatsapp TEXT,
  location TEXT DEFAULT 'Ituzaingó, Corrientes',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'approved',
  external_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(seller_id, external_id)
);

CREATE INDEX IF NOT EXISTS idx_nora_market_stores_slug ON public.nora_market_stores(slug);
CREATE INDEX IF NOT EXISTS idx_nora_market_stores_active ON public.nora_market_stores(is_active);
CREATE INDEX IF NOT EXISTS idx_nora_market_listings_slug ON public.nora_market_listings(store_slug);

ALTER TABLE public.nora_market_stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nora_market_listings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Lectura publica tiendas nora market" ON public.nora_market_stores;
CREATE POLICY "Lectura publica tiendas nora market"
ON public.nora_market_stores FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Lectura publica avisos nora market" ON public.nora_market_listings;
CREATE POLICY "Lectura publica avisos nora market"
ON public.nora_market_listings FOR SELECT USING (true);
