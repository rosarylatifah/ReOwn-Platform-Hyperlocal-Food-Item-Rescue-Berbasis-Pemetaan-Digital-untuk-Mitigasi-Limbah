"use client";

import React, { useState, useEffect } from "react";
import {
  User, ShoppingBag, LogOut, ChevronRight, Store,
  ArrowLeft, ShieldCheck, Trash2, Key, X
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useAuth } from "@/lib/auth";
import { useBuyerProfile } from "@/app/pembeli/context/buyerProfile";
import { useSellerProfile } from "@/app/penjual/context/sellerProfile";
import { writeTabRoleMode } from "@/lib/profileStorage";
import { fraunces } from "@/lib/fonts";
import ChangePasswordModal from "@/components/profil/popover/ChangePasswordModal";
import ActiveSessionsModal from "@/components/profil/popover/ActiveSessionsModal";
import DeleteAccountModal from "@/components/profil/popover/DeleteAccountModal";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D85834]";

const rowBase =
  `flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-[13px] font-semibold text-stone-900 transition-all duration-200 hover:bg-white hover:shadow-sm ${focusRing}`;

const rowDanger =
  `flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-[13px] font-semibold text-red-600 transition-all duration-150 hover:bg-red-100/90 hover:text-red-700 hover:ring-1 hover:ring-red-200 active:scale-[0.98] active:bg-red-200/80 active:text-red-800 active:ring-1 active:ring-red-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600`;

const backButton =
  `grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-[#D85834] ring-1 ring-stone-200 transition-colors hover:bg-stone-100 ${focusRing}`;

function View({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="flex flex-col"
    >
      {children}
    </motion.div>
  );
}

function SubHeader({ title, onBack }) {
  return (
    <div className="flex items-center gap-3 rounded-t-[22px] border-b border-stone-200 bg-white px-5 py-4 max-sm:rounded-none">
      <button type="button" onClick={onBack} aria-label="Kembali" className={backButton}>
        <ArrowLeft size={17} />
      </button>
      <h3 className={`${fraunces.className} text-lg font-extrabold text-stone-900`}>{title}</h3>
    </div>
  );
}

