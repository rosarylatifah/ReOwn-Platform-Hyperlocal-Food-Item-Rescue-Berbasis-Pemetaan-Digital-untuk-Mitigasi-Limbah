"use client";

import React, { useState, useEffect } from "react";
import { motion } from "motion/react";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { fraunces } from "@/lib/fonts";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D85834]";

export default function ActiveSessionsModal({ isOpen, onClose, onLoggedOutCurrent }) {
  const { user, activeSessions, revokeSession, loadSessions } = useAuth();
  const router = useRouter();
  const [confirmTarget, setConfirmTarget] = useState(null);

  useEffect(() => {
    if (isOpen) loadSessions();
  }, [isOpen, loadSessions]);
  if (!isOpen) return null;

  const sessionsToRender = (activeSessions.length > 0 ? activeSessions : [user]).filter(Boolean);

  const handleClose = () => {
    setConfirmTarget(null);
    onClose();
  };

  const handleConfirmRevoke = () => {
    if (!confirmTarget?.sess) return;
    const res = revokeSession(confirmTarget.sess.sessionId);
    setConfirmTarget(null);
    if (res?.isCurrentDevice) {
      onLoggedOutCurrent?.();
      router.push("/masuk");
    }
  };

  return (
    <>
      <div
        onClick={handleClose}
        className="fixed inset-0 z-[1100] grid place-items-center bg-stone-900/40 px-6 backdrop-blur-sm"
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          initial={{ scale: 0.92, y: 8 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 400, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-[22px] bg-white p-6 shadow-[0_24px_60px_rgba(60,30,10,0.3)]"
        >
          <div>
            <h4 className={`${fraunces.className} text-xl font-extrabold text-stone-900`}>
              Aktivasi Sesi Login
            </h4>
            <p className="mt-1 text-xs leading-relaxed text-stone-500">
              Beberapa aktivitas sesi login.
            </p>
          </div>

          <div className="my-4 max-h-[280px] space-y-2.5 overflow-y-auto pr-0.5">
            {sessionsToRender.map((sess, idx) => {
              const sid = sess.sessionId || `sess-${idx}`;
              const isCurrent = user?.sessionId ? sess.sessionId === user.sessionId : idx === 0;
              const deviceName = sess.deviceName || "Perangkat Browser";
              const loginTimeText = sess.loginAt
                ? new Date(sess.loginAt).toLocaleString("id-ID", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "Baru saja";

              return (
                <div
                  key={sid}
                  className={`flex select-none items-center justify-between gap-3 rounded-2xl border p-3.5 text-xs transition-colors ${
                    isCurrent
                      ? "border-[#D85834]/40 bg-[#FFF7E9]"
                      : "border-stone-200 bg-stone-50/70"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-stone-900">{deviceName}</span>
                      {isCurrent && (
                        <span className="rounded-full bg-[#D85834] px-2 py-0.5 text-[10px] font-bold text-white">
                          Device ini
                        </span>
                      )}
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        Aktif
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-stone-500">
                      Login: {loginTimeText}
                    </p>
                  </div>

                  <button
                    type="button"
                    title="Keluar dari perangkat ini"
                    aria-label="Keluar dari perangkat ini"
                    onClick={() => setConfirmTarget({ sess, isCurrent, deviceName })}
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-red-600 transition-colors hover:bg-red-100 hover:text-red-700 active:scale-95 ${focusRing}`}
                  >
                    <LogOut size={17} />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleClose}
              className={`rounded-full border-[1.5px] border-stone-300 px-6 py-2.5 text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-100 ${focusRing}`}
            >
              Tutup
            </button>
          </div>
        </motion.div>
      </div>

      {confirmTarget && (
        <div
          onClick={() => setConfirmTarget(null)}
          className="fixed inset-0 z-[1200] grid place-items-center bg-stone-900/45 px-6 backdrop-blur-sm"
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
            <span
              aria-hidden
              className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-red-50 text-red-600"
            >
              <LogOut size={22} />
            </span>
            <h4 className={`${fraunces.className} mt-4 text-xl font-extrabold text-stone-900`}>
              Yakin ingin keluar dari perangkat ini?
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Sesi login di <strong className="text-stone-900">{confirmTarget.deviceName}</strong>{" "}
              akan diakhiri
              {confirmTarget.isCurrent
                ? " dan kamu perlu masuk kembali untuk mengakses akun."
                : "."}
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className={`rounded-full border-[1.5px] border-stone-300 py-2.5 text-sm font-semibold text-stone-800 transition-colors hover:bg-stone-100 ${focusRing}`}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmRevoke}
                className="rounded-full bg-red-600 py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-red-700 active:scale-[0.98]"
              >
                Ya, keluar
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </>
  );
}