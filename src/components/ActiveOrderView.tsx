import React, { useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  CheckCircle2,
  Clock,
  Lock,
  Loader2,
  MapPin,
  Phone,
  ShoppingBag,
  Star,
  User,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Order } from '../types';
import { formatRupiah, formatTanggalWaktu } from '../utils/formatters';

interface ActiveOrderViewProps {
  order: Order;
  onStartNewOrder: () => void;
}

export const ActiveOrderView: React.FC<ActiveOrderViewProps> = ({ order, onStartNewOrder }) => {
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState<string>('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');

  const isReady = order.status === 'Siap';

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedRating = Math.min(5, Math.max(1, Math.round(rating)));
    if (!isReady || order.reviewSubmitted || normalizedRating < 1 || normalizedRating > 5) return;

    setReviewError('');
    setSubmittingReview(true);

    const productNamesRaw = order.items
      .map((item) => `${item.name} (${item.quantity}x)`)
      .join(', ')
      .trim();
    const productNames = (productNamesRaw || 'Produk Toko Online Kiel').slice(0, 300);
    const buyerName = (order.buyerName.trim() || 'Pembeli').slice(0, 100);
    const sanitizedComment = comment.trim().slice(0, 1000);

    try {
      try {
        await addDoc(collection(db, 'reviews'), {
          orderId: order.id,
          buyerName,
          productNames,
          rating: normalizedRating,
          comment: sanitizedComment,
          createdAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'reviews');
      }

      try {
        await updateDoc(doc(db, 'orders', order.id), {
          reviewSubmitted: true,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
      }

      setComment('');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Gagal mengirim ulasan. Silakan coba lagi.';
      setReviewError(
        msg.includes('Missing or insufficient permissions')
          ? 'Izin Firestore ditolak saat mengirim ulasan. Pastikan firestore.rules terbaru sudah dipublish di Firebase Console.'
          : 'Gagal mengirim ulasan. Silakan coba lagi.'
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 sm:space-y-6">
      {/* Status Banner */}
      {isReady ? (
        <div
          role="alert"
          className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950 sm:p-6"
        >
          <div className="flex items-start gap-3 sm:gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white sm:h-11 sm:w-11">
              <CheckCircle2 className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-emerald-950 sm:text-lg">
                Pesanan Siap! Tunggu sampai barangnya sampai.
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-emerald-900">
                Penjual telah mengonfirmasi pembayaran dan menyiapkan pesanan Anda. Transaksi ini
                sekarang terkunci dan tidak dapat dipesan ulang.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div
          role="status"
          className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 sm:p-6"
        >
          <div className="flex items-start gap-3 sm:gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white sm:h-11 sm:w-11">
              <Clock className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-amber-950 sm:text-lg">
                Menunggu Balasan - Sedang dicek penjual
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-amber-900">
                Pesanan dan bukti transfer DANA Anda sudah terkirim. Halaman ini akan diperbarui
                secara otomatis begitu penjual mengaktifkan status siap.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Detail Transaksi */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">ID Pesanan</p>
            <p className="break-all font-mono text-sm font-semibold text-slate-900">{order.id}</p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-slate-500">Waktu Pemesanan</p>
            <p className="text-xs font-medium text-slate-700 tabular-nums">
              {formatTanggalWaktu(order.createdAt)}
            </p>
          </div>
        </div>

        {/* Produk */}
        <div className="mt-5">
          <h3 className="text-xs font-semibold text-slate-500">Produk yang Dibeli</h3>
          <ul className="mt-2.5 divide-y divide-slate-100">
            {order.items.map((item, idx) => (
              <li
                key={`${item.productId}-${idx}`}
                className="flex items-start justify-between gap-3 py-2.5 text-sm"
              >
                <span className="min-w-0 break-words font-medium text-slate-800">
                  {item.name} <span className="text-slate-500 tabular-nums">× {item.quantity}</span>
                </span>
                <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                  {formatRupiah(item.price * item.quantity)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-200 pt-3">
            <span className="text-sm font-semibold text-slate-700">Total Pembayaran DANA</span>
            <span className="shrink-0 font-display text-lg font-bold text-slate-900 tabular-nums">
              {formatRupiah(order.totalPrice)}
            </span>
          </div>
        </div>

        {/* Info Pengiriman */}
        <div className="mt-6 grid gap-3 border-t border-slate-100 pt-5 text-sm text-slate-700 sm:grid-cols-2">
          <div className="flex items-start gap-2.5">
            <User className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-slate-500">Nama Pembeli</p>
              <p className="break-words font-medium text-slate-900">{order.buyerName}</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Phone className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-slate-500">Nomor Telepon</p>
              <p className="break-all font-medium text-slate-900 tabular-nums">
                {order.buyerPhone}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 sm:col-span-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-slate-500">Alamat Rumah</p>
              <p className="break-words font-medium text-slate-900">{order.buyerAddress}</p>
              {order.buyerNote && (
                <p className="mt-1 break-words text-xs text-slate-500">
                  Petunjuk: {order.buyerNote}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Tombol aksi transaksi dikunci / disabled */}
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
          <button
            type="button"
            disabled
            className="inline-flex min-h-[44px] flex-1 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-center text-xs font-semibold text-slate-400"
          >
            <Lock className="h-4 w-4 shrink-0" />
            <span>
              {isReady ? 'Transaksi Terkunci (Tidak Bisa Pesan Ulang)' : 'Menunggu Konfirmasi Penjual'}
            </span>
          </button>
        </div>
      </div>

      {/* Form Ulasan saat Status Siap */}
      {isReady && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
          {order.reviewSubmitted ? (
            <div className="text-center py-2">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h3 className="mt-3 font-display text-base font-bold text-slate-900">
                Terima kasih atas ulasan Anda!
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Rating dan ulasan Anda telah tersimpan dan langsung tampil di halaman Penjual.
              </p>
              <button
                type="button"
                onClick={onStartNewOrder}
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>Kembali ke Katalog Produk</span>
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmitReview(e)} className="space-y-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Beri Rating & Ulasan
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Bagikan pengalaman Anda berbelanja di Toko Online Kiel.
                </p>
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-900">
                  Rating Bintang <span className="text-red-600">*</span>{' '}
                  <span className="text-xs font-normal text-slate-500">(Wajib · 1–5 Bintang)</span>
                </span>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Beri ${star} bintang`}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 transition-colors hover:bg-amber-50"
                    >
                      <Star
                        className={`h-6 w-6 ${
                          star <= rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-1 text-sm font-semibold text-slate-700 tabular-nums sm:ml-2">
                    {rating} / 5 Bintang
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="review-comment"
                  className="block text-sm font-semibold text-slate-900"
                >
                  Pesan / Ulasan{' '}
                  <span className="font-normal text-slate-500">(Opsional)</span>
                </label>
                <textarea
                  id="review-comment"
                  rows={3}
                  maxLength={1000}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Tulis pesan atau ulasan Anda (opsional, boleh dikosongkan)..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
              </div>

              {reviewError && (
                <p className="text-xs font-medium text-red-600">{reviewError}</p>
              )}

              <button
                type="submit"
                disabled={submittingReview || rating < 1 || rating > 5}
                className="inline-flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
              >
                {submittingReview ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Mengirim Ulasan...</span>
                  </>
                ) : (
                  <span>Kirim Ulasan</span>
                )}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
