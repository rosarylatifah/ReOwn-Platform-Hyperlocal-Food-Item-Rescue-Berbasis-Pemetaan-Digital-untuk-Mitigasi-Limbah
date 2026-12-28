"use client";

import React, { useState, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import {
  X, Search, ArrowLeft, Send, Image as ImageIcon, MapPin, Clock,
  Paperclip, EyeOff, SquareX, MoreVertical, CheckSquare, Pencil, Copy, Trash2, Flag, Ban, Unlock,
} from "lucide-react";
import { useChatPopover } from "@/app/hooks/useChatPopover";
import ChatList from "@/components/chat/ChatList";
import ChatPopoverOverlays from "@/components/chat/ChatPopoverOverlays";
import Link from "next/link";
import { Package } from "lucide-react";

const ChatLocationMap = dynamic(() => import("@/components/chat/ChatLocationMap"), { ssr: false });

function HighlightedText({ text, query }) {
  const cleanText = String(text || "");
  const cleanQuery = String(query || "").trim();
  if (!cleanQuery || !cleanText) return cleanText;

  const escaped = cleanQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return cleanText.split(new RegExp(`(${escaped})`, "gi")).map((part, idx) =>
    part.toLowerCase() === cleanQuery.toLowerCase() ? (
      <mark key={idx} style={{ backgroundColor: "#FDE047", color: "#1A1A1A", padding: "0 2px", borderRadius: "3px", fontWeight: "700" }}>
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export default function ChatPopover({ isOpen, onClose, externalActiveChatId, onClearActiveChat, storeName }) {
  const ui = useChatPopover({ isOpen, onClose, externalActiveChatId, onClearActiveChat });
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [flashMsgId, setFlashMsgId] = useState(null);
  const [viewProduct, setViewProduct] = useState(null);
  const headerMenuRef = useRef(null);

  useEffect(() => {
    setHeaderMenuOpen(false);
    setViewProduct(null);
  }, [ui.activeChatId, isOpen]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (headerMenuRef.current && !headerMenuRef.current.contains(e.target)) setHeaderMenuOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  useEffect(() => {
    if (!ui.highlightedMsgId) return setFlashMsgId(null);
    setFlashMsgId(ui.highlightedMsgId);
    const timer = setTimeout(() => setFlashMsgId(null), 1500);
    return () => clearTimeout(timer);
  }, [ui.highlightedMsgId]);

  const [lockedId, setLockedId] = useState(null);
useEffect(() => {
  const id = ui.activeChatId;
  if (!isOpen || !id) return;
  const check = () =>
    fetch(`/api/chats/${id}/lock`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setLockedId(d.locked ? id : null))
      .catch(() => {});
  check();
  const t = setInterval(check, 15000);
  return () => clearInterval(t);
}, [ui.activeChatId, isOpen]);
const isLocked = Boolean(ui.activeChatId) && lockedId === ui.activeChatId;

  if (!isOpen) return null;

  const {
    role, isSeller, chats, filteredChats, unreadChatCount, activeChatId,
    currentChat, messages, activeTab, searchQuery, isSelectMode, selectedMsgIds, actionMenuMsg,
    blockedByMe, blockedByOther, isCurrentChatBlocked, toastNotice,
  } = ui;

  const chatTitle = currentChat?.title || currentChat?.storeName || currentChat?.buyerName || storeName || "Pengguna";

  const circleBtn = { border: "none", backgroundColor: "#F5F5F5", borderRadius: "50%", width: "28px", height: "28px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#666" };
  const menuItem = { display: "flex", alignItems: "center", gap: "8px", width: "100%", padding: "9px 12px", border: "none", background: "none", cursor: "pointer", fontSize: "12px", color: "#1A1A1A", textAlign: "left" };
  const tabBtn = (active) => ({ padding: "6px 14px", borderRadius: "20px", fontSize: "12px", fontWeight: "600", cursor: "pointer", border: active ? "1px solid #D95A36" : "1px solid #E5E5E5", backgroundColor: active ? "#FFF3ED" : "#FFF", color: active ? "#D95A36" : "#666" });

  const canEditText = (msg) =>
    !isCurrentChatBlocked &&
    msg &&
    msg.sender === role &&
    !msg.image &&
    !msg.location &&
    !msg.file &&
    !msg.document &&
    !msg.viewOnce &&
    (!msg.type || msg.type === "text") &&
    Boolean(msg.text && String(msg.text).trim());

  return (
    <>
      <div onClick={ui.handleClose} className="reown-chat-backdrop" style={{ position: "fixed", inset: 0, zIndex: 998, backgroundColor: "rgba(0,0,0,0.25)", backdropFilter: "blur(4px)" }} />

      <div
        className="reown-chat-popover"
        style={{
          position: "fixed", top: "80px", right: isSeller ? "24px" : "120px", width: "380px", height: "min(520px, calc(100dvh - 100px))",
          maxWidth: "calc(100vw - 24px)", boxSizing: "border-box", backgroundColor: "#FFF", borderRadius: "20px",
          boxShadow: "0 20px 40px rgba(0,0,0,0.18), 0 4px 12px rgba(217,90,54,0.08)", border: "1px solid rgba(217,90,54,0.12)",
          zIndex: 999, display: "flex", flexDirection: "column", overflow: "hidden", fontFamily: "Inter, sans-serif",
        }}
      >
        <style jsx global>{`
          @media (max-width: 900px) { .reown-chat-popover { right: 12px !important; } }
          @media (max-width: 640px) {
            .reown-chat-backdrop { background-color: #ffffff !important; backdrop-filter: none !important; }
            .reown-chat-popover {
              inset: 0 !important; top: 0 !important; left: 0 !important; right: 0 !important; bottom: 0 !important;
              width: 100vw !important; max-width: 100vw !important; height: 100dvh !important; max-height: 100dvh !important;
              border-radius: 0 !important; border: none !important; box-shadow: none !important;
            }
          }
        `}</style>

        {toastNotice && (
          <div style={{ position: "absolute", top: "58px", left: "50%", transform: "translateX(-50%)", zIndex: 1300, backgroundColor: "#1C1917", color: "#FFF", fontSize: "11px", fontWeight: "600", padding: "6px 12px", borderRadius: "999px", whiteSpace: "nowrap" }}>
            {toastNotice}
          </div>
        )}

        {!activeChatId ? (
          <>
            <div style={{ padding: "18px 20px 12px", borderBottom: "1px solid #F0F0F0", flexShrink: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <h3 style={{ fontFamily: "Fraunces, serif", fontSize: "20px", fontWeight: "700", color: "#1A1A1A", margin: 0 }}>{isSeller ? "Pesan Masuk" : "Pesan"}</h3>
                  {unreadChatCount > 0 && <span style={{ backgroundColor: "#D95A36", color: "#FFF", fontSize: "10px", fontWeight: "bold", padding: "2px 8px", borderRadius: "12px" }}>{unreadChatCount} Baru</span>}
                </div>
                <button type="button" aria-label="Tutup chat" onClick={ui.handleClose} style={circleBtn}><X size={16} /></button>
              </div>
              <div style={{ display: "flex", gap: "8px", marginBottom: "10px" }}>
                <button type="button" onClick={() => ui.setActiveTab("all")} style={tabBtn(activeTab === "all")}>Semua ({chats.length})</button>
                <button type="button" onClick={() => ui.setActiveTab("unread")} style={tabBtn(activeTab === "unread")}>Belum Dibaca ({unreadChatCount})</button>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", backgroundColor: "#F5F5F5", borderRadius: "20px", padding: "8px 14px" }}>
                <Search size={15} color="#888" />
                <input type="text" placeholder={isSeller ? "Cari pembeli atau isi chat..." : "Cari toko, nama, atau isi chat..."} value={searchQuery} onChange={(e) => ui.setSearchQuery(e.target.value)} style={{ border: "none", background: "transparent", outline: "none", fontSize: "12px", width: "100%" }} />
              </div>
            </div>

            <ChatList
              filteredChats={filteredChats}
              activeTab={activeTab}
              isSeller={isSeller}
              searchQuery={searchQuery}
              searchIndexByChat={ui.searchIndexByChat}
              onSelectChat={ui.handleSelectChat}
            />
          </>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", height: "100%", position: "relative" }}>
            <div style={{ padding: "12px 16px", borderBottom: "1px solid #F0F0F0", display: "flex", alignItems: "center", justifyContent: "space-between", backgroundColor: isSelectMode ? "#FFE8DF" : "#FFF3ED", flexShrink: 0 }}>
              {isSelectMode ? (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <button type="button" onClick={ui.exitSelectMode} style={circleBtn}><X size={14} /></button>
                    <span style={{ fontSize: "12px", fontWeight: "700", color: "#1A1A1A" }}>{selectedMsgIds.length} dipilih</span>
                  </div>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button type="button" onClick={ui.handleCopySelected} disabled={selectedMsgIds.length === 0} style={{ padding: "5px 10px", borderRadius: "8px", border: "1px solid #DDD", backgroundColor: "#FFF", color: "#1A1A1A", fontSize: "11px", fontWeight: "600", cursor: "pointer" }}>Salin</button>
                    <button type="button" onClick={ui.promptDeleteSelected} disabled={selectedMsgIds.length === 0} style={{ padding: "5px 10px", borderRadius: "8px", border: "none", backgroundColor: "#FEE2E2", color: "#B91C1C", fontSize: "11px", fontWeight: "700", cursor: "pointer" }}>Hapus</button>
                  </div>
                </div>
              ) : (
                <>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                    <button type="button" onClick={ui.goBack} style={{ border: "none", background: "none", cursor: "pointer", color: "#D95A36", padding: 0, display: "flex" }}><ArrowLeft size={18} /></button>
                    <img src={currentChat?.avatar || "/placeholder.png"} alt={chatTitle} style={{ width: "34px", height: "34px", borderRadius: "50%", objectFit: "cover", flexShrink: 0 }} />
                    <div style={{ minWidth: 0 }}>
                      <h4 style={{ margin: 0, fontSize: "13px", fontWeight: "bold", color: "#1A1A1A", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{chatTitle}</h4>
                      {blockedByMe && (
                        <span style={{ fontSize: "10px", fontWeight: "700", color: "#B91C1C" }}>Diblokir</span>
                      )}
                    </div>
                  </div>
                  <div ref={headerMenuRef} style={{ position: "relative", flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={() => setHeaderMenuOpen((p) => !p)}
                      aria-label="Opsi percakapan"
                      style={{
                        border: "none",
                        background: "transparent",
                        borderRadius: "8px",
                        padding: "4px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                        color: "#555",
                      }}
                    >
                      <MoreVertical size={16} />
                    </button>
                    {headerMenuOpen && (
                      <div style={{ position: "absolute", top: "34px", right: 0, width: "152px", backgroundColor: "#FFF", borderRadius: "12px", boxShadow: "0 10px 24px rgba(0,0,0,0.16)", border: "1px solid #EFEFEF", overflow: "hidden", zIndex: 1200 }}>
                        {!isLocked && (<button type="button" style={menuItem} onClick={() => { setHeaderMenuOpen(false); ui.setReportTarget({ type: "user", chatId: activeChatId, chatTitle }); }}><Flag size={14} color="#D95A36" /> Report</button>)}
                        {blockedByMe ? (
                          <button type="button" style={{ ...menuItem, color: "#059669" }} onClick={() => { setHeaderMenuOpen(false); ui.openBlockOrUnblockModal({ chatId: activeChatId, chatTitle }); }}><Unlock size={14} color="#059669" /> Buka Blokir</button>
                        ) : (
                          <button type="button" style={{ ...menuItem, color: "#B91C1C" }} onClick={() => { setHeaderMenuOpen(false); ui.openBlockOrUnblockModal({ chatId: activeChatId, chatTitle }); }}><Ban size={14} color="#B91C1C" /> Blokir</button>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <div style={{ isolation: "isolate", flex: 1, minHeight: 0, padding: "14px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "10px", backgroundColor: "#FAFAFA" }}>
              {messages.length === 0 && <p style={{ margin: "auto", fontSize: "11px", color: "#999" }}>Belum ada pesan. Sapa duluan yuk 👋</p>}
              {messages.map((msg) => {
                if (msg.deleted) {
  return (
    <div key={msg.id} style={{ alignSelf: msg.sender === role ? "flex-end" : "flex-start", padding: "8px 14px", borderRadius: "14px", border: "1px dashed #D4D4D4", fontSize: "11px", fontStyle: "italic", color: "#888" }}>
      {msg.sender === role ? "Anda menghapus pesan ini" : "Pesan ini dihapus"}
    </div>
  );
}
                const isMine = msg.sender === role;
                const receiverRole = role === "buyer" ? "seller" : "buyer";
                const alreadyOpened = Array.isArray(msg.openedBy) && msg.openedBy.includes(receiverRole);
                const isExpired = !isMine && msg.viewOnce && !msg.image;
                const isSelected = selectedMsgIds.includes(msg.id);
                const isEditing = ui.editingMsgId === msg.id && canEditText(msg);
                const isFlashing = flashMsgId === msg.id;

                return (
                  <div
                    key={msg.id}
                    ref={(node) => { if (node) ui.messageRefs.current[msg.id] = node; else delete ui.messageRefs.current[msg.id]; }}
                    onClick={isSelectMode ? () => ui.toggleSelectMessage(msg.id) : undefined}
                    onContextMenu={(e) => ui.openActionMenu(e, msg)}
                    onTouchStart={(e) => ui.handleTouchStartMsg(e, msg)}
                    onTouchEnd={ui.cancelTouchTimer}
                    onTouchMove={ui.cancelTouchTimer}
                    style={{
                      alignSelf: isMine ? "flex-end" : "flex-start", maxWidth: isEditing ? "90%" : "84%",
                      display: "flex", alignItems: "center", gap: "6px", cursor: isSelectMode ? "pointer" : "default",
                      borderRadius: "14px", padding: isSelected || isFlashing ? "3px" : 0, transition: "all 0.25s ease",
                      outline: isSelected ? "2px solid #D95A36" : isFlashing ? "2px solid #FACC15" : "none",
                      outlineOffset: isFlashing ? "2px" : "0px",
                      backgroundColor: isSelected ? "rgba(217, 90, 54, 0.08)" : isFlashing ? "rgba(253, 224, 71, 0.25)" : "transparent",
                    }}
                  >
                    {isSelectMode && <input type="checkbox" checked={isSelected} onChange={() => {}} style={{ cursor: "pointer", accentColor: "#D95A36" }} />}
                    {!isSelectMode && isMine && !isEditing && (
                      <button type="button" onClick={(e) => ui.openActionMenu(e, msg)} aria-label="Opsi pesan" style={{ border: "none", background: "transparent", color: "#999", cursor: "pointer", padding: "2px", display: "flex" }}><MoreVertical size={13} /></button>
                    )}

                    <div style={{ flex: 1, minWidth: isEditing ? "195px" : 0 }}>
                      <div style={{ padding: "10px 14px", borderRadius: "14px", backgroundColor: isMine ? "#D95A36" : "#FFF", color: isMine ? "#FFF" : "#1A1A1A", boxShadow: "0 2px 5px rgba(0,0,0,0.05)", fontSize: "12px", lineHeight: "1.4", border: isMine ? "none" : "1px solid #E5E5E5", wordBreak: "break-word" }}>
                        {msg.viewOnce ? (
                          isMine ? (
                            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px" }}><EyeOff size={14} /><span>{alreadyOpened ? "Foto sekali lihat • Dibuka" : "Foto sekali lihat"}</span></div>
                          ) : isExpired ? (
                            <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#666", fontSize: "11px" }}><EyeOff size={14} /><span>Foto sekali lihat • Sudah dibuka</span></div>
                          ) : (
                            <button type="button" onClick={() => ui.handleOpenViewOnce(msg)} style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "6px 10px", borderRadius: "10px", border: "1px solid #FDBA74", backgroundColor: "#FFF7ED", color: "#C2410C", fontSize: "11px", fontWeight: "700", cursor: "pointer" }}><EyeOff size={14} /> Foto sekali lihat</button>
                          )
                        ) : msg.image && (
                          <button type="button" onClick={() => !isSelectMode && ui.openPreviewImage(msg)} style={{ padding: "6px", border: "none", backgroundColor: "#FFF", borderRadius: "12px", cursor: "pointer", display: "block", marginBottom: msg.text ? "8px" : 0 }}>
                            <img src={msg.image} alt={msg.imageName || "Lampiran"} style={{ display: "block", maxWidth: "100%", maxHeight: "180px", borderRadius: "8px", objectFit: "contain", backgroundColor: "#FFF" }} />
                          </button>
                        )}

                        {msg.location && (
                          <div style={{ marginBottom: msg.text ? "8px" : 0, width: "210px", maxWidth: "100%", backgroundColor: "#FFF", padding: "6px", borderRadius: "12px", color: "#1A1A1A" }}>
                            <ChatLocationMap lat={msg.location.lat} lng={msg.location.lng} height="130px" />
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "6px" }}>
                              <a
  href={`https://www.google.com/maps?q=${msg.location.lat},${msg.location.lng}`}
  target="_blank"
  rel="noopener noreferrer"
  style={{ fontSize: "11px", fontWeight: "600", color: "#D95A36", textDecoration: "underline" }}
>
  Buka di Google Maps
</a>
                              {msg.location.isSharing && isMine && !isCurrentChatBlocked && (
                                <button type="button" onClick={() => ui.cancelLocationSharing(msg.id)} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "5px", padding: "6px 10px", borderRadius: "8px", border: "none", backgroundColor: "#FEE2E2", color: "#B91C1C", fontSize: "11px", fontWeight: "700", cursor: "pointer" }}><SquareX size={13} /> Batalkan Sharing Map</button>
                              )}
                            </div>
                          </div>
                        )}

                        {msg.product && (
                          <button
                            type="button"
                            onClick={() => !isSelectMode && setViewProduct(msg.product)}
                            style={{ display: "flex", gap: "10px", alignItems: "center", width: "230px", maxWidth: "100%", padding: "8px", border: "1px solid #E5E5E5", borderRadius: "12px", backgroundColor: "#FFF", color: "#1A1A1A", cursor: "pointer", textAlign: "left", marginBottom: msg.text ? "8px" : 0 }}
                          >
                            {msg.product.image ? (
                              <img src={msg.product.image} alt={msg.product.name} style={{ width: "48px", height: "48px", borderRadius: "8px", objectFit: "cover", flexShrink: 0 }} />
                            ) : (
                              <span style={{ width: "48px", height: "48px", borderRadius: "8px", backgroundColor: "#FFF3ED", display: "grid", placeItems: "center", flexShrink: 0 }}><Package size={20} color="#D95A36" /></span>
                            )}
                            <span style={{ minWidth: 0 }}>
                              <span style={{ display: "block", fontSize: "9px", fontWeight: 700, color: "#D95A36", textTransform: "uppercase" }}>Produk dibahas</span>
                              <span style={{ display: "block", fontSize: "12px", fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{msg.product.name}</span>
                              <span style={{ display: "block", fontSize: "11px", color: "#666" }}>{msg.product.price}</span>
                            </span>
                          </button>
                        )}

                        {isEditing ? (
                          <div style={{ display: "flex", flexDirection: "column", gap: "6px", width: "100%" }}>
                            <input
                              type="text" value={ui.editDraftText} onChange={(e) => ui.setEditDraftText(e.target.value)}
                              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); ui.saveEditMessage(); } else if (e.key === "Escape") ui.cancelEditMessage(); }}
                              autoFocus
                              style={{ width: "100%", boxSizing: "border-box", padding: "6px 10px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.45)", backgroundColor: "rgba(0,0,0,0.22)", fontSize: "12px", color: "#FFF", outline: "none" }}
                            />
                            <div style={{ display: "flex", gap: "6px", justifyContent: "flex-end" }}>
                              <button type="button" onClick={ui.cancelEditMessage} style={{ padding: "4px 8px", borderRadius: "6px", border: "none", backgroundColor: "rgba(0,0,0,0.25)", color: "#FFF", fontSize: "10px", cursor: "pointer" }}>Batal</button>
                              <button type="button" onClick={ui.saveEditMessage} style={{ padding: "4px 10px", borderRadius: "6px", border: "none", backgroundColor: "#95F57C", color: "#1A1A1A", fontSize: "10px", fontWeight: "700", cursor: "pointer" }}>Simpan</button>
                            </div>
                          </div>
                        ) : (
                          msg.text && <div><HighlightedText text={msg.text} query={searchQuery} /></div>
                        )}
                      </div>
                      <span style={{ fontSize: "9px", color: "#999", marginTop: "2px", display: "block", textAlign: isMine ? "right" : "left" }}>
                        {msg.edited && canEditText(msg) ? `diedit • ${msg.time}` : msg.time}
                      </span>
                    </div>

                    {!isSelectMode && !isMine && (
                      <button type="button" onClick={(e) => ui.openActionMenu(e, msg)} aria-label="Opsi pesan" style={{ border: "none", background: "transparent", color: "#999", cursor: "pointer", padding: "2px", display: "flex" }}><MoreVertical size={13} /></button>
                    )}
                  </div>
                );
              })}
              <div ref={ui.bottomRef} />
            </div>

            {actionMenuMsg && (
              <div onClick={ui.closeActionMenu} style={{ position: "absolute", inset: 0, zIndex: 1150, backgroundColor: "rgba(0,0,0,0.2)" }}>
                <div onClick={(e) => e.stopPropagation()} style={{ position: "absolute", bottom: "68px", right: "16px", width: "175px", backgroundColor: "#FFF", borderRadius: "12px", boxShadow: "0 10px 25px rgba(0,0,0,0.2)", border: "1px solid #EFEFEF", overflow: "hidden" }}>
                  <button type="button" style={menuItem} onClick={() => ui.enterSelectModeWith(actionMenuMsg.msg.id)}><CheckSquare size={14} color="#D95A36" /> Pilih Pesan</button>
                  {!isLocked && canEditText(actionMenuMsg.msg) && <button type="button" style={menuItem} onClick={() => ui.startEditMessage(actionMenuMsg.msg)}><Pencil size={14} color="#D95A36" /> Edit Pesan</button>}
                  {actionMenuMsg.msg.text && <button type="button" style={menuItem} onClick={() => ui.handleCopyText(actionMenuMsg.msg.text)}><Copy size={14} color="#D95A36" /> Salin Teks</button>}
                  {!isLocked && (<button type="button" style={menuItem} onClick={() => { ui.closeActionMenu(); ui.setReportTarget({ type: "message", chatId: activeChatId, chatTitle, msg: actionMenuMsg.msg }); }}><Flag size={14} color="#D95A36" /> Report Pesan</button>)}
                  <button type="button" style={{ ...menuItem, color: "#B91C1C" }} onClick={() => ui.promptDeleteSingle(actionMenuMsg.msg)}><Trash2 size={14} color="#B91C1C" /> Hapus Pesan</button>
                </div>
              </div>
            )}

            {viewProduct && (
              <div onClick={() => setViewProduct(null)} style={{ position: "absolute", inset: 0, zIndex: 1250, backgroundColor: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
                <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: "320px", maxHeight: "100%", overflowY: "auto", backgroundColor: "#FFF", borderRadius: "16px", boxShadow: "0 12px 30px rgba(0,0,0,0.25)" }}>
                  {viewProduct.image && (
                    <img src={viewProduct.image} alt={viewProduct.name} style={{ width: "100%", height: "150px", objectFit: "cover", borderRadius: "16px 16px 0 0", display: "block" }} />
                  )}
                  <div style={{ padding: "14px 16px 16px" }}>
                    {viewProduct.category && <span style={{ fontSize: "10px", fontWeight: 700, color: "#D95A36", textTransform: "uppercase" }}>{viewProduct.category}</span>}
                    <h4 style={{ margin: "2px 0 4px", fontSize: "15px", fontWeight: 700, color: "#1A1A1A" }}>{viewProduct.name}</h4>
                    <p style={{ margin: "0 0 8px", fontSize: "14px", fontWeight: 700, color: "#D95A36" }}>{viewProduct.price}</p>
                    {viewProduct.description && <p style={{ margin: "0 0 8px", fontSize: "12px", color: "#555", lineHeight: 1.45 }}>{viewProduct.description}</p>}
                    {viewProduct.location && <p style={{ margin: "0 0 4px", fontSize: "11px", color: "#666" }}>📍 {viewProduct.location}</p>}
                    {viewProduct.stock != null && <p style={{ margin: 0, fontSize: "11px", color: "#666" }}>Stok saat dikirim: {viewProduct.stock}</p>}
                    <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end", marginTop: "14px" }}>
                      <button type="button" onClick={() => setViewProduct(null)} style={{ padding: "7px 14px", borderRadius: "999px", border: "1px solid #E5E5E5", backgroundColor: "#FFF", color: "#555", fontSize: "12px", fontWeight: 600, cursor: "pointer" }}>Tutup</button>
                      {isSeller && (
                        <Link href="/penjual/kelola-produk" onClick={ui.handleClose} style={{ padding: "7px 14px", borderRadius: "999px", backgroundColor: "#D95A36", color: "#FFF", fontSize: "12px", fontWeight: 600, textDecoration: "none" }}>
                          Buka Kelola Produk
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <ChatPopoverOverlays
              previewImageMsg={ui.previewImageMsg} closePreviewImage={ui.closePreviewImage}
              viewingOnceMsg={ui.viewingOnceMsg} closeViewingOnce={ui.closeViewingOnce}
              showDurationModal={ui.showDurationModal} closeDurationModal={ui.closeDurationModal}
              durationMinutes={ui.durationMinutes} setDurationMinutes={ui.setDurationMinutes}
              startTimedLocationShare={ui.startTimedLocationShare}
              showLocationPrompt={ui.showLocationPrompt} closeLocationPrompt={ui.closeLocationPrompt}
              handleAllowLocation={ui.handleAllowLocation}
              pendingDeleteTarget={ui.pendingDeleteTarget} cancelDeletePrompt={ui.cancelDeletePrompt} confirmDelete={ui.confirmDelete}
              isSeller={isSeller}
              reportTarget={ui.reportTarget} closeReportModal={() => ui.setReportTarget(null)} onSubmitReport={ui.handleSubmitReport}
              blockTarget={ui.blockTarget} closeBlockModal={() => ui.setBlockTarget(null)} onConfirmBlock={ui.handleConfirmBlock}
              unblockTarget={ui.unblockTarget} closeUnblockModal={() => ui.setUnblockTarget(null)} onConfirmUnblock={ui.handleConfirmUnblock}
            />

            {!isLocked && !isCurrentChatBlocked && ui.draftImage && (
              <div style={{ padding: "8px 14px", borderTop: "1px solid #F0F0F0", backgroundColor: "#FFF8F6", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", flexShrink: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                  <img src={ui.draftImage} alt="Preview" style={{ width: "38px", height: "38px", borderRadius: "8px", objectFit: "cover", backgroundColor: "#FFF" }} />
                  <span style={{ fontSize: "11px", color: "#333", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{ui.draftImageName}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                  <button type="button" onClick={() => ui.setViewOnce((v) => !v)} style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "5px 10px", borderRadius: "999px", fontSize: "11px", fontWeight: "600", cursor: "pointer", border: ui.viewOnce ? "1px solid #D95A36" : "1px solid #DDD", backgroundColor: ui.viewOnce ? "#D95A36" : "#FFF", color: ui.viewOnce ? "#FFF" : "#555" }}><EyeOff size={12} /> Sekali lihat</button>
                  <button type="button" onClick={ui.clearDraftImage} style={circleBtn}><X size={13} /></button>
                </div>
              </div>
            )}

            {!isLocked && !isCurrentChatBlocked && ui.showAttachmentMenu && (
              <div style={{ position: "absolute", left: "14px", bottom: "58px", backgroundColor: "#FFF", borderRadius: "12px", boxShadow: "0 6px 20px rgba(0,0,0,0.15)", border: "1px solid #F0F0F0", overflow: "hidden", zIndex: 2 }}>
                <button type="button" style={menuItem} onClick={() => ui.fileInputRef.current?.click()}><ImageIcon size={15} color="#D95A36" /> Gambar (PNG, JPG, JPEG, dll.)</button>
                <button type="button" style={menuItem} onClick={() => ui.handleSelectLocationOption("instant")} disabled={ui.sendingLocation}><MapPin size={15} color="#D95A36" /> {ui.sendingLocation ? "Mengambil lokasi..." : "Lokasi Langsung"}</button>
                <button type="button" style={menuItem} onClick={() => ui.handleSelectLocationOption("timed")} disabled={ui.sendingLocation}><Clock size={15} color="#D95A36" /> Bagi Lokasi Berwaktu</button>
              </div>
            )}
            <input ref={ui.fileInputRef} type="file" accept="image/*" onChange={ui.handleImageUpload} disabled={isCurrentChatBlocked} style={{ display: "none" }} />

            {!isLocked && ui.offeredProduct && (
              <div style={{ padding: "10px 14px", borderTop: "1px solid #FED7AA", backgroundColor: "#FFF8F6", flexShrink: 0 }}>
                <p style={{ margin: "0 0 8px", fontSize: "11px", fontWeight: 700, color: "#9A3412" }}>Kirim produk ini ke penjual?</p>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  {ui.offeredProduct.image ? (
                    <img src={ui.offeredProduct.image} alt={ui.offeredProduct.name} style={{ width: "42px", height: "42px", borderRadius: "8px", objectFit: "cover", flexShrink: 0 }} />
                  ) : (
                    <span style={{ width: "42px", height: "42px", borderRadius: "8px", backgroundColor: "#FFF3ED", display: "grid", placeItems: "center", flexShrink: 0 }}><Package size={18} color="#D95A36" /></span>
                  )}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <p style={{ margin: 0, fontSize: "12px", fontWeight: 700, color: "#1A1A1A", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{ui.offeredProduct.name}</p>
                    <p style={{ margin: 0, fontSize: "11px", color: "#666" }}>{ui.offeredProduct.price}</p>
                  </div>
                  <button type="button" onClick={ui.sendPendingProduct} style={{ padding: "6px 12px", borderRadius: "999px", border: "none", backgroundColor: "#D95A36", color: "#FFF", fontSize: "11px", fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>Kirim produk ini</button>
                  <button type="button" onClick={ui.dismissPendingProduct} style={{ padding: "6px 10px", borderRadius: "999px", border: "1px solid #E5E5E5", backgroundColor: "#FFF", color: "#555", fontSize: "11px", fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}>Tidak usah</button>
                </div>
              </div>
            )}

{isLocked ? (
  <div style={{ padding: "12px 14px", borderTop: "1px solid #FECACA", backgroundColor: "#FEF2F2", textAlign: "center", flexShrink: 0 }}>
    <p style={{ margin: 0, fontSize: "11px", fontWeight: 600, color: "#B91C1C" }}>
      Percakapan ini dikunci admin.
    </p>
  </div>
) : blockedByMe ? (
              <div style={{ padding: "10px 14px", borderTop: "1px solid #FECACA", backgroundColor: "#FEF2F2", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexShrink: 0 }}>
                <p style={{ margin: 0, fontSize: "11px", fontWeight: "600", color: "#B91C1C" }}>
                  Anda memblokir {chatTitle}.
                </p>
                <button
                  type="button"
                  onClick={() => ui.openBlockOrUnblockModal({ chatId: activeChatId, chatTitle })}
                  style={{ padding: "5px 10px", borderRadius: "999px", border: "1px solid #FCA5A5", backgroundColor: "#FFF", color: "#B91C1C", fontSize: "11px", fontWeight: "700", cursor: "pointer", flexShrink: 0 }}
                >
                  Buka Blokir
                </button>
              </div>
            ) : blockedByOther ? (
              <div style={{ padding: "12px 14px", borderTop: "1px solid #E5E7EB", backgroundColor: "#F9FAFB", textAlign: "center", flexShrink: 0 }}>
                <p style={{ margin: 0, fontSize: "11px", fontWeight: "600", color: "#4B5563" }}>
                  Anda tidak dapat mengirim pesan kepada {chatTitle} saat ini.
                </p>
              </div>
            ) : (
              <form onSubmit={ui.handleSend} style={{ padding: "10px 14px", borderTop: "1px solid #F0F0F0", backgroundColor: "#FFF", display: "flex", gap: "8px", alignItems: "center", flexShrink: 0 }}>
                <button type="button" onClick={() => ui.setShowAttachmentMenu((v) => !v)} style={{ border: "none", backgroundColor: "#F5F5F5", borderRadius: "50%", width: "32px", height: "32px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#D95A36" }}><Paperclip size={16} /></button>
                <input type="text" placeholder={isSeller ? "Balas pesan pembeli..." : "Tulis pesan..."} value={ui.inputMessage} onChange={(e) => ui.setInputMessage(e.target.value)} style={{ flex: 1, minWidth: 0, padding: "8px 14px", borderRadius: "20px", border: "1px solid #E5E5E5", outline: "none", fontSize: "12px" }} />
                <button type="submit" style={{ backgroundColor: "#D95A36", border: "none", borderRadius: "50%", width: "34px", height: "34px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#FFF" }}><Send size={14} /></button>
              </form>
            )}
          </div>
        )}
      </div>
    </>
  );
}