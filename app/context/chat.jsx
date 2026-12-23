"use client";

import { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { formatChatTime, avatarFor } from "@/lib/chatHelpers";

const ChatContext = createContext(null);

const OPEN_POPOVER_EVENT = "reown:open-chat-popover";
const JSON_HEADERS = { "Content-Type": "application/json" };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function api(url, options = {}) {
  try {
    const res = await fetch(url, { cache: "no-store", ...options });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: "Tidak bisa terhubung ke server." } };
  }
}

const toMessage = (m) => {
  const ts = new Date(m.createdAt).getTime();
  return { ...m, ts, time: formatChatTime(ts), deletedFor: [] };
};

export function ChatProvider({ children, role: explicitRole }) {
  const pathname = usePathname();
  const { user, hydrated } = useAuth();
  const role = explicitRole || (pathname?.startsWith("/penjual") ? "seller" : "buyer");
  const loggedIn = Boolean(hydrated && user);

  const [rawChats, setRawChats] = useState([]);
  const [messagesByChat, setMessagesByChat] = useState({});
  const [watch, setWatch] = useState({ open: false, chatId: null });
  const [pendingChatId, setPendingChatId] = useState(null);
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [pendingProduct, setPendingProduct] = useState(null);

  const messagesRef = useRef({});
  messagesRef.current = messagesByChat;
  const chatsRef = useRef([]);
  chatsRef.current = rawChats;

  const setChatWatch = useCallback((open, chatId) => {
    setWatch((prev) =>
      prev.open === open && prev.chatId === (chatId ?? null) ? prev : { open, chatId: chatId ?? null }
    );
  }, []);

  const loadChats = useCallback(async () => {
    if (!loggedIn) return;
    const res = await api("/api/chats?role=" + role);
    if (res.status === 401) {
      setRawChats([]);
      return;
    }
    if (!res.ok) return;
    setRawChats((prev) => (same(prev, res.data.chats) ? prev : res.data.chats));
  }, [loggedIn, role]);

  const loadMessages = useCallback(async (chatId) => {
    if (!chatId) return;
    const res = await api("/api/chats/" + chatId + "/messages");
    if (!res.ok) return;
    const list = res.data.messages.map(toMessage);
    setMessagesByChat((prev) => (same(prev[chatId], list) ? prev : { ...prev, [chatId]: list }));
  }, []);

  // Ganti akun atau mode: kosongkan data lama
  useEffect(() => {
    setMessagesByChat({});
    setRawChats([]);
    setPendingChatId(null);
    setPendingProduct(null);
  }, [user?.email, role]);

  // Ambil data berkala: 3 detik saat chat terbuka, 15 detik saat tertutup
  useEffect(() => {
    if (!loggedIn) return;
    loadChats();
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      loadChats();
      if (watch.open && watch.chatId) loadMessages(watch.chatId);
    };
    const t = setInterval(tick, watch.open ? 3000 : 15000);
    window.addEventListener("focus", tick);
    window.addEventListener("reown:auth-changed", tick);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", tick);
      window.removeEventListener("reown:auth-changed", tick);
    };
  }, [loggedIn, role, watch.open, watch.chatId, loadChats, loadMessages]);

  useEffect(() => {
    if (loggedIn && watch.open && watch.chatId) loadMessages(watch.chatId);
  }, [loggedIn, watch.open, watch.chatId, loadMessages]);

  useEffect(() => {
    const onOpenPopoverEvent = (e) => {
      if (e?.detail?.chatId) setPendingChatId(e.detail.chatId);
      setIsPopoverOpen(true);
    };
    window.addEventListener(OPEN_POPOVER_EVENT, onOpenPopoverEvent);
    return () => window.removeEventListener(OPEN_POPOVER_EVENT, onOpenPopoverEvent);
  }, []);

  /* ---------- blokir & laporan ---------- */
  const getBlockStatus = useCallback(
    (chatId) => {
      const c = rawChats.find((x) => x.id === chatId);
      const blockedByMe = !!c?.blockedByMe;
      const blockedByOther = !!c?.blockedByOther;
      return { blockedByMe, blockedByOther, isBlocked: blockedByMe || blockedByOther };
    },
    [rawChats]
  );

  const setBlock = useCallback(
    async (chatId, block) => {
      if (!chatId) return false;
      setRawChats((prev) => prev.map((c) => (c.id === chatId ? { ...c, blockedByMe: block } : c)));
      const res = await api("/api/chats/" + chatId + "/block", {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({ block }),
      });
      if (!res.ok) await loadChats();
      return res.ok;
    },
    [loadChats]
  );
  const blockUser = useCallback(({ chatId }) => setBlock(chatId, true), [setBlock]);
  const unblockUser = useCallback(({ chatId }) => setBlock(chatId, false), [setBlock]);

  const reportChat = useCallback(async (payload) => {
    const res = await api("/api/chats/" + payload.chatId + "/report", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({
        type: payload.type,
        reason: payload.reason,
        detail: payload.detail,
        messageId: payload.msg?.id ?? null,
      }),
    });
    return res.ok ? { ok: true } : { ok: false, error: res.data.error || "Laporan gagal dikirim." };
  }, []);

  /* ---------- membuka percakapan ---------- */
  const openChat = useCallback(
    async (info) => {
      const body =
        role === "buyer"
          ? { sellerId: Number(info.sellerId ?? info.storeId) }
          : { buyerId: Number(info.buyerId) };
      const target = role === "buyer" ? body.sellerId : body.buyerId;
      if (!Number.isInteger(target) || target <= 0) {
        alert("Pengguna ini belum bisa dihubungi lewat chat.");
        return null;
      }
      const res = await api("/api/chats", { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(body) });
      if (!res.ok) {
        alert(res.data.error || "Chat gagal dibuka.");
        return null;
      }
      await loadChats();
      return res.data.id;
    },
    [role, loadChats]
  );

  const openPopover = useCallback((chatId = null) => {
    if (chatId) setPendingChatId(chatId);
    setIsPopoverOpen(true);
  }, []);

  const closePopover = useCallback(() => setIsPopoverOpen(false), []);

  const requestOpenChat = useCallback(
    async (info) => {
      const chatId = await openChat(info);
      if (!chatId) return null;
      setPendingChatId(chatId);
      setPendingProduct(info.product && role === "buyer" ? { chatId, product: info.product } : null);
      setIsPopoverOpen(true);
      window.dispatchEvent(new CustomEvent(OPEN_POPOVER_EVENT, { detail: { ...info, chatId } }));
      return chatId;
    },
    [openChat, role]
  );

  const clearPending = useCallback(() => setPendingChatId(null), []);
  const clearPendingProduct = useCallback(() => setPendingProduct(null), []);

  /* ---------- pesan ---------- */
  const sendMessage = useCallback(
    async (chatId, textOrPayload, extraPayload = {}) => {
      if (getBlockStatus(chatId).isBlocked) return null;

      const raw =
        typeof textOrPayload === "object" && textOrPayload !== null
          ? textOrPayload
          : { text: textOrPayload, ...extraPayload };
      const text = String(raw.text || "").trim();
      if (!text && !raw.image && !raw.location && !raw.product) return null;

      let res;
      if (raw.image) {
        const blob = await (await fetch(raw.image)).blob();
        const fd = new FormData();
        fd.append("text", text);
        fd.append("viewOnce", raw.viewOnce ? "1" : "0");
        fd.append("imageName", raw.imageName || "foto.jpg");
        fd.append("image", blob, "foto.jpg");
        res = await api("/api/chats/" + chatId + "/messages", { method: "POST", body: fd });
      } else {
        res = await api("/api/chats/" + chatId + "/messages", {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify({
            text,
            location: raw.location || null,
            productId: raw.product?.id ?? null,
          }),
        });
      }

      if (!res.ok) {
        alert(res.data.error || "Pesan gagal dikirim.");
        await loadChats();
        return null;
      }
      await Promise.all([loadMessages(chatId), loadChats()]);
      return res.data.id;
    },
    [getBlockStatus, loadChats, loadMessages]
  );

  // Dipakai untuk memperbarui pesan lokasi langsung
  const updateMessage = useCallback(async (chatId, messageId, updater) => {
    const prev = (messagesRef.current[chatId] || []).find((m) => m.id === messageId);
    if (!prev) return;
    const next = typeof updater === "function" ? updater(prev) : { ...prev, ...updater };
    if (!next || next === prev) return;
    setMessagesByChat((p) => ({
      ...p,
      [chatId]: (p[chatId] || []).map((m) => (m.id === messageId ? next : m)),
    }));
    if (next.location) {
      await api("/api/chats/" + chatId + "/messages/" + messageId, {
        method: "PATCH",
        headers: JSON_HEADERS,
        body: JSON.stringify({ action: "location", text: next.text, location: next.location }),
      });
    }
  }, []);

  const editMessage = useCallback(
    async (chatId, messageId, newText) => {
      const clean = String(newText || "").trim();
      if (!clean) return;
      setMessagesByChat((p) => ({
        ...p,
        [chatId]: (p[chatId] || []).map((m) => (m.id === messageId ? { ...m, text: clean, edited: true } : m)),
      }));
      const res = await api("/api/chats/" + chatId + "/messages/" + messageId, {
        method: "PATCH",
        headers: JSON_HEADERS,
        body: JSON.stringify({ action: "edit", text: clean }),
      });
      if (!res.ok) alert(res.data.error || "Pesan gagal diedit.");
      await Promise.all([loadMessages(chatId), loadChats()]);
    },
    [loadMessages, loadChats]
  );

  const deleteMessages = useCallback(
    async (chatId, messageIds, scope = "self") => {
      const ids = Array.isArray(messageIds) ? messageIds : [messageIds];
      setMessagesByChat((p) => ({ ...p, [chatId]: (p[chatId] || []).filter((m) => !ids.includes(m.id)) }));
      await api("/api/chats/" + chatId + "/messages", {
        method: "DELETE",
        headers: JSON_HEADERS,
        body: JSON.stringify({ ids, scope }),
      });
      await Promise.all([loadMessages(chatId), loadChats()]);
    },
    [loadMessages, loadChats]
  );
  const deleteMessage = useCallback(
    (chatId, messageId, scope = "self") => deleteMessages(chatId, [messageId], scope),
    [deleteMessages]
  );

  // Foto sekali lihat benar-benar "dibuka" saat gambarnya diambil dari server
  const markViewOnceOpened = useCallback(
    (chatId, messageId) => {
      setMessagesByChat((p) => ({
        ...p,
        [chatId]: (p[chatId] || []).map((m) =>
          m.id === messageId && m.viewOnce && m.sender !== role
            ? { ...m, image: null, openedBy: [role] }
            : m
        ),
      }));
    },
    [role]
  );

  const markRead = useCallback(
    async (chatId) => {
      const cur = chatsRef.current.find((c) => c.id === chatId);
      if (!cur || !cur.unread) return;
      setRawChats((prev) => prev.map((c) => (c.id === chatId ? { ...c, unread: 0 } : c)));
      await api("/api/chats/" + chatId + "/read", { method: "POST" });
    },
    []
  );

  const chats = useMemo(
    () =>
      rawChats.map((c) => {
        const title = role === "buyer" ? c.storeName : c.buyerName;
        return {
          ...c,
          title,
          storeName: title,
          avatar: avatarFor(title),
          time: c.lastMessage ? formatChatTime(new Date(c.lastAt).getTime()) : "",
          lastMessage: c.lastMessage
            ? c.lastSender === role
              ? "Anda: " + c.lastMessage
              : c.lastMessage
            : "Mulai percakapan",
          unread: c.unread > 0,
          isBlocked: c.blockedByMe || c.blockedByOther,
        };
      }),
    [rawChats, role]
  );

  const unreadChatCount = chats.filter((c) => c.unread).length;

  return (
    <ChatContext.Provider
      value={{
        role,
        chats,
        allMessages: messagesByChat,
        unreadChatCount,
        blocks: [],
        reports: [],
        getBlockStatus,
        blockUser,
        unblockUser,
        reportChat,
        sendMessage,
        updateMessage,
        editMessage,
        deleteMessage,
        deleteMessages,
        markViewOnceOpened,
        markRead,
        openChat,
        requestOpenChat,
        pendingChatId,
        clearPending,
        pendingProduct,
        clearPendingProduct,
        isPopoverOpen,
        openPopover,
        closePopover,
        setIsPopoverOpen,
        setChatWatch,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChat harus dipakai di dalam <ChatProvider>");
  return ctx;
}