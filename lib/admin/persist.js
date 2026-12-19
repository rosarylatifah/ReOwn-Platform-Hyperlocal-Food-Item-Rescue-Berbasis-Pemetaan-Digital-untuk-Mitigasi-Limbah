import { seedActivities, seedAppeals, seedProducts, seedReports, seedUsers } from "./data";

export const ADMIN_STATE_KEY = "reown:admin-state:v1";

const seedState = () => ({
  products: seedProducts,
  users: seedUsers,
  reports: seedReports,
  appeals: seedAppeals,
  activities: seedActivities,
});

export function readAdminState() {
  try {
    const raw = localStorage.getItem(ADMIN_STATE_KEY);
    if (raw) return { ...seedState(), ...JSON.parse(raw) };
  } catch {}
  return seedState();
}

export function writeAdminState(state) {
  try {
    const str = JSON.stringify(state);
    if (localStorage.getItem(ADMIN_STATE_KEY) === str) return;
    localStorage.setItem(ADMIN_STATE_KEY, str);
  } catch {}
}

/** Daftarkan akun asli (register/login) ke daftar pengguna admin, dicocokkan lewat email. */
export function syncAdminUser({ nama, email, telepon }) {
  const s = readAdminState();
  const mail = email.toLowerCase();
  if (s.users.some((u) => u.email?.toLowerCase() === mail)) return;
  const base = (nama || mail.split("@")[0]).trim().toLowerCase().replace(/\s+/g, ".");
  let username = base;
  let i = 2;
  while (s.users.some((u) => u.username === username)) username = `${base}${i++}`;
  const id = "u" + Date.now().toString(36);
  const at = new Date().toISOString();
  writeAdminState({
    ...s,
    users: [
      ...s.users,
      { id, username, email: mail, phone: telepon || "-", joinedAt: at, status: "aktif", warnings: 0 },
    ],
    activities: [
      {
        id: "xj" + id,
        at,
        actor: username,
        actorEmail: mail,
        actorKind: "pengguna",
        category: "pengguna",
        text: "Akun baru terdaftar",
        status: "Selesai",
        href: "/admin/pengguna",
        refs: { userId: id },
      },
      ...s.activities,
    ],
  });
}

/** Cek akun suspend/banned. Suspend yang sudah lewat tanggalnya otomatis diaktifkan lagi. */
export function checkRestriction(email) {
  const s = readAdminState();
  const u = s.users.find((x) => x.email?.toLowerCase() === email.toLowerCase());
  if (!u || (u.status !== "suspend" && u.status !== "banned")) return null;

  if (u.status === "suspend" && u.sanction?.until && new Date(u.sanction.until).getTime() <= Date.now()) {
    writeAdminState({
      ...s,
      users: s.users.map((x) => (x.id === u.id ? { ...x, status: "aktif", sanction: undefined } : x)),
      products: s.products.map((p) =>
        p.sellerId === u.id && p.removal?.source === "akun" ? { ...p, status: "aktif", removal: undefined } : p,
      ),
    });
    return null;
  }

  return {
    status: u.status,
    userId: u.id,
    reason: u.sanction?.reason ?? "",
    until: u.sanction?.until ?? null,
    appealPending: s.appeals.some((a) => a.userId === u.id && a.status === "menunggu"),
  };
}

/** Banding dari halaman login. Bentuknya sama dengan seedAppeals, jadi langsung muncul di tab Banding admin. */
export function submitAppeal({ userId, message }) {
  const s = readAdminState();
  const u = s.users.find((x) => x.id === userId);
  if (!u) return { ok: false, error: "Akun tidak ditemukan." };
  if (s.appeals.some((a) => a.userId === userId && a.status === "menunggu")) {
    return { ok: false, error: "Bandingmu sebelumnya masih ditinjau admin." };
  }
  const id = "a" + Date.now().toString(36);
  const at = new Date().toISOString();
  writeAdminState({
    ...s,
    appeals: [...s.appeals, { id, createdAt: at, userId, message, evidence: [], status: "menunggu" }],
    activities: [
      {
        id: "x" + id,
        at,
        actor: u.username,
        actorEmail: u.email,
        actorKind: "pengguna",
        text: `Pengguna mengajukan banding atas ${u.status === "banned" ? "ban" : "suspend"} akun`,
        status: "Belum ditindak",
        href: "/admin/laporan",
        refs: { appealId: id, userId },
      },
      ...s.activities,
    ],
  });
  return { ok: true };
}

