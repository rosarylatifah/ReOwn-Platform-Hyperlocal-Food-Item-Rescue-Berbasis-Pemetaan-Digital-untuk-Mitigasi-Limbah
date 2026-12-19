"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Plus, ChevronDown, Image as ImageIcon, ShieldAlert, AlertTriangle } from 'lucide-react';
import SellerNavbar from '@/components/penjual/SellerNavbar';
import ProductCard, {
  isProductActive,
  isProductInactive,
  isAdminTakenDown,
  isProductExpired,
  isProductTakenDown,
  getEffectiveUrgency,
  getProductSortRank,
  getUrgencySortRank,
  getNearestExpiryMs,
} from '@/components/penjual/ProductCard';
import AddProductModal from '@/components/penjual/AddProductModal';
import StatusDot from '@/components/ui/StatusDot';
import { fraunces, gochiHand } from '@/lib/fonts';
import { useProductManager } from '@/app/penjual/hooks/useProductManager';
import { useNotification } from '@/app/context/notification';
import { PRODUCTS_UPDATED_EVENT } from '@/lib/productHelper';
import ProductAppealModal from '@/components/penjual/ProductAppealModal';
import { useProductAppeals } from '@/lib/penjual/productAppeals';

const URGENCY_RANK = {
  mendesak: 0,
  mendadak: 0,
  segera: 1,
  normal: 2,
};

function getNormalizedUrgencyRank(item, nowMs) {
  const eff = String(getEffectiveUrgency(item, nowMs) || '').trim().toLowerCase();
  if (eff in URGENCY_RANK) return URGENCY_RANK[eff];
  const fallback = getUrgencySortRank(item, nowMs);
  return typeof fallback === 'number' ? fallback : 3;
}

