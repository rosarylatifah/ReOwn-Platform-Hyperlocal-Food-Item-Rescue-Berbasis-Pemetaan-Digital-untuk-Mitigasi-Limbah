import { db } from "@/lib/db";
import { getAdmin } from "@/lib/adminSession";
import { notify } from "@/lib/notify";

const fail = (error, status = 400) => Response.json({ error }, { status });
const SANCTIONS = { turunkan_produk: "Produk diturunkan", peringatan: "Peringatan", suspend: "Suspend 7 hari", ban: "Blokir permanen" };
const TABLES = { r: "reports", c: "chat_reports", a: "appeals" };
const COMMON = "reporter_id AS reporterId, reported_id AS reportedUserId, reason AS category, status, outcome, sanction, admin_note AS adminNote, handled_at AS handledAt, created_at AS createdAt";

export async function GET() {
  if (!(await getAdmin())) return fail("Belum masuk.", 401);
  const q = async (sql) => (await db.query(sql))[0];
  const [users, products, reports, chats, appeals] = await Promise.all([
    q("SELECT id, nama AS username, email, telepon AS phone, created_at AS joinedAt, status, warnings, sanction_reason AS reason, sanction_until AS untilAt FROM users WHERE role <> 'admin'"),
    q("SELECT id, name, category, seller_id AS sellerId, price, location AS address, description, image, created_at AS uploadedAt, expiry_at AS expiresAt, status, takedown_reason AS reason, takedown_source AS source, takedown_at AS takenAt FROM products"),
    q(`SELECT CONCAT('r', id) AS id, product_id AS productId, detail, evidence AS evidenceUrl, ${COMMON} FROM reports`),
    q(`SELECT CONCAT('c', id) AS id, CONCAT_WS(' | ', detail, CONCAT('Pesan: ', message_snapshot)) AS detail, ${COMMON} FROM chat_reports`),
    q("SELECT CONCAT('a', id) AS id, user_id AS userId, product_id AS productId, message, evidence, status, admin_note AS adminNote, handled_at AS handledAt, created_at AS createdAt FROM appeals"),
  ]);
  return Response.json({
    users: users.map(({ reason, untilAt, ...u }) => ({ ...u, sanction: u.status === "aktif" ? undefined : { reason, until: untilAt } })),
    products: products.map(({ reason, source, takenAt, status, ...p }) => ({
      ...p,
      emoji: p.category === "Makanan" ? "🍱" : "📦",
      status: status === "Takedown" ? "diturunkan" : "aktif",
      removal: status === "Takedown" ? { reason, source, by: "Admin", at: takenAt || p.uploadedAt } : undefined,
    })),
    reports: [...reports, ...chats],
    appeals: appeals.map((a) => ({ ...a, evidence: typeof a.evidence === "string" ? JSON.parse(a.evidence) : a.evidence || [] })),
  });
}

const takeDown = (c, column, value, source, reason) =>
  c.execute(
    `UPDATE products SET status = 'Takedown', takedown_source = ?, takedown_reason = ?, takedown_at = NOW() WHERE ${column} = ? AND status = 'Aktif'`,
    [source, reason.slice(0, 255), value]
  );

async function reportedRole(c, table, row) {
  const sql = table === "chat_reports" ? ["SELECT seller_id FROM chats WHERE id = ?", row.chat_id]
    : row.order_id ? ["SELECT seller_id FROM orders WHERE id = ?", row.order_id] : null;
  if (!sql) return "penjual"; // laporan produk/toko
  const [[x]] = await c.execute(sql[0], [sql[1]]);
  return x?.seller_id === row.reported_id ? "penjual" : "pembeli";
}

