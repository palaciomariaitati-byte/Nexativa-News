"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { Product } from "@/lib/types";
import { MarketStore, getStoreOriginInfo } from "@/lib/market/types";
import StoreQrCard from "@/components/Market/StoreQrCard";
import {
  CheckCircle2,
  ExternalLink,
  MapPin,
  MessageCircle,
  Plus,
  QrCode,
  Search,
  Store as StoreIcon,
  Trash2,
  X,
} from "lucide-react";

interface UnifiedStoreForm {
  id?: string;
  portal_store_id?: string | null;
  slug?: string;
  name: string;
  owner_name: string;
  category: string;
  description: string;
  neighborhood: string;
  city: string;
  address: string;
  whatsapp: string;
  instagram: string;
  logo_url: string;
  banner_url: string;
  tax_id: string;
  mode: "create_store" | "create_secondary" | "edit_portal";
}

const EMPTY_FORM: UnifiedStoreForm = {
  name: "",
  owner_name: "",
  category: "Comercio Local",
  description: "",
  neighborhood: "",
  city: "Ituzaingó, Corrientes",
  address: "",
  whatsapp: "",
  instagram: "",
  logo_url: "",
  banner_url: "",
  tax_id: "",
  mode: "create_store",
};

export default function AdminStorePage() {
  const [activeTab, setActiveTab] = useState<"stores" | "products">("stores");

  // Unified stores state
  const [unifiedStores, setUnifiedStores] = useState<MarketStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [originFilter, setOriginFilter] = useState<"all" | "portal_nexativa" | "nora_market_wa">("all");

  // Create / Secondary / Edit store form
  const [isEditingStore, setIsEditingStore] = useState(false);
  const [storeForm, setStoreForm] = useState<UnifiedStoreForm>(EMPTY_FORM);

  // QR Modal state
  const [qrModalStore, setQrModalStore] = useState<MarketStore | null>(null);

  // Products management (supports both Portal Supabase `stores` and Neon `nexativa_market_stores`)
  const [selectedStore, setSelectedStore] = useState<MarketStore | null>(null);
  const [portalProducts, setPortalProducts] = useState<Product[]>([]);
  const [isEditingProduct, setIsEditingProduct] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Partial<Product> & { currency?: string; category?: string } | null>(null);

  const supabase = getSupabaseBrowserClient();

  const fetchUnifiedStores = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/market-stores", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.ok && Array.isArray(data.stores)) {
          setUnifiedStores(data.stores);
          if (selectedStore) {
            const refreshed = data.stores.find((s: MarketStore) => s.slug === selectedStore.slug);
            if (refreshed) setSelectedStore(refreshed);
          }
          setLoading(false);
          return;
        }
      }
    } catch (err) {
      console.warn("[AdminStore fetchUnifiedStores]:", err);
    }
    setLoading(false);
  };

  const fetchPortalProducts = async (portalStoreId: string) => {
    setLoading(true);
    const { data } = await supabase
      .from("products")
      .select("*")
      .eq("store_id", portalStoreId)
      .order("created_at", { ascending: false });
    setPortalProducts(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchUnifiedStores();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredStores = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedStores.filter((st) => {
      const originOk = originFilter === "all" || st.source_origin === originFilter;
      const queryOk =
        !q ||
        st.name.toLowerCase().includes(q) ||
        st.slug.toLowerCase().includes(q) ||
        (st.phone_normalized || "").includes(q) ||
        (st.whatsapp || "").includes(q) ||
        st.category.toLowerCase().includes(q);
      return originOk && queryOk;
    });
  }, [unifiedStores, originFilter, searchQuery]);

  const handleOpenNewStore = (prefillWhatsapp?: string, parentName?: string) => {
    setStoreForm({
      ...EMPTY_FORM,
      whatsapp: prefillWhatsapp || "",
      mode: prefillWhatsapp ? "create_secondary" : "create_store",
      description: parentName
        ? `Tienda secundaria vinculada al WhatsApp de ${parentName} en Ituzaingó.`
        : "",
    });
    setIsEditingStore(true);
  };

  const handleSaveStore = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    let logo_url = storeForm.logo_url || "";
    let banner_url = storeForm.banner_url || "";

    const logoFile = formData.get("logo_file") as File | null;
    if (logoFile && logoFile.size > 0) {
      const fileExt = logoFile.name.split(".").pop();
      const fileName = `${Date.now().toString(36)}_${Math.floor(Math.random() * 1000)}.${fileExt}`;
      const filePath = `store_logos/${fileName}`;
      const { error: uploadError } = await supabase.storage.from("uploads").upload(filePath, logoFile, { upsert: false });
      if (uploadError) {
        alert("Error subiendo el logo: " + uploadError.message);
        setLoading(false);
        return;
      }
      const { data: publicUrlData } = supabase.storage.from("uploads").getPublicUrl(filePath);
      logo_url = publicUrlData.publicUrl;
    }

    const bannerFile = formData.get("banner_file") as File | null;
    if (bannerFile && bannerFile.size > 0) {
      const fileExt = bannerFile.name.split(".").pop();
      const fileName = `${Date.now().toString(36)}_${Math.floor(Math.random() * 1000)}.${fileExt}`;
      const filePath = `store_banners/${fileName}`;
      const { error: uploadError } = await supabase.storage.from("uploads").upload(filePath, bannerFile, { upsert: false });
      if (uploadError) {
        alert("Error subiendo el banner: " + uploadError.message);
        setLoading(false);
        return;
      }
      const { data: publicUrlData } = supabase.storage.from("uploads").getPublicUrl(filePath);
      banner_url = publicUrlData.publicUrl;
    }

    // Si edita una tienda existente del Portal Supabase (`stores`)
    if (storeForm.mode === "edit_portal" && storeForm.portal_store_id) {
      const payload = {
        name: storeForm.name,
        description: storeForm.description,
        address: storeForm.address,
        whatsapp: storeForm.whatsapp,
        instagram: storeForm.instagram,
        logo_url: logo_url || null,
        banner_url: banner_url || null,
      };
      const { error } = await supabase
        .from("stores")
        .update(payload as any)
        .eq("id", storeForm.portal_store_id);
      if (error) {
        alert("Error actualizando tienda: " + error.message);
        setLoading(false);
        return;
      }
      setIsEditingStore(false);
      await fetchUnifiedStores();
      return;
    }

    // Alta nueva o tienda secundaria unificada (sin exigir CUIT/CUIL)
    try {
      const res = await fetch("/api/admin/market-stores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: storeForm.mode === "create_secondary" ? "create_secondary" : "create_store",
          mode: storeForm.mode,
          name: storeForm.name,
          owner_name: storeForm.owner_name,
          category: storeForm.category,
          description: storeForm.description,
          neighborhood: storeForm.neighborhood,
          city: storeForm.city,
          address: storeForm.address,
          whatsapp: storeForm.whatsapp,
          instagram: storeForm.instagram,
          logo_url,
          banner_url,
          tax_id: storeForm.tax_id || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        alert(data.error || "No se pudo guardar la tienda.");
      } else {
        setIsEditingStore(false);
        await fetchUnifiedStores();
        if (data.store) {
          setQrModalStore(data.store);
        }
      }
    } catch (err: any) {
      alert("Error guardando tienda: " + err?.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteStore = async (store: MarketStore) => {
    if (!confirm(`¿Eliminar la tienda "${store.name}" y todos sus productos vinculados?`)) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/market-stores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete_store",
          slug: store.slug,
          portalStoreId: store.portal_store_id || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        alert(data.error || "No se pudo eliminar la tienda.");
      }
    } catch (err: any) {
      alert("Error eliminando tienda: " + err?.message);
    }
    await fetchUnifiedStores();
  };

  const handleOpenProducts = (store: MarketStore) => {
    setSelectedStore(store);
    setActiveTab("products");
    setIsEditingProduct(false);
    if (store.portal_store_id && !store.id.startsWith("guia_")) {
      fetchPortalProducts(store.portal_store_id);
    } else {
      setPortalProducts([]);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingProduct || !selectedStore) return;
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const imageFiles = [
      formData.get("image_file_1") as File | null,
      formData.get("image_file_2") as File | null,
      formData.get("image_file_3") as File | null,
    ];

    const finalImageUrls = [
      editingProduct.image_url || "",
      editingProduct.image_url_2 || "",
      editingProduct.image_url_3 || "",
    ];

    for (let i = 0; i < 3; i++) {
      const imageFile = imageFiles[i];
      if (imageFile && imageFile.size > 0) {
        const fileExt = imageFile.name.split(".").pop();
        const fileName = `${Date.now().toString(36)}_${Math.floor(Math.random() * 1000)}.${fileExt}`;
        const filePath = `store/${fileName}`;
        const { error: uploadError } = await supabase.storage.from("uploads").upload(filePath, imageFile, { upsert: false });
        if (uploadError) {
          alert(`Error subiendo imagen ${i + 1}: ` + uploadError.message);
          setLoading(false);
          return;
        }
        const { data: publicUrlData } = supabase.storage.from("uploads").getPublicUrl(filePath);
        finalImageUrls[i] = publicUrlData.publicUrl;
      }
    }

    // Si es tienda Portal Supabase (`stores`)
    if (selectedStore.portal_store_id && !selectedStore.id.startsWith("guia_")) {
      const payload = {
        title: editingProduct.title,
        description: editingProduct.description,
        price: editingProduct.price,
        stock: editingProduct.stock,
        sizes: editingProduct.sizes,
        colors: editingProduct.colors,
        image_url: finalImageUrls[0],
        image_url_2: finalImageUrls[1],
        image_url_3: finalImageUrls[2],
        store_id: selectedStore.portal_store_id,
        updated_at: new Date().toISOString(),
      };

      if (editingProduct.id) {
        const { error } = await supabase.from("products").update(payload as any).eq("id", editingProduct.id);
        if (!error) setIsEditingProduct(false);
        else alert("Error: " + error.message);
      } else {
        const { error } = await supabase.from("products").insert([payload as any]);
        if (!error) setIsEditingProduct(false);
        else alert("Error: " + error.message);
      }
      await fetchPortalProducts(selectedStore.portal_store_id);
      await fetchUnifiedStores();
      return;
    }

    // Si es tienda unificada / Nora Market WA (`nexativa_market_listings`)
    try {
      const res = await fetch("/api/admin/market-stores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_listing",
          storeSlug: selectedStore.slug,
          title: editingProduct.title,
          description: editingProduct.description,
          price: editingProduct.price ?? 0,
          currency: editingProduct.currency || "ARS",
          category: editingProduct.category || selectedStore.category,
          image_url: finalImageUrls[0] || undefined,
          is_featured: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        alert(data.error || "No se pudo guardar el aviso.");
      } else {
        setIsEditingProduct(false);
        await fetchUnifiedStores();
      }
    } catch (err: any) {
      alert("Error guardando producto: " + err?.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePortalProduct = async (id: string) => {
    if (!confirm("¿Eliminar este producto?")) return;
    if (selectedStore?.portal_store_id) {
      await supabase.from("products").delete().eq("id", id);
      await fetchPortalProducts(selectedStore.portal_store_id);
      await fetchUnifiedStores();
    }
  };

  const handleDeleteMarketListing = async (listingId: string) => {
    if (!selectedStore || !confirm("¿Eliminar este aviso del catálogo?")) return;
    setLoading(true);
    await fetch("/api/admin/market-stores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "delete_listing",
        listingId,
        storeSlug: selectedStore.slug,
      }),
    });
    await fetchUnifiedStores();
    setLoading(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-widest text-cyan-400">
            Portal Nexativa + Nora Market Ituzaingó (Neon DB)
          </span>
          <h1 className="text-2xl sm:text-3xl font-serif text-[var(--color-brand-accent)] tracking-widest uppercase">
            Centro Unificado de Tiendas
          </h1>
        </div>
        {activeTab === "stores" && !isEditingStore && (
          <button
            onClick={() => handleOpenNewStore()}
            className="bg-[var(--color-brand-accent)] hover:bg-[var(--color-brand-accent-hover)] text-black px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider text-xs flex items-center gap-2 transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva Tienda</span>
          </button>
        )}
        {activeTab === "products" && selectedStore && !isEditingProduct && (
          <button
            onClick={() => {
              setEditingProduct({ title: "", price: 0, stock: 1, currency: "ARS", category: selectedStore.category });
              setIsEditingProduct(true);
            }}
            className="bg-[var(--color-brand-accent)] hover:bg-[var(--color-brand-accent-hover)] text-black px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider text-xs flex items-center gap-2 transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Producto / Aviso</span>
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex space-x-1 border-b border-white/10 mb-6">
        <button
          onClick={() => {
            setActiveTab("stores");
            setIsEditingStore(false);
            setSelectedStore(null);
            setIsEditingProduct(false);
          }}
          className={`px-6 py-3 font-bold uppercase tracking-widest text-xs sm:text-sm transition-colors border-b-2 cursor-pointer ${
            activeTab === "stores"
              ? "border-[var(--color-brand-accent)] text-[var(--color-brand-accent)]"
              : "border-transparent text-gray-500 hover:text-white"
          }`}
        >
          Todas las Tiendas ({unifiedStores.length})
        </button>
        {selectedStore && (
          <button
            onClick={() => {
              setActiveTab("products");
              setIsEditingProduct(false);
            }}
            className={`px-6 py-3 font-bold uppercase tracking-widest text-xs sm:text-sm transition-colors border-b-2 cursor-pointer ${
              activeTab === "products"
                ? "border-[var(--color-brand-accent)] text-[var(--color-brand-accent)]"
                : "border-transparent text-gray-500 hover:text-white"
            }`}
          >
            Catálogo: {selectedStore.name}
          </button>
        )}
      </div>

      {/* --- STORES VIEW --- */}
      {activeTab === "stores" && (
        <>
          {isEditingStore ? (
            <form
              onSubmit={handleSaveStore}
              className="bg-black/30 rounded-2xl border border-white/10 p-6 space-y-6 max-w-3xl"
            >
              <div className="border-b border-white/10 pb-3">
                <h2 className="text-lg font-bold text-white">
                  {storeForm.mode === "create_secondary"
                    ? "Alta de Tienda Secundaria (mismo WhatsApp)"
                    : storeForm.mode === "edit_portal"
                    ? `Editando: ${storeForm.name}`
                    : "Nueva Tienda Oficial"}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Identidad basada en teléfono WhatsApp + slug único. No requiere CUIT ni CUIL.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-[var(--color-brand-accent)] mb-1.5 uppercase">
                    Nombre Comercial de la Tienda *
                  </label>
                  <input
                    required
                    type="text"
                    value={storeForm.name}
                    onChange={(e) => setStoreForm({ ...storeForm, name: e.target.value })}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--color-brand-accent)]"
                    placeholder="Ej: Indumentaria Paraná / Ferretería Norte"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--color-brand-accent)] mb-1.5 uppercase">
                    WhatsApp del Titular (Identidad) *
                  </label>
                  <input
                    required
                    type="text"
                    value={storeForm.whatsapp}
                    onChange={(e) => setStoreForm({ ...storeForm, whatsapp: e.target.value })}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--color-brand-accent)]"
                    placeholder="Ej: 5493786611250"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--color-brand-accent)] mb-1.5 uppercase">
                    Rubro / Categoría
                  </label>
                  <input
                    type="text"
                    value={storeForm.category}
                    onChange={(e) => setStoreForm({ ...storeForm, category: e.target.value })}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--color-brand-accent)]"
                    placeholder="Ej: Indumentaria, Gastronomía, Polirubro"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--color-brand-accent)] mb-1.5 uppercase">
                    Barrio / Zona
                  </label>
                  <input
                    type="text"
                    value={storeForm.neighborhood}
                    onChange={(e) => setStoreForm({ ...storeForm, neighborhood: e.target.value })}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--color-brand-accent)]"
                    placeholder="Ej: Centro, Mil Viviendas, Gral. Belgrano"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--color-brand-accent)] mb-1.5 uppercase">
                    Nombre del Responsable (Opcional)
                  </label>
                  <input
                    type="text"
                    value={storeForm.owner_name}
                    onChange={(e) => setStoreForm({ ...storeForm, owner_name: e.target.value })}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--color-brand-accent)]"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-[var(--color-brand-accent)] mb-1.5 uppercase">
                    Descripción / Bio
                  </label>
                  <textarea
                    rows={2}
                    value={storeForm.description}
                    onChange={(e) => setStoreForm({ ...storeForm, description: e.target.value })}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--color-brand-accent)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--color-brand-accent)] mb-1.5 uppercase">
                    Dirección Física
                  </label>
                  <input
                    type="text"
                    value={storeForm.address}
                    onChange={(e) => setStoreForm({ ...storeForm, address: e.target.value })}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--color-brand-accent)]"
                    placeholder="Ej: Av. San Martín 1234"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase">
                    CUIT / CUIL (Opcional — nunca obligatorio)
                  </label>
                  <input
                    type="text"
                    value={storeForm.tax_id}
                    onChange={(e) => setStoreForm({ ...storeForm, tax_id: e.target.value })}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--color-brand-accent)]"
                    placeholder="Dejar vacío si es emprendedor particular"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--color-brand-accent)] mb-1.5 uppercase">
                    Logo de la Tienda
                  </label>
                  <input
                    type="file"
                    name="logo_file"
                    accept="image/*"
                    className="w-full text-xs text-gray-400 file:mr-2 file:py-2 file:px-4 file:rounded file:border-0 file:bg-[var(--color-brand-accent)] file:text-black hover:file:bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--color-brand-accent)] mb-1.5 uppercase">
                    Banner de la Tienda
                  </label>
                  <input
                    type="file"
                    name="banner_file"
                    accept="image/*"
                    className="w-full text-xs text-gray-400 file:mr-2 file:py-2 file:px-4 file:rounded file:border-0 file:bg-[var(--color-brand-accent)] file:text-black hover:file:bg-white"
                  />
                </div>
              </div>

              <div className="flex space-x-4 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsEditingStore(false)}
                  className="px-6 py-3 rounded-lg font-bold text-white/60 hover:text-white transition-colors uppercase tracking-widest text-xs border border-white/10 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-[var(--color-brand-accent)] hover:bg-[var(--color-brand-accent-hover)] disabled:opacity-50 text-black font-bold uppercase tracking-widest py-3 rounded-lg transition-colors text-xs cursor-pointer"
                >
                  {loading
                    ? "Guardando..."
                    : storeForm.mode === "create_secondary"
                    ? "Crear Tienda Secundaria y Generar QR"
                    : "Guardar Tienda y Generar QR"}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-5">
              {/* Buscador y Filtros */}
              <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-black/30 border border-white/10 rounded-xl p-4">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar por nombre, slug, WhatsApp o rubro..."
                    className="w-full pl-9 pr-4 py-2 rounded-lg bg-black/50 border border-white/10 text-xs sm:text-sm text-white focus:outline-none focus:border-[var(--color-brand-accent)]"
                  />
                </div>
                <div className="flex items-center gap-2 overflow-x-auto">
                  {[
                    { id: "all", label: "Todas" },
                    { id: "nora_market_wa", label: "Nora Market WA" },
                    { id: "portal_nexativa", label: "Verificada en Portal" },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setOriginFilter(tab.id as any)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 cursor-pointer border ${
                        originFilter === tab.id
                          ? "bg-[var(--color-brand-accent)] text-black border-[var(--color-brand-accent)]"
                          : "bg-white/5 text-gray-300 border-white/10"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {loading && unifiedStores.length === 0 ? (
                <p className="text-gray-500 text-sm">Cargando tiendas unificadas...</p>
              ) : filteredStores.length === 0 ? (
                <div className="p-8 text-center text-gray-400 border border-white/10 rounded-xl bg-black/20 text-sm">
                  No se encontraron tiendas con esos criterios.
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filteredStores.map((store) => {
                    const originInfo = getStoreOriginInfo(store.source_origin);
                    return (
                      <div
                        key={store.id}
                        className="bg-black/30 border border-white/10 rounded-2xl p-5 hover:border-[var(--color-brand-accent)]/50 transition-colors flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 ${
                                originInfo.isPortal
                                  ? "bg-amber-500/15 border-amber-500/40 text-amber-300"
                                  : "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                              }`}
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              {originInfo.label}
                            </span>

                            <span className="px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/30 text-[10px] font-bold text-cyan-300 uppercase">
                              {store.is_polirubro ? "Polirubro" : store.category}
                            </span>
                          </div>

                          <div>
                            <h3 className="text-lg font-bold text-white flex items-center gap-2">
                              <StoreIcon className="w-4 h-4 text-[var(--color-brand-accent)] shrink-0" />
                              <span className="truncate">{store.name}</span>
                            </h3>
                            <p className="text-[11px] font-mono text-gray-400 truncate mt-0.5">
                              /tienda/{store.slug}
                            </p>
                          </div>

                          <p className="text-xs text-gray-400 line-clamp-2">
                            {store.description || "Sin descripción"}
                          </p>

                          <div className="text-[11px] text-gray-300 space-y-1 pt-2 border-t border-white/5">
                            {store.phone_normalized && (
                              <div className="flex items-center gap-1.5 text-emerald-400 font-mono">
                                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>WA: {store.phone_normalized}</span>
                              </div>
                            )}
                            <div className="flex items-center justify-between text-gray-400">
                              <span className="inline-flex items-center gap-1 truncate">
                                <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                                {store.neighborhood ? `${store.neighborhood}, ${store.city}` : store.city}
                              </span>
                              <span className="font-mono font-bold text-white shrink-0">
                                {store.listings?.length || store.approved_count} ítems
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2 pt-2 border-t border-white/10">
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenProducts(store)}
                              className="bg-white/10 hover:bg-white/20 text-white font-bold py-2 px-2 rounded-lg transition-colors text-[11px] uppercase cursor-pointer"
                            >
                              Catálogo
                            </button>
                            <button
                              type="button"
                              onClick={() => setQrModalStore(store)}
                              className="bg-amber-500/20 hover:bg-amber-500 hover:text-black text-amber-300 border border-amber-500/40 font-bold py-2 px-2 rounded-lg transition-colors text-[11px] uppercase flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              <span>QR PNG</span>
                            </button>
                          </div>

                          {store.phone_normalized && (
                            <button
                              type="button"
                              onClick={() => handleOpenNewStore(store.phone_normalized!, store.name)}
                              className="w-full py-2 px-3 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/80 border border-emerald-500/30 text-emerald-300 font-bold text-[11px] uppercase flex items-center justify-center gap-1.5 transition cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>+ Tienda Secundaria (mismo WA)</span>
                            </button>
                          )}

                          <div className="flex items-center justify-between pt-1 text-[11px]">
                            <Link
                              href={`/tienda/${store.slug}`}
                              target="_blank"
                              className="text-cyan-400 hover:underline font-bold inline-flex items-center gap-1"
                            >
                              <span>Ver Vidriera</span>
                              <ExternalLink className="w-3 h-3" />
                            </Link>

                            <div className="flex items-center gap-3">
                              {store.portal_store_id && !store.id.startsWith("guia_") && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setStoreForm({
                                      id: store.id,
                                      portal_store_id: store.portal_store_id,
                                      slug: store.slug,
                                      name: store.name,
                                      owner_name: store.owner_name || "",
                                      category: store.category,
                                      description: store.description || "",
                                      neighborhood: store.neighborhood || "",
                                      city: store.city,
                                      address: store.address || "",
                                      whatsapp: store.whatsapp || "",
                                      instagram: store.instagram || "",
                                      logo_url: store.logo_url || "",
                                      banner_url: store.banner_url || "",
                                      tax_id: store.tax_id || "",
                                      mode: "edit_portal",
                                    });
                                    setIsEditingStore(true);
                                  }}
                                  className="text-[var(--color-brand-accent)] hover:text-white font-bold uppercase cursor-pointer"
                                >
                                  Editar
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteStore(store)}
                                className="text-red-400 hover:text-red-300 font-bold uppercase inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Borrar</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* --- PRODUCTS VIEW --- */}
      {activeTab === "products" && selectedStore && (
        <>
          {isEditingProduct && editingProduct ? (
            <form
              onSubmit={handleSaveProduct}
              className="bg-black/20 rounded-xl border border-white/10 p-6 space-y-6"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="md:col-span-2 lg:col-span-3">
                  <label className="block text-sm font-bold text-[var(--color-brand-accent)] mb-2 uppercase">
                    Nombre del Producto / Aviso
                  </label>
                  <input
                    required
                    type="text"
                    value={editingProduct.title || ""}
                    onChange={(e) => setEditingProduct({ ...editingProduct, title: e.target.value })}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--color-brand-accent)]"
                  />
                </div>

                <div className="md:col-span-2 lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[1, 2, 3].map((num) => {
                    const key = num === 1 ? "image_url" : `image_url_${num}`;
                    const val = (editingProduct as any)[key];
                    return (
                      <div key={num} className="bg-black/30 p-4 rounded border border-white/5">
                        <label className="block text-sm font-bold text-[var(--color-brand-accent)] mb-2 uppercase">
                          Imagen {num}
                        </label>
                        {val && (
                          <img
                            src={val}
                            alt="preview"
                            className="h-16 w-full object-cover rounded mb-2 border border-white/10"
                          />
                        )}
                        <input
                          type="file"
                          name={`image_file_${num}`}
                          accept="image/*"
                          className="w-full text-xs text-gray-400 file:mr-2 file:py-1 file:px-2 file:rounded file:border-0 file:bg-[var(--color-brand-accent)] file:text-black hover:file:bg-white"
                        />
                      </div>
                    );
                  })}
                </div>

                <div>
                  <label className="block text-sm font-bold text-[var(--color-brand-accent)] mb-2 uppercase">
                    Precio ($)
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    value={editingProduct.price || 0}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, price: parseFloat(e.target.value) })
                    }
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--color-brand-accent)]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-[var(--color-brand-accent)] mb-2 uppercase">
                    Categoría / Rubro
                  </label>
                  <input
                    type="text"
                    value={editingProduct.category || selectedStore.category}
                    onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })}
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--color-brand-accent)]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-[var(--color-brand-accent)] mb-2 uppercase">
                    Stock
                  </label>
                  <input
                    type="number"
                    value={editingProduct.stock || 1}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, stock: parseInt(e.target.value) })
                    }
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--color-brand-accent)]"
                  />
                </div>

                <div className="md:col-span-2 lg:col-span-3">
                  <label className="block text-sm font-bold text-[var(--color-brand-accent)] mb-2 uppercase">
                    Descripción
                  </label>
                  <textarea
                    rows={3}
                    value={editingProduct.description || ""}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, description: e.target.value })
                    }
                    className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-[var(--color-brand-accent)]"
                  />
                </div>
              </div>

              <div className="flex space-x-4 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsEditingProduct(false)}
                  className="px-6 py-3 rounded-lg font-bold text-white/50 hover:text-white transition-colors uppercase tracking-widest text-sm border border-white/10 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-[var(--color-brand-accent)] hover:bg-[var(--color-brand-accent-hover)] disabled:opacity-50 text-black font-bold uppercase tracking-widest py-3 rounded-lg transition-colors cursor-pointer"
                >
                  {loading ? "Guardando..." : "Guardar Producto"}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {selectedStore.portal_store_id && !selectedStore.id.startsWith("guia_") ? (
                <div className="bg-black/20 rounded-xl border border-white/10 overflow-hidden">
                  {loading ? (
                    <div className="p-8 text-center text-white/50">Cargando productos...</div>
                  ) : portalProducts.length === 0 ? (
                    <div className="p-8 text-center text-white/50">
                      Esta tienda aún no tiene productos en Portal Shop.
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-white/5 border-b border-white/10">
                          <th className="p-4 font-semibold text-xs uppercase tracking-wider text-white/70">
                            Producto
                          </th>
                          <th className="p-4 font-semibold text-xs uppercase tracking-wider text-white/70">
                            Precio
                          </th>
                          <th className="p-4 font-semibold text-xs uppercase tracking-wider text-white/70 text-right">
                            Acciones
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {portalProducts.map((product) => (
                          <tr key={product.id} className="hover:bg-white/5 transition-colors">
                            <td className="p-4 font-medium text-white flex items-center gap-3">
                              {product.image_url ? (
                                <img
                                  src={product.image_url}
                                  alt={product.title}
                                  className="w-10 h-10 object-cover rounded border border-white/10"
                                />
                              ) : (
                                <div className="w-10 h-10 bg-white/5 rounded border border-white/10" />
                              )}
                              <span>{product.title}</span>
                            </td>
                            <td className="p-4 text-[var(--color-brand-accent)] font-bold">
                              ${product.price}
                            </td>
                            <td className="p-4 text-right space-x-3">
                              <button
                                onClick={() => {
                                  setEditingProduct(product);
                                  setIsEditingProduct(true);
                                }}
                                className="text-[var(--color-brand-accent)] hover:text-white transition-colors text-sm uppercase font-bold cursor-pointer"
                              >
                                Editar
                              </button>
                              <button
                                onClick={() => handleDeletePortalProduct(product.id)}
                                className="text-red-400 hover:text-red-300 transition-colors text-sm uppercase font-bold cursor-pointer"
                              >
                                Borrar
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              ) : (
                <div className="bg-black/20 rounded-xl border border-white/10 overflow-hidden">
                  {(selectedStore.listings || []).length === 0 ? (
                    <div className="p-8 text-center text-white/50">
                      Esta tienda aún no tiene avisos sincronizados.
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-white/5 border-b border-white/10">
                          <th className="p-4 font-semibold text-xs uppercase tracking-wider text-white/70">
                            Aviso / Producto
                          </th>
                          <th className="p-4 font-semibold text-xs uppercase tracking-wider text-white/70">
                            Rubro
                          </th>
                          <th className="p-4 font-semibold text-xs uppercase tracking-wider text-white/70">
                            Precio
                          </th>
                          <th className="p-4 font-semibold text-xs uppercase tracking-wider text-white/70 text-right">
                            Acciones
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {(selectedStore.listings || []).map((item) => (
                          <tr key={item.id} className="hover:bg-white/5 transition-colors">
                            <td className="p-4 font-medium text-white flex items-center gap-3">
                              {item.image_url ? (
                                <img
                                  src={item.image_url}
                                  alt={item.title}
                                  className="w-10 h-10 object-cover rounded border border-white/10"
                                />
                              ) : (
                                <div className="w-10 h-10 bg-white/5 rounded border border-white/10" />
                              )}
                              <span>{item.title}</span>
                            </td>
                            <td className="p-4 text-xs text-cyan-300">{item.category}</td>
                            <td className="p-4 text-[var(--color-brand-accent)] font-bold">
                              {item.currency} {item.price}
                            </td>
                            <td className="p-4 text-right">
                              <button
                                type="button"
                                onClick={() => handleDeleteMarketListing(item.id)}
                                className="text-red-400 hover:text-red-300 transition-colors text-xs uppercase font-bold cursor-pointer"
                              >
                                Borrar
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* --- QR MODAL --- */}
      {qrModalStore && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative max-w-sm w-full bg-[#0f141b] border border-amber-500/30 rounded-3xl p-4 shadow-2xl">
            <button
              type="button"
              onClick={() => setQrModalStore(null)}
              className="absolute top-3 right-3 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
            <StoreQrCard
              storeUrl={qrModalStore.store_url}
              storeName={qrModalStore.name}
              slug={qrModalStore.slug}
              initialQrDataUrl={qrModalStore.qr_data_url}
            />
          </div>
        </div>
      )}
    </div>
  );
}
