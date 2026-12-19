import { useState, useEffect, useCallback } from "react";
import { getSharedProducts, PRODUCTS_UPDATED_EVENT } from "@/lib/productHelper";
import { getSyncedSellerProducts } from "@/lib/areaCoords";
import { isExpired } from "@/lib/pembeli/productExpiry";

const URGENCY_RANK = {
  mendadak: 0,
  mendesak: 0,
  segera: 1,
  normal: 2,
};

function getUrgencyRank(item) {
  const key = String(item?.urgency || "Normal").trim().toLowerCase();
  return key in URGENCY_RANK ? URGENCY_RANK[key] : 3;
}

function getEarliestDeadlineMs(item) {
  const candidates = [
    item?.expiryAt,
    item?.mendesakAt,
    item?.segeraAt,
    item?.urgencyAt,
    item?.deadline,
  ];
  let best = Number.POSITIVE_INFINITY;
  for (const val of candidates) {
    if (!val) continue;
    const t = new Date(val).getTime();
    if (!Number.isNaN(t) && t < best) best = t;
  }
  return best;
}

function normalizeUrgencyLabel(urgency) {
  const lower = String(urgency || "Normal").trim().toLowerCase();
  if (lower === "mendesak" || lower === "mendadak") return "Mendadak";
  if (lower === "segera") return "Segera";
  return "Normal";
}

export function useBuyerProducts() {
  const [products, setProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Semua");
  const [selectedUrgency, setSelectedUrgency] = useState("Semua");
  const [activeStorePopover, setActiveStorePopover] = useState(null);

  const [selectedProduct, setSelectedProduct] = useState(null);
  const [reportingProduct, setReportingProduct] = useState(null);

  const load = useCallback(() => {
    const now = Date.now();
    const shared = getSharedProducts();
    const synced = getSyncedSellerProducts(shared).filter((item) => !isExpired(item, now));
    setProducts(synced);
  }, []);

  useEffect(() => {
    load();

    const onStorage = (e) => {
      if (
        !e?.key ||
        e.key === "reown:seller-products:v1" ||
        e.key === "reown_seller_products" ||
        e.key === "reown:shared-products:v1" ||
        e.key.startsWith("reown_user_profile:")
      ) {
        load();
      }
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener("reown:store-updated", load);
    window.addEventListener(PRODUCTS_UPDATED_EVENT, load);

    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("reown:store-updated", load);
      window.removeEventListener(PRODUCTS_UPDATED_EVENT, load);
    };
  }, [load]);

  const filteredProducts = products
    .filter((item) => {
      const productName = item.name || "";
      const storeName = item.sellerName || item.store || "";
      const matchesSearch =
        productName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        storeName.toLowerCase().includes(searchTerm.toLowerCase());

      if (selectedUrgency !== "Semua") {
        const itemLabel = normalizeUrgencyLabel(item.urgency);
        const filterLabel = normalizeUrgencyLabel(selectedUrgency);
        if (itemLabel !== filterLabel) return false;
      }

      if (selectedCategory === "Makanan") return matchesSearch && item.category === "Makanan";
      if (selectedCategory === "Barang") return matchesSearch && item.category === "Barang";
      return matchesSearch;
    })
    .sort((a, b) => {
      if (selectedCategory === "Terdekat") {
        const distDiff =
          (a.distanceKm ?? Number.POSITIVE_INFINITY) -
          (b.distanceKm ?? Number.POSITIVE_INFINITY);
        if (distDiff !== 0) return distDiff;
      }

      const rankDiff = getUrgencyRank(a) - getUrgencyRank(b);
      if (rankDiff !== 0) return rankDiff;

      const deadlineDiff = getEarliestDeadlineMs(a) - getEarliestDeadlineMs(b);
      if (deadlineDiff !== 0) return deadlineDiff;

      const aTime = new Date(a.updatedAt || a.createdAt || 0).getTime() || 0;
      const bTime = new Date(b.updatedAt || b.createdAt || 0).getTime() || 0;
      if (bTime !== aTime) return bTime - aTime;

      return String(a.id || "").localeCompare(String(b.id || ""));
    });

  return {
    products,
    filteredProducts,
    searchTerm,
    setSearchTerm,
    selectedCategory,
    setSelectedCategory,
    selectedUrgency,
    setSelectedUrgency,
    activeStorePopover,
    setActiveStorePopover,
    selectedProduct,
    setSelectedProduct,
    reportingProduct,
    setReportingProduct,
  };
}