async function decideReport(c, table, row, accept, sanction, note) {
  const uid = row.reported_id;
  const role = await reportedRole(c, table, row);
  const seller = role === "penjual";
  if (accept) {
    if (!SANCTIONS[sanction] || !uid) return "Sanksi tidak valid.";
    const reason = (note || row.reason).slice(0, 255);
    const p = seller ? "seller_" : "";
    const reasonCol = seller ? "seller_reason" : "sanction_reason";
    const untilCol = seller ? "seller_until" : "sanction_until";
    if (sanction === "turunkan_produk") {
      if (!row.product_id) return "Laporan ini tidak terkait produk.";
      await takeDown(c, "id", row.product_id, "laporan", reason);
    } else if (sanction === "peringatan") {
      await c.execute(`UPDATE users SET ${p}warnings = ${p}warnings + 1, ${reasonCol} = ?, ${p}status = IF(${p}status IN ('suspend','banned'), ${p}status, 'peringatan') WHERE id = ?`, [reason, uid]);
    } else {
      const ban = sanction === "ban";
      await c.execute(
        `UPDATE users SET ${p}status = ?, ${reasonCol} = ?, ${untilCol} = ${ban ? "NULL" : "DATE_ADD(NOW(), INTERVAL 7 DAY)"} WHERE id = ? AND ${p}status <> 'banned'`,
        [ban ? "banned" : "suspend", reason, uid]
      );
      await takeDown(c, "seller_id", uid, ban ? "ban" : "akun", ban ? "Akun diban" : "Akun disuspend");
    }
  }
  await c.execute(
    `UPDATE ${table} SET status = 'selesai', outcome = ?, sanction = ?, admin_note = ?, handled_at = NOW() WHERE id = ?`,
    [accept ? "diterima" : "ditolak", accept ? sanction : null, note, row.id]
  );
  // pelapor: tanpa detail sanksi
  await notify(c, { userId: row.reporter_id, role: seller ? "pembeli" : "penjual",
    title: accept ? "Laporanmu diterima" : "Laporanmu ditolak",
    message: accept ? "Admin sudah meninjau laporanmu dan mengambil tindakan." : note || "Admin tidak menemukan pelanggaran." });
  // terlapor: tindakan + penjelasan
  if (accept) await notify(c, { userId: uid, role: seller ? "penjual" : "semua", type: "warning",
    title: seller ? "Tindakan pada akun penjualmu" : "Tindakan pada akunmu",
    message: `Tindakan: ${SANCTIONS[sanction]}. Penjelasan: ${note || row.reason}`.slice(0, 500) });
}

async function decideAppeal(c, row, accept, note) {
  await c.execute("UPDATE appeals SET status = ?, admin_note = ?, handled_at = NOW() WHERE id = ?",
    [accept ? "diterima" : "ditolak", note, row.id]);
  const restore = "UPDATE products SET status = 'Aktif', takedown_source = NULL, takedown_reason = NULL, takedown_at = NULL WHERE status = 'Takedown' AND ";
  if (accept && row.type === "produk") await c.execute(restore + "id = ?", [row.product_id]);
  if (accept && row.type === "akun" ) {
    await c.execute("UPDATE users SET seller_status = 'aktif', seller_reason = NULL, seller_until = NULL WHERE id = ?", [row.user_id]);
    await c.execute("UPDATE users SET status = 'aktif', sanction_reason = NULL, sanction_until = NULL WHERE id = ?", [row.user_id]);
    await c.execute(restore + "seller_id = ? AND takedown_source IN ('akun','ban')", [row.user_id]);
  }
  await notify(c, { userId: row.user_id, role: "semua", title: accept ? "Banding diterima" : "Banding ditolak", message: note || "Admin sudah meninjau bandingmu." });
}

export async function PATCH(req) {
  if (!(await getAdmin())) return fail("Belum masuk.", 401);
  const b = await req.json().catch(() => null);
  const m = /^([rca])(\d+)$/.exec(b?.id || "");
  if (!m || !["review", "terima", "tolak"].includes(b.action)) return fail("Permintaan tidak valid.");
  const [, kind, id] = m;
  const table = TABLES[kind];
  if (b.action === "review") {
    if (kind !== "a") await db.execute(`UPDATE ${table} SET status = 'diproses' WHERE id = ? AND status = 'baru'`, [id]);
    return Response.json({ ok: true });
  }
  const note = String(b.note || "").trim().slice(0, 500) || null;
  const accept = b.action === "terima";
  const c = await db.getConnection();
  try {
    await c.beginTransaction();
    const [[row]] = await c.execute(`SELECT * FROM ${table} WHERE id = ? FOR UPDATE`, [id]);
    const open = row && (kind === "a" ? row.status === "menunggu" : row.status !== "selesai");
    const error = !open ? "Sudah diputuskan atau tidak ditemukan."
      : kind === "a" ? await decideAppeal(c, row, accept, note)
      : await decideReport(c, table, row, accept, b.sanction, note);
    if (error) { await c.rollback(); return fail(error); }
    await c.commit();
    return Response.json({ ok: true });
  } catch (e) {
    await c.rollback();
    console.error(e);
    return fail("Gagal menyimpan keputusan.", 500);
  } finally {
    c.release();
  }
}