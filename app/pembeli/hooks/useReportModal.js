import { useState } from 'react';
import { compressImage } from '@/lib/productHelper';   

export function useReportModal({ product, order, onClose }) {

  const [reportReason, setReportReason] = useState('');
  const [reportDetail, setReportDetail] = useState('');
  const [evidenceImage, setEvidenceImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);

  // Menentukan jenis laporan (Transaksi vs Produk)
  const isOrderReport = Boolean(order);
  const targetData = order || product;

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setEvidenceImage(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  const handleRemoveImage = () => {
    setEvidenceImage(null);
    setImagePreview(null);
  };

const handleSubmitReport = async (e) => {
  e.preventDefault();
  if (!reportReason) return alert('Silakan pilih alasan pelaporan terlebih dahulu!');
  try {
    let evidence = null;
    if (evidenceImage) {
      const blob = await (await fetch(await compressImage(evidenceImage, 800, 0.7))).blob();
      const form = new FormData();
      form.append('file', blob, 'bukti.jpg');
      const up = await fetch('/api/upload', { method: 'POST', body: form });
      const d = await up.json().catch(() => ({}));
      if (!up.ok) throw new Error(d.error || 'Gagal mengunggah foto.');
      evidence = d.url;
    }
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderCode: order?.id,
        productId: product?.id,
        productName: product?.name,
        reason: reportReason,
        detail: reportDetail,
        evidence,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Gagal mengirim laporan.');
    alert('Laporan berhasil dikirim ke Admin.');
    onClose();
  } catch (err) {
    alert(err.message);
  }
};

  return {
    isOrderReport,
    targetData,
    reportReason,
    setReportReason,
    reportDetail,
    setReportDetail,
    evidenceImage,
    imagePreview,
    handleImageChange,
    handleRemoveImage,
    handleSubmitReport
  };
}