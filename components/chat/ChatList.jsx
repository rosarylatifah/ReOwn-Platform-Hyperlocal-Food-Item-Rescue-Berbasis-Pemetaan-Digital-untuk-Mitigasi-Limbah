"use client";

import React from "react";
import { MessageSquare } from "lucide-react";

function renderHighlightedText(text, query) {
  const cleanText = String(text || "");
  const cleanQuery = String(query || "").trim();
  if (!cleanQuery || !cleanText) return cleanText;

  const escaped = cleanQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = cleanText.split(new RegExp(`(${escaped})`, "gi"));

  return parts.map((part, idx) =>
    part.toLowerCase() === cleanQuery.toLowerCase() ? (
      <mark
        key={idx}
        style={{
          backgroundColor: "#FDE047",
          color: "#1A1A1A",
          padding: "0 2px",
          borderRadius: "3px",
          fontWeight: "700",
        }}
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export default function ChatList({
  filteredChats = [],
  activeTab = "all",
  isSeller = false,
  searchQuery = "",
  searchIndexByChat = {},
  onSelectChat,
}) {
  if (filteredChats.length === 0) {
    return (
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "32px 20px",
          textAlign: "center",
        }}
      >
        <MessageSquare size={42} color="#E5E7EB" style={{ marginBottom: "12px" }} />
        <p style={{ fontSize: "14px", fontWeight: "700", color: "#1A1A1A", margin: "0 0 4px" }}>
          {activeTab === "unread" ? "Tidak ada pesan baru" : "Belum ada pesan"}
        </p>
        <p style={{ fontSize: "11px", color: "#666", margin: 0, maxWidth: "240px", lineHeight: "1.4" }}>
          {isSeller
            ? "Pesan dari pembeli akan muncul di sini."
            : "Pesan dari penjual atau riwayat chat kamu akan muncul di sini."}
        </p>
      </div>
    );
  }

  return (
    <div style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column" }}>
      {filteredChats.map((chat) => {
        const matchMeta = searchIndexByChat?.[chat.id];
        const isSearchHit = Boolean(searchQuery.trim() && matchMeta);

        return (
          <div
            key={chat.id}
            onClick={() => onSelectChat?.(chat.id)}
            style={{
              width: isSearchHit ? "calc(100% - 20px)" : "100%",
              boxSizing: "border-box",
              padding: "12px 18px",
              display: "flex",
              alignItems: "center",
              gap: "12px",
              cursor: "pointer",
              backgroundColor: isSearchHit ? "#FFF4EE" : chat.unread ? "#FFF8F6" : "#FFF",
              borderBottom: isSearchHit ? "none" : "1px solid #F8F8F8",
              border: isSearchHit ? "1.5px solid #D95A36" : undefined,
              borderRadius: isSearchHit ? "14px" : 0,
              margin: isSearchHit ? "6px 10px" : 0,
              transition: "all 0.15s ease",
            }}
          >
            <img
              src={chat.avatar || "/placeholder.png"}
              alt={chat.title}
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "50%",
                objectFit: "cover",
                backgroundColor: "#FFF",
                flexShrink: 0,
                outline: isSearchHit ? "2px solid #D95A36" : "none",
                outlineOffset: "1px",
              }}
            />
            <div style={{ flex: 1, overflow: "hidden", textAlign: "left" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px", marginBottom: "2px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", minWidth: 0 }}>
                  <h4 style={{ margin: 0, fontSize: "13px", fontWeight: chat.unread || isSearchHit ? "700" : "600", color: "#1A1A1A", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {renderHighlightedText(chat.title, searchQuery)}
                  </h4>
                  {chat.blockedByMe && (
                    <span style={{ fontSize: "9px", fontWeight: "700", color: "#B91C1C", backgroundColor: "#FEE2E2", padding: "1px 6px", borderRadius: "999px", flexShrink: 0 }}>
                      Diblokir
                    </span>
                  )}
                </div>
                <span style={{ fontSize: "10px", color: chat.unread ? "#D95A36" : "#999", fontWeight: chat.unread ? "600" : "400", flexShrink: 0 }}>
                  {chat.time}
                </span>
              </div>
              <p
                style={{
                  margin: 0,
                  fontSize: "12px",
                  color: chat.unread ? "#1A1A1A" : "#666",
                  fontWeight: chat.unread ? "600" : "400",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {renderHighlightedText(chat.lastMessage, searchQuery)}
              </p>

              {isSearchHit && matchMeta.snippet && (
                <div
                  style={{
                    marginTop: "5px",
                    fontSize: "10px",
                    color: "#7C2D12",
                    backgroundColor: "#FFF",
                    borderLeft: "2.5px solid #D95A36",
                    padding: "3px 7px",
                    borderRadius: "4px",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {renderHighlightedText(matchMeta.snippet, searchQuery)}
                </div>
              )}
            </div>
            {chat.unread && (
              <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#D95A36", flexShrink: 0 }} />
            )}
          </div>
        );
      })}
    </div>
  );
}