export default function SellerProductsPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [selectedUrgency, setSelectedUrgency] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const {
    myProducts,
    isModalOpen,
    setIsModalOpen,
    editingProductId,
    formData,
    setFormData,
    hoveredCard,
    setHoveredCard,
    hoveredAddBtn,
    setHoveredAddBtn,
    handleOpenAddModal,
    handleOpenEditModal,
    handleToggleProductStatus,
    handleDelete: originalHandleDelete,
    handleSubmitProduct: originalHandleSubmit,
  } = useProductManager();

  const { addNotification } = useNotification();
  const { appealFor } = useProductAppeals();
  const [appealProduct, setAppealProduct] = useState(null);

  const syncClock = useCallback(() => setNowMs(Date.now()), []);

  useEffect(() => {
    syncClock();
    const timer = setInterval(syncClock, 15_000);
    const onFocusOrVis = () => {
      if (document.visibilityState === 'visible') syncClock();
    };
    const onStorage = (e) => {
      if (!e?.key || e.key === 'reown:seller-products:v1' || e.key === 'reown_seller_products') {
        syncClock();
      }
    };

    window.addEventListener('focus', onFocusOrVis);
    document.addEventListener('visibilitychange', onFocusOrVis);
    window.addEventListener('storage', onStorage);
    window.addEventListener(PRODUCTS_UPDATED_EVENT, syncClock);

    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', onFocusOrVis);
      document.removeEventListener('visibilitychange', onFocusOrVis);
      window.addEventListener('storage', onStorage);
      window.removeEventListener(PRODUCTS_UPDATED_EVENT, syncClock);
    };
  }, [syncClock]);

  useEffect(() => {
    const qCat = String(searchParams?.get('category') || '').toLowerCase();
    if (qCat === 'food' || qCat === 'makanan') {
      setSelectedCategory('Makanan');
    } else if (qCat === 'item' || qCat === 'barang') {
      setSelectedCategory('Barang');
    } else {
      setSelectedCategory('all');
    }
  }, [searchParams]);

  useEffect(() => {
    const qStatus = String(searchParams?.get('status') || '');
    if (qStatus === 'admin_takedown') setSelectedStatus('admin_takedown');
  }, [searchParams]);

  const handleCategoryChange = (e) => {
    const val = e.target.value;
    setSelectedCategory(val);
    if (val === 'Makanan') {
      router.replace('?category=food', { scroll: false });
    } else if (val === 'Barang') {
      router.replace('?category=item', { scroll: false });
    } else {
      router.replace('?', { scroll: false });
    }
  };

  const sortedFilteredProducts = useMemo(() => {
    const list = myProducts.filter((item) => {
      const catMatch =
        selectedCategory === 'all' ||
        String(item.category || '').toLowerCase() === selectedCategory.toLowerCase();
      if (!catMatch) return false;

      if (selectedStatus === 'active') {
        if (!isProductActive(item, nowMs)) return false;
      } else if (selectedStatus === 'inactive') {
        if (!isProductInactive(item, nowMs)) return false;
      } else if (selectedStatus === 'admin_takedown') {
        if (isProductExpired(item, nowMs) || !isAdminTakenDown(item)) return false;
      } else if (selectedStatus === 'expired_takedown') {
        if (!isProductExpired(item, nowMs)) return false;
      }

      if (selectedUrgency !== 'all') {
        const eff = getEffectiveUrgency(item, nowMs).toLowerCase();
        if (eff !== selectedUrgency.toLowerCase()) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      const rankA = getProductSortRank(a, nowMs);
      const rankB = getProductSortRank(b, nowMs);
      if (rankA !== rankB) return rankA - rankB;

      const urgA = getNormalizedUrgencyRank(a, nowMs);
      const urgB = getNormalizedUrgencyRank(b, nowMs);
      if (urgA !== urgB) return urgA - urgB;

      const expA = getNearestExpiryMs(a);
      const expB = getNearestExpiryMs(b);
      if (expA !== expB) return expA - expB;

      return Number(b.id || 0) - Number(a.id || 0);
    });
  }, [myProducts, selectedCategory, selectedStatus, selectedUrgency, nowMs]);

  const regularProducts = useMemo(
    () => sortedFilteredProducts.filter((item) => !isProductTakenDown(item, nowMs)),
    [sortedFilteredProducts, nowMs]
  );

  const expiredProducts = useMemo(
    () => sortedFilteredProducts.filter((item) => isProductExpired(item, nowMs)),
    [sortedFilteredProducts, nowMs]
  );

  const adminTakedownProducts = useMemo(
    () => sortedFilteredProducts.filter((item) => !isProductExpired(item, nowMs) && isAdminTakenDown(item)),
    [sortedFilteredProducts, nowMs]
  );

  const showExpiredSection =
    expiredProducts.length > 0 &&
    (selectedStatus === 'all' || selectedStatus === 'expired_takedown');

  const showAdminTakedownSection =
    adminTakedownProducts.length > 0 &&
    (selectedStatus === 'all' || selectedStatus === 'admin_takedown');

  const handleSubmitProduct = (e) => {
    e.preventDefault();
    const isEditing = Boolean(editingProductId);

    originalHandleSubmit(e);

    if (isEditing) {
      addNotification({
        role: 'admin',
        title: 'Produk Diperbarui Penjual',
        message: `Penjual memperbarui informasi pada produk "${formData.name}".`,
        type: 'info',
        link: '/admin/laporan',
      });
    } else {
      addNotification({
        role: 'admin',
        title: 'Produk Baru Ditambahkan!',
        message: `Penjual menambahkan produk baru: "${formData.name}". Silakan tinjau etalase.`,
        type: 'order',
        link: '/admin/laporan',
      });
    }
  };

  const handleDelete = (productId) => {
    const targetProduct = myProducts.find((p) => p.id === productId);
    const deleted = originalHandleDelete(productId);
    if (!deleted) return;

    addNotification({
      role: 'admin',
      title: 'Produk Dihapus Penjual',
      message: `Penjual telah menghapus produk "${targetProduct?.name || 'Produk'}".`,
      type: 'warning',
      link: '/admin/laporan',
    });
  };

  return (
    <div className="min-h-screen bg-[#FFF7E9] pb-12">
      <SellerNavbar />

      <div className="mx-auto max-w-[1280px] px-5 pb-12 pt-24 md:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#FF7A1A]/15 pb-5">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border-2 border-[#FF7A1A] bg-white px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#D95A00]">
              <StatusDot />
              Etalase toko
            </p>
            <h1 className={`${fraunces.className} mt-3 text-3xl font-extrabold uppercase leading-[1.05] tracking-tight text-stone-900 md:text-[2.6rem]`}>
              Kelola Produk
            </h1>
            <p className={`${gochiHand.className} mt-2 text-base leading-relaxed text-stone-600`}>
              Atur dan pantau daftar produk yang kamu jual di ReOwn.
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 self-end">
            <div className="relative inline-flex items-center">
              <select
                value={selectedUrgency}
                onChange={(e) => setSelectedUrgency(e.target.value)}
                aria-label="Filter urgensi produk"
                className="cursor-pointer appearance-none rounded-xl border border-stone-300 bg-white py-2.5 pl-3.5 pr-9 text-xs font-semibold text-stone-800 shadow-sm outline-none transition-colors hover:border-[#FF7A1A] focus:border-[#FF7A1A]"
              >
                <option value="all">Semua Urgensi</option>
                <option value="Mendesak">Mendesak</option>
                <option value="Segera">Segera</option>
                <option value="Normal">Normal</option>
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-3 text-stone-500"
              />
            </div>

            <div className="relative inline-flex items-center">
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                aria-label="Filter jenis status produk"
                className="cursor-pointer appearance-none rounded-xl border border-stone-300 bg-white py-2.5 pl-3.5 pr-9 text-xs font-semibold text-stone-800 shadow-sm outline-none transition-colors hover:border-[#FF7A1A] focus:border-[#FF7A1A]"
              >
                <option value="all">Semua Status</option>
                <option value="active">Aktif</option>
                <option value="inactive">Dinonaktifkan</option>
                <option value="admin_takedown">Takedown Admin</option>
                <option value="expired_takedown">Takedown Kadaluarsa</option>
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-3 text-stone-500"
              />
            </div>

            <div className="relative inline-flex items-center">
              <select
                value={selectedCategory}
                onChange={handleCategoryChange}
                aria-label="Filter kategori produk"
                className="cursor-pointer appearance-none rounded-xl border border-stone-300 bg-white py-2.5 pl-3.5 pr-9 text-xs font-semibold text-stone-800 shadow-sm outline-none transition-colors hover:border-[#FF7A1A] focus:border-[#FF7A1A]"
              >
                <option value="all">Semua Kategori</option>
                <option value="Makanan">Makanan</option>
                <option value="Barang">Barang</option>
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-3 text-stone-500"
              />
            </div>

            <button
              type="button"
              onClick={handleOpenAddModal}
              onMouseEnter={() => setHoveredAddBtn(true)}
              onMouseLeave={() => setHoveredAddBtn(false)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#16A34A] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#15803D] hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#16A34A]"
            >
              <Plus size={15} strokeWidth={3} /> Tambah Produk
            </button>
          </div>
        </div>

        {regularProducts.length === 0 && !showExpiredSection && !showAdminTakedownSection ? (
          <div className="mt-5 rounded-[22px] border-2 border-dashed border-[#FF7A1A]/30 bg-white px-5 py-16 text-center shadow-[4px_6px_8px_-2px_rgba(0,0,0,0.15)]">
            <div className="mx-auto mb-4 flex h-[60px] w-[60px] items-center justify-center rounded-full bg-[#FF7A1A]/10 text-[#FF7A1A]">
              <ImageIcon size={28} />
            </div>
            <h3 className={`${fraunces.className} mb-1.5 text-lg font-extrabold uppercase tracking-tight text-stone-900`}>
              Tidak Ada Produk yang Cocok
            </h3>
            <p className="m-0 text-[13px] text-stone-600">
              Belum ada produk yang sesuai dengan filter urgensi, status, atau kategori yang dipilih.
            </p>
          </div>
        ) : (
          <>
            {regularProducts.length > 0 && (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-6 pt-2.5">
                {regularProducts.map((item) => (
                  <ProductCard
                    key={item.id}
                    item={item}
                    nowMs={nowMs}
                    isHovered={hoveredCard === item.id}
                    onHover={() => setHoveredCard(item.id)}
                    onLeave={() => setHoveredCard(null)}
                    onEdit={handleOpenEditModal}
                    onDelete={handleDelete}
                    onToggleStatus={handleToggleProductStatus}
                  />
                ))}
              </div>
            )}

            {/* PEMBATAS + PRODUK KADALUARSA */}
            {showExpiredSection && (
              <section className="mt-10 border-t border-stone-300/80 pt-7">
                <div className="mb-4 flex items-center gap-2.5 text-stone-700">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-600">
                    <AlertTriangle size={15} />
                  </span>
                  <div>
                    <h2 className={`${fraunces.className} m-0 text-base font-extrabold uppercase tracking-tight text-stone-800`}>
                      Produk Kadaluarsa ({expiredProducts.length})
                    </h2>
                    <p className="m-0 text-xs text-stone-500">
                      Sudah melewati batas kadaluarsa. Hanya tombol hapus yang aktif agar produk mudah dibersihkan.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-6 pt-1">
                  {expiredProducts.map((item) => (
                    <ProductCard
                      key={item.id}
                      item={item}
                      nowMs={nowMs}
                      isHovered={hoveredCard === item.id}
                      onHover={() => setHoveredCard(null)}
                      onLeave={() => setHoveredCard(null)}
                      onEdit={handleOpenEditModal}
                      onDelete={handleDelete}
                      onToggleStatus={handleToggleProductStatus}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* PEMBATAS DI BAWAHNYA LAGI + PRODUK DI-TAKEDOWN ADMIN */}
            {showAdminTakedownSection && (
              <section className="mt-10 border-t border-stone-300/80 pt-7">
                <div className="mb-4 flex items-center gap-2.5 text-stone-700">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-600">
                    <ShieldAlert size={15} />
                  </span>
                  <div>
                    <h2 className={`${fraunces.className} m-0 text-base font-extrabold uppercase tracking-tight text-stone-800`}>
                      Produk Di-Takedown Admin ({adminTakedownProducts.length})
                    </h2>
                    <p className="m-0 text-xs text-stone-500">
                      Produk ini dikunci oleh admin. Jika kamu merasa ini keliru, ajukan banding lewat kartu produknya.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-6 pt-1">
                  {adminTakedownProducts.map((item) => (
                    <ProductCard
                      key={item.id}
                      item={item}
                      nowMs={nowMs}
                      isHovered={hoveredCard === item.id}
                      onHover={() => setHoveredCard(null)}
                      onLeave={() => setHoveredCard(null)}
                      onEdit={handleOpenEditModal}
                      onDelete={handleDelete}
                      onToggleStatus={handleToggleProductStatus}
                      appeal={appealFor(item.id)}
                      onAppeal={setAppealProduct}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      {appealProduct && (
        <ProductAppealModal
          product={appealProduct}
          reason={
            appealProduct.takedownReason ||
            appealProduct.adminNote ||
            appealProduct.moderationNote ||
            'Produk ini di-takedown oleh admin.'
          }
          onClose={() => setAppealProduct(null)}
          onSubmitted={(p) =>
            addNotification({
              role: 'penjual',
              title: 'Banding Terkirim',
              message: `Bandingmu untuk produk "${p.name}" sedang ditinjau admin.`,
              type: 'success',
              link: '/penjual/kelola-produk?status=admin_takedown',
            })
          }
        />
      )}

      <AddProductModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        editingProductId={editingProductId}
        formData={formData}
        setFormData={setFormData}
        onSubmit={handleSubmitProduct}
      />
    </div>
  );
}