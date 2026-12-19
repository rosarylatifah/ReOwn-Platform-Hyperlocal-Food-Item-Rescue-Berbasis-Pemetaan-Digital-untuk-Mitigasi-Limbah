import { useState } from 'react';
import { useReport } from '@/app/pembeli/context/report';
import { compressImage } from '@/lib/productHelper';
import { submitReport } from '@/lib/admin/persist';

export function useReportModal({ product, order, onClose }) {
  const { addReport } = useReport();
  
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
    if (!reportReason) {
      alert('Silakan pilih alasan pelaporan terlebih dahulu!');
      return;
    }

        let evidenceUrl;
    if (evidenceImage) {
      try {
        evidenceUrl = await compressImage(evidenceImage, 800, 0.7);
      } catch {}
    }
    const sent = submitReport({
      reportedEmail: targetData?.storeId || product?.storeId,
      storeName: targetData?.storeName || targetData?.store || targetData?.merchant,
      productId: isOrderReport ? order?.productId : product?.id,
      orderId: order?.id,
      category: reportReason,
      detail: reportDetail.trim(),
      evidenceUrl,
    });
    if (!sent.ok) {
      alert(sent.error);
      return;
    }

    const reportData = {
      type: isOrderReport ? 'TRANSAKSI' : 'PRODUK',
      orderId: order?.id || null,
      product: product || { name: order?.productName || order?.name },
      storeName: targetData?.storeName || targetData?.store || targetData?.merchant || "Toko Rescue Batam",
      reason: reportReason,
      detail: reportDetail,
      image: evidenceImage,
      createdAt: new Date().toISOString()
    };

    // Kirim laporan ke Context
    if (addReport) {
      addReport(reportData);
    }

    const targetTitle = isOrderReport 
      ? `Pesanan #${order.id}` 
      : `Produk "${product.name}"`;

    alert(`Laporan masalah untuk ${targetTitle} berhasil dikirim ke Admin & Penjual!`);
    onClose();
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