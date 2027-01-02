"use client";

import { useEffect, useState, useCallback } from "react";
import { useSellerProfile } from "@/app/penjual/context/sellerProfile";
import { getSellerProducts, refreshMyProducts, refreshProducts } from "@/lib/productHelper";
import { coordsForArea, DEFAULT_COORD } from "@/lib/areaCoords";
import { splitDT, joinDT } from "@/lib/pembeli/productSchedule";

const EMPTY_FORM = {
  name: "",
  category: "Makanan",
  price: "",
  discountPrice: "",
  location: "Batam Centre",
  image: "",
  status: "Aktif",
  urgency: "Normal",
  stock: "5",
  expiryAt: "",
  urgencyAt: "",
  segeraAt: "",
  description: "",
  useCustomMap: false,
  geoSource: "profile",
  gpsLat: null,
  gpsLng: null,
  autoSchedule: false,
  segeraDate: "",
  segeraTime: "",
  mendesakDate: "",
  mendesakTime: "",
};

const digits = (v) => String(v || "").replace(/[^0-9]/g, "");
const pad = (n) => String(n).padStart(2, "0");
const toLocalInput = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const notice = (message) =>
  window.dispatchEvent(new CustomEvent("reown:notice", { detail: message }));

async function send(url, method, body) {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      notice(data.error || "Terjadi kesalahan. Coba lagi.");
      return false;
    }
    return true;
  } catch {
    notice("Tidak bisa terhubung ke server.");
    return false;
  }
}

