"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";

/**
 * Pengganti <select> bawaan browser.
 * options: [{ value, label }]. onChange menerima value (bukan event).
 * variant: "pill" (bulat, untuk filter) | "field" (kotak membulat, untuk form).
 */
export default function Dropdown({
  value,
  onChange,
  options,
  label,
  placeholder = "Pilih...",
  variant = "pill",
  size = "md",
  className = "",
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState(null);
  const btn = useRef(null);
  const list = useRef(null);
  const listId = useId();

  const current = options.find((o) => String(o.value) === String(value));
  const indexOfValue = () => Math.max(0, options.findIndex((o) => String(o.value) === String(value)));

  const measure = () => {
    if (!btn.current) return;
    const r = btn.current.getBoundingClientRect();
    const below = window.innerHeight - r.bottom;
    const up = below < 280 && r.top > below;
    setPos({
      left: r.left,
      minWidth: r.width,
      ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
      maxHeight: Math.min(256, (up ? r.top : below) - 16),
    });
  };

  useLayoutEffect(() => {
    if (open) measure();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = (e) => {
      if (btn.current?.contains(e.target) || list.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onScroll = (e) => {
      if (list.current?.contains(e.target)) return;
      setOpen(false);
    };
    const close = () => setOpen(false);
    document.addEventListener("mousedown", outside);
    document.addEventListener("touchstart", outside);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("touchstart", outside);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  const choose = (v) => {
    onChange?.(v);
    setOpen(false);
    btn.current?.focus();
  };

  const onKeyDown = (e) => {
    if (disabled) return;
    if (e.key === "Escape" && open) {
      e.stopPropagation();
      return setOpen(false);
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActive(indexOfValue());
        return;
      }
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i + step + options.length) % options.length);
    }
    if ((e.key === "Enter" || e.key === " ") && open && active >= 0) {
      e.preventDefault();
      choose(options[active].value);
    }
  };

  const textSize = size === "sm" ? "text-xs" : variant === "field" ? "text-sm" : "text-[13px]";
  const shape =
    variant === "field"
      ? `w-full rounded-xl ${size === "sm" ? "py-2 pl-3 pr-2.5" : "py-2.5 pl-3.5 pr-3"} ${textSize}`
      : `rounded-full py-2.5 pl-5 pr-4 ${textSize}`;

  return (
    <div className={`relative ${variant === "field" ? "w-full" : "inline-block"} ${className}`}>
      <button
        ref={btn}
        type="button"
        disabled={disabled}
        onClick={() => {
          setOpen((o) => !o);
          setActive(indexOfValue());
        }}
        onKeyDown={onKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={label}
        className={`flex w-full items-center justify-between gap-3 border-[1.5px] bg-white text-left font-semibold text-stone-900 outline-none transition-all duration-200 hover:border-stone-400 focus-visible:border-stone-500 disabled:cursor-not-allowed disabled:opacity-50 ${shape} ${
          open ? "border-stone-500" : "border-stone-200"
        }`}
      >
        <span className={`truncate ${current ? "" : "font-normal text-stone-400"}`}>
          {current ? current.label : placeholder}
        </span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-stone-500 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open &&
        pos &&
        createPortal(
          <ul
            ref={list}
            id={listId}
            role="listbox"
            style={{ position: "fixed", zIndex: 5000, ...pos }}
            className="overflow-y-auto rounded-2xl border border-stone-100 bg-white py-1.5 shadow-[0_20px_44px_rgba(0,0,0,0.15)]"
          >
            {options.map((o, i) => {
              const selected = String(o.value) === String(value);
              return (
                <li key={String(o.value)} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(o.value)}
                    className={`w-full whitespace-nowrap px-5 py-2.5 text-left ${size === "sm" ? "text-xs" : "text-[13px]"} transition-colors duration-150 ${
                      selected ? "bg-stone-100 font-bold" : "font-semibold"
                    } ${i === active ? "bg-stone-100" : "hover:bg-stone-100"} text-stone-900`}
                  >
                    {o.label}
                  </button>
                </li>
              );
            })}
          </ul>,
          document.body
        )}
    </div>
  );
}