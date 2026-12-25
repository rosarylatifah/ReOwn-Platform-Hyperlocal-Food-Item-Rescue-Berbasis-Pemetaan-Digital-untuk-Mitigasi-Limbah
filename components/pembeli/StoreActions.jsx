"use client";

import { motion } from "motion/react";
import { FaLocationDot, FaWhatsapp } from "react-icons/fa6";

const wiggle = { hover: { rotate: [0, -18, 14, -8, 0], scale: 1.2, transition: { duration: 0.6 } } };

function ActionButton({ href, label, Icon, delay }) {
  return (
    <motion.a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      initial={{ opacity: 0, scale: 0.4, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0, transition: { type: "spring", stiffness: 320, damping: 16, delay } }}
      whileHover="hover"
      whileFocus="hover"
      whileTap={{ scale: 0.92 }}
      variants={{ hover: { y: -5 } }}
      className="group flex h-12 items-center rounded-full border-[1.5px] border-[#D85834] bg-[#FFF7E9] px-3.5 text-[#D85834] shadow-sm transition-colors duration-300 hover:bg-[#D85834] hover:text-white hover:shadow-lg"
    >
      <motion.span variants={wiggle} className="grid h-5 w-5 place-items-center">
        <Icon size={20} />
      </motion.span>
      <span className="max-w-0 overflow-hidden whitespace-nowrap text-[13px] font-bold opacity-0 transition-all duration-300 group-hover:ml-2 group-hover:max-w-[140px] group-hover:opacity-100 group-focus-visible:ml-2 group-focus-visible:max-w-[140px] group-focus-visible:opacity-100">
        {label}
      </span>
    </motion.a>
  );
}

export default function StoreActions({ phone, address }) {
  return (
    <div className="absolute bottom-10 right-12 flex gap-3">
      {address && (
        <ActionButton
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
          label="Lihat lokasi"
          Icon={FaLocationDot}
          delay={0.1}
        />
      )}
      {phone && (
        <ActionButton
          href={`https://wa.me/${phone.replace(/\D/g, "").replace(/^0/, "62")}`}
          label="Chat penjual"
          Icon={FaWhatsapp}
          delay={0.2}
        />
      )}
    </div>
  );
}
