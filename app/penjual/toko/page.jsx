"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ArrowLeft, MapPin, Package, Phone, Search } from "lucide-react";
import SellerNavbar from "@/components/penjual/SellerNavbar";
import Footer from "@/components/common/Footer";
import ProductCard from "@/components/pembeli/ProductCard";
import ProductDetail from "@/components/pembeli/ProductDetail";
import { useSellerProfile } from "@/app/penjual/context/sellerProfile";
import StoreActions from "@/components/pembeli/StoreActions";
import { useStoreProducts } from "@/lib/pembeli/useStoreProducts";
import { fraunces } from "@/lib/fonts";

const stripes = "repeating-linear-gradient(90deg, #D85834 0 48px, #FFF0C9 48px 96px)";
const scallops =
  "radial-gradient(circle at 24px 0, #D85834 23px, transparent 24px) 0 0 / 96px 24px repeat-x, " +
  "radial-gradient(circle at 24px 0, #FFF0C9 23px, transparent 24px) 48px 0 / 96px 24px repeat-x";

const DEFAULT_AVATAR =
  "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22128%22%20height%3D%22128%22%20viewBox%3D%220%200%20128%20128%22%3E%3Crect%20width%3D%22128%22%20height%3D%22128%22%20fill%3D%22%23D6D3D1%22%2F%3E%3Ccircle%20cx%3D%2264%22%20cy%3D%2248%22%20r%3D%2224%22%20fill%3D%22%23FFFFFF%22%2F%3E%3Cpath%20d%3D%22M18%20118c0-25.4%2020.6-44%2046-44s46%2018.6%2046%2044z%22%20fill%3D%22%23FFFFFF%22%2F%3E%3C%2Fsvg%3E";

const cleanUrl = (val) => (typeof val === "string" && val.trim() ? val.trim() : "");

export default function MyStorePreview() {
  const { sellerProfile } = useSellerProfile();
  const { saved, storeProducts, loading } = useStoreProducts(sellerProfile.storeName);

  const router = useRouter();
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("Semua");
  const [selectedProduct, setSelectedProduct] = useState(null);

  const visible = storeProducts.filter(
    (p) => (cat === "Semua" || p.category === cat) && p.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  if (loading) return <p className="p-10 text-sm text-stone-500">Memuat tampilan toko...</p>;
  if (!saved) return <p className="p-10 text-sm text-stone-500">Simpan profil toko dulu untuk melihat tampilannya.</p>;

  const storeAvatar =
    cleanUrl(saved.avatar) || cleanUrl(sellerProfile?.storeLogo) || DEFAULT_AVATAR;

  return (
    <>
    <SellerNavbar />
    <main className="min-h-screen bg-[#FFF7E9] px-10 pb-16 pt-[90px]">
      <button type="button" onClick={() => router.back()} className="mb-4 inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-2 text-[13px] font-semibold shadow-sm transition hover:-translate-x-1 hover:bg-[#D95A36] hover:text-white">
        <ArrowLeft size={16} /> Kembali
      </button>

      <section className="relative overflow-hidden rounded-3xl border border-[#EBD3B5] bg-white shadow-[0_18px_45px_rgba(122,62,25,0.22)]">
        <div aria-hidden>
          <div className="h-[60px]" style={{ background: stripes }} />
          <div className="h-6" style={{ background: scallops }} />
        </div>
        <div className="flex flex-wrap items-start gap-10 px-12 pb-24">
          <img
            src={storeAvatar}
            alt={saved.name || "Logo toko"}
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src = DEFAULT_AVATAR;
            }}
            className="relative -mt-16 h-40 w-40 rounded-full border-[5px] border-white object-cover shadow-lg"
          />
          <div className="min-w-[240px] flex-1 space-y-2 pt-6 text-[13px] text-stone-600">
            <h1 className={`${fraunces.className} text-2xl font-bold text-stone-900`}>{saved.name}</h1>
            <p className="flex items-center gap-1.5"><Package size={14} color="#D85834" /> {storeProducts.length} produk tersedia</p>
            {saved.address && <p className="flex items-center gap-1.5"><MapPin size={14} color="#D85834" /> {saved.address}</p>}
            {saved.phone && <p className="flex items-center gap-1.5"><Phone size={14} color="#D85834" /> {saved.phone}</p>}
            {saved.bio && <p className="leading-relaxed text-stone-500">{saved.bio}</p>}
          </div>
        </div>
        <StoreActions phone={saved.phone} address={saved.address} />
      </section>

      <h2 className={`${fraunces.className} mt-8 text-[22px] font-bold text-stone-900`}>Produk Toko</h2>
      <div className="mb-6 mt-3 flex flex-col gap-3 border-b border-black/10 pb-4 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-[360px]">
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari produk di toko ini..." className="w-full rounded-full border-[1.5px] border-stone-200 bg-white py-2.5 pl-11 pr-4 text-sm outline-none focus:border-[#D85834]" />
        </div>
        <div className="flex gap-2">
          {["Semua", "Makanan", "Barang"].map((c) => (
            <button key={c} type="button" onClick={() => setCat(c)} aria-pressed={cat === c} className={`rounded-full border-[1.5px] px-5 py-2 text-[13px] font-semibold ${cat === c ? "border-[#D85834] bg-[#D85834] text-white" : "border-stone-200 bg-white text-stone-900"}`}>
              {c}
            </button>
          ))}
        </div>
      </div>
      {visible.length === 0 && <p className="text-sm text-stone-500">Tidak ada produk yang cocok.</p>}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-[22px]">
        {visible.map((item) => (
          <ProductCard
            key={item.id}
            item={item}
            isPromo={false}
            showStoreInfo={false}
            showLocation={false}
            onAddToCart={() => {}}
            onSelectProduct={(prod) => setSelectedProduct(prod)}
            onReportProduct={() => {}}
          />
        ))}
      </div>

      {selectedProduct &&
        createPortal(
          <ProductDetail
            product={selectedProduct}
            isPreview={true}
            onClose={() => setSelectedProduct(null)}
            onReport={() => {}}
          />,
          document.body
        )}
    </main>
    <Footer />
    </>
  );
}