export function useProductManager() {
  const { sellerProfile: profile } = useSellerProfile();

  const [myProducts, setMyProducts] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [hoveredCard, setHoveredCard] = useState(null);
  const [hoveredAddBtn, setHoveredAddBtn] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);

  const reload = useCallback(async () => {
    await Promise.all([refreshMyProducts(), refreshProducts()]);
    setMyProducts(getSellerProducts());
  }, []);

  useEffect(() => {
    reload();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") reload();
    }, 15000);
    return () => clearInterval(t);
  }, [reload]);

  const handleOpenAddModal = () => {
    setEditingProductId(null);
    setFormData({
      ...EMPTY_FORM,
      location: profile?.storeAddress || "Batam Centre",
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (product) => {
    setEditingProductId(product.id);
    setFormData({
      name: product.name || "",
      category: product.category || "Makanan",
      price: digits(product.normalPrice || product.price),
      discountPrice: product.discountRaw ? String(product.discountRaw) : "",
      location: product.location || profile?.storeAddress || "Batam Centre",
      image: product.image || "",
      status: product.status || "Aktif",
      urgency: product.urgency || "Normal",
      stock: String(product.stock ?? 5),
      expiryAt: product.expiryAt || "",
      urgencyAt: product.urgencyAt || "",
      segeraAt: product.segeraAt || "",
      description: product.description || "",
      useCustomMap: false,
      geoSource: "profile",
      gpsLat: product.lat ?? null,
      gpsLng: product.lng ?? null,
      autoSchedule: !!product.autoSchedule,
      segeraDate: splitDT(product.segeraAt)[0],
      segeraTime: splitDT(product.segeraAt)[1],
      mendesakDate: splitDT(product.mendesakAt)[0],
      mendesakTime: splitDT(product.mendesakAt)[1],
    });
    setIsModalOpen(true);
  };

  const handleToggleProductStatus = useCallback(
    async (id) => {
      const item = myProducts.find((p) => p.id === id);
      if (!item) return;
      const next = String(item.status || "Aktif").toLowerCase() === "aktif" ? "Nonaktif" : "Aktif";
      if (await send(`/api/products/${id}`, "PATCH", { status: next })) await reload();
    },
    [myProducts, reload]
  );

  const handleDelete = async (id) => {
    const target = myProducts.find((p) => p.id === id);
    if (!confirm(`Apakah kamu yakin ingin menghapus "${target?.name || "produk ini"}"?`)) return false;
    const ok = await send(`/api/products/${id}`, "DELETE");
    if (ok) await reload();
    return ok;
  };

  const handleSubmitProduct = async (e) => {
    e.preventDefault();

    if (!formData.name || !formData.stock) {
      notice("Mohon isi Nama Produk dan Stok!");
      return false;
    }

    const isFoodItem = formData.category === "Makanan";

    if (isFoodItem && !formData.expiryAt) {
      notice("Mohon isi Batas Kadaluarsa untuk produk makanan!");
      return false;
    }

    const resolvedUrgencyAt = isFoodItem
      ? formData.urgencyAt ||
        toLocalInput(new Date(new Date(formData.expiryAt).getTime() - 8 * 3600 * 1000))
      : "";

    const segeraAt = isFoodItem
      ? formData.segeraAt || ""
      : joinDT(formData.segeraDate, formData.segeraTime);
    const mendesakAt = joinDT(formData.mendesakDate, formData.mendesakTime);

    if (isFoodItem && segeraAt && new Date(segeraAt) >= new Date(resolvedUrgencyAt)) {
      notice("Waktu mulai Segera (Diskon) harus sebelum waktu masuk Mendesak (Gratis)!");
      return false;
    }

    if (!isFoodItem && formData.autoSchedule) {
      if (!formData.segeraDate && !formData.mendesakDate) {
        notice("Isi minimal satu tanggal untuk status otomatis, atau matikan opsinya.");
        return false;
      }
      if (segeraAt && mendesakAt && new Date(mendesakAt) <= new Date(segeraAt)) {
        notice("Waktu Mendesak harus setelah waktu Segera.");
        return false;
      }
    }

    const existing = myProducts.find((p) => p.id === editingProductId);
    const chosenLocation = formData.useCustomMap
      ? formData.location || profile?.storeAddress || "Batam"
      : profile?.storeAddress || formData.location || "Batam";

    const areaFallback = coordsForArea(chosenLocation) || DEFAULT_COORD;
    const point =
      formData.useCustomMap && formData.gpsLat != null && formData.gpsLng != null
        ? { lat: formData.gpsLat, lng: formData.gpsLng }
        : profile?.storeLat != null && profile?.storeLng != null
        ? { lat: profile.storeLat, lng: profile.storeLng }
        : null;

    const payload = {
      name: formData.name.trim(),
      description:
        formData.description || `${formData.name} dari ${profile?.storeName || "Toko Rescue"}.`,
      category: formData.category,
      price: parseInt(digits(formData.price), 10) || 0,
      discountPrice: parseInt(digits(formData.discountPrice), 10) || null,
      stock: parseInt(formData.stock, 10) || 1,
      urgency: formData.urgency || "Normal",
      status: formData.status === "Nonaktif" ? "Nonaktif" : "Aktif",
      image: String(formData.image || "").startsWith("/uploads/") ? formData.image : null,
      location: chosenLocation,
      lat: point?.lat ?? existing?.lat ?? areaFallback.lat,
      lng: point?.lng ?? existing?.lng ?? areaFallback.lng,
      expiryAt: isFoodItem ? formData.expiryAt : "",
      urgencyAt: resolvedUrgencyAt,
      autoSchedule: !isFoodItem && !!formData.autoSchedule,
      segeraAt: isFoodItem ? segeraAt : formData.autoSchedule ? segeraAt : "",
      mendesakAt: !isFoodItem && formData.autoSchedule ? mendesakAt : "",
    };

    const ok = editingProductId
      ? await send(`/api/products/${editingProductId}`, "PATCH", payload)
      : await send("/api/products", "POST", payload);
    if (!ok) return false;

    await reload();
    setIsModalOpen(false);
    setEditingProductId(null);
    return true;
  };

  return {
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
    handleDelete,
    handleSubmitProduct,
  };
}