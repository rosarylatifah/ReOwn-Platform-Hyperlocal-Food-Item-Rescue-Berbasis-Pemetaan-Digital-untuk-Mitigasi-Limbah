"use client";

import React from "react";
import { usePathname } from "next/navigation";
import BuyerProfileDrawer from "@/components/profil/BuyerProfileDrawer";
import SellerProfileDrawer from "@/components/profil/SellerProfileDrawer";

export default function ProfileDrawer({ mode }) {
  const pathname = usePathname() || "";
  const isSeller = mode ? mode === "seller" : pathname.startsWith("/penjual");

  if (isSeller) {
    return <SellerProfileDrawer />;
  }

  return <BuyerProfileDrawer />;
}