"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ADMIN_STATE_KEY,
  checkRestriction,
  readAdminState,
  syncAdminUser
} from "@/lib/admin/persist";

const USERS_KEY = "reown:users:v1";
const SESSION_KEY = "reown:session:v1";
const ADMIN_SESSION_KEY = "reown:admin-session:v1";
const SESSIONS_MAP_KEY = "reown:sessions-by-user:v1";

// Batas tidak aktif: 2 jam (dalam milidetik)
const SESSION_IDLE_TTL_MS = 2 * 60 * 60 * 1000;
const SESSION_CHECK_INTERVAL_MS = 60 * 1000;
const SESSION_ACTIVITY_THROTTLE_MS = 60 * 1000;

const AuthContext = createContext(null);

async function hash(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function detectDeviceInfo() {
  if (typeof window === "undefined") {
    return {
      deviceId: "web-unknown",
      deviceName: "Perangkat Web"
    };
  }
  const ua = navigator.userAgent || "";
  let os = "Perangkat";
  if (/windows nt/i.test(ua)) os = "Windows";
  else if (/android/i.test(ua)) os = "Android";
  else if (/iphone/i.test(ua)) os = "iPhone";
  else if (/ipad/i.test(ua)) os = "iPad";
  else if (/mac os x/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";

  let browser = "Browser";
  if (/edg\//i.test(ua)) browser = "Edge";
  else if (/opr\//i.test(ua) || /opera/i.test(ua)) browser = "Opera";
  else if (/chrome|crios/i.test(ua)) browser = "Chrome";
  else if (/firefox|fxios/i.test(ua)) browser = "Firefox";
  else if (/safari/i.test(ua)) browser = "Safari";

  return {
    deviceId: `${os.toLowerCase()}-${browser.toLowerCase()}`,
    deviceName: `${os} • ${browser}`,
  };
}

function readUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function clearUserSessionStorage() {
  try {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem("reown:current_user:v1");
  } catch {}
}

function isSessionExpired(session) {
  if (!session || !session.expiresAt) return true;
  return Date.now() > Number(session.expiresAt);
}

function readSessionsMap() {
  try {
    const raw = localStorage.getItem(SESSIONS_MAP_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeSessionsMap(map) {
  try {
    localStorage.setItem(SESSIONS_MAP_KEY, JSON.stringify(map));
  } catch {}
}

function readUserSessions(email) {
  const clean = String(email || "").trim().toLowerCase();
  if (!clean) return [];
  const map = readSessionsMap();
  const list = Array.isArray(map[clean]) ? map[clean] : [];
  return list.filter((s) => !isSessionExpired(s));
}

function upsertUserSessionRecord(email, record) {
  const clean = String(email || "").trim().toLowerCase();
  if (!clean || !record ? .sessionId) return [];
  const map = readSessionsMap();
  const currentList = Array.isArray(map[clean]) ? map[clean] : [];
  const validList = currentList.filter((item) => !isSessionExpired(item));
  const filtered = validList.filter((item) => item.sessionId !== record.sessionId);
  const nextList = [record, ...filtered];
  map[clean] = nextList;
  writeSessionsMap(map);
  return nextList;
}

function removeUserSessionRecord(email, sessionId) {
  const clean = String(email || "").trim().toLowerCase();
  if (!clean) return [];
  const map = readSessionsMap();
  const currentList = Array.isArray(map[clean]) ? map[clean] : [];
  const nextList = currentList.filter(
    (item) => !isSessionExpired(item) && item.sessionId !== sessionId
  );
  map[clean] = nextList;
  writeSessionsMap(map);
  return nextList;
}

function clearAllUserSessionRecords(email) {
  const clean = String(email || "").trim().toLowerCase();
  if (!clean) return;
  const map = readSessionsMap();
  delete map[clean];
  writeSessionsMap(map);
}

function readSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const u = JSON.parse(raw);
    if (!u || typeof u.email !== "string" || u.role === "admin") return null;

    if (isSessionExpired(u)) {
      clearUserSessionStorage();
      return null;
    }

    const deviceInfo = detectDeviceInfo();
    return {
      ...u,
      sessionId: u.sessionId || `sess-${deviceInfo.deviceId}`,
      loginAt: u.loginAt || Date.now(),
      expiresAt: Number(u.expiresAt),
      deviceId: u.deviceId || deviceInfo.deviceId,
      deviceName: u.deviceName || deviceInfo.deviceName,
    };
  } catch {
    return null;
  }
}

function readAdminSession() {
  try {
    const raw = localStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) return null;
    const u = JSON.parse(raw);
    return u && typeof u.email === "string" && u.role === "admin" ? u : null;
  } catch {
    return null;
  }
}

const readJson = (k, fb) => {
  try {
    const v = localStorage.getItem(k);
    return v ? JSON.parse(v) : fb;
  } catch {
    return fb;
  }
};

const writeJson = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};

export function AuthProvider({
  children
}) {
  const [user, setUser] = useState(null);
  const [hydrated, setHydrated] = useState(false);
  const [adminUser, setAdminUser] = useState(null);
  const [activeSessions, setActiveSessions] = useState([]);
  const lastActivityWriteRef = useRef(0);

  useEffect(() => {
    setUser(readSession());
    setAdminUser(readAdminSession());
    setHydrated(true);
    const initialSession = readSession();
    setUser(initialSession);
    setAdminUser(readAdminSession());
    if (initialSession ? .email) {
      const list = upsertUserSessionRecord(initialSession.email, initialSession);
      setActiveSessions(list);
    } else {
      setActiveSessions([]);
    }
    setHydrated(true);

    const onStorage = (e) => {
      if (e.key === SESSION_KEY) {
        const nextSess = readSession();
        setUser(nextSess);
        setActiveSessions(nextSess ? .email ? readUserSessions(nextSess.email) : []);
      }
      if (e.key === SESSIONS_MAP_KEY) {
        const curSess = readSession();
        if (curSess ? .email) {
          setActiveSessions(readUserSessions(curSess.email));
        }
      }
      if (e.key === ADMIN_SESSION_KEY) setAdminUser(readAdminSession());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!readSession()) return;
    fetch("/api/auth/me")
      .then((r) => {
        if (r.status !== 401) return;
        clearUserSessionStorage();
        setUser(null);
        setActiveSessions([]);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!readAdminSession()) return;
    fetch("/api/auth/me?admin=1")
      .then((r) => {
        if (r.status !== 401) return;
        localStorage.removeItem(ADMIN_SESSION_KEY);
        setAdminUser(null);
      })
      .catch(() => {});
  }, []);

  // Cek pembatasan akun oleh admin
  useEffect(() => {
    if (!user || user.role === "admin") return;

    const check = () => {
      if (!checkRestriction(user.email)) return;
      clearUserSessionStorage();
      setUser(null);
      setActiveSessions([]);
      window.location.href = "/masuk?suspended=1";
    };

    const onStorage = (e) => {
      if (e.key === ADMIN_STATE_KEY) check();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };

    check();
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", onVisible);
    const t = setInterval(check, 15000);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(t);
    };
  }, [user]);

  // Pantau keaktifan: otomatis perpanjang 2 jam saat aktif, logout jika 2 jam tanpa aktivitas
  useEffect(() => {
    if (!hydrated || !user || user.role === "admin") return;

    const expireSession = () => {
      removeUserSessionRecord(user.email, user.sessionId);
      clearUserSessionStorage();
      setUser(null);
      setActiveSessions([]);
      window.location.href = "/masuk?expired=1";
    };

    const touchActivity = (force = false) => {
      if (isSessionExpired(user)) {
        expireSession();
        return;
      }
      const now = Date.now();
      if (!force && now - lastActivityWriteRef.current < SESSION_ACTIVITY_THROTTLE_MS) {
        return;
      }
      lastActivityWriteRef.current = now;
      const nextExpiresAt = now + SESSION_IDLE_TTL_MS;
      const updatedSession = {
        ...user,
        expiresAt: nextExpiresAt
      };

      try {
        localStorage.setItem(SESSION_KEY, JSON.stringify(updatedSession));
      } catch {}
      setUser(updatedSession);
      const updatedList = upsertUserSessionRecord(updatedSession.email, updatedSession);
      setActiveSessions(updatedList);
    };

    const checkIdleExpiry = () => {
      if (isSessionExpired(user)) {
        expireSession();
      }
    };

    const onActivity = () => touchActivity(false);
    const onFocusOrVisible = () => {
      if (document.visibilityState === "hidden") return;
      if (isSessionExpired(user)) {
        expireSession();
      } else {
        touchActivity(true);
      }
    };

    checkIdleExpiry();
    window.addEventListener("pointerdown", onActivity, {
      passive: true
    });
    window.addEventListener("keydown", onActivity, {
      passive: true
    });
    window.addEventListener("scroll", onActivity, {
      passive: true
    });
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);

    const timer = setInterval(checkIdleExpiry, SESSION_CHECK_INTERVAL_MS);

    return () => {
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("keydown", onActivity);
      window.removeEventListener("scroll", onActivity);
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      clearInterval(timer);
    };
  }, [hydrated, user]);

  const startSession = useCallback((u, {
    resetExpiry = false
  } = {}) => {
    if (!u || u.role === "admin") return;
    const deviceInfo = detectDeviceInfo();
    const now = Date.now();
    lastActivityWriteRef.current = now;
    const expiresAt =
      resetExpiry || !u.expiresAt ? now + SESSION_IDLE_TTL_MS : Number(u.expiresAt);
    const sessionId =
      resetExpiry || !u.sessionId ?
      `${deviceInfo.deviceId}-${now}-${Math.random().toString(36).slice(2, 6)}` :
      u.sessionId;

    const sessionData = {
      ...u,
      sessionId,
      loginAt: resetExpiry || !u.loginAt ? now : Number(u.loginAt),
      expiresAt,
      deviceId: u.deviceId || deviceInfo.deviceId,
      deviceName: u.deviceName || deviceInfo.deviceName,
    };

    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
    } catch {}

    setUser(sessionData);
    const updatedList = upsertUserSessionRecord(sessionData.email, sessionData);
    setActiveSessions(updatedList);
  }, []);

  const register = useCallback(async ({
    nama,
    telepon,
    email,
    password
  }) => {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        nama,
        telepon,
        email,
        password
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return {
      ok: false,
      error: body.error || "Gagal mendaftar."
    };
    syncAdminUser({
      nama: nama.trim(),
      email: email.trim().toLowerCase(),
      telepon
    });
    return {
      ok: true
    };
  }, []);

  const login = useCallback(
    async ({
        email,
        password
      }) => {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            email,
            password
          }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) return {
          ok: false,
          error: body.error || "Gagal masuk."
        };

        const {
          user: u
        } = await (await fetch("/api/auth/me")).json();
        if (!u) return {
          ok: false,
          error: "Sesi gagal dibuat."
        };

        const session = {
          nama: u.nama,
          email: u.email,
          telepon: u.telepon || "",
          storeName: u.storeName || `${u.nama}'s Store`,
          role: u.role,
        };
        if (u.role !== "admin") {
          syncAdminUser(session);
          startSession(session, {
            resetExpiry: true
          });
          window.dispatchEvent(new Event("reown:auth-changed"));
        }
        return {
          ok: true,
          role: u.role,
          user: session
        };
      },
      [startSession]
  );

  const adminLogin = useCallback(async ({
    email,
    password
  }) => {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        email,
        password,
        admin: true
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return {
      ok: false,
      error: body.error || "Gagal masuk."
    };

    const session = {
      nama: body.nama,
      email: email.trim().toLowerCase(),
      role: "admin"
    };
    localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
    setAdminUser(session);
    return {
      ok: true,
      role: "admin",
      user: session
    };
  }, []);

  const adminLogout = useCallback(() => {
    fetch("/api/auth/logout?admin=1", {
      method: "POST"
    }).catch(() => {});
    localStorage.removeItem(ADMIN_SESSION_KEY);
    setAdminUser(null);
  }, []);