/* ---------- perubahan produk oleh penjual (untuk notifikasi admin) ---------- */
const FIELD_LABEL = {
  name: "nama",
  price: "harga",
  image: "foto",
  description: "deskripsi",
  category: "kategori",
  location: "lokasi",
};
// Stok sengaja tidak dicatat: berkurang tiap ada pesanan dan akan membanjiri notifikasi
export const WATCHED_FIELDS = Object.keys(FIELD_LABEL);
const MERGE_MS = 5 * 60 * 1000; // edit beruntun pada produk yang sama digabung

function productText(kind, name, fields, priceFrom, priceTo) {
  if (kind === "baru") return `Penjual menambahkan produk baru “${name}”`;
  if (kind === "hapus") return `Penjual menghapus produk “${name}”`;
  const list = fields.map((f) => FIELD_LABEL[f]).join(", ");
  const price = fields.includes("price") ? ` (harga: ${priceFrom} → ${priceTo})` : "";
  return `Penjual mengubah ${list} produk “${name}”${price}`;
}

/** kind: "baru" | "ubah" | "hapus". Dicatat sebagai aktivitas pengguna di data admin. */
export function logProductEvent({ kind, productId, name, fields = [], priceFrom, priceTo }) {
  let session = null;
  try {
    session = JSON.parse(localStorage.getItem("reown:session:v1"));
  } catch {}
  if (!session?.email) return;

  syncAdminUser({ nama: session.nama, email: session.email, telepon: session.telepon });
  const s = readAdminState();
  const u = s.users.find((x) => x.email?.toLowerCase() === session.email.toLowerCase());
  if (!u) return;

  const now = Date.now();
  const key = String(productId);
  let acts = s.activities;
  let f = fields;
  let pf = priceFrom;
  let pt = priceTo;

  if (kind === "ubah") {
    const i = acts.findIndex(
      (a) =>
        a.category === "produk" &&
        a.refs?.productKey === key &&
        a.refs?.kind === "ubah" &&
        a.actorEmail === u.email &&
        now - new Date(a.at).getTime() < MERGE_MS,
    );
    if (i >= 0) {
      const old = acts[i].refs;
      f = Array.from(new Set([...(old.fields || []), ...fields]));
      pf = old.priceFrom ?? priceFrom;
      pt = fields.includes("price") ? priceTo : old.priceTo;
      acts = acts.filter((_, k) => k !== i);
    }
  }

  const entry = {
    id: "xp" + now.toString(36) + Math.random().toString(36).slice(2, 5),
    at: new Date(now).toISOString(),
    actor: u.username,
    actorEmail: u.email,
    actorKind: "pengguna",
    category: "produk",
    text: productText(kind, name, f, pf, pt),
    status: "Selesai",
    href: "/admin/produk",
    refs: { userId: u.id, productKey: key, kind, fields: f, priceFrom: pf, priceTo: pt },
  };
  writeAdminState({ ...s, activities: [entry, ...acts] });
}

/* ---------- sambungan produk penjual <-> admin (DUMMY, localStorage) ---------- */
export const SELLER_PRODUCTS_KEY = "reown:seller-products:v1";
export const SELLER_APPEALS_KEY = "reown:product-appeals:v1";
const NOTIF_KEY = "reown:notifications:v5";

const readJson = (k, fb) => {
  try {
    const v = JSON.parse(localStorage.getItem(k));
    return v ?? fb;
  } catch {
    return fb;
  }
};
const digits = (v) => String(v ?? "").replace(/[^0-9]/g, "");

