import { db } from "@/lib/db";
import { getAdmin } from "@/lib/adminSession";

export async function GET() {
  if (!(await getAdmin())) {
    return Response.json({ error: "Belum masuk." }, { status: 401 });
  }

  try {
    const q = async (sql) => (await db.query(sql))[0];

    const [reports, chatReports, appeals, products, users] = await Promise.all([
      q(
        "SELECT CONCAT('rep-', r.id) AS id, 'laporan' AS cat, " +
          "CONCAT('Laporan baru: ', r.reason) AS text, " +
          "COALESCE(u.nama, 'Pengguna') AS actor, " +
          "r.created_at AS at, '/admin/laporan' AS href, " +
          "(r.status = 'selesai') AS seen " +
          "FROM reports r LEFT JOIN users u ON u.id = r.reporter_id " +
          "ORDER BY r.created_at DESC LIMIT 30"
      ),
      q(
        "SELECT CONCAT('crep-', c.id) AS id, 'laporan' AS cat, " +
          "CONCAT('Laporan chat baru: ', c.reason) AS text, " +
          "COALESCE(u.nama, 'Pengguna') AS actor, " +
          "c.created_at AS at, '/admin/laporan' AS href, " +
          "(c.status = 'selesai') AS seen " +
          "FROM chat_reports c LEFT JOIN users u ON u.id = c.reporter_id " +
          "ORDER BY c.created_at DESC LIMIT 30"
      ),
      q(
        "SELECT CONCAT('app-', a.id) AS id, 'laporan' AS cat, " +
          "CONCAT('Pengajuan banding ', a.type, ' baru') AS text, " +
          "COALESCE(u.nama, 'Pengguna') AS actor, " +
          "a.created_at AS at, '/admin/laporan' AS href, " +
          "(a.status <> 'menunggu') AS seen " +
          "FROM appeals a LEFT JOIN users u ON u.id = a.user_id " +
          "ORDER BY a.created_at DESC LIMIT 30"
      ),
      q(
        "SELECT CONCAT('prod-', p.id) AS id, 'produk' AS cat, " +
          "CONCAT('Produk baru ditambahkan: “', p.name, '”') AS text, " +
          "COALESCE(u.nama, 'Penjual') AS actor, " +
          "p.created_at AS at, '/admin/produk' AS href, 0 AS seen " +
          "FROM products p LEFT JOIN users u ON u.id = p.seller_id " +
          "WHERE p.seller_id IS NOT NULL " +
          "ORDER BY p.created_at DESC LIMIT 20"
      ),
      q(
        "SELECT CONCAT('usr-', u.id) AS id, 'pengguna' AS cat, " +
          "'Akun pengguna baru mendaftar' AS text, " +
          "u.nama AS actor, u.created_at AS at, '/admin/pengguna' AS href, 0 AS seen " +
          "FROM users u WHERE u.role <> 'admin' " +
          "ORDER BY u.created_at DESC LIMIT 20"
      ),
    ]);

    const notifications = [...reports, ...chatReports, ...appeals, ...products, ...users]
      .map((n) => ({ ...n, seen: Boolean(n.seen) }))
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

    return Response.json({ notifications });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Gagal memuat notifikasi." }, { status: 500 });
  }
}