export default function ProfilePopover({ isOpen, onClose }) {
  const { user, logout, switchRole } = useAuth();
  const {
    buyerProfile,
    openDrawer: openBuyerDrawer,
    closeDrawer: closeBuyerDrawer,
  } = useBuyerProfile();
  const {
    sellerProfile,
    hasSellerIdentity,
    openDrawer: openSellerDrawer,
    closeDrawer: closeSellerDrawer,
  } = useSellerProfile();
  const pathname = usePathname() || "";
  const router = useRouter();

  const [currentView, setCurrentView] = useState("main");
  const [activeModal, setActiveModal] = useState(null);
  const [confirmSwitch, setConfirmSwitch] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const originalStyle = window.getComputedStyle(document.body).overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalStyle;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const isSeller = pathname.startsWith("/penjual");
  const buyerName = buyerProfile.name || user?.nama || "Pengguna ReOwn";
  const email = buyerProfile.email || sellerProfile.email || user?.email || "email@domain.com";
  const sellerStoreName =
    sellerProfile.storeName || user?.storeName || `${buyerName}'s Store`;

  const userData = {
    title: isSeller ? sellerStoreName : buyerName,
    subtitle: isSeller ? `${buyerName} · ${email}` : email,
    avatar: isSeller
      ? sellerProfile.storeLogo ||
        buyerProfile.avatar ||
        "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20128%20128%22%3E%3Crect%20width%3D%22128%22%20height%3D%22128%22%20fill%3D%22%23D6D3D1%22%2F%3E%3Ccircle%20cx%3D%2264%22%20cy%3D%2248%22%20r%3D%2224%22%20fill%3D%22%23FFFFFF%22%2F%3E%3Cpath%20d%3D%22M18%20118c0-25.4%2020.6-44%2046-44s46%2018.6%2046%2044z%22%20fill%3D%22%23FFFFFF%22%2F%3E%3C%2Fsvg%3E"
      : buyerProfile.avatar ||
        "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20128%20128%22%3E%3Crect%20width%3D%22128%22%20height%3D%22128%22%20fill%3D%22%23D6D3D1%22%2F%3E%3Ccircle%20cx%3D%2264%22%20cy%3D%2248%22%20r%3D%2224%22%20fill%3D%22%23FFFFFF%22%2F%3E%3Cpath%20d%3D%22M18%20118c0-25.4%2020.6-44%2046-44s46%2018.6%2046%2044z%22%20fill%3D%22%23FFFFFF%22%2F%3E%3C%2Fsvg%3E",
  };

  const handleClose = () => {
    setCurrentView("main");
    setActiveModal(null);
    setConfirmSwitch(false);
    setConfirmLogout(false);
    setDeleteOpen(false);
    setLoggingOut(false);
    onClose();
  };

  const doLogout = () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setTimeout(() => {
      logout();
      onClose();
      router.push("/masuk");
    }, 140);
  };

  const handleEditProfile = () => {
    handleClose();
    if (isSeller) {
      closeBuyerDrawer();
      openSellerDrawer();
    } else {
      closeSellerDrawer();
      openBuyerDrawer();
    }
  };

  const doSwitchMode = () => {
    handleClose();

    if (isSeller) {
      if (user?.email) writeTabRoleMode(user.email, "buyer");
      if (switchRole) {
        switchRole({ role: "pembeli" });
      }
      router.push("/pembeli/beranda");
      return;
    }

    const alreadySetup = Boolean(
      hasSellerIdentity ||
        (sellerProfile.sellerSetupCompleted &&
          sellerProfile.storeName &&
          typeof sellerProfile.storeLat === "number" &&
          typeof sellerProfile.storeLng === "number")
    );

    if (user?.email) writeTabRoleMode(user.email, "seller");
    if (switchRole) {
      switchRole({
        role: "penjual",
        storeName: sellerStoreName,
        storeBio: sellerProfile.storeBio || "",
      });
    }

    if (alreadySetup) {
      router.push("/penjual/beranda");
    } else {
      router.push("/penjual/setup-toko");
    }
  };

  return (
    <>
      <div
        onClick={handleClose}
        aria-hidden
        className="fixed inset-0 z-[998] bg-stone-900/20 backdrop-blur-[2px]"
      />

      <motion.div
        role="dialog"
        aria-label="Menu profil"
        initial={{ opacity: 0, y: -10, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 380, damping: 30 }}
        className="fixed right-7 top-[80px] z-[999] flex w-[380px] flex-col rounded-[22px] border border-stone-200 bg-[#FFF7E9] shadow-[0_24px_60px_rgba(60,30,10,0.25)] max-sm:bottom-0 max-sm:left-0 max-sm:right-0 max-sm:top-0 max-sm:h-[100dvh] max-sm:w-screen max-sm:overflow-y-auto max-sm:rounded-none"
      >
        {currentView === "main" && (
          <View>
            <div className="relative rounded-t-[22px] border-b border-stone-200 bg-white px-5 py-5 max-sm:rounded-none">
              <button
                type="button"
                onClick={handleClose}
                className={`absolute right-4 top-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-none bg-transparent text-stone-500 transition-colors hover:bg-stone-100/70 hover:text-stone-900 ${focusRing}`}
                aria-label="Tutup menu"
              >
                <X size={18} />
              </button>

              <div className="flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={handleEditProfile}
                  title={isSeller ? "Edit profil toko" : "Edit profil"}
                  aria-label={isSeller ? "Edit profil toko" : "Edit profil"}
                  className={`block rounded-full ${focusRing}`}
                >
                  <img
                    src={userData.avatar}
                    alt={userData.title}
                    className="h-[52px] w-[52px] rounded-full border-2 border-[#D85834] object-cover transition-transform duration-200 hover:scale-105"
                  />
                </button>

                <div className="min-w-0 flex-1 pr-6">
                  <h4 className={`${fraunces.className} truncate text-base font-extrabold leading-tight text-stone-900`}>
                    {userData.title}
                  </h4>
                  <p className="mt-0.5 truncate text-[11px] text-stone-500">{userData.subtitle}</p>

                  <button
                    type="button"
                    onClick={handleEditProfile}
                    className={`mt-1.5 inline-block rounded-full bg-stone-900 px-3 py-1 text-[10px] font-bold text-white transition-colors duration-200 hover:bg-[#D85834] ${focusRing}`}
                  >
                    {isSeller ? "Edit Profil Toko" : "Edit Profil"}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-0.5 p-2.5">
              <button type="button" onClick={() => setCurrentView("settings")} className={rowBase}>
                <span className="flex items-center gap-3">
                  <User size={18} className="text-[#D85834]" /> Pengaturan Profil
                </span>
                <ChevronRight size={16} className="text-stone-400" />
              </button>

              {!isSeller && (
                <Link href="/pembeli/pesanan" onClick={handleClose} className={rowBase}>
                  <span className="flex items-center gap-3">
                    <ShoppingBag size={18} className="text-[#D85834]" /> Pesanan Saya
                  </span>
                </Link>
              )}

              <div className="my-2 border-y border-stone-200 py-3">
                <button
                  type="button"
                  onClick={() => setConfirmSwitch(true)}
                  className={`flex w-full items-center justify-between rounded-full bg-stone-900 px-5 py-3 text-xs font-bold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#D85834] hover:shadow-md active:translate-y-0 active:scale-95 ${focusRing}`}
                >
                  <span className="flex items-center gap-2.5">
                    <Store size={16} className="text-[#95F57C]" />
                    {isSeller ? "Switch ke Mode Pembeli" : "Switch ke Mode Penjual"}
                  </span>
                  <ChevronRight size={14} />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setConfirmLogout(true)}
                className={`${rowDanger} ${
                  confirmLogout || loggingOut ? "scale-[0.98] bg-red-200/80 text-red-800 ring-1 ring-red-300" : ""
                }`}
              >
                <LogOut size={18} /> {loggingOut ? "Keluar..." : "Keluar"}
              </button>
            </div>
          </View>
        )}

        {currentView === "settings" && (
          <View>
            <SubHeader title="Pengaturan Profil" onBack={() => setCurrentView("main")} />

            <div className="flex flex-col gap-0.5 p-2.5">
              <button type="button" onClick={() => setCurrentView("security")} className={rowBase}>
                <span className="flex items-center gap-3">
                  <ShieldCheck size={16} className="text-[#D85834]" /> Keamanan Akun
                </span>
                <ChevronRight size={16} className="text-stone-400" />
              </button>

              <div className="my-2 border-t border-stone-200" />

              <button type="button" onClick={() => setDeleteOpen(true)} className={rowDanger}>
                <Trash2 size={16} /> Penghapusan Akun
              </button>
            </div>
          </View>
        )}

        {currentView === "security" && (
          <View>
            <SubHeader title="Keamanan Akun" onBack={() => setCurrentView("settings")} />

            <div className="flex flex-col gap-0.5 p-2.5">
              <button type="button" onClick={() => setActiveModal("password")} className={rowBase}>
                <span className="flex items-center gap-3">
                  <Key size={16} className="text-[#D85834]" /> Ubah Kata Sandi
                </span>
              </button>

              <button type="button" onClick={() => setActiveModal("sessions")} className={rowBase}>
                <span className="flex items-center gap-3">
                  <ShieldCheck size={16} className="text-[#D85834]" /> Aktivasi Sesi Login
                </span>
              </button>
            </div>
          </View>
        )}
      </motion.div>

      {confirmLogout && (
        <div
          onClick={() => !loggingOut && setConfirmLogout(false)}
          className="fixed inset-0 z-[1100] grid place-items-center bg-stone-900/40 px-6 backdrop-blur-sm"
        >
          <motion.div
            role="alertdialog"
            aria-modal="true"
            initial={{ scale: 0.92, y: 8 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[22px] bg-white p-6 text-center shadow-[0_24px_60px_rgba(60,30,10,0.3)]"
          >
            <span aria-hidden className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-red-50 text-red-600">
              <LogOut size={22} />
            </span>
            <h4 className={`${fraunces.className} mt-4 text-xl font-extrabold text-stone-900`}>
              Yakin ingin keluar?
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Sesi login di perangkat ini akan diakhiri dan kamu perlu masuk kembali untuk mengakses akun.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => setConfirmLogout(false)}
                className={`rounded-full border-[1.5px] border-stone-300 py-2.5 text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-100 ${focusRing}`}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={loggingOut}
                onClick={doLogout}
                className={`rounded-full bg-red-600 py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-red-700 active:scale-[0.98] active:bg-red-800 active:ring-2 active:ring-red-300 disabled:opacity-60 ${
                  loggingOut ? "scale-[0.98] bg-red-800 ring-2 ring-red-300" : ""
                }`}
              >
                {loggingOut ? "Keluar..." : "Ya, keluar"}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {confirmSwitch && (
        <div
          onClick={() => setConfirmSwitch(false)}
          className="fixed inset-0 z-[1100] grid place-items-center bg-stone-900/40 px-6 backdrop-blur-sm"
        >
          <motion.div
            role="alertdialog"
            aria-modal="true"
            initial={{ scale: 0.92, y: 8 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[22px] bg-white p-6 text-center shadow-[0_24px_60px_rgba(60,30,10,0.3)]"
          >
            <span aria-hidden className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#FBE9E2] text-2xl">🔄</span>
            <h4 className={`${fraunces.className} mt-4 text-xl font-extrabold text-stone-900`}>
              Switch ke Mode {isSeller ? "Pembeli" : "Penjual"}?
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Apakah kamu yakin ingin switch ke mode {isSeller ? "pembeli" : "penjual"}?
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setConfirmSwitch(false)}
                className={`rounded-full border-[1.5px] border-stone-300 py-2.5 text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-100 ${focusRing}`}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={doSwitchMode}
                className={`rounded-full bg-stone-900 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#D85834] ${focusRing}`}
              >
                Ya, switch
              </button>
            </div>
          </motion.div>
        </div>
      )}

      <ChangePasswordModal
        isOpen={activeModal === "password"}
        onClose={() => setActiveModal(null)}
      />

      <ActiveSessionsModal
        isOpen={activeModal === "sessions"}
        onClose={() => setActiveModal(null)}
        onLoggedOutCurrent={onClose}
      />

      <DeleteAccountModal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
      />
    </>
  );
}