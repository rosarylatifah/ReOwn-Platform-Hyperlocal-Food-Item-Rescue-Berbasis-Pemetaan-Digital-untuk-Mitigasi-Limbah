"use client";

import React, { useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { MapPin, Phone, Package, ArrowLeft, Store, Search } from 'lucide-react';

// Import data produk untuk mensimulasikan daftar produk milik toko ini
import { products } from '@/lib/pembeli/productsData';

// Import context keranjang
import { useCart } from '@/app/pembeli/context/cart';

// Import komponen reusable
import ProductCard from '@/components/pembeli/ProductCard';
import ProductDetail from '@/components/pembeli/ProductDetail';
import ReportModal from '@/components/pembeli/ReportModal';

export default function StoreDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { addToCart } = useCart();

  // Ambil slug dari URL (misal: "REOWN%20MERCHANT" -> "REOWN MERCHANT")
  const rawSlug = params?.slug ? decodeURIComponent(params.slug) : "REOWN MERCHANT";

  // Dummy / Data detail toko berdasarkan slug
  const storeInfo = {
    name: rawSlug,
    bannerUrl: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80",
    logoUrl: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=300&q=80",
    address: "Jl. Ahmad Yani, Batam Centre, Kota Batam",
    phone: "0812-3456-7890",
    description: "Menyediakan aneka produk makanan rescue berkualitas tinggi dan masih layak konsumsi dengan harga sangat terjangkau."
  };

  // Filter produk yang dimiliki oleh toko ini
  const storeProducts = products.filter(item => {
    const itemStore = (item.store || item.merchant || "").toLowerCase();
    return itemStore.includes(rawSlug.toLowerCase()) || rawSlug.toLowerCase().includes("toko") || true; 
    // Fallback `true` disiapkan agar semua produk tetap tampil untuk demo UI jika data mock terbatas
  });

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
        <div className="absolute inset-0 opacity-40 [background-image:radial-gradient(#E4CFB2_1.3px,transparent_1.3px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_72%)] [-webkit-mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_72%)]" />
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
      <div style={{ padding: '0 40px', marginBottom: '35px', position: 'relative', zIndex: 1 }}>
        <div style={{
          backgroundColor: '#FFF',
          borderRadius: '24px',
          overflow: 'hidden',
          boxShadow: '0 6px 20px rgba(0,0,0,0.06)',
          border: '1px solid rgba(0,0,0,0.05)'
        }}>
          
          {/* 1. BANNER TOKO (Sesuai area abu-abu di wireframe) */}
          <div style={{
            height: '200px',
            width: '100%',
            backgroundColor: '#D1D5DB', // Warna fallback abu-abu seperti di wireframe
            backgroundImage: `url(${storeInfo.bannerUrl})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            position: 'relative'
          }} />

          {/* 2. AREA INFO & FOTO PROFIL LINGKARAN OVERLAPPING */}
          <div style={{
            padding: '0 35px 30px 35px',
            position: 'relative',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '30px',
            alignItems: 'flex-start'
          }}>

            {/* FOTO PROFIL LINGKARAN */}
            <div style={{
              width: '150px',
              height: '150px',
              borderRadius: '50%',
              backgroundColor: '#E5E7EB',
              border: '5px solid #FFF',
              boxShadow: '0 8px 20px rgba(0,0,0,0.15)',
              marginTop: '-75px', // Membuat profil menumpuk ke atas di banner
              overflow: 'hidden',
              flexShrink: 0,
              zIndex: 2
            }}>
              <img
                src={storeInfo.logoUrl}
                alt={storeInfo.name}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.src = 'https://via.placeholder.com/150?text=Toko';
                }}
              />
            </div>

            {/* DETAIL TOKO (SESUAI HIRARKI WIREFRAME) */}
            <div style={{ flex: 1, paddingTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '260px' }}>
              
              <span style={{
                fontSize: '12px',
                fontWeight: 'bold',
                color: '#D95A36',
                textTransform: 'uppercase',
                letterSpacing: '1px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}>
                <Store size={14} /> Detail Toko
              </span>

              {/* Nama Toko */}
              <h1 style={{
                margin: 0,
                fontSize: '28px',
                fontFamily: 'Fraunces, serif',
                fontWeight: '700',
                color: '#1A1A1A'
              }}>
                {storeInfo.name}
              </h1>

              {/* Jumlah Produk Tersedia */}
              <p style={{
                margin: '2px 0 6px 0',
                fontSize: '13px',
                color: '#555',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontWeight: '500'
              }}>
                <Package size={15} color="#D95A36" /> Produk Tersedia: <strong style={{ color: '#D95A36' }}>{storeProducts.length} Produk</strong>
              </p>

              {/* Alamat */}
              <p style={{
                margin: 0,
                fontSize: '13px',
                color: '#666',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}>
                <MapPin size={15} color="#D95A36" /> {storeInfo.address}
              </p>

              {/* No HP / Kontak */}
              <p style={{
                margin: 0,
                fontSize: '13px',
                color: '#666',
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}>
                <Phone size={15} color="#D95A36" /> No. HP: <strong>{storeInfo.phone}</strong>
              </p>

              {/* Deskripsi Singkat */}
              <p style={{ margin: '8px 0 0 0', fontSize: '13px', color: '#777', lineHeight: '1.5' }}>
                {storeInfo.description}
              </p>
            </div>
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
      {selectedProduct && (
        <ProductDetail
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={(prodWithQty) => {
            addToCart(prodWithQty, prodWithQty.quantity || 1);
            alert(`Berhasil menambahkan ${prodWithQty.quantity || 1}x ${prodWithQty.name} ke keranjang!`);
            setSelectedProduct(null);
          }}
        />
      )}

      {/* MODAL LAPORAN PRODUK */}
      {reportingProduct && (
        <ReportModal
          product={reportingProduct}
          onClose={() => setReportingProduct(null)}
        />
      )}
    </div>
  );
}