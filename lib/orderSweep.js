import { db } from "@/lib/db";
import { notify } from "@/lib/notify";

const OPEN = "('Menunggu Konfirmasi','Dalam Proses')";

export async function sweepOrders() {
  await db.execute(
    "UPDATE orders SET status = 'Selesai', completed_at = NOW() " +
      "WHERE status = 'Dalam Proses' AND handed_over_at IS NOT NULL " +
      "AND handed_over_at <= NOW() - INTERVAL 24 HOUR"
  );

  const [expired] = await db.execute(
    "SELECT o.id, o.code, o.product_name, o.buyer_id, o.seller_id, u.nama AS buyer_name " +
      "FROM orders o JOIN products p ON p.id = o.product_id LEFT JOIN users u ON u.id = o.buyer_id " +
      "WHERE o.status IN " + OPEN + " AND o.handed_over_at IS NULL " +
      "AND p.category = 'Makanan' AND p.expiry_at IS NOT NULL AND p.expiry_at <= NOW()"
  );

  for (const o of expired) {
    const [r] = await db.execute(
      "UPDATE orders SET status = 'Dibatalkan', cancelled_by = 'sistem', cancelled_at = NOW(), " +
        "cancel_reason = 'Produk telah melewati batas kadaluarsa.' WHERE id = ? AND status IN " + OPEN,
      [o.id]
    );
    if (!r.affectedRows) continue; // sudah diproses permintaan lain

    await notify(db, {
      userId: o.buyer_id, role: "pembeli", type: "expired", orderCode: o.code,
      title: "Pesanan Dibatalkan Otomatis",
      message: `Pesanan ${o.product_name} otomatis dibatalkan karena produk sudah melewati batas kadaluarsa.`,
      link: `/pembeli/pesanan?tab=batal&orderId=${o.code}`,
    });
    await notify(db, {
      userId: o.seller_id, role: "penjual", type: "expired", orderCode: o.code,
      title: "Pesanan Dibatalkan Otomatis",
      message: `Pesanan ${o.product_name} dari ${o.buyer_name || "Pembeli"} dibatalkan otomatis karena produk sudah kadaluarsa.`,
      link: `/penjual/pesanan?tab=Dibatalkan&orderId=${o.code}`,
    });
  }
}