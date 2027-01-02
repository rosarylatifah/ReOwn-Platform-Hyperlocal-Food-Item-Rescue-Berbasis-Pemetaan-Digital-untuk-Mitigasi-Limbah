"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useRouter } from 'next/navigation';
import { MapPin, Phone, Package, ArrowLeft, Store, Search } from 'lucide-react';
import { useStoreProducts } from '@/lib/pembeli/useStoreProducts';

// Import context keranjang
import { useCart } from '@/app/pembeli/context/cart';

// Import komponen reusable
import ProductCard from '@/components/pembeli/ProductCard';
import ProductDetail from '@/components/pembeli/ProductDetail';
import ReportModal from '@/components/pembeli/ReportModal';
import { FaWhatsapp, FaLocationDot } from 'react-icons/fa6';
import StoreActions from '@/components/pembeli/StoreActions';

export default function StoreDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { addToCart } = useCart();

  // Ambil slug dari URL (misal: "REOWN%20MERCHANT" -> "REOWN MERCHANT")
  const rawSlug = params?.slug ? decodeURIComponent(params.slug) : "REOWN MERCHANT";
  const { saved, storeProducts } = useStoreProducts(rawSlug);
  const storeInfo = {
    name: saved?.name || rawSlug,
    bannerUrl: saved?.banner,
    logoUrl: saved?.avatar || "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=300&q=80",
    address: saved?.address,
    phone: saved?.phone,
    description: saved?.bio,
    lat: saved?.lat,
    lng: saved?.lng,
  };

  // State
  const [activeStorePopover, setActiveStorePopover] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [reportingProduct, setReportingProduct] = useState(null);
  const [isBackHovered, setIsBackHovered] = useState(false);
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('Semua');

  const visibleProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return storeProducts.filter((p) => {
      const okCat = cat === 'Semua' || String(p.category || '').toLowerCase() === cat.toLowerCase();
      const okQ = !q || String(p.name || '').toLowerCase().includes(q);
      return okCat && okQ;
    });
  }, [storeProducts, query, cat]);

  return (
    <div className="relative overflow-x-clip" style={{ backgroundColor: '#FFF7E9', minHeight: '100vh', margin: 0, paddingTop: '90px', paddingBottom: '60px', fontFamily: 'Inter, sans-serif' }}>
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="float-slow absolute -left-40 top-24 h-96 w-96 rounded-full bg-[#FFD3AE]/50 blur-3xl" />
        <div className="float-slow absolute -right-32 top-[60%] h-[28rem] w-[28rem] rounded-full bg-[#CFE3B4]/50 blur-3xl" style={{ animationDelay: '-3s' }} />
      </div>
      
      {/* TOMBOL KEMBALI */}
      <div style={{ padding: '0 40px', marginBottom: '16px', position: 'relative', zIndex: 1 }}>
        <button
          onClick={() => router.back()}
          onMouseEnter={() => setIsBackHovered(true)}
          onMouseLeave={() => setIsBackHovered(false)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: isBackHovered ? '#D95A36' : '#FFF',
            color: isBackHovered ? '#FFF' : '#1A1A1A',
            border: '1px solid rgba(0,0,0,0.1)',
            padding: '8px 16px',
            borderRadius: '20px',
            fontSize: '13px',
            fontWeight: '600',
            cursor: 'pointer',
            boxShadow: '0 2px 6px rgba(0,0,0,0.05)',
            transform: isBackHovered ? 'translateX(-3px)' : 'translateX(0)',
            transition: 'all 0.2s ease'
          }}
        >
          <ArrowLeft size={16} /> Kembali
        </button>
      </div>

      {/* CONTAINER UTAMA CARD TOKO */}
      <div className="relative z-[1] mb-8 px-10">
        <div className="relative overflow-hidden rounded-3xl border border-[#EBD3B5] bg-white shadow-[0_18px_45px_rgba(122,62,25,0.22)]">
          {/* Kanopi */}
          <div aria-hidden>
            <div className="h-[60px]" style={{ background: 'repeating-linear-gradient(90deg, #D85834 0 48px, #FFF0C9 48px 96px)' }} />
            <div className="h-6" style={{
              background: 'radial-gradient(circle at 24px 0, #D85834 23px, transparent 24px) 0 0 / 96px 24px repeat-x, ' +
                'radial-gradient(circle at 24px 0, #FFF0C9 23px, transparent 24px) 48px 0 / 96px 24px repeat-x'
            }} />
          </div>

          <div className="flex flex-wrap items-start gap-10 px-12 pb-12">
            <img
              src={storeInfo.logoUrl}
              alt={storeInfo.name}
              className="relative -mt-16 h-40 w-40 shrink-0 rounded-full border-[5px] border-white object-cover shadow-lg shrink-0 rounded-full border-[5px] border-white object-cover shadow-lg"
            />

            <div className="min-w-[240px] flex-1 space-y-2 pt-6">
              <h1 className="m-0 text-2xl font-bold text-[#1A1A1A]" style={{ fontFamily: 'Fraunces, serif' }}>
                {storeInfo.name}
              </h1>
              <p className="mt-1 flex items-center gap-1.5 text-[13px] text-stone-600">
                <Package size={14} color="#D95A36" /> <strong className="text-[#D95A36]">{storeProducts.length}</strong> produk tersedia
              </p>
              {storeInfo.address && (
                <p className="mt-1 flex items-center gap-1.5 text-[13px] text-stone-600">
                  <MapPin size={14} color="#D95A36" /> {storeInfo.address}
                </p>
              )}
              {storeInfo.phone && (
                <p className="mt-1 flex items-center gap-1.5 text-[13px] text-stone-600">
                  <Phone size={14} color="#D95A36" /> {storeInfo.phone}
                </p>
              )}
              {storeInfo.description && (
                <p className="mt-2 text-[13px] leading-relaxed text-stone-500">{storeInfo.description}</p>
              )}
            </div>

      <StoreActions phone={storeInfo.phone} address={storeInfo.address} />
          </div>
        </div>
      </div>

      {/* SECTION DAFTAR PRODUK TOKO TERSEBUT */}
      <div style={{ padding: '0 40px', position: 'relative', zIndex: 1 }}>
        <div style={{ borderBottom: '1px solid rgba(0,0,0,0.08)', paddingBottom: '16px', marginBottom: '24px' }}>
          <h2 style={{ fontFamily: 'Fraunces, serif', fontSize: '22px', color: '#1A1A1A', margin: '0 0 14px 0', fontWeight: '700' }}>
            Produk Toko
          </h2>
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-[360px]">
              <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari produk di toko ini..."
                className="w-full rounded-full border-[1.5px] border-stone-200 bg-white py-2.5 pl-11 pr-4 text-sm text-stone-900 outline-none transition-all placeholder:text-stone-400 hover:border-[#D85834]/50 focus:border-[#D85834]"
              />
            </div>
            <div className="flex gap-2 overflow-x-auto">
              {['Semua', 'Makanan', 'Barang'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCat(c)}
                  aria-pressed={cat === c}
                  className={`shrink-0 rounded-full border-[1.5px] px-5 py-2 text-[13px] font-semibold transition-all ${
                    cat === c
                      ? 'border-[#D85834] bg-[#D85834] text-white'
                      : 'border-stone-200 bg-white text-stone-900 hover:border-[#D85834] hover:text-[#D85834]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* GRID PRODUK */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '22px' }}>
          {visibleProducts.map((item) => (
            <ProductCard
              key={item.id}
              item={item}
              isPromo={false}
              showStoreInfo={false}
              showLocation={false}            
              onAddToCart={(prod) => {
                addToCart(prod, 1);
                alert(`1x ${prod.name} berhasil ditambahkan ke Keranjang!`);
              }}
              onSelectProduct={(prod) => setSelectedProduct(prod)}
              onReportProduct={(prod) => setReportingProduct(prod)}
            />
          ))}
        </div>

        {visibleProducts.length === 0 && (
          <div className="rounded-[22px] border-2 border-dashed border-[#E4CFB2] bg-white px-5 py-14 text-center">
            <p className="m-0 text-sm font-semibold text-stone-900">Tidak ada produk yang cocok</p>
            <button
              type="button"
              onClick={() => { setQuery(''); setCat('Semua'); }}
              className="mt-3 rounded-full border-[1.5px] border-[#D85834] px-4 py-1.5 text-xs font-bold text-[#D85834] hover:bg-[#D85834] hover:text-white"
            >
              Reset filter
            </button>
          </div>
        )}
      </div>

      {/* MODAL DETAIL PRODUK */}
      {selectedProduct &&
        createPortal(
          <ProductDetail
            product={selectedProduct}
            onClose={() => setSelectedProduct(null)}
            onReport={() => setReportingProduct(selectedProduct)}
            onAddToCart={(prodWithQty) => {
              addToCart(prodWithQty, prodWithQty.quantity || 1);
              alert(`Berhasil menambahkan ${prodWithQty.quantity || 1}x ${prodWithQty.name} ke keranjang!`);
              setSelectedProduct(null);
            }}
          />,
          document.body
        )}

      {/* MODAL LAPORAN PRODUK */}
      {reportingProduct &&
        createPortal(
          <ReportModal
            product={reportingProduct}
            onClose={() => setReportingProduct(null)}
          />,
          document.body
        )}
    </div>
  );
}