/** Salin produk penjual dan banding produk ke data admin. Status moderasi admin tidak ditimpa. */
export function syncSellerProducts() {
  const sellerList = readJson(SELLER_PRODUCTS_KEY, []);
  const sellerAppeals = readJson(SELLER_APPEALS_KEY, []);
  const session = readJson("reown:session:v1", null);
  const s = readAdminState();

  const oldBySeller = new Map(s.products.filter((p) => p.source === "seller").map((p) => [p.sellerKey, p]));
  const synced = [];

  for (const p of Array.isArray(sellerList) ? sellerList : []) {
    const email = String(p.storeId && String(p.storeId).includes("@") ? p.storeId : session?.email || "").toLowerCase();
    const owner = s.users.find((u) => u.email?.toLowerCase() === email);
    if (!owner) continue;

    const key = String(p.id);
    const old = oldBySeller.get(key);
    const sellerSaysDown = String(p.status || "").toLowerCase() === "takedown";
    const goDown = sellerSaysDown && (!old || old.status === "aktif");
    const idNum = Number(p.id);

    synced.push({
      id: "sp-" + key,
      sellerKey: key,
      source: "seller",
      name: p.name,
      category: p.category || "Barang",
      emoji: p.category === "Makanan" ? "🍽️" : "📦",
      sellerId: owner.id,
      price: parseInt(digits(p.price), 10) || 0,
      address: p.location || "-",
      description: p.description || "",
      uploadedAt: old?.uploadedAt || p.createdAt || (idNum > 1e12 ? new Date(idNum).toISOString() : new Date().toISOString()),
      expiresAt: p.expiryAt || p.deadline || undefined,
      image: String(p.image || "").startsWith("data:") ? undefined : p.image,
      status: goDown ? "diturunkan" : old?.status ?? "aktif",
      removal: goDown
        ? { reason: p.takedownReason || "Melanggar ketentuan lain", by: "Admin", at: new Date().toISOString(), source: "langsung" }
        : old?.removal,
    });
  }

  // banding produk dari penjual -> tab Banding admin
  const appeals = [...s.appeals];
  const activities = [...s.activities];
  for (const ap of Array.isArray(sellerAppeals) ? sellerAppeals : []) {
    if (appeals.some((a) => a.id === ap.id)) continue;
    const prod = synced.find((x) => x.id === "sp-" + ap.productId);
    if (!prod) continue;
    appeals.push({
      id: ap.id,
      createdAt: ap.createdAt,
      userId: prod.sellerId,
      productId: prod.id,
      message: ap.message,
      evidence: ap.evidence ?? [],
      status: ap.status === "menunggu" ? "menunggu" : ap.status,
      adminNote: ap.adminNote || undefined,
    });
    const owner = s.users.find((u) => u.id === prod.sellerId);
    activities.unshift({
      id: "x" + ap.id,
      at: ap.createdAt,
      actor: owner?.username ?? "penjual",
      actorEmail: owner?.email ?? "",
      actorKind: "pengguna",
      category: "laporan",
      text: `Pengguna mengajukan banding atas produk “${prod.name}”`,
      status: "Belum ditindak",
      href: "/admin/laporan",
      refs: { appealId: ap.id, productId: prod.id, userId: prod.sellerId },
    });
  }

  writeAdminState({
    ...s,
    products: [...s.products.filter((p) => p.source !== "seller"), ...synced],
    appeals,
    activities,
  });
}

/** Admin menurunkan (down=true) atau memulihkan produk penjual. */
export function pushSellerStatus(product, down, reason) {
  if (product?.source !== "seller") return;
  const list = readJson(SELLER_PRODUCTS_KEY, []);
  if (!Array.isArray(list)) return;
  const next = list.map((p) => {
    if (String(p.id) !== product.sellerKey) return p;
    if (down) {
      return { ...p, prevStatus: p.status === "takedown" ? p.prevStatus : p.status, status: "takedown", takedownReason: reason };
    }
    const { takedownReason, prevStatus, ...rest } = p;
    return { ...rest, status: prevStatus || "Aktif" };
  });
  try {
    localStorage.setItem(SELLER_PRODUCTS_KEY, JSON.stringify(next));
  } catch {}
  window.dispatchEvent(new Event("reown:products-updated"));
}

/** Hasil keputusan admin dikembalikan ke kartu produk penjual. */
export function pushAppealResult(id, status, note) {
  const list = readJson(SELLER_APPEALS_KEY, []);
  if (!Array.isArray(list) || !list.some((a) => a.id === id)) return false;
  try {
    localStorage.setItem(
      SELLER_APPEALS_KEY,
      JSON.stringify(list.map((a) => (a.id === id ? { ...a, status, adminNote: note || "" } : a))),
    );
  } catch {}
  window.dispatchEvent(new Event("reown:product-appeals"));
  return true;
}

const NOTIF_STYLE = {
  warning: { iconName: "ShieldAlert", bgColor: "#FEE2E2", color: "#DC2626" },
  success: { iconName: "CheckCircle", bgColor: "#DCFCE7", color: "#16A34A" },
  info: { iconName: "Store", bgColor: "#FFF3ED", color: "#D95A36" },
};

