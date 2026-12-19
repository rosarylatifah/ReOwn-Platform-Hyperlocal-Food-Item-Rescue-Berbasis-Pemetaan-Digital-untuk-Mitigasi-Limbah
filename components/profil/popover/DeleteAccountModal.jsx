"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { Trash2 } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useBuyerProfile } from "@/app/pembeli/context/buyerProfile";
import { fraunces } from "@/lib/fonts";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D85834]";

export default function DeleteAccountModal({ isOpen, onClose }) {
  const { deleteAccount } = useAuth();
  const { buyerProfile: profile } = useBuyerProfile();

  const [deletePw, setDeletePw] = useState("");
  const [deleteErr, setDeleteErr] = useState("");
  const [deleting, setDeleting] = useState(false);

  if (!isOpen) return null;

  const resetAndClose = () => {
    setDeletePw("");
    setDeleteErr("");
    setDeleting(false);
    onClose();
  };

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteErr("");
    const res = await deleteAccount({ password: deletePw });
    if (!res.ok) {
      setDeleteErr(res.error);
      setDeleting(false);
      return;
    }
    window.location.assign("/");
  };

  return (
    <div
      onClick={() => !deleting && resetAndClose()}
      className="fixed inset-0 z-[1100] grid place-items-center bg-stone-900/40 px-6 backdrop-blur-sm"
    >
      <motion.div
        role="alertdialog"
        aria-modal="true"
        initial={{ scale: 0.92, y: 8 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 400, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-[22px] bg-white p-6 shadow-[0_24px_60px_rgba(60,30,10,0.3)]"
      >
        <span aria-hidden className="grid h-12 w-12 place-items-center rounded-full bg-red-50 text-red-600">
          <Trash2 size={22} />
        </span>
        <h4 className={`${fraunces.className} mt-4 text-xl font-extrabold text-stone-900`}>
          Hapus akun permanen?
        </h4>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          Akun dan profilmu akan dihapus
          {profile.isSellerActive ? ", beserta seluruh produk dan chat tokomu" : ""} dan tidak bisa dikembalikan.
          Riwayat pesanan tetap tersimpan sebagai &quot;Akun dihapus&quot;.
        </p>

        <input
          type="password"
          value={deletePw}
          onChange={(e) => setDeletePw(e.target.value)}
          placeholder="Masukkan kata sandi untuk konfirmasi"
          className="mt-4 w-full rounded-xl border-[1.5px] border-stone-200 bg-[#FFF7E9] px-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-red-500 focus:outline-none"
        />
        {deleteErr && (
          <p className="mt-2 text-xs font-medium text-red-600" role="alert">
            {deleteErr}
          </p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={deleting}
            onClick={resetAndClose}
            className={`rounded-full border-[1.5px] border-stone-300 py-2.5 text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-100 ${focusRing}`}
          >
            Batal
          </button>
          <button
            type="button"
            disabled={deleting || !deletePw}
            onClick={handleDelete}
            className="rounded-full bg-red-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {deleting ? "Menghapus..." : "Hapus akun"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}