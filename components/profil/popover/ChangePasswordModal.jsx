"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { Eye, EyeOff, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { fraunces } from "@/lib/fonts";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D85834]";

const pwInputClass =
  "w-full rounded-xl border-[1.5px] border-stone-200 bg-[#FFF7E9] px-4 py-2.5 pr-10 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#D85834] focus:outline-none";

export default function ChangePasswordModal({ isOpen, onClose }) {
  const { changePassword } = useAuth();

  const [oldPw, setOldPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmNewPw, setConfirmNewPw] = useState("");
  const [showOldPw, setShowOldPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [pwErr, setPwErr] = useState("");
  const [pwSuccess, setPwSuccess] = useState("");
  const [savingPw, setSavingPw] = useState(false);

  if (!isOpen) return null;

  const resetAndClose = () => {
    setOldPw("");
    setNewPw("");
    setConfirmNewPw("");
    setShowOldPw(false);
    setShowNewPw(false);
    setPwErr("");
    setPwSuccess("");
    setSavingPw(false);
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setPwErr("");
    setPwSuccess("");

    if (!oldPw) {
      setPwErr("Masukkan kata sandi lama kamu.");
      return;
    }
    if (newPw.length < 8) {
      setPwErr("Kata sandi baru minimal 8 karakter.");
      return;
    }
    if (newPw !== confirmNewPw) {
      setPwErr("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }

    setSavingPw(true);
    const res = await changePassword({
      currentPassword: oldPw,
      newPassword: newPw,
    });
    setSavingPw(false);

    if (!res.ok) {
      setPwErr(res.error);
      return;
    }

    setPwSuccess("Kata sandi berhasil diperbarui!");
    setTimeout(() => {
      resetAndClose();
    }, 900);
  };

  return (
    <div
      onClick={() => !savingPw && resetAndClose()}
      className="fixed inset-0 z-[1100] grid place-items-center bg-stone-900/40 px-6 backdrop-blur-sm"
    >
      <motion.form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        initial={{ scale: 0.92, y: 8 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 400, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-[22px] bg-white p-6 shadow-[0_24px_60px_rgba(60,30,10,0.3)]"
      >
        <h4 className={`${fraunces.className} text-xl font-extrabold text-stone-900`}>
          Ubah Kata Sandi
        </h4>
        <p className="mb-4 mt-1.5 text-xs leading-relaxed text-stone-500">
          Verifikasi kata sandi lama kamu terlebih dahulu sebelum membuat kata sandi baru.
        </p>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">
              Kata Sandi Lama
            </label>
            <div className="relative">
              <input
                type={showOldPw ? "text" : "password"}
                value={oldPw}
                onChange={(e) => setOldPw(e.target.value)}
                placeholder="Masukkan kata sandi saat ini"
                className={pwInputClass}
              />
              <button
                type="button"
                onClick={() => setShowOldPw((v) => !v)}
                aria-label={showOldPw ? "Sembunyikan sandi lama" : "Lihat sandi lama"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-800"
              >
                {showOldPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">
              Kata Sandi Baru
            </label>
            <div className="relative">
              <input
                type={showNewPw ? "text" : "password"}
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                placeholder="Minimal 8 karakter"
                className={pwInputClass}
              />
              <button
                type="button"
                onClick={() => setShowNewPw((v) => !v)}
                aria-label={showNewPw ? "Sembunyikan sandi baru" : "Lihat sandi baru"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-800"
              >
                {showNewPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-700">
              Konfirmasi Kata Sandi Baru
            </label>
            <input
              type={showNewPw ? "text" : "password"}
              value={confirmNewPw}
              onChange={(e) => setConfirmNewPw(e.target.value)}
              placeholder="Ulangi kata sandi baru"
              className="w-full rounded-xl border-[1.5px] border-stone-200 bg-[#FFF7E9] px-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-[#D85834] focus:outline-none"
            />
          </div>
        </div>

        {pwErr && (
          <p className="mt-3 text-xs font-semibold text-red-600" role="alert">
            {pwErr}
          </p>
        )}
        {pwSuccess && (
          <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-emerald-700" role="status">
            <CheckCircle2 size={14} /> {pwSuccess}
          </p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={savingPw}
            onClick={resetAndClose}
            className={`rounded-full border-[1.5px] border-stone-300 py-2.5 text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-100 ${focusRing}`}
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={savingPw}
            className={`rounded-full bg-stone-900 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#D85834] disabled:opacity-50 ${focusRing}`}
          >
            {savingPw ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </motion.form>
    </div>
  );
}