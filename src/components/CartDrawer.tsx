import React, { useMemo, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  ArrowLeft,
  Check,
  CheckSquare,
  Copy,
  ExternalLink,
  ImagePlus,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { CartItem } from '../types';
import { formatRupiah } from '../utils/formatters';
import { compressImageToBase64 } from '../utils/imageCompression';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  onToggleSelect: (productId: string) => void;
  onUpdateQuantity: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onOrderCreated: (orderId: string, purchasedProductIds: string[]) => void;
}

type CheckoutStep = 'cart' | 'shipping' | 'payment';

const DANA_NUMBER_DISPLAY = '0895-3209-50607';
const DANA_NUMBER_RAW = '0895320950607';
const DANA_WA_NUMBER = '62895320950607';
const DANA_ACCOUNT_NAME = 'Lisbet';

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  cartItems,
  onToggleSelect,
  onUpdateQuantity,
  onRemoveItem,
  onOrderCreated,
}) => {
  const [step, setStep] = useState<CheckoutStep>('cart');

  // Shipping form state
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [buyerNote, setBuyerNote] = useState('');

  // Payment state
  const [copiedDana, setCopiedDana] = useState(false);
  const [paymentProofBase64, setPaymentProofBase64] = useState('');
  const [compressingProof, setCompressingProof] = useState(false);
  const [proofError, setProofError] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const selectedItems = useMemo(
    () => cartItems.filter((item) => item.selected && item.quantity > 0),
    [cartItems]
  );

  const selectedTotal = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [selectedItems]
  );

  const isShippingValid = useMemo(() => {
    return (
      buyerName.trim().length >= 1 &&
      buyerName.trim().length <= 100 &&
      buyerPhone.trim().length >= 6 &&
      buyerPhone.trim().length <= 30 &&
      buyerAddress.trim().length >= 5 &&
      buyerAddress.trim().length <= 400
    );
  }, [buyerName, buyerPhone, buyerAddress]);

  const whatsappUrl = useMemo(() => {
    const itemLines = selectedItems
      .map(
        (item) =>
          `- ${item.product.name} (${item.quantity}x) = ${formatRupiah(
            item.product.price * item.quantity
          )}`
      )
      .join('\n');
    const message = [
      `Halo Kak ${DANA_ACCOUNT_NAME} (Toko Online Kiel), saya sudah melakukan transfer DANA untuk pesanan berikut:`,
      '',
      `Nama Pembeli: ${buyerName.trim()}`,
      `No. HP: ${buyerPhone.trim()}`,
      `Alamat: ${buyerAddress.trim()}`,
      buyerNote.trim() ? `Petunjuk: ${buyerNote.trim()}` : '',
      '',
      'Daftar Produk:',
      itemLines,
      '',
      `Total Transfer: ${formatRupiah(selectedTotal)}`,
    ]
      .filter(Boolean)
      .join('\n');
    return `https://wa.me/${DANA_WA_NUMBER}?text=${encodeURIComponent(message)}`;
  }, [selectedItems, buyerName, buyerPhone, buyerAddress, buyerNote, selectedTotal]);

  if (!isOpen) return null;

  const handleClose = () => {
    if (submittingOrder) return;
    onClose();
  };

  const handleCopyDana = async () => {
    try {
      await navigator.clipboard.writeText(DANA_NUMBER_RAW);
      setCopiedDana(true);
      setTimeout(() => setCopiedDana(false), 2000);
    } catch {
      // Fallback copy
      const input = document.createElement('input');
      input.value = DANA_NUMBER_RAW;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopiedDana(true);
      setTimeout(() => setCopiedDana(false), 2000);
    }
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProofError('');
    setCompressingProof(true);
    try {
      const base64 = await compressImageToBase64(file, 900, 0.76);
      setPaymentProofBase64(base64);
    } catch (err) {
      setProofError(
        err instanceof Error ? err.message : 'Gagal memproses screenshot bukti pembayaran.'
      );
      setPaymentProofBase64('');
    } finally {
      setCompressingProof(false);
    }
  };

  const handleSubmitOrder = async () => {
    if (!paymentProofBase64 || selectedItems.length === 0 || !isShippingValid) return;
    setSubmitError('');
    setSubmittingOrder(true);

    const orderItems = selectedItems.slice(0, 20).map((item) => ({
      productId: item.product.id,
      name: item.product.name.slice(0, 120),
      price: item.product.price,
      quantity: Math.min(99, Math.max(1, Math.floor(item.quantity))),
    }));

    try {
      const docRef = await addDoc(collection(db, 'orders'), {
        items: orderItems,
        totalPrice: selectedTotal,
        buyerName: buyerName.trim().slice(0, 100),
        buyerPhone: buyerPhone.trim().slice(0, 30),
        buyerAddress: buyerAddress.trim().slice(0, 400),
        buyerNote: buyerNote.trim().slice(0, 300),
        paymentProofBase64,
        status: 'Menunggu Balasan',
        reviewSubmitted: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const purchasedIds = selectedItems.map((i) => i.product.id);
      setStep('cart');
      setBuyerName('');
      setBuyerPhone('');
      setBuyerAddress('');
      setBuyerNote('');
      setPaymentProofBase64('');
      onOrderCreated(docRef.id, purchasedIds);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, 'orders');
      } catch (wrappedError) {
        setSubmitError(
          wrappedError instanceof Error
            ? 'Gagal menyimpan pesanan. Periksa koneksi internet Anda dan coba lagi.'
            : 'Gagal menyimpan pesanan.'
        );
      }
    } finally {
      setSubmittingOrder(false);
    }
  };

  const stepTitle =
    step === 'cart'
      ? 'Keranjang Belanja'
      : step === 'shipping'
        ? 'Informasi Pengiriman'
        : 'Pembayaran DANA';

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
      <div
        className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label={stepTitle}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            {step !== 'cart' && (
              <button
                type="button"
                onClick={() => setStep(step === 'payment' ? 'shipping' : 'cart')}
                disabled={submittingOrder}
                aria-label="Kembali ke langkah sebelumnya"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 sm:h-11 sm:w-11"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-bold text-slate-900 sm:text-lg">
                {stepTitle}
              </h2>
              <p className="truncate text-xs text-slate-500">
                {step === 'cart' && 'Langkah 1 dari 3 · Pilih produk yang ingin dibeli'}
                {step === 'shipping' && 'Langkah 2 dari 3 · Lengkapi alamat tujuan'}
                {step === 'payment' && 'Langkah 3 dari 3 · Transfer DANA & unggah bukti'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={submittingOrder}
            aria-label="Tutup keranjang"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 sm:h-11 sm:w-11"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
          {step === 'cart' && (
            <>
              {cartItems.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-16 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                    <ShoppingBag className="h-8 w-8 stroke-[1.5]" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
                    Keranjang masih kosong
                  </h3>
                  <p className="mt-1.5 max-w-xs text-sm text-slate-500">
                    Tambahkan produk dari katalog Toko Online Kiel terlebih dahulu.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs font-medium text-slate-500">
                    Klik produk untuk memilih atau membatalkan pilihan sebelum melanjutkan.
                  </p>
                  {cartItems.map((item) => (
                    <div
                      key={item.product.id}
                      className={`flex items-start gap-2.5 rounded-2xl border p-3 transition-colors sm:gap-3.5 sm:p-3.5 ${
                        item.selected
                          ? 'border-slate-900 bg-slate-50/70'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleSelect(item.product.id)}
                        aria-label={`Pilih ${item.product.name}`}
                        className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-800 hover:bg-slate-100 sm:mt-1 sm:h-11 sm:w-11"
                      >
                        {item.selected ? (
                          <CheckSquare className="h-5 w-5 text-blue-700" />
                        ) : (
                          <Square className="h-5 w-5 text-slate-400" />
                        )}
                      </button>

                      <div
                        onClick={() => onToggleSelect(item.product.id)}
                        className="h-16 w-16 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:h-20 sm:w-20"
                      >
                        <ProductImage src={item.product.imageBase64} alt={item.product.name} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onToggleSelect(item.product.id)}
                          className="block w-full text-left"
                        >
                          <h3 className="truncate font-display text-sm font-semibold text-slate-900">
                            {item.product.name}
                          </h3>
                          <p className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
                            {formatRupiah(item.product.price)}
                          </p>
                        </button>

                        <div className="mt-2.5 flex items-center justify-between gap-2 sm:mt-3">
                          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white">
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(item.product.id, -1)}
                              aria-label="Kurangi jumlah"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-l-xl text-slate-700 hover:bg-slate-100 sm:h-10 sm:w-10"
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <span className="min-w-[2rem] text-center text-sm font-semibold text-slate-900 tabular-nums sm:min-w-[2.25rem]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(item.product.id, 1)}
                              aria-label="Tambah jumlah"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-r-xl text-slate-700 hover:bg-slate-100 sm:h-10 sm:w-10"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.product.id)}
                            aria-label={`Hapus ${item.product.name}`}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 sm:h-10 sm:w-10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {step === 'shipping' && (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="buyer-name"
                  className="block text-sm font-semibold text-slate-900"
                >
                  Nama Pembeli <span className="text-red-600">*</span>
                </label>
                <input
                  id="buyer-name"
                  type="text"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  maxLength={100}
                  placeholder="Contoh: Budi Santoso"
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="buyer-phone"
                  className="block text-sm font-semibold text-slate-900"
                >
                  Nomor Telepon / WhatsApp <span className="text-red-600">*</span>
                </label>
                <input
                  id="buyer-phone"
                  type="tel"
                  value={buyerPhone}
                  onChange={(e) => setBuyerPhone(e.target.value)}
                  maxLength={30}
                  placeholder="Contoh: 081234567890"
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none tabular-nums"
                />
                {buyerPhone.trim().length > 0 && buyerPhone.trim().length < 6 && (
                  <p className="mt-1 text-xs text-amber-700">
                    Masukkan minimal 6 digit nomor telepon aktif.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="buyer-address"
                  className="block text-sm font-semibold text-slate-900"
                >
                  Alamat Rumah <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="buyer-address"
                  rows={3}
                  value={buyerAddress}
                  onChange={(e) => setBuyerAddress(e.target.value)}
                  maxLength={400}
                  placeholder="Masukkan alamat lengkap beserta RT/RW, kelurahan, kecamatan, dan kota"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
                {buyerAddress.trim().length > 0 && buyerAddress.trim().length < 5 && (
                  <p className="mt-1 text-xs text-amber-700">
                    Alamat rumah terlalu singkat (minimal 5 karakter).
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="buyer-note"
                  className="block text-sm font-semibold text-slate-900"
                >
                  Petunjuk <span className="font-normal text-slate-500">(Opsional)</span>
                </label>
                <input
                  id="buyer-note"
                  type="text"
                  value={buyerNote}
                  onChange={(e) => setBuyerNote(e.target.value)}
                  maxLength={300}
                  placeholder="Contoh: Rumah cat hijau di sebelah warung"
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <h4 className="text-xs font-semibold text-slate-500">Ringkasan Produk Dipilih</h4>
                <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                  {selectedItems.map((item) => (
                    <li key={item.product.id} className="flex items-center justify-between gap-2">
                      <span className="truncate">
                        {item.product.name} ({item.quantity}x)
                      </span>
                      <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(item.product.price * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {step === 'payment' && (
            <div className="space-y-5">
              {/* DANA Instruction Card */}
              <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-sky-900">
                    Metode Pembayaran: DANA
                  </span>
                  <span className="text-xs font-medium text-sky-800">Transfer E-Wallet</span>
                </div>

                <div className="mt-4 space-y-3 border-t border-sky-200/80 pt-4">
                  <div>
                    <p className="text-xs text-sky-800">Transfer ke Nomor HP DANA</p>
                    <div className="mt-1.5 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                      <div>
                        <p className="font-display text-xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                          {DANA_NUMBER_DISPLAY}
                        </p>
                        <p className="text-sm font-medium text-slate-700">
                          a.n. {DANA_ACCOUNT_NAME}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyDana()}
                        className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-sky-300 bg-white px-4 py-2 text-xs font-semibold text-sky-900 transition-colors hover:bg-sky-100 sm:w-auto"
                      >
                        {copiedDana ? (
                          <>
                            <Check className="h-4 w-4 text-emerald-600" />
                            <span>Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4" />
                            <span>Salin Nomor DANA</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-sky-200/80 pt-3">
                    <p className="text-xs text-sky-800">Total Nominal Transfer</p>
                    <p className="mt-0.5 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
                      {formatRupiah(selectedTotal)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Upload Bukti Pembayaran */}
              <div>
                <label className="block text-sm font-semibold text-slate-900">
                  Upload Screenshot Bukti Pembayaran <span className="text-red-600">*</span>
                </label>
                <p className="mt-1 text-xs text-slate-500">
                  Unggah tangkapan layar (screenshot) bukti transfer dari aplikasi Bank atau DANA.
                </p>

                <label className="mt-2.5 flex min-h-[120px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center transition-colors hover:border-slate-400 hover:bg-slate-100/70">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleProofUpload(e)}
                    className="sr-only"
                  />
                  {compressingProof ? (
                    <div className="flex flex-col items-center gap-2 text-slate-600">
                      <Loader2 className="h-6 w-6 animate-spin" />
                      <span className="text-xs font-medium">Mengompres gambar...</span>
                    </div>
                  ) : paymentProofBase64 ? (
                    <div className="w-full space-y-2">
                      <img
                        src={paymentProofBase64}
                        alt="Preview bukti pembayaran"
                        className="mx-auto max-h-48 rounded-xl border border-slate-200 object-contain"
                      />
                      <span className="block text-xs font-semibold text-blue-700">
                        Ketuk untuk mengganti screenshot bukti transfer
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2 text-slate-500">
                      <ImagePlus className="h-7 w-7 stroke-[1.5]" />
                      <span className="text-sm font-medium text-slate-700">
                        Pilih Screenshot Bukti Pembayaran
                      </span>
                      <span className="text-xs text-slate-400">JPG, PNG, atau WebP</span>
                    </div>
                  )}
                </label>

                {proofError && (
                  <p className="mt-2 text-xs font-medium text-red-600">{proofError}</p>
                )}
              </div>

              {/* Konfirmasi WhatsApp */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs leading-relaxed text-slate-600">
                  Setelah transfer dan unggah bukti, Anda juga dapat mengirim konfirmasi langsung ke WhatsApp penjual:
                </p>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-600 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
                >
                  <span>Kirim Konfirmasi ke WA {DANA_NUMBER_DISPLAY}</span>
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>

              {submitError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
                  {submitError}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer CTA */}
        {cartItems.length > 0 && (
          <div className="border-t border-slate-200 bg-white px-4 py-3.5 sm:px-5 sm:py-4">
            <div className="mb-3 flex items-center justify-between gap-2 text-sm">
              <span className="text-slate-600">
                Total ({selectedItems.reduce((s, i) => s + i.quantity, 0)} item dipilih)
              </span>
              <span className="font-display text-base font-bold text-slate-900 tabular-nums sm:text-lg">
                {formatRupiah(selectedTotal)}
              </span>
            </div>

            {step === 'cart' && (
              <button
                type="button"
                disabled={selectedItems.length === 0}
                onClick={() => setStep('shipping')}
                className="w-full min-h-[48px] rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
              >
                Lanjutkan
              </button>
            )}

            {step === 'shipping' && (
              <button
                type="button"
                disabled={!isShippingValid}
                onClick={() => setStep('payment')}
                className="w-full min-h-[48px] rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
              >
                Lanjutkan
              </button>
            )}

            {step === 'payment' && (
              <button
                type="button"
                disabled={!paymentProofBase64 || compressingProof || submittingOrder}
                onClick={() => void handleSubmitOrder()}
                className="inline-flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
              >
                {submittingOrder ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Mengirim Pesanan...</span>
                  </>
                ) : (
                  <span>Lanjutkan</span>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
