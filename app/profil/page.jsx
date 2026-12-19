"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useSellerProfile } from "@/app/penjual/context/sellerProfile";
import { readTabRoleMode } from "@/lib/profileStorage";

export default function ProfileRedirect() {
  const router = useRouter();
  const { user, hydrated } = useAuth();
  const { hasSellerIdentity } = useSellerProfile();

  useEffect(() => {
    if (!hydrated) return;

    const tabMode = user?.email ? readTabRoleMode(user.email) : null;
    const isSeller =
      tabMode === "seller" ? true : tabMode === "buyer" ? false : Boolean(hasSellerIdentity);

    router.replace(isSeller ? "/penjual/beranda" : "/pembeli/beranda");
  }, [hydrated, user?.email, hasSellerIdentity, router]);

  return null;
}