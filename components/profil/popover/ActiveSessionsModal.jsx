"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion } from "motion/react";
import { LogOut, MoreVertical } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { fraunces } from "@/lib/fonts";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D85834]";

export default function ActiveSessionsModal({ isOpen, onClose, onLoggedOutCurrent }) {
  const { user, activeSessions, revokeSession } = useAuth();
  const router = useRouter();
  const [openMenuSessionId, setOpenMenuSessionId] = useState(null);
  const longPressTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    };
  }, []);

  if (!isOpen) return null;

  const sessionsToRender = (activeSessions.length > 0 ? activeSessions : [user]).filter(Boolean);

  const handleClose = () => {
    setOpenMenuSessionId(null);
    onClose();
  };

  return (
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
        onClick={(e) => {
          e.stopPropagation();
          setOpenMenuSessionId(null);
        }}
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
            const loginTimeText = sess.loginAt
              ? new Date(sess.loginAt).toLocaleString("id-ID", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "Baru saja";
            const menuOpen = openMenuSessionId === sid;

            return (
              <div
                key={sid}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setOpenMenuSessionId((prev) => (prev === sid ? null : sid));
                }}
                onTouchStart={() => {
                  if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
                  longPressTimerRef.current = setTimeout(() => {
                    setOpenMenuSessionId(sid);
                  }, 550);
                }}
                onTouchEnd={() => {
                  if (longPressTimerRef.current) {
                    clearTimeout(longPressTimerRef.current);
                    longPressTimerRef.current = null;
                  }
                }}
                onTouchMove={() => {
                  if (longPressTimerRef.current) {
                    clearTimeout(longPressTimerRef.current);
                    longPressTimerRef.current = null;
                  }
                }}
                className={`relative flex select-none items-center justify-between gap-3 rounded-2xl border p-3.5 text-xs transition-colors ${
                  isCurrent
                    ? "border-[#D85834]/40 bg-[#FFF7E9]"
                    : "border-stone-200 bg-stone-50/70"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-stone-900">
                      {sess.deviceName || "Perangkat Browser"}
                    </span>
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

                <div className="relative shrink-0">
                  <button
                    type="button"
                    aria-label="Opsi perangkat"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenMenuSessionId((prev) => (prev === sid ? null : sid));
                    }}
                    className={`grid h-8 w-8 place-items-center rounded-full text-stone-600 transition-colors hover:bg-stone-200/80 hover:text-stone-900 ${focusRing}`}
                  >
                    <MoreVertical size={16} />
                  </button>

                  {menuOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-0 top-9 z-20 w-44 rounded-xl border border-stone-200 bg-white p-1.5 shadow-lg"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuSessionId(null);
                          const res = revokeSession(sess.sessionId);
                          if (res?.isCurrentDevice) {
                            onLoggedOutCurrent?.();
                            router.push("/masuk");
                          }
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-red-600 transition-colors hover:bg-red-50"
                      >
                        <LogOut size={14} /> Keluar dari device ini
                      </button>
                    </div>
                  )}
                </div>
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
  );
}