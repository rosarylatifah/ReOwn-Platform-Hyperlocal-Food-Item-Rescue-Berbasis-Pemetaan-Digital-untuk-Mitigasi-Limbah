"use client";

import React from 'react';
import { MapPin, Edit2, Trash2, Clock, Package, ShieldAlert, AlertTriangle, Flame } from 'lucide-react';

const DEFAULT_URGENCY_HOURS = 8;

function parseTimestamp(val) {
  if (!val) return null;
  const ts = new Date(val).getTime();
  return Number.isFinite(ts) ? ts : null;
}

function getExpiryTimestamp(item) {
  if (!item || typeof item !== 'object') return null;
  return parseTimestamp(item.expiryAt || item.deadline || '');
}

export function isProductExpired(item, nowMs = Date.now()) {
  if (!item || typeof item !== 'object') return false;
  const isFood = String(item.category || '').toLowerCase() === 'makanan';
  if (!isFood) return false;
  const ts = getExpiryTimestamp(item);
  return ts !== null && nowMs >= ts;
}

export function isAdminTakenDown(item) {
  if (!item || typeof item !== 'object') return false;
  if (item.isTakedown === true || item.takenDown === true || item.isTakenDown === true) {
    return true;
  }
  const st = String(item.status || item.moderationStatus || '').toLowerCase().trim();
  return ['takedown', 'taken down', 'di-takedown', 'ditakedown', 'diblokir', 'blocked', 'suspended'].includes(st);
}

export function isProductTakenDown(item, nowMs = Date.now()) {
  if (!item || typeof item !== 'object') return false;
  return isProductExpired(item, nowMs) || isAdminTakenDown(item);
}

export function isProductInactive(item, nowMs = Date.now()) {
  if (!item || typeof item !== 'object') return false;
  if (isProductTakenDown(item, nowMs)) return false;
  return String(item.status || 'Aktif').toLowerCase().trim() === 'nonaktif';
}

export function isProductActive(item, nowMs = Date.now()) {
  if (!item || typeof item !== 'object') return false;
  return !isProductTakenDown(item, nowMs) && !isProductInactive(item, nowMs);
}

export function getEffectiveUrgency(item, nowMs = Date.now()) {
  if (!item || typeof item !== 'object') return 'Normal';

  const isFood = String(item.category || '').toLowerCase() === 'makanan';
  if (isFood) {
    const expiryTs = getExpiryTimestamp(item);
    if (expiryTs !== null) {
      if (nowMs >= expiryTs) return 'Mendesak';

      const customUrgencyTs = parseTimestamp(item.urgencyAt);
      const urgentThresholdTs =
        customUrgencyTs !== null
          ? customUrgencyTs
          : expiryTs - DEFAULT_URGENCY_HOURS * 3600 * 1000;

      if (nowMs >= urgentThresholdTs) return 'Mendesak';

      const segeraThresholdTs = urgentThresholdTs - 12 * 3600 * 1000;
      if (nowMs >= segeraThresholdTs) return 'Segera';
    }

    const hasDiscount =
      Boolean(item.discountPrice) &&
      String(item.discountPrice).toLowerCase() !== 'gratis' &&
      String(item.discountPrice).replace(/[^0-9]/g, '') !== '0';
    if (hasDiscount) return 'Segera';

    const rawFoodUrgency = String(item.urgency || 'Normal').toLowerCase().trim();
    if (rawFoodUrgency === 'mendesak' || rawFoodUrgency === 'expired') return 'Mendesak';
    if (rawFoodUrgency === 'segera') return 'Segera';
    return 'Normal';
  }

  if (item.autoSchedule) {
    const mendesakTs = parseTimestamp(item.mendesakAt);
    const segeraTs = parseTimestamp(item.segeraAt);
    if (mendesakTs !== null && nowMs >= mendesakTs) return 'Mendesak';
    if (segeraTs !== null && nowMs >= segeraTs) return 'Segera';
  }

  const rawUrgency = String(item.urgency || 'Normal').toLowerCase().trim();
  if (rawUrgency === 'mendesak') return 'Mendesak';
  if (rawUrgency === 'segera') return 'Segera';
  return 'Normal';
}

export function getUrgencySortRank(item, nowMs = Date.now()) {
  const eff = getEffectiveUrgency(item, nowMs);
  if (eff === 'Mendesak') return 0;
  if (eff === 'Segera') return 1;
  return 2;
}

export function getProductSortRank(item, nowMs = Date.now()) {
  if (isProductTakenDown(item, nowMs)) return 2;
  if (isProductInactive(item, nowMs)) return 1;
  return 0;
}

export function getNearestExpiryMs(item) {
  const ts = getExpiryTimestamp(item);
  return ts !== null ? ts : Number.POSITIVE_INFINITY;
}

