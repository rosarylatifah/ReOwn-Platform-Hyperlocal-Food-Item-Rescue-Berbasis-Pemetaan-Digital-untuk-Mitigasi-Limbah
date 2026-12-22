import { db } from "@/lib/db";

export async function sweepOrders() {
  await db.execute(
    "UPDATE orders SET status = 'Selesai', completed_at = NOW() " +
      "WHERE status = 'Dalam Proses' AND handed_over_at IS NOT NULL " +
      "AND handed_over_at <= NOW() - INTERVAL 24 HOUR"
  );
  await db.execute(
    "UPDATE orders o JOIN products p ON p.id = o.product_id " +
      "SET o.status = 'Dibatalkan', o.cancelled_by = 'sistem', o.cancelled_at = NOW(), " +
      "o.cancel_reason = 'Produk telah melewati batas kadaluarsa.' " +
      "WHERE o.status IN ('Menunggu Konfirmasi','Dalam Proses') AND o.handed_over_at IS NULL " +
      "AND p.category = 'Makanan' AND p.expiry_at IS NOT NULL AND p.expiry_at <= NOW()"
  );
}