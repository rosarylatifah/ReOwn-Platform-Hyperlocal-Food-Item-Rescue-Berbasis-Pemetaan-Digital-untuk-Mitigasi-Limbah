"use client";

import { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import {
  CHAT_STORAGE_KEY,
  EMPTY_CHAT_DATA,
  readChatStorage,
  writeChatStorage,
  formatChatTime,
  avatarFor,
} from "@/lib/chatHelpers";

const ChatContext = createContext(null);

const BLOCKS_STORAGE_KEY = "reown:chat-blocks:v1";
const REPORTS_STORAGE_KEY = "reown:chat-reports:v1";
const BLOCKS_EVENT = "reown:chat-blocks-updated";
const REPORTS_EVENT = "reown:chat-reports-updated";
const OPEN_POPOVER_EVENT = "reown:open-chat-popover";

const norm = (v) => String(v || "").trim().toLowerCase();

function isVisibleToRole(msg, role) {
  if (!msg) return false;
  const deletedFor = Array.isArray(msg.deletedFor) ? msg.deletedFor : [];
  return !deletedFor.includes(role);
}

function makeMessagePreview(msg, role) {
  if (!msg) return "";
  if (msg.text) return msg.edited ? `${msg.text} (diedit)` : msg.text;
  if (msg.viewOnce) {
    const other = role === "buyer" ? "seller" : "buyer";
    const opened = Array.isArray(msg.openedBy) && msg.openedBy.includes(other);
    return opened ? "Foto sekali lihat • Dibuka" : "Foto sekali lihat";
  }
  if (msg.image) return "Mengirim gambar";
  if (msg.location) return "Berbagi lokasi";
  return "";
}

function readJsonArray(key) {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(window.localStorage.getItem(key) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function writeJsonArray(key, value, eventName, detail) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    if (eventName) {
      window.dispatchEvent(new CustomEvent(eventName, { detail }));
    }
  } catch {}
}

export function ChatProvider({ children, role: explicitRole }) {
  const pathname = usePathname();
  const { user, hydrated } = useAuth();
  const role = explicitRole || (pathname?.startsWith("/penjual") ? "seller" : "buyer");

  const currentEmail = norm(user?.email);
  const currentName = String(user?.nama || "").trim();
  const currentStoreName = norm(user?.storeName);

  const [data, setData] = useState(EMPTY_CHAT_DATA);
  const [pendingChatId, setPendingChatId] = useState(null);
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const [blocks, setBlocks] = useState([]);
  const [reports, setReports] = useState([]);

  useEffect(() => {
    if (!hydrated) return;
    if (!currentEmail) {
      setData(EMPTY_CHAT_DATA);
      setBlocks([]);
      setReports([]);
      setPendingChatId(null);
      setIsPopoverOpen(false);
      return;
    }

    setData(readChatStorage());
    setBlocks(readJsonArray(BLOCKS_STORAGE_KEY).filter((b) => norm(b.ownerEmail) === currentEmail));
    setReports(readJsonArray(REPORTS_STORAGE_KEY).filter((r) => norm(r.ownerEmail) === currentEmail));

    const onStorage = (e) => {
      if (e.key === CHAT_STORAGE_KEY) setData(readChatStorage());
      if (e.key === BLOCKS_STORAGE_KEY) {
        setBlocks(readJsonArray(BLOCKS_STORAGE_KEY).filter((b) => norm(b.ownerEmail) === currentEmail));
      }
      if (e.key === REPORTS_STORAGE_KEY) {
        setReports(readJsonArray(REPORTS_STORAGE_KEY).filter((r) => norm(r.ownerEmail) === currentEmail));
      }
    };
    const onBlocksEvent = () => {
      setBlocks(readJsonArray(BLOCKS_STORAGE_KEY).filter((b) => norm(b.ownerEmail) === currentEmail));
    };
    const onReportsEvent = () => {
      setReports(readJsonArray(REPORTS_STORAGE_KEY).filter((r) => norm(r.ownerEmail) === currentEmail));
    };
    const onOpenPopoverEvent = (e) => {
      if (e?.detail?.chatId) setPendingChatId(e.detail.chatId);
      setIsPopoverOpen(true);
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener(BLOCKS_EVENT, onBlocksEvent);
    window.addEventListener(REPORTS_EVENT, onReportsEvent);
    window.addEventListener(OPEN_POPOVER_EVENT, onOpenPopoverEvent);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(BLOCKS_EVENT, onBlocksEvent);
      window.removeEventListener(REPORTS_EVENT, onReportsEvent);
      window.removeEventListener(OPEN_POPOVER_EVENT, onOpenPopoverEvent);
    };
  }, [hydrated, currentEmail]);

  const update = useCallback((fn) => {
    const next = fn(readChatStorage());
    writeChatStorage(next);
    setData(next);
  }, []);

  const belongsToCurrentUser = useCallback(
    (chat) => {
      if (!currentEmail || !chat) return false;
      if (role === "buyer") {
        if (chat.buyerEmail) return norm(chat.buyerEmail) === currentEmail;
        return currentName && norm(chat.buyerName) === norm(currentName);
      }
      const storeIdMatch = norm(chat.storeId) === currentEmail;
      const storeNameMatch = currentStoreName && norm(chat.storeName) === currentStoreName;
      return storeIdMatch || storeNameMatch;
    },
    [currentEmail, currentName, currentStoreName, role]
  );

  const getBlockStatus = useCallback(
    (chatId, targetName = "") => {
      if (!currentEmail || (!chatId && !targetName)) {
        return { blockedByMe: false, blockedByOther: false, isBlocked: false };
      }
      const cleanName = norm(targetName);
      const matchEntry = (item) =>
        norm(item.ownerEmail) === currentEmail &&
        ((chatId && String(item.chatId) === String(chatId)) ||
          (cleanName && norm(item.targetName) === cleanName));

      const blockedByMe = blocks.some((item) => item.blockedBy === role && matchEntry(item));
      const blockedByOther = blocks.some((item) => item.blockedBy !== role && matchEntry(item));
      return {
        blockedByMe,
        blockedByOther,
        isBlocked: blockedByMe || blockedByOther,
      };
    },
    [blocks, role, currentEmail]
  );

  const blockUser = useCallback(
    ({ chatId, targetName = "" }) => {
      if (!currentEmail || (!chatId && !targetName)) return false;
      const all = readJsonArray(BLOCKS_STORAGE_KEY);
      const cleanName = String(targetName || "").trim();
      const exists = all.some(
        (item) =>
          norm(item.ownerEmail) === currentEmail &&
          item.blockedBy === role &&
          ((chatId && String(item.chatId) === String(chatId)) ||
            (cleanName && norm(item.targetName) === norm(cleanName)))
      );
      if (exists) {
        setBlocks(all.filter((b) => norm(b.ownerEmail) === currentEmail));
        return true;
      }
      const entry = {
        id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ownerEmail: currentEmail,
        chatId: chatId || null,
        targetName: cleanName || "Pengguna",
        blockedBy: role,
        blockedAt: new Date().toISOString(),
      };
      const next = [entry, ...all];
      writeJsonArray(BLOCKS_STORAGE_KEY, next, BLOCKS_EVENT, entry);
      setBlocks(next.filter((b) => norm(b.ownerEmail) === currentEmail));
      return true;
    },
    [role, currentEmail]
  );

  const unblockUser = useCallback(
    ({ chatId, targetName = "" }) => {
      if (!currentEmail) return false;
      const all = readJsonArray(BLOCKS_STORAGE_KEY);
      const cleanName = norm(targetName);
      const next = all.filter((item) => {
        if (norm(item.ownerEmail) !== currentEmail || item.blockedBy !== role) return true;
        const sameChat = chatId && String(item.chatId) === String(chatId);
        const sameName = cleanName && norm(item.targetName) === cleanName;
        return !(sameChat || sameName);
      });
      writeJsonArray(BLOCKS_STORAGE_KEY, next, BLOCKS_EVENT, { chatId, targetName, unblockedBy: role });
      setBlocks(next.filter((b) => norm(b.ownerEmail) === currentEmail));
      return true;
    },
    [role, currentEmail]
  );

  const reportChat = useCallback(
    (payload) => {
      if (!currentEmail) return null;
      const all = readJsonArray(REPORTS_STORAGE_KEY);
      const entry = {
        id: `rpt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ownerEmail: currentEmail,
        reporterEmail: currentEmail,
        reporterName: currentName || currentEmail,
        createdAt: new Date().toISOString(),
        reporterRole: role,
        status: "baru",
        ...payload,
      };
      const next = [entry, ...all];
      writeJsonArray(REPORTS_STORAGE_KEY, next, REPORTS_EVENT, entry);
      setReports(next.filter((r) => norm(r.ownerEmail) === currentEmail));
      return entry;
    },
    [role, currentEmail, currentName]
  );

  const openChat = useCallback(
    (info) => {
      const buyerEmail =
        role === "buyer" ? currentEmail || norm(info.buyerEmail) : norm(info.buyerEmail);
      const buyerName =
        role === "buyer"
          ? currentName || info.buyerName || "Pembeli"
          : info.buyerName || "Pembeli";
      const storeKey = info.storeId ?? info.storeName ?? "toko";
      const buyerKey = buyerEmail || buyerName || "pembeli";
      const id = `chat_${storeKey}__${buyerKey}`;

      update((d) => {
        const exist = d.chats.find((c) => c.id === id);
        if (exist) {
          return {
            ...d,
            chats: d.chats.map((c) =>
              c.id === id
                ? {
                    ...c,
                    buyerEmail: c.buyerEmail || buyerEmail,
                    buyerName:
                      role === "buyer" && currentName
                        ? currentName
                        : info.buyerName || c.buyerName,
                  }
                : c
            ),
          };
        }
        return {
          ...d,
          chats: [
            ...d.chats,
            {
              id,
              storeId: storeKey,
              storeName: info.storeName || "Toko",
              buyerEmail,
              buyerName,
              storeAvatar: info.avatar || avatarFor(info.storeName),
              lastMessage: "",
              lastTs: Date.now(),
              unread: { buyer: 0, seller: 0 },
            },
          ],
        };
      });
      return id;
    },
    [update, role, currentEmail, currentName]
  );

  const openPopover = useCallback((chatId = null) => {
    if (chatId) setPendingChatId(chatId);
    setIsPopoverOpen(true);
  }, []);

  const closePopover = useCallback(() => {
    setIsPopoverOpen(false);
  }, []);

  const requestOpenChat = useCallback(
    (info) => {
      const chatId = openChat(info);
      setPendingChatId(chatId);
      setIsPopoverOpen(true);
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent(OPEN_POPOVER_EVENT, {
            detail: { ...info, chatId },
          })
        );
      }
      return chatId;
    },
    [openChat]
  );

  const clearPending = useCallback(() => setPendingChatId(null), []);

  const sendMessage = useCallback(
    (chatId, textOrPayload, extraPayload = {}) => {
      if (!currentEmail) return null;
      const chatObj = readChatStorage().chats.find((c) => c.id === chatId);
      const counterpartName = chatObj
        ? role === "buyer"
          ? chatObj.storeName
          : chatObj.buyerName
        : "";
      const status = getBlockStatus(chatId, counterpartName);
      if (status.isBlocked) return null;

      const raw =
        typeof textOrPayload === "object" && textOrPayload !== null
          ? textOrPayload
          : { text: textOrPayload, ...extraPayload };

      const cleanText = String(raw.text || "").trim();
      const hasImage = Boolean(raw.image);
      const hasLocation = Boolean(raw.location);
      if (!cleanText && !hasImage && !hasLocation) return;

      const previewText =
        cleanText ||
        (raw.viewOnce ? "Foto sekali lihat" : hasImage ? "Mengirim gambar" : "Berbagi lokasi");
      const ts = Date.now();
      const other = role === "buyer" ? "seller" : "buyer";

      const msg = {
        id: raw.id || `${ts}_${Math.random().toString(36).slice(2, 7)}`,
        sender: role,
        senderEmail: currentEmail,
        text: cleanText,
        image: raw.image || null,
        imageName: raw.imageName || null,
        viewOnce: Boolean(raw.viewOnce),
        openedBy: [],
        deletedFor: [],
        location: raw.location || null,
        edited: false,
        ts,
        time: formatChatTime(ts),
      };

      update((d) => ({
        ...d,
        chats: d.chats.map((c) =>
          c.id === chatId
            ? {
                ...c,
                lastMessage: previewText,
                lastTs: ts,
                lastSender: role,
                unread: { ...c.unread, [other]: (c.unread?.[other] || 0) + 1, [role]: 0 },
              }
            : c
        ),
        messages: { ...d.messages, [chatId]: [...(d.messages[chatId] || []), msg] },
      }));
      return msg.id;
    },
    [role, update, getBlockStatus, currentEmail]
  );

  const updateMessage = useCallback(
    (chatId, messageId, updater) => {
      update((d) => {
        const list = d.messages[chatId] || [];
        return {
          ...d,
          messages: {
            ...d.messages,
            [chatId]: list.map((m) => {
              if (m.id !== messageId) return m;
              return typeof updater === "function" ? updater(m) : { ...m, ...updater };
            }),
          },
        };
      });
    },
    [update]
  );

  const editMessage = useCallback(
    (chatId, messageId, newText) => {
      const clean = String(newText || "").trim();
      if (!clean) return;

      update((d) => {
        const list = d.messages[chatId] || [];
        const nextList = list.map((m) =>
          m.id === messageId ? { ...m, text: clean, edited: true } : m
        );
        const visibleList = nextList.filter((m) => isVisibleToRole(m, role));
        const lastVisible = visibleList[visibleList.length - 1];
        return {
          ...d,
          chats: d.chats.map((c) =>
            c.id === chatId && lastVisible?.id === messageId
              ? { ...c, lastMessage: `${clean} (diedit)` }
              : c
          ),
          messages: { ...d.messages, [chatId]: nextList },
        };
      });
    },
    [role, update]
  );

  const applyDeleteLogic = useCallback(
    (d, chatId, messageIds, scope) => {
      const idsSet = new Set(Array.isArray(messageIds) ? messageIds : [messageIds]);
      if (idsSet.size === 0) return d;

      const list = d.messages[chatId] || [];
      const nextList = list
        .map((m) => {
          if (!idsSet.has(m.id)) return m;
          if (scope === "both") return null;
          const currentDeleted = Array.isArray(m.deletedFor) ? m.deletedFor : [];
          return currentDeleted.includes(role)
            ? m
            : { ...m, deletedFor: [...currentDeleted, role] };
        })
        .filter(Boolean);

      const visibleForRole = nextList.filter((m) => isVisibleToRole(m, role));
      const lastMsg = visibleForRole[visibleForRole.length - 1];

      return {
        ...d,
        chats: d.chats.map((c) =>
          c.id === chatId
            ? {
                ...c,
                lastMessage: makeMessagePreview(lastMsg, role),
                lastTs: lastMsg ? lastMsg.ts : c.lastTs,
                lastSender: lastMsg ? lastMsg.sender : null,
              }
            : c
        ),
        messages: { ...d.messages, [chatId]: nextList },
      };
    },
    [role]
  );

  const deleteMessage = useCallback(
    (chatId, messageId, scope = "self") => {
      update((d) => applyDeleteLogic(d, chatId, [messageId], scope));
    },
    [applyDeleteLogic, update]
  );

  const deleteMessages = useCallback(
    (chatId, messageIds, scope = "self") => {
      update((d) => applyDeleteLogic(d, chatId, messageIds, scope));
    },
    [applyDeleteLogic, update]
  );

  const markViewOnceOpened = useCallback(
    (chatId, messageId) => {
      update((d) => {
        const list = d.messages[chatId] || [];
        const nextList = list.map((m) => {
          if (m.id !== messageId || !m.viewOnce || m.sender === role) return m;
          const already = Array.isArray(m.openedBy) && m.openedBy.includes(role);
          if (already) return m;
          return {
            ...m,
            openedBy: [...(m.openedBy || []), role],
            image: null,
          };
        });
        return {
          ...d,
          messages: { ...d.messages, [chatId]: nextList },
        };
      });
    },
    [role, update]
  );

  const markRead = useCallback(
    (chatId) => {
      const cur = readChatStorage().chats.find((c) => c.id === chatId);
      if (!cur || !cur.unread?.[role]) return;
      update((d) => ({
        ...d,
        chats: d.chats.map((c) =>
          c.id === chatId ? { ...c, unread: { ...c.unread, [role]: 0 } } : c
        ),
      }));
    },
    [role, update]
  );

  const scopedChats = useMemo(
    () => (currentEmail ? data.chats.filter(belongsToCurrentUser) : []),
    [data.chats, currentEmail, belongsToCurrentUser]
  );

  const visibleMessagesByChat = useMemo(() => {
    const out = {};
    scopedChats.forEach((c) => {
      out[c.id] = (data.messages?.[c.id] || []).filter((m) => isVisibleToRole(m, role));
    });
    return out;
  }, [data.messages, scopedChats, role]);

  const chats = useMemo(
    () =>
      [...scopedChats]
        .sort((a, b) => b.lastTs - a.lastTs)
        .map((c) => {
          const title = role === "buyer" ? c.storeName : c.buyerName;
          const roomVisible = visibleMessagesByChat[c.id] || [];
          const lastVisible = roomVisible[roomVisible.length - 1];
          const rawPreview = lastVisible ? makeMessagePreview(lastVisible, role) : c.lastMessage;
          const senderForPreview = lastVisible ? lastVisible.sender : c.lastSender;
          const blockInfo = getBlockStatus(c.id, title);

          return {
            ...c,
            title,
            storeName: title,
            avatar: role === "buyer" ? c.storeAvatar : avatarFor(c.buyerName),
            time: rawPreview ? formatChatTime(lastVisible ? lastVisible.ts : c.lastTs) : "",
            lastMessage: rawPreview
              ? senderForPreview === role
                ? `Anda: ${rawPreview}`
                : rawPreview
              : "Mulai percakapan",
            unread: (c.unread?.[role] || 0) > 0,
            blockedByMe: blockInfo.blockedByMe,
            blockedByOther: blockInfo.blockedByOther,
            isBlocked: blockInfo.isBlocked,
          };
        }),
    [scopedChats, role, visibleMessagesByChat, getBlockStatus]
  );

  const unreadChatCount = chats.filter((c) => c.unread).length;

  return (
    <ChatContext.Provider
      value={{
        role,
        chats,
        allMessages: visibleMessagesByChat,
        unreadChatCount,
        blocks,
        reports,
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
        isPopoverOpen,
        openPopover,
        closePopover,
        setIsPopoverOpen,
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