export default function ProductCard({
  item,
  isHovered,
  onHover,
  onLeave,
  onEdit,
  onDelete,
  onToggleStatus,
  appeal,
  onAppeal,
  nowMs = Date.now(),
}) {
  const isFood = String(item.category || '').toLowerCase() === 'makanan';
  const expired = isProductExpired(item, nowMs);
  const adminDown = !expired && isAdminTakenDown(item);
  const inactive = isProductInactive(item, nowMs);
  const isActive = isProductActive(item, nowMs);
  const effectiveUrgency = getEffectiveUrgency(item, nowMs);

  const takedownReasonText = expired
    ? 'Sudah kadaluarsa dan otomatis ke-takedown. Silakan hapus produk ini.'
    : item.takedownReason ||
      item.adminNote ||
      item.moderationNote ||
      'Produk ini di-takedown oleh admin dan tidak dapat diubah atau diakses.';

  return (
    <div
      onMouseEnter={adminDown ? undefined : onHover}
      onMouseLeave={adminDown ? undefined : onLeave}
      aria-disabled={expired ? true : undefined}
      className={`group relative flex flex-col overflow-hidden rounded-[22px] bg-white shadow-[4px_6px_8px_-2px_rgba(0,0,0,0.2)] transition-all duration-300 ${
        adminDown
          ? 'ring-1 ring-red-200'
          : expired
            ? 'ring-1 ring-red-200'
            : inactive
              ? 'opacity-65 grayscale-[15%] ring-1 ring-stone-200 hover:-translate-y-0.5'
              : 'hover:-translate-y-1.5 hover:shadow-[8px_10px_8px_-2px_rgba(0,0,0,0.3)]'
      }`}
    >
      {/* Konten utama kartu (dipudarkan khusus saat expired atau adminDown) */}
      <div className={expired ? 'opacity-50 grayscale-[35%]' : adminDown ? 'opacity-45 grayscale-[50%]' : ''}>
        <div className="relative h-[180px] w-full overflow-hidden bg-[#FFF7E9]">
          <img
            src={item.image}
            alt={item.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <span
            className={`absolute left-3 top-3 rounded-full border-2 bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wide capitalize shadow-sm ${
              isFood ? 'border-[#FF7A1A] text-[#D95A00]' : 'border-[#16A34A] text-[#15803D]'
            }`}
          >
            {item.category}
          </span>

          {expired ? (
            <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">
              <AlertTriangle size={11} /> Kadaluarsa
            </span>
          ) : adminDown ? (
            <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">
              <ShieldAlert size={11} /> Takedown Admin
            </span>
          ) : inactive ? (
            <span className="absolute right-3 top-3 rounded-full bg-stone-700/85 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">
              Dinonaktifkan
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex grow flex-col justify-between p-5">
        <div>
          <div className="mb-2 flex items-start justify-between gap-2">
            <h4
              className={`m-0 max-w-[70%] truncate text-base font-bold leading-snug text-stone-900 ${
                expired ? 'opacity-55' : 'group-hover:text-[#FF7A1A]'
              }`}
            >
              {item.name}
            </h4>

            {/* Aksi atas: produk kadaluarsa HANYA menyisakan tombol Hapus yang solid (tidak pudar) */}
            <div className="relative z-20 flex items-center gap-1.5">
              {!expired && !adminDown && (
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  title="Edit Produk"
                  aria-label="Edit Produk"
                  className="flex cursor-pointer rounded-lg border-2 border-stone-200 bg-white p-1.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#95F57C] hover:bg-[#95F57C]"
                >
                  <Edit2 size={14} color="#444" />
                </button>
              )}

              {expired && (
                <button
                  type="button"
                  onClick={() => onDelete(item.id, item.name)}
                  title="Hapus Produk Kadaluarsa"
                  aria-label="Hapus Produk Kadaluarsa"
                  className="pointer-events-auto flex cursor-pointer items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white opacity-100 shadow-sm transition-all duration-200 hover:bg-red-700"
                >
                  <Trash2 size={13} /> Hapus
                </button>
              )}

              {!expired && !adminDown && (
                <button
                  type="button"
                  onClick={() => onDelete(item.id, item.name)}
                  title="Hapus Produk"
                  aria-label="Hapus Produk"
                  className="flex cursor-pointer rounded-lg border-2 border-stone-200 bg-white p-1.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#FF7A1A] hover:bg-[#FF7A1A]/10"
                >
                  <Trash2 size={14} color="#D93025" />
                </button>
              )}
            </div>
          </div>

          <div className={expired ? 'opacity-50' : adminDown ? 'opacity-45' : ''}>
            <p className="mb-3 mt-0 flex items-center gap-1 text-xs text-stone-600">
              <MapPin size={13} color="#FF7A1A" /> {item.location}
            </p>

            <p style={{ margin: '0 0 6px 0', fontSize: '12px', color: '#444', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Package size={13} color="#FF7A1A" /> Tersedia: {item.stock || '1'} {item.category === 'Makanan' ? 'Porsi' : 'Pcs'}
            </p>

            {(item.expiryAt || item.deadline) && (
              <p style={{ margin: '0 0 10px 0', fontSize: '11px', color: expired ? '#DC2626' : '#888', fontWeight: expired ? '700' : '400', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Clock size={13} color={expired ? '#DC2626' : '#FF7A1A'} />{' '}
                {expired ? 'Kadaluarsa sejak: ' : 'Kadaluarsa: '}
                {String(item.expiryAt || item.deadline).replace('T', ' ')}
              </p>
            )}

            <div className="mb-3 flex items-center justify-between gap-2 rounded-xl bg-stone-50 px-2.5 py-1.5 ring-1 ring-stone-200/80">
              <span className="text-[10px] font-bold uppercase tracking-wide text-stone-500">
                Urgensi
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                  effectiveUrgency === 'Mendesak'
                    ? 'bg-red-100 text-red-700'
                    : effectiveUrgency === 'Segera'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-stone-200/70 text-stone-700'
                }`}
              >
                {effectiveUrgency !== 'Normal' && <Flame size={11} />}
                {effectiveUrgency}
              </span>
            </div>
          </div>

          {(expired || adminDown) && (
            <div
              className={`mb-3 rounded-xl border border-red-200 bg-red-50/90 px-3 py-2 text-[11px] leading-snug text-red-700 ${
                expired ? 'opacity-80' : ''
              }`}
            >
              <strong className="font-bold">
                {expired ? 'Produk Kadaluarsa:' : 'Di-takedown Admin:'}
              </strong>{' '}
              {takedownReasonText}
            </div>
          )}
          
          {adminDown && (
            <div className="mb-3">
              {appeal?.status === 'menunggu' && (
                <span className="inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold text-amber-800">
                  Banding menunggu
                </span>
              )}
              {appeal?.status === 'diterima' && (
                <div className="rounded-xl bg-green-50 px-3 py-2 text-[11px] leading-snug text-green-800">
                  <strong>Banding diterima.</strong>
                  {appeal.adminNote ? ` ${appeal.adminNote}` : ''}
                </div>
              )}
              {appeal?.status === 'ditolak' && (
                <div className="mb-2 rounded-xl bg-stone-100 px-3 py-2 text-[11px] leading-snug text-stone-700">
                  <strong>Banding ditolak.</strong>
                  {appeal.adminNote ? ` ${appeal.adminNote}` : ''}
                </div>
              )}
              {(!appeal || appeal.status === 'ditolak') && (
                <button
                  type="button"
                  onClick={() => onAppeal?.(item)}
                  className="w-full cursor-pointer rounded-xl border-2 border-[#FF7A1A] bg-white py-2 text-xs font-bold text-[#D95A00] transition-colors hover:bg-[#FF7A1A] hover:text-white"
                >
                  {appeal ? 'Ajukan banding ulang' : 'Ajukan banding'}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-stone-100 pt-3">
          <div className={expired ? 'opacity-50' : ''}>
            <span className="block text-[10px] uppercase tracking-wide text-stone-500">Harga</span>
            <span className="text-[15px] font-bold text-[#FF7A1A]">{item.price}</span>
          </div>

          {/* Toggle ON/OFF hanya aktif untuk produk reguler (bukan kadaluarsa / takedown admin) */}
          {!expired && !adminDown ? (
            <div className="flex flex-col items-end gap-1">
              <span className="block text-[10px] uppercase tracking-wide text-stone-500">Status</span>
              <div className="flex items-center gap-2">
                <span
                  className={`text-[11px] font-bold ${
                    isActive ? 'text-[#15803D]' : 'text-stone-500'
                  }`}
                >
                  {isActive ? 'ON' : 'OFF'}
                </span>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isActive}
                  aria-label={isActive ? 'Matikan produk (OFF)' : 'Aktifkan produk (ON)'}
                  disabled={!onToggleStatus}
                  onClick={() => onToggleStatus && onToggleStatus(item.id)}
                  title={isActive ? 'Klik untuk OFF (Nonaktifkan)' : 'Klik untuk ON (Aktifkan)'}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#16A34A]/50 ${
                    isActive ? 'bg-[#16A34A]' : 'bg-stone-300'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                      isActive ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          ) : (
            <div className="text-right">
              <span className="block text-[10px] uppercase tracking-wide text-stone-400">Status</span>
              <span className="text-[11px] font-bold text-red-600">
                {expired ? 'Kadaluarsa' : 'Terkunci Admin'}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function areaOf(address = "") {
  const parts = String(address).split(",").map((s) => s.trim()).filter(Boolean);
  return parts.length > 1 ? parts[parts.length - 1] : parts[0] || "Batam";
}