const logout = useCallback(() => {
fetch("/api/auth/logout", { method: "POST" })
  .catch(() => {})
  .finally(() => window.dispatchEvent(new Event("reown:auth-changed")));
  if (user?.email) {
    removeUserSessionRecord(user.email, user.sessionId);
  }
  clearUserSessionStorage();
  setUser(null);
  setActiveSessions([]);
}, [user]);

  const revokeSession = useCallback(
    (targetSessionId) => {
      if (!user ? .email) return {
        ok: false
      };
      const isCurrentDevice = !targetSessionId || targetSessionId === user.sessionId;
      const remaining = removeUserSessionRecord(user.email, targetSessionId);

      if (isCurrentDevice) {
        clearUserSessionStorage();
        setUser(null);
        setActiveSessions([]);
        return {
          ok: true,
          isCurrentDevice: true
        };
        fetch("/api/auth/logout", {
          method: "POST"
        }).catch(() => {});
      }

      setActiveSessions(remaining);
      return {
        ok: true,
        isCurrentDevice: false
      };
    },
    [user]
  );

  const updateProfile = useCallback(
    async (updatedData) => {
        if (!user) return {
          ok: false,
          error: "Belum login"
        };

        const users = readUsers();
        const updatedUsers = users.map((u) => {
          if (u.email === user.email) {
            return {
              ...u,
              ...updatedData
            };
          }
          return u;
        });

        localStorage.setItem(USERS_KEY, JSON.stringify(updatedUsers));

        const newSession = {
          ...user,
          ...updatedData
        };
        startSession(newSession);
        return {
          ok: true
        };
      },
      [user, startSession]
  );

  const changePassword = useCallback(
    async ({
        currentPassword,
        newPassword
      }) => {
        if (!user) return {
          ok: false,
          error: "Belum login."
        };
        if (!currentPassword) {
          return {
            ok: false,
            error: "Masukkan kata sandi lama terlebih dahulu."
          };
        }
        if (!newPassword || newPassword.length < 6) {
          return {
            ok: false,
            error: "Kata sandi baru minimal 6 karakter."
          };
        }
        if (currentPassword === newPassword) {
          return {
            ok: false,
            error: "Kata sandi baru tidak boleh sama dengan kata sandi lama."
          };
        }

        const users = readUsers();
        const idx = users.findIndex((u) => u.email === user.email);
        if (idx === -1) return {
          ok: false,
          error: "Akun tidak ditemukan."
        };

        const currentHash = await hash(currentPassword);
        if (users[idx].passwordHash !== currentHash) {
          return {
            ok: false,
            error: "Kata sandi lama tidak sesuai."
          };
        }

        const nextHash = await hash(newPassword);
        const updatedUsers = [...users];
        updatedUsers[idx] = {
          ...updatedUsers[idx],
          passwordHash: nextHash
        };
        localStorage.setItem(USERS_KEY, JSON.stringify(updatedUsers));

        return {
          ok: true
        };
      },
      [user]
  );

  const switchRole = useCallback(
    (newRoleData) => {
      if (!user) return;
      const updated = {
        ...user,
        ...newRoleData
      };
      startSession(updated);
    },
    [user, startSession]
  );

  const deleteAccount = useCallback(
    async ({
        password
      }) => {
        if (!user) return {
          ok: false,
          error: "Belum login."
        };
        if (user.role === "admin") return {
          ok: false,
          error: "Akun admin tidak bisa dihapus."
        };

        const found = readUsers().find((u) => u.email === user.email);
        if (!found) return {
          ok: false,
          error: "Akun tidak ditemukan."
        };
        if (found.passwordHash !== (await hash(password || ""))) {
          return {
            ok: false,
            error: "Kata sandi salah."
          };
        }

        const email = found.email;
        const scopedProfileKey = `reown_user_profile:${email}`;
        const profile = readJson(scopedProfileKey, readJson("reown_user_profile", {}));
        const ownProfile = (profile.ownerEmail || profile.email) === email;
        const buyerNames = new Set([found.nama, ownProfile ? profile.name : null].filter(Boolean));
        const storeNames = new Set([found.storeName, ownProfile ? profile.storeName : null].filter(Boolean));

        const isBuyer = (o) => (o.buyerEmail ? o.buyerEmail === email : buyerNames.has(o.buyerName));
        const isSeller = (o) => (o.storeId ? o.storeId === email : storeNames.has(o.storeName));

        const orders = readJson("reown_orders", []);
        const active = orders.filter(
          (o) =>
          (o.status === "Menunggu Konfirmasi" || o.status === "Dalam Proses") &&
          (isBuyer(o) || isSeller(o))
        );
        if (active.length) {
          return {
            ok: false,
            error: `Masih ada ${active.length} pesanan aktif. Selesaikan atau batalkan dulu.`,
          };
        }

        const anonymize = (list) =>
          list.map((o) => {
            let n = o;
            if (isBuyer(o)) n = {
              ...n,
              buyerName: "Akun dihapus",
              buyerEmail: ""
            };
            if (isSeller(o)) n = {
              ...n,
              storeName: "Akun dihapus",
              storeId: null
            };
            return n;
          });
        writeJson("reown_orders", anonymize(orders));
        writeJson("reown_order_history", anonymize(readJson("reown_order_history", [])));

        const PKEY = "reown:seller-products:v1";
        const allProducts = readJson(PKEY, []);
        const mineP = (p) => (p.storeId ? p.storeId === email : !!p.isSeller && storeNames.has(p.store));
        const stocks = readJson("reown_product_stocks", {});
        allProducts.filter(mineP).forEach((p) => delete stocks[String(p.id)]);
        writeJson("reown_product_stocks", stocks);
        writeJson(PKEY, allProducts.filter((p) => !mineP(p)));

        const chat = readJson("reown_chat", {
          chats: [],
          messages: {}
        });
        const mineC = (c) => c.storeId === email || storeNames.has(c.storeId) || storeNames.has(c.storeName);
        const gone = chat.chats.filter(mineC).map((c) => c.id);
        writeJson("reown_chat", {
          chats: chat.chats.filter((c) => !gone.includes(c.id)),
          messages: Object.fromEntries(
            Object.entries(chat.messages || {}).filter(([id]) => !gone.includes(id))
          ),
        });

        try {
          localStorage.removeItem(scopedProfileKey);
        } catch {}
        if (ownProfile) localStorage.removeItem("reown_user_profile");
        clearAllUserSessionRecords(email);
        clearUserSessionStorage();

        writeJson(USERS_KEY, readUsers().filter((u) => u.email !== email));
        setUser(null);
        setActiveSessions([]);
        return {
          ok: true
        };
      },
      [user]
  );

  const value = useMemo(
    () => ({
      user,
      adminUser,
      hydrated,
      activeSessions,
      register,
      login,
      adminLogin,
      logout,
      revokeSession,
      adminLogout,
      updateProfile,
      changePassword,
      switchRole,
      deleteAccount,
    }),
    [
      user,
      adminUser,
      hydrated,
      activeSessions,
      register,
      login,
      adminLogin,
      logout,
      revokeSession,
      adminLogout,
      updateProfile,
      changePassword,
      switchRole,
      deleteAccount,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam <AuthProvider>");
  return ctx;
}