/** Notifikasi untuk satu akun (dicocokkan lewat email). role: "penjual" | "pembeli" | "semua". */
export function notifyUser({ email, role = "semua", title, message, type = "info", link = "/" }) {
  const list = readJson(NOTIF_KEY, []);
  const now = new Date();
  const time =
    now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).replace(/:/g, ".") + " WIB";
  const n = {
    id: Date.now() + Math.random(),
    role,
    ownerEmail: String(email || "").toLowerCase() || undefined,
    title,
    message,
    time,
    date: "Hari Ini",
    createdAt: now.toISOString(),
    unread: true,
    link,
    ...(NOTIF_STYLE[type] || NOTIF_STYLE.info),
  };
  try {
    localStorage.setItem(NOTIF_KEY, JSON.stringify([n, ...(Array.isArray(list) ? list : [])]));
  } catch {}
}

export function notifySeller({ link = "/penjual/kelola-produk?status=admin_takedown", ...rest }) {
  notifyUser({ role: "penjual", link, ...rest });
}

/* ---------- laporan pengguna -> tab Laporan admin (DUMMY, localStorage) ---------- */
// TODO backend: ganti dengan POST /api/reports. Dipanggil dari produk, transaksi, dan chat.
export function submitReport({ reportedEmail, storeName, productId, orderId, category, detail, evidenceUrl }) {
  const session = readJson("reown:session:v1", null);
  const me = String(session?.email || "").toLowerCase();
  if (!me) return { ok: false, error: "Masuk dulu untuk mengirim laporan." };
  syncAdminUser({ nama: session.nama, email: me, telepon: session.telepon });

  // Cari akun terlapor: email dari produk/pesanan, atau cocokkan nama toko dengan akun
  let target = String(reportedEmail || "").toLowerCase();
  if (!target.includes("@")) {
    const acc = readJson("reown:users:v1", []).find(
      (u) => u.storeName && storeName && u.storeName.toLowerCase() === String(storeName).toLowerCase(),
    );
    target = acc?.email?.toLowerCase() || "";
  }
  if (!target) {
    const slug = String(storeName || "toko").toLowerCase().replace(/[^a-z0-9]+/g, ".").replace(/^\.|\.$/g, "");
    target = `${slug || "toko"}@placeholder.reown`; // toko dummy tanpa akun
  }
  if (target === me) return { ok: false, error: "Kamu tidak bisa melaporkan dirimu sendiri." };
  syncAdminUser({ nama: storeName, email: target, telepon: "" });

  const s = readAdminState();
  const reporter = s.users.find((u) => u.email?.toLowerCase() === me);
  const reported = s.users.find((u) => u.email?.toLowerCase() === target);
  if (!reporter || !reported) return { ok: false, error: "Akun tidak ditemukan." };

  const prod = productId != null ? s.products.find((p) => p.id === "sp-" + productId && p.sellerId === reported.id) : undefined;

  const dup = s.reports.some(
    (r) => r.reporterId === reporter.id && r.reportedUserId === reported.id && r.productId === prod?.id && r.category === category && r.status !== "selesai",
  );
  if (dup) return { ok: false, error: "Laporanmu yang sama masih ditinjau admin." };

  const id = "r" + Date.now().toString(36);
  const at = new Date().toISOString();
  const report = {
    id,
    createdAt: at,
    reporterId: reporter.id,
    reportedUserId: reported.id,
    productId: prod?.id,
    category,
    detail: (orderId ? `[Pesanan ${orderId}] ` : "") + (detail || "-"),
    evidenceUrl: evidenceUrl || undefined,
    status: "baru",
  };
  const text = prod
    ? `Pengguna melaporkan produk “${prod.name}”`
    : orderId
      ? "Pengguna melaporkan masalah transaksi"
      : "Pengguna melaporkan akun lain";
  writeAdminState({
    ...s,
    reports: [report, ...s.reports],
    activities: [
      {
        id: "x" + id, at, actor: reporter.username, actorEmail: reporter.email, actorKind: "pengguna",
        category: "laporan", text, status: "Belum ditindak", href: "/admin/laporan",
        refs: { reportId: id, productId: prod?.id, userId: reported.id },
      },
      ...s.activities,
    ],
  });
  return { ok: true, id };
}