"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { LocationProvider } from "@/lib/locationStore";
import { ChatProvider } from "@/app/context/chat";
import { NotificationProvider } from "@/app/context/notification";
import ProfileDrawer from "@/components/profil/SellerProfileDrawer";
import SellerSanction from "@/components/penjual/SellerSanction";

function SellerAuthGuard({ children }) {
  const { user, hydrated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!hydrated) return;
    if (!user) {
      const next = encodeURIComponent(pathname || "/penjual/beranda");
      router.replace(`/masuk?next=${next}`);
    }
  }, [hydrated, user, pathname, router]);

  if (!hydrated || !user) return null;
  return children;
}

export default function SellerLayout({ children }) {
  return (
    <SellerAuthGuard>
      <LocationProvider>
        <NotificationProvider>
          <ChatProvider>
            <ProfileDrawer />
            <main className="min-h-screen bg-[#FFF7E9]">{children}<SellerSanction /></main>
          </ChatProvider>
        </NotificationProvider>
      </LocationProvider>
    </SellerAuthGuard>
  );
}