"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  MapPin,
  X,
  Minus,
  ShoppingCart,
  AlertCircle,
  MessageCircle,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useCart } from "@/app/pembeli/context/cart";
import { useChat } from "@/app/context/chat";
import { useBuyerProfile } from "@/app/pembeli/context/buyerProfile";
import { useSellerProfile } from "@/app/penjual/context/sellerProfile";
import { areaOf } from "@/lib/locationPrivacy";
import { extractStorePhone, buildWhatsAppUrl } from "@/lib/chatHelpers";
import { ProductBadges, PriceBlock, ProductFacts } from "./ProductExtras";

function WhatsAppIcon({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M20.52 3.48A11.82 11.82 0 0 0 12.07 0C5.49 0 .14 5.35.14 11.93c0 2.1.55 4.16 1.6 5.97L0 24l6.27-1.64a11.88 11.88 0 0 0 5.8 1.48h.01c6.58 0 11.93-5.35 11.93-11.93 0-3.19-1.24-6.19-3.49-8.43Zm-8.44 18.35h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.72.97.99-3.63-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.46 4.44-9.9 9.91-9.9 2.64 0 5.13 1.03 7 2.9a9.84 9.84 0 0 1 2.9 7c0 5.46-4.45 9.9-9.91 9.9Zm5.43-7.42c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.95 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.05 1.02-1.05 2.5s1.07 2.9 1.22 3.1c.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.89.12.58-.09 1.76-.72 2.01-1.41.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

export default function ProductDetail({
  product,
  onClose,
  onAddToCart,
  onReport,
  isPreview = false,
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { getItemQuantityInCart, getProductStock, addToCart } = useCart();
  const { requestOpenChat } = useChat();
  const { buyerProfile } = useBuyerProfile();
  const { sellerProfile } = useSellerProfile();

  const [quantity, setQuantity] = useState(1);
  const [contactNotice, setContactNotice] = useState("");

  useEffect(() => {
    if (!product || typeof window === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    document.body.style.overflow = "hidden";
    document.body.style.paddingRight = "0px";

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
    };
  }, [product]);

  if (!product) return null;

  const ownerId = product.sellerId ?? product.storeId;
  const isOwnProduct =
    isPreview ||
    (user?.id != null && ownerId != null && Number(ownerId) === Number(user.id));

  const totalStock = getProductStock ? getProductStock(product) : product.stock || 5;
  const quantityInCart = getItemQuantityInCart(product.id);
  const availableStock = totalStock - quantityInCart;

  const storeId =
    product.storeId ??
    product.sellerId ??
    product.sellerName ??
    product.store ??
    product.merchant;
  const storeName = product.sellerName || product.store || product.merchant || "Toko Penjual";

  const rawPhone = extractStorePhone(product, sellerProfile);
  const waUrl = buildWhatsAppUrl(rawPhone, { storeName, productName: product.name });

  const handleIncrease = () => {
    if (isOwnProduct) return;
    if (quantity < availableStock) setQuantity((prev) => prev + 1);
  };

  const handleDecrease = () => {
    if (isOwnProduct) return;
    if (quantity > 1) setQuantity((prev) => prev - 1);
  };

  const handleAddToCart = () => {
    if (isOwnProduct) return;
    if (availableStock <= 0) {
      alert("Stok produk ini di keranjang kamu sudah mencapai batas maksimal!");
      return;
    }

    if (onAddToCart) {
      onAddToCart({ ...product, quantity });
    } else {
      addToCart(product, quantity);
    }

    if (onClose) onClose();
  };

  const handleOpenWebsiteChat = () => {
    if (isOwnProduct) return;
    setContactNotice("");
    const img = String(product.image || "");
    requestOpenChat?.({
      sellerId: product.sellerId ?? product.storeId,
      storeId,
      storeName,
      buyerName: buyerProfile?.name || "",
      buyerEmail: buyerProfile?.email || "",
      productName: product.name,
      product: {
        id: product.id,
        name: product.name,
        price: product.price,
        image: img.startsWith("data:") && img.length > 150000 ? "" : img,
        description: product.description || "",
        location: product.location || "",
        stock: totalStock,
        category: product.category || "",
      },
    });
    if (onClose) onClose();
  };

  const handleOpenWhatsApp = () => {
    if (isOwnProduct) return;
    if (!waUrl) {
      setContactNotice("Nomor WA penjual belum tersedia.");
      return;
    }
    setContactNotice("");
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const handleOpenStorePage = () => {
    const slug = encodeURIComponent(String(storeName || storeId || "toko").trim());
    if (onClose) onClose();
    router.push(`/pembeli/toko/${slug}`);
  };

  return (
    <div
      className="pd-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100dvh",
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        backdropFilter: "blur(4px)",
        zIndex: 1100,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
        boxSizing: "border-box",
        overscrollBehavior: "contain",
      }}
    >
      <style jsx>{`
        .btn-qty:hover:not(:disabled) {
          background-color: #f3f4f6 !important;
          border-color: #d95a36 !important;
          color: #d95a36 !important;
        }
        .btn-qty:active:not(:disabled) {
          transform: scale(0.95);
        }
        .btn-cart:hover:not(:disabled) {
          background-color: #2c2c2c !important;
          box-shadow: 0 8px 20px rgba(26, 26, 26, 0.22) !important;
          transform: translateY(-1px);
        }
        .btn-cart:active:not(:disabled) {
          transform: scale(0.98);
        }
        .btn-contact:hover:not(:disabled) {
          background-color: #d95a36 !important;
          border-color: #d95a36 !important;
          color: #ffffff !important;
          box-shadow: 0 8px 20px rgba(217, 90, 54, 0.28) !important;
          transform: translateY(-1px);
        }
        .btn-contact:active:not(:disabled) {
          transform: scale(0.98);
        }
        .btn-close:hover {
          background-color: #e5e7eb !important;
          color: #1a1a1a !important;
        }
        .btn-wa-mini:hover:not(:disabled) {
          background-color: #16a34a !important;
          border-color: #16a34a !important;
          color: #ffffff !important;
          box-shadow: 0 8px 20px rgba(22, 163, 74, 0.28) !important;
          transform: translateY(-1px);
        }
        .btn-wa-mini:active:not(:disabled) {
          transform: scale(0.96);
        }
        .store-link-btn:hover {
          color: #d95a36 !important;
          text-decoration: underline !important;
        }
      `}</style>

      <div
        className="pd-card"
        style={{
          backgroundColor: "#FFF",
          borderRadius: "24px",
          width: "100%",
          maxWidth: "480px",
          height: "min(90vh, 720px)",
          padding: "20px",
          position: "relative",
          boxShadow: "0 12px 40px rgba(0, 0, 0, 0.15)",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
          overflow: "hidden",
          fontFamily: "Inter, sans-serif",
        }}
      >
        <button
          type="button"
          onClick={onClose}
          className="btn-close pd-close"
          aria-label="Tutup"
          style={{
            position: "absolute",
            top: "30px",
            right: "30px",
            zIndex: 5,
            backgroundColor: "rgba(255,255,255,0.95)",
            boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
            border: "none",
            borderRadius: "50%",
            width: "32px",
            height: "32px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            color: "#4B5563",
          }}
        >
          <X size={16} />
        </button>

        {onReport && (
          <button
            type="button"
            disabled={isOwnProduct}
            onClick={() => {
              if (!isOwnProduct) onReport();
            }}
            title={isOwnProduct ? "Tidak dapat melaporkan produk kamu sendiri" : "Laporkan produk"}
            aria-label="Laporkan produk"
            className={`pd-report absolute right-[72px] top-[30px] z-[5] inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold shadow-md transition-colors ${
              isOwnProduct
                ? "cursor-not-allowed border-stone-200 bg-stone-200/80 text-stone-400 opacity-60"
                : "border-stone-200 bg-white text-stone-600 hover:border-red-600 hover:bg-red-600 hover:text-white"
            }`}
          >
            <AlertCircle size={14} /> Laporkan
          </button>
        )}

        <div
          className="pd-image"
          style={{
            width: "100%",
            height: "230px",
            flexShrink: 0,
            backgroundColor: "#F9FAFB",
            border: "1px solid #E5E7EB",
            borderRadius: "16px",
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {product.image ? (
            <img
              src={product.image}
              alt={product.name}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          ) : (
            <span>Gambar Produk</span>
          )}
        </div>

        <div
          className="pd-info"
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            paddingTop: "4px",
            paddingRight: "4px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            overscrollBehavior: "contain",
          }}
        >
          <ProductBadges product={product} />
          <h2
            className="pd-title"
            style={{
              fontFamily: "Fraunces, serif",
              fontSize: "22px",
              fontWeight: "bold",
              color: "#1A1A1A",
              margin: 0,
            }}
          >
            {product.name}
          </h2>

          <p className="pd-desc" style={{ fontSize: "13px", color: "#555", margin: 0, lineHeight: "1.5" }}>
            {product.description || `${product.name} berkualitas segar dan siap diselamatkan di toko ini.`}
          </p>

          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", marginTop: "2px" }}>
            <button
              type="button"
              onClick={handleOpenStorePage}
              className="store-link-btn"
              style={{
                width: "fit-content",
                padding: 0,
                border: "none",
                background: "transparent",
                fontSize: "13px",
                fontWeight: "600",
                color: "#1A1A1A",
                cursor: "pointer",
                textAlign: "left",
              }}
            >
              {storeName}
            </button>
            {isOwnProduct && (
              <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-bold text-stone-600">
                (Produk kamu)
              </span>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "12px", color: "#666" }}>
            <MapPin size={14} color="#D95A36" />
            <span>{areaOf(product.location || "Batam")}</span>
          </div>

          <PriceBlock product={product} />
          <ProductFacts product={product} />

          <div
            style={{
              fontSize: "12px",
              fontWeight: "600",
              color: availableStock > 0 ? "#16A34A" : "#DC2626",
            }}
          >
            {availableStock > 0
              ? `Sisa Stok Toko: ${totalStock} porsi`
              : "Stok Toko Habis / Sudah di Keranjang!"}
            {quantityInCart > 0 && ` (${quantityInCart} porsi di keranjang)`}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              marginTop: "6px",
              opacity: isOwnProduct ? 0.5 : 1,
            }}
          >
            <button
              type="button"
              onClick={handleDecrease}
              disabled={isOwnProduct || quantity <= 1 || availableStock <= 0}
              className="btn-qty"
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "8px",
                border: "1px solid #D1D5DB",
                backgroundColor: isOwnProduct ? "#F3F4F6" : "#FFF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: isOwnProduct || quantity <= 1 || availableStock <= 0 ? "not-allowed" : "pointer",
                opacity: isOwnProduct || quantity <= 1 || availableStock <= 0 ? 0.5 : 1,
              }}
            >
              <Minus size={14} color="#374151" />
            </button>

            <span style={{ fontSize: "14px", fontWeight: "bold", minWidth: "20px", textAlign: "center" }}>
              {availableStock > 0 ? quantity : 0}
            </span>

            <button
              type="button"
              onClick={handleIncrease}
              disabled={isOwnProduct || quantity >= availableStock || availableStock <= 0}
              className="btn-qty"
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "8px",
                border: "1px solid #D1D5DB",
                backgroundColor: isOwnProduct ? "#F3F4F6" : "#FFF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor:
                  isOwnProduct || quantity >= availableStock || availableStock <= 0
                    ? "not-allowed"
                    : "pointer",
                opacity:
                  isOwnProduct || quantity >= availableStock || availableStock <= 0 ? 0.5 : 1,
              }}
            >
              <Plus size={14} color="#374151" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleAddToCart}
            disabled={isOwnProduct || availableStock <= 0}
            className="btn-cart pd-cart"
            style={{
              marginTop: "6px",
              width: "100%",
              padding: "12px",
              borderRadius: "14px",
              border: "1.5px solid transparent",
              backgroundColor: isOwnProduct ? "#D6D3D1" : availableStock <= 0 ? "#9CA3AF" : "#1A1A1A",
              color: isOwnProduct ? "#78716C" : "#FFF",
              fontSize: "13px",
              fontWeight: "600",
              cursor: isOwnProduct || availableStock <= 0 ? "not-allowed" : "pointer",
              opacity: isOwnProduct ? 0.75 : 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              transition: "all 0.2s ease",
            }}
          >
            <ShoppingCart size={16} />
            {isOwnProduct
              ? "+ Tambah ke Keranjang (Produk kamu)"
              : availableStock <= 0
                ? "Stok Tidak Mencukupi"
                : "+ Tambah ke Keranjang"}
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "2px" }}>
            <button
              type="button"
              disabled={isOwnProduct}
              onClick={handleOpenWebsiteChat}
              className="btn-contact"
              style={{
                flex: 1,
                padding: "12px",
                borderRadius: "14px",
                border: isOwnProduct ? "1.5px solid #D6D3D1" : "1.5px solid #D95A36",
                backgroundColor: isOwnProduct ? "#F5F5F4" : "#FFF",
                color: isOwnProduct ? "#A8A29E" : "#D95A36",
                fontSize: "13px",
                fontWeight: "600",
                cursor: isOwnProduct ? "not-allowed" : "pointer",
                opacity: isOwnProduct ? 0.65 : 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                transition: "all 0.2s ease",
              }}
            >
              <MessageCircle size={16} />
              Hubungi Penjual
            </button>

            <button
              type="button"
              disabled={isOwnProduct}
              onClick={handleOpenWhatsApp}
              title={isOwnProduct ? "Produk kamu sendiri" : "Chat via WhatsApp"}
              aria-label="Chat via WhatsApp"
              className="btn-wa-mini"
              style={{
                width: "44px",
                height: "44px",
                flexShrink: 0,
                borderRadius: "14px",
                border: isOwnProduct ? "1.5px solid #D6D3D1" : "1.5px solid #16A34A",
                backgroundColor: isOwnProduct ? "#F5F5F4" : "#F0FDF4",
                color: isOwnProduct ? "#A8A29E" : "#16A34A",
                cursor: isOwnProduct ? "not-allowed" : "pointer",
                opacity: isOwnProduct ? 0.65 : 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "all 0.2s ease",
              }}
            >
              <WhatsAppIcon size={18} />
            </button>
          </div>

          {contactNotice && !isOwnProduct && (
            <p style={{ margin: 0, fontSize: "11px", color: "#B91C1C", fontWeight: "500" }}>
              {contactNotice}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}