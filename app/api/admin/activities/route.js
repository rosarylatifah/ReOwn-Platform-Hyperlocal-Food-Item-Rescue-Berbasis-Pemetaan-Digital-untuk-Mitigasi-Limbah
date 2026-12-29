import { db } from "@/lib/db";
import { getAdmin } from "@/lib/adminSession";

const STATUS_MAP = {
  baru: "Baru",
  menunggu: "Baru",
  diproses: "Diproses",
  selesai: "Selesai",
  diterima: "Selesai",
  ditolak: "Selesai",
};

const fmtStatus = (s) => STATUS_MAP[String(s || "").toLowerCase()] || "Selesai";

export async function GET() {
  const admin = await getAdmin();
  if (!admin) {
    return Response.json({ error: "Belum masuk." }, { status: 401 });
  }

  try {
    const adminName = admin.nama || "Admin";
    const q = async (sql) => (await db.query(sql))[0];

    const [reports, chatReports, appeals, products, users] = await Promise.all([
      q(
        "SELECT r.id, r.reporter_id, r.reported_id, r.product_id, r.reason, r.status, r.outcome, " +
          "r.sanction, r.admin_note, r.created_at, r.handled_at, " +
          "COALESCE(u.nama, 'Pengguna') AS actor, COALESCE(u.email, '-') AS actor_email " +
          "FROM reports r LEFT JOIN users u ON u.id = r.reporter_id " +
          "ORDER BY r.created_at DESC LIMIT 50"
      ),
      q(
        "SELECT c.id, c.reporter_id, c.reported_id, c.reason, c.status, c.outcome, " +
          "c.sanction, c.admin_note, c.created_at, c.handled_at, " +
          "COALESCE(u.nama, 'Pengguna') AS actor, COALESCE(u.email, '-') AS actor_email " +
          "FROM chat_reports c LEFT JOIN users u ON u.id = c.reporter_id " +
          "ORDER BY c.created_at DESC LIMIT 50"
      ),
      q(
        "SELECT a.id, a.user_id, a.product_id, a.type, a.status, a.admin_note, " +
          "a.created_at, a.handled_at, " +
          "COALESCE(u.nama, 'Pengguna') AS actor, COALESCE(u.email, '-') AS actor_email " +
          "FROM appeals a LEFT JOIN users u ON u.id = a.user_id " +
          "ORDER BY a.created_at DESC LIMIT 50"
      ),
      q(
        "SELECT p.id, p.name, p.seller_id, p.status, p.takedown_reason, p.created_at, p.takedown_at, " +
          "COALESCE(u.nama, 'Penjual') AS actor, COALESCE(u.email, '-') AS actor_email " +
          "FROM products p LEFT JOIN users u ON u.id = p.seller_id " +
          "WHERE p.seller_id IS NOT NULL " +
          "ORDER BY p.created_at DESC LIMIT 50"
      ),
      q(
        "SELECT id, nama, email, status, sanction_reason, created_at " +
          "FROM users WHERE role <> 'admin' " +
          "ORDER BY created_at DESC LIMIT 50"
      ),
    ]);

    const activities = [];

    for (const r of reports) {
      activities.push({
        id: `rep-${r.id}`,
        at: r.created_at,
        actor: r.actor,
        actorEmail: r.actor_email,
        actorKind: "pengguna",
        text: `Mengirim laporan: ${r.reason}`,
        status: fmtStatus(r.status),
        href: "/admin/laporan",
        refs: { userId: r.reporter_id, productId: r.product_id, reportId: `r${r.id}` },
      });
      if (r.handled_at) {
        const resLabel = r.outcome === "diterima" ? "menerima" : "menolak";
        activities.push({
          id: `rep-done-${r.id}`,
          at: r.handled_at,
          actor: adminName,
          actorEmail: "admin@reown.org",
          actorKind: "admin",
          text: `Admin ${resLabel} laporan (${r.reason})`,
          status: "Selesai",
          href: "/admin/laporan",
          refs: { userId: r.reported_id, productId: r.product_id, reportId: `r${r.id}` },
          note: r.admin_note || undefined,
        });
      }
    }

    for (const c of chatReports) {
      activities.push({
        id: `crep-${c.id}`,
        at: c.created_at,
        actor: c.actor,
        actorEmail: c.actor_email,
        actorKind: "pengguna",
        text: `Melaporkan percakapan chat: ${c.reason}`,
        status: fmtStatus(c.status),
        href: "/admin/laporan",
        refs: { userId: c.reporter_id, reportId: `c${c.id}` },
      });
      if (c.handled_at) {
        const resLabel = c.outcome === "diterima" ? "menerima" : "menolak";
        activities.push({
          id: `crep-done-${c.id}`,
          at: c.handled_at,
          actor: adminName,
          actorEmail: "admin@reown.org",
          actorKind: "admin",
          text: `Admin ${resLabel} laporan chat (${c.reason})`,
          status: "Selesai",
          href: "/admin/laporan",
          refs: { userId: c.reported_id, reportId: `c${c.id}` },
          note: c.admin_note || undefined,
        });
      }
    }

    for (const a of appeals) {
      activities.push({
        id: `app-${a.id}`,
        at: a.created_at,
        actor: a.actor,
        actorEmail: a.actor_email,
        actorKind: "pengguna",
        text: `Mengajukan banding ${a.type}`,
        status: fmtStatus(a.status),
        href: "/admin/laporan",
        refs: { userId: a.user_id, productId: a.product_id, appealId: `a${a.id}` },
      });
      if (a.handled_at) {
        const resLabel = a.status === "diterima" ? "menerima" : "menolak";
        activities.push({
          id: `app-done-${a.id}`,
          at: a.handled_at,
          actor: adminName,
          actorEmail: "admin@reown.org",
          actorKind: "admin",
          text: `Admin ${resLabel} banding ${a.type} @${a.actor}`,
          status: "Selesai",
          href: "/admin/laporan",
          refs: { userId: a.user_id, productId: a.product_id, appealId: `a${a.id}` },
          note: a.admin_note || undefined,
        });
      }
    }

    for (const p of products) {
      activities.push({
        id: `prod-${p.id}`,
        at: p.created_at,
        actor: p.actor,
        actorEmail: p.actor_email,
        actorKind: "pengguna",
        text: `Mengunggah produk “${p.name}”`,
        status: "Selesai",
        href: "/admin/produk",
        refs: { userId: p.seller_id, productId: p.id },
      });
      if (p.status === "Takedown" && p.takedown_at) {
        activities.push({
          id: `td-${p.id}`,
          at: p.takedown_at,
          actor: adminName,
          actorEmail: "admin@reown.org",
          actorKind: "admin",
          text: `Admin menurunkan produk “${p.name}”`,
          status: "Selesai",
          href: "/admin/dihapus",
          refs: { userId: p.seller_id, productId: p.id },
          note: p.takedown_reason || undefined,
        });
      }
    }

    for (const u of users) {
      activities.push({
        id: `usr-${u.id}`,
        at: u.created_at,
        actor: u.nama,
        actorEmail: u.email,
        actorKind: "pengguna",
        text: `Akun baru mendaftar (@${u.nama})`,
        status: "Selesai",
        href: "/admin/pengguna",
        refs: { userId: u.id },
      });
    }

    activities.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

    return Response.json({ activities });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Gagal memuat riwayat aktivitas." }, { status: 500 });
  }
}