import React, { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileText,
  ImagePlus,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  Plus,
  ShoppingBag,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Order, Product, Review } from '../types';
import { formatRupiah, formatTanggalWaktu } from '../utils/formatters';
import { compressImageToBase64 } from '../utils/imageCompression';
import { ProductImage } from './ProductImage';

interface SellerViewProps {
  isUnlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
}

const SELLER_PASSWORD = 'Kiel';

export const SellerView: React.FC<SellerViewProps> = ({ isUnlocked, onUnlock, onLock }) => {
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  // Product Form State
  const [name, setName] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [description, setDescription] = useState('');
  const [imageBase64, setImageBase64] = useState('');
  const [compressingImg, setCompressingImg] = useState(false);
  const [imageError, setImageError] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);
  const [productSuccess, setProductSuccess] = useState('');
  const [productError, setProductError] = useState('');

  // Data Lists
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [deletingOrderId, setDeletingOrderId] = useState<string | null>(null);
  const [confirmDeleteReviewId, setConfirmDeleteReviewId] = useState<string | null>(null);
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);
  const [previewProofUrl, setPreviewProofUrl] = useState<string | null>(null);
  const [sellerError, setSellerError] = useState('');

  // Real-time listeners only active when seller is unlocked
  useEffect(() => {
    if (!isUnlocked) return;

    const productsQ = query(collection(db, 'products'), orderBy('createdAt', 'desc'), limit(100));
    const ordersQ = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100));
    const reviewsQ = query(collection(db, 'reviews'), orderBy('createdAt', 'desc'), limit(100));

    const unsubProducts = onSnapshot(
      productsQ,
      (snap) => {
        setProducts(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: String(data.name ?? ''),
              price: Number(data.price ?? 0),
              description: String(data.description ?? ''),
              imageBase64: String(data.imageBase64 ?? ''),
              createdAt: data.createdAt ?? null,
            };
          })
        );
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'products');
        } catch {
          setSellerError('Gagal memuat daftar produk secara real-time.');
        }
      }
    );

    const unsubOrders = onSnapshot(
      ordersQ,
      (snap) => {
        setOrders(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              items: Array.isArray(data.items) ? data.items : [],
              totalPrice: Number(data.totalPrice ?? 0),
              buyerName: String(data.buyerName ?? ''),
              buyerPhone: String(data.buyerPhone ?? ''),
              buyerAddress: String(data.buyerAddress ?? ''),
              buyerNote: String(data.buyerNote ?? ''),
              paymentProofBase64: String(data.paymentProofBase64 ?? ''),
              status: data.status === 'Siap' ? 'Siap' : 'Menunggu Balasan',
              reviewSubmitted: Boolean(data.reviewSubmitted),
              createdAt: data.createdAt ?? null,
              updatedAt: data.updatedAt ?? null,
            };
          })
        );
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'orders');
        } catch {
          setSellerError('Gagal memuat daftar pesanan secara real-time.');
        }
      }
    );

    const unsubReviews = onSnapshot(
      reviewsQ,
      (snap) => {
        setReviews(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              orderId: String(data.orderId ?? ''),
              buyerName: String(data.buyerName ?? ''),
              productNames: String(data.productNames ?? ''),
              rating: Number(data.rating ?? 5),
              comment: String(data.comment ?? ''),
              createdAt: data.createdAt ?? null,
            };
          })
        );
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'reviews');
        } catch {
          setSellerError('Gagal memuat ulasan pembeli secara real-time.');
        }
      }
    );

    return () => {
      unsubProducts();
      unsubOrders();
      unsubReviews();
    };
  }, [isUnlocked]);

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordInput === SELLER_PASSWORD) {
      setPasswordError('');
      setPasswordInput('');
      onUnlock();
    } else {
      setPasswordError('Password salah. Perhatikan huruf besar dan kecil (case-sensitive).');
    }
  };

  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageError('');
    setCompressingImg(true);
    try {
      const base64 = await compressImageToBase64(file, 800, 0.78);
      setImageBase64(base64);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'Gagal mengompres foto produk.');
      setImageBase64('');
    } finally {
      setCompressingImg(false);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setProductError('');
    setProductSuccess('');

    const parsedPrice = Number(priceInput);
    if (!name.trim()) {
      setProductError('Nama produk wajib diisi.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setProductError('Harga harus lebih besar dari Rp 0.');
      return;
    }
    if (!imageBase64) {
      setProductError('Silakan unggah foto produk terlebih dahulu.');
      return;
    }

    setSavingProduct(true);
    try {
      await addDoc(collection(db, 'products'), {
        name: name.trim().slice(0, 120),
        price: Math.round(parsedPrice),
        description: description.trim().slice(0, 1000),
        imageBase64,
        createdAt: serverTimestamp(),
      });
      setName('');
      setPriceInput('');
      setDescription('');
      setImageBase64('');
      setProductSuccess('Produk berhasil ditambahkan dan langsung tampil di halaman Pembeli.');
      setTimeout(() => setProductSuccess(''), 4000);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, 'products');
      } catch {
        setProductError('Gagal menyimpan produk. Periksa koneksi Anda.');
      }
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    setDeletingId(productId);
    setSellerError('');
    try {
      await deleteDoc(doc(db, 'products', productId));
      setConfirmDeleteId(null);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
      } catch {
        setSellerError('Gagal menghapus produk. Silakan coba lagi.');
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleActivateReady = async (orderId: string) => {
    setUpdatingOrderId(orderId);
    setSellerError('');
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: 'Siap',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
      } catch {
        setSellerError('Gagal mengaktifkan status siap. Silakan coba lagi.');
      }
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleDeleteOrder = async (order: Order) => {
    if (order.status !== 'Siap') return;
    setDeletingOrderId(order.id);
    setSellerError('');
    try {
      await deleteDoc(doc(db, 'orders', order.id));
      setConfirmDeleteOrderId(null);
    } catch (error) {
      let detail = 'Gagal menghapus pesanan.';
      try {
        handleFirestoreError(error, OperationType.DELETE, `orders/${order.id}`);
      } catch (wrapped) {
        const msg = wrapped instanceof Error ? wrapped.message : '';
        detail = msg.includes('Missing or insufficient permissions')
          ? 'Gagal menghapus pesanan: Izin Firestore ditolak. Pastikan Anda sudah Publish ulang firestore.rules terbaru di Firebase Console (bagian allow delete pada orders).'
          : 'Gagal menghapus pesanan. Periksa koneksi internet Anda lalu coba lagi.';
      }
      setSellerError(detail);
    } finally {
      setDeletingOrderId(null);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    setDeletingReviewId(reviewId);
    setSellerError('');
    try {
      await deleteDoc(doc(db, 'reviews', reviewId));
      setConfirmDeleteReviewId(null);
    } catch (error) {
      let detail = 'Gagal menghapus ulasan.';
      try {
        handleFirestoreError(error, OperationType.DELETE, `reviews/${reviewId}`);
      } catch (wrapped) {
        const msg = wrapped instanceof Error ? wrapped.message : '';
        detail = msg.includes('Missing or insufficient permissions')
          ? 'Gagal menghapus ulasan: Izin Firestore ditolak. Pastikan Anda sudah Publish ulang firestore.rules terbaru di Firebase Console (bagian allow delete pada reviews).'
          : 'Gagal menghapus ulasan. Periksa koneksi internet Anda lalu coba lagi.';
      }
      setSellerError(detail);
    } finally {
      setDeletingReviewId(null);
    }
  };

  // Layar Kunci Password
  if (!isUnlocked) {
    return (
      <div className="mx-auto max-w-md py-8 sm:py-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-7 sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-center font-display text-xl font-bold text-slate-900">
            Area Penjual Terkunci
          </h1>
          <p className="mt-1.5 text-center text-sm text-slate-600">
            Masukkan password penjual untuk mengelola produk, pesanan masuk, dan ulasan pembeli.
          </p>

          <form onSubmit={handleUnlockSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="seller-password"
                className="block text-sm font-semibold text-slate-900"
              >
                Password Penjual
              </label>
              <div className="relative mt-1.5">
                <input
                  id="seller-password"
                  type={showPassword ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (passwordError) setPasswordError('');
                  }}
                  placeholder="Masukkan password..."
                  autoComplete="current-password"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-12 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {passwordError && (
                <p className="mt-2 text-xs font-medium text-red-600">{passwordError}</p>
              )}
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
            >
              Masuk ke Panel Penjual
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7 sm:space-y-10">
      {/* Header Panel Penjual */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:pb-6">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Panel Penjual Toko Online Kiel
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Kelola katalog produk, verifikasi pembayaran DANA, dan pantau ulasan pembeli secara real-time.
          </p>
        </div>

        <button
          type="button"
          onClick={onLock}
          className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 sm:w-auto"
        >
          <LogOut className="h-4 w-4" />
          <span>Kunci Panel</span>
        </button>
      </div>

      {sellerError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-700">
          {sellerError}
        </div>
      )}

      {/* Ringkasan Angka */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <a
          href="#seller-produk"
          className="rounded-2xl border border-slate-200 bg-white p-3.5 transition-colors hover:border-slate-300 sm:p-5"
        >
          <p className="truncate text-[11px] font-medium text-slate-500 sm:text-xs">
            Produk Katalog
          </p>
          <p className="mt-1 font-display text-xl font-extrabold text-slate-900 tabular-nums sm:text-2xl">
            {products.length}
          </p>
        </a>
        <a
          href="#seller-pesanan"
          className="rounded-2xl border border-slate-200 bg-white p-3.5 transition-colors hover:border-slate-300 sm:p-5"
        >
          <p className="truncate text-[11px] font-medium text-slate-500 sm:text-xs">
            Pesanan Masuk
          </p>
          <p className="mt-1 font-display text-xl font-extrabold text-slate-900 tabular-nums sm:text-2xl">
            {orders.length}
          </p>
        </a>
        <a
          href="#seller-ulasan"
          className="rounded-2xl border border-slate-200 bg-white p-3.5 transition-colors hover:border-slate-300 sm:p-5"
        >
          <p className="truncate text-[11px] font-medium text-slate-500 sm:text-xs">
            Ulasan Pembeli
          </p>
          <p className="mt-1 font-display text-xl font-extrabold text-slate-900 tabular-nums sm:text-2xl">
            {reviews.length}
          </p>
        </a>
      </div>

      {/* Bagian 1: Form Tambah Produk & Daftar Produk */}
      <section id="seller-produk" className="grid scroll-mt-20 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
        {/* Form Tambah Produk */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-5">
          <h2 className="font-display text-lg font-bold text-slate-900">Tambah Produk Baru</h2>
          <p className="mt-1 text-xs text-slate-500">
            Produk baru akan langsung muncul di Tab Pembeli secara real-time.
          </p>

          <form onSubmit={(e) => void handleAddProduct(e)} className="mt-5 space-y-4">
            <div>
              <label htmlFor="product-name" className="block text-sm font-semibold text-slate-900">
                Nama Produk <span className="text-red-600">*</span>
              </label>
              <input
                id="product-name"
                type="text"
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Keripik Pisang Cokelat 250g"
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="product-price" className="block text-sm font-semibold text-slate-900">
                Harga (Rupiah) <span className="text-red-600">*</span>
              </label>
              <input
                id="product-price"
                type="number"
                min={1}
                max={1000000000}
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                placeholder="Contoh: 25000"
                className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="product-desc" className="block text-sm font-semibold text-slate-900">
                Deskripsi Singkat
              </label>
              <textarea
                id="product-desc"
                rows={3}
                maxLength={1000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Jelaskan keunggulan, ukuran, atau varian produk..."
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <span className="block text-sm font-semibold text-slate-900">
                Foto Produk <span className="text-red-600">*</span>
              </span>
              <label className="mt-1.5 flex min-h-[120px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center transition-colors hover:border-slate-400 hover:bg-slate-100/70">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleProductImageUpload(e)}
                  className="sr-only"
                />
                {compressingImg ? (
                  <div className="flex flex-col items-center gap-2 text-slate-600">
                    <Loader2 className="h-6 w-6 animate-spin" />
                    <span className="text-xs font-medium">Mengompres foto produk...</span>
                  </div>
                ) : imageBase64 ? (
                  <div className="w-full space-y-2">
                    <img
                      src={imageBase64}
                      alt="Preview foto produk"
                      className="mx-auto max-h-40 rounded-xl border border-slate-200 object-contain"
                    />
                    <span className="block text-xs font-semibold text-blue-700">
                      Ketuk untuk mengganti foto
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2 text-slate-500">
                    <ImagePlus className="h-7 w-7 stroke-[1.5]" />
                    <span className="text-sm font-medium text-slate-700">Pilih Foto Produk</span>
                    <span className="text-xs text-slate-400">
                      Otomatis dikompres ke format ringan
                    </span>
                  </div>
                )}
              </label>
              {imageError && <p className="mt-1.5 text-xs font-medium text-red-600">{imageError}</p>}
            </div>

            {productError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
                {productError}
              </div>
            )}

            {productSuccess && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                {productSuccess}
              </div>
            )}

            <button
              type="submit"
              disabled={savingProduct || compressingImg}
              className="inline-flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {savingProduct ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menyimpan Produk...</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  <span>Tambah Produk</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Daftar Produk Penjual */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-slate-900">Daftar Produk Aktif</h2>
            <span className="shrink-0 text-xs font-medium text-slate-500 tabular-nums">
              {products.length} item
            </span>
          </div>

          {products.length === 0 ? (
            <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-slate-100 bg-slate-50 px-4 py-12 text-center">
              <Package className="h-8 w-8 text-slate-400 stroke-[1.5]" />
              <p className="mt-3 text-sm font-semibold text-slate-800">Belum ada produk</p>
              <p className="mt-1 text-xs text-slate-500">
                Gunakan formulir di samping untuk menambahkan produk pertama Anda.
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {products.map((product) => (
                <li
                  key={product.id}
                  className="flex flex-col gap-3 py-4 first:pt-2 last:pb-0 sm:flex-row sm:items-center sm:gap-4"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3.5 sm:items-center">
                    <div className="h-18 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:h-20 sm:w-24">
                      <ProductImage src={product.imageBase64} alt={product.name} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-sm font-bold text-slate-900 line-clamp-2 break-words">
                        {product.name}
                      </h3>
                      <p className="mt-0.5 text-sm font-bold text-blue-700 tabular-nums">
                        {formatRupiah(product.price)}
                      </p>
                      {product.description && (
                        <p className="mt-1 text-xs text-slate-500 line-clamp-2 break-words">
                          {product.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0">
                    {confirmDeleteId === product.id ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={deletingId === product.id}
                          onClick={() => void handleDeleteProduct(product.id)}
                          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 sm:flex-initial"
                        >
                          {deletingId === product.id ? 'Menghapus...' : 'Ya, Hapus'}
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === product.id}
                          onClick={() => setConfirmDeleteId(null)}
                          className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(product.id)}
                        className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 sm:w-auto"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span>Hapus Produk</span>
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Bagian 2: Daftar Pesanan Masuk */}
      <section id="seller-pesanan" className="scroll-mt-20 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 sm:text-xl">
              Daftar Pesanan Masuk
            </h2>
            <p className="text-xs text-slate-500">
              Periksa bukti transfer DANA lalu klik &ldquo;Aktifkan Status Siap&rdquo; untuk mengonfirmasi pesanan.
            </p>
          </div>
          <span className="shrink-0 text-xs font-medium text-slate-500 tabular-nums">
            {orders.length} pesanan
          </span>
        </div>

        {orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-14 text-center">
            <ShoppingBag className="h-8 w-8 text-slate-400 stroke-[1.5]" />
            <p className="mt-3 text-sm font-semibold text-slate-800">Belum ada pesanan masuk</p>
            <p className="mt-1 text-xs text-slate-500">
              Pesanan baru dari pembeli akan muncul secara otomatis di sini.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {orders.map((order) => {
              const isReady = order.status === 'Siap';
              const isUpdating = updatingOrderId === order.id;

              return (
                <article
                  key={order.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"
                >
                  <div>
                    {/* Header Pesanan & Jam Dibeli */}
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4">
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-semibold text-slate-500">
                          ID Pesanan: #{order.id.slice(0, 8)}
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-slate-700 tabular-nums">
                          <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span>Jam Dibeli: {formatTanggalWaktu(order.createdAt)}</span>
                        </p>
                      </div>
                      <span
                        className={`shrink-0 text-xs font-bold ${
                          isReady ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        Status: {order.status}
                      </span>
                    </div>

                    {/* Produk yang Dibeli */}
                    <div className="mt-4">
                      <p className="text-xs font-semibold text-slate-500">Pembeli Beli Apa</p>
                      <ul className="mt-2 space-y-1.5 text-sm">
                        {order.items.map((item, idx) => (
                          <li
                            key={`${item.productId}-${idx}`}
                            className="flex items-start justify-between gap-3"
                          >
                            <span className="min-w-0 break-words font-medium text-slate-800">
                              {item.name}{' '}
                              <span className="text-slate-500 tabular-nums">× {item.quantity}</span>
                            </span>
                            <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                              {formatRupiah(item.price * item.quantity)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                        <span className="text-xs font-semibold text-slate-600">Total Harga</span>
                        <span className="shrink-0 font-display text-base font-extrabold text-slate-900 tabular-nums">
                          {formatRupiah(order.totalPrice)}
                        </span>
                      </div>
                    </div>

                    {/* Informasi Lengkap Pembeli */}
                    <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm text-slate-700">
                      <div className="flex items-start gap-2.5">
                        <User className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-500">Nama Pembeli</p>
                          <p className="break-words font-semibold text-slate-900">
                            {order.buyerName}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-2.5">
                        <Phone className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-500">Nomor Telepon / WhatsApp</p>
                          <p className="break-all font-medium text-slate-900 tabular-nums">
                            {order.buyerPhone}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-2.5">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-500">Alamat Rumah</p>
                          <p className="break-words font-medium text-slate-900">
                            {order.buyerAddress}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-start gap-2.5">
                        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-500">Petunjuk (Opsional)</p>
                          <p className="break-words text-sm text-slate-800">
                            {order.buyerNote ? (
                              order.buyerNote
                            ) : (
                              <span className="italic text-slate-400">Tidak ada petunjuk</span>
                            )}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Screenshot Bukti Pembayaran */}
                    <div className="mt-4 border-t border-slate-100 pt-4">
                      <p className="text-xs font-semibold text-slate-500">
                        Screenshot Bukti Pembayaran DANA
                      </p>
                      <button
                        type="button"
                        onClick={() => setPreviewProofUrl(order.paymentProofBase64)}
                        className="mt-2 block w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2 text-left transition-colors hover:border-slate-400"
                      >
                        <img
                          src={order.paymentProofBase64}
                          alt={`Bukti transfer ${order.buyerName}`}
                          referrerPolicy="no-referrer"
                          className="mx-auto max-h-48 rounded-lg object-contain"
                        />
                        <span className="mt-1.5 block text-center text-xs font-medium text-blue-700">
                          Ketuk untuk memperbesar bukti pembayaran
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Tombol Aksi */}
                  <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4">
                    {isReady ? (
                      <>
                        <div className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-center text-xs font-semibold text-emerald-800 sm:px-4">
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                          <span>Pesanan Sudah Siap · Kolom Ulasan Pembeli Aktif</span>
                        </div>

                        {confirmDeleteOrderId === order.id ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={deletingOrderId === order.id}
                              onClick={() => void handleDeleteOrder(order)}
                              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                            >
                              {deletingOrderId === order.id ? 'Menghapus...' : 'Ya, Hapus Pesanan'}
                            </button>
                            <button
                              type="button"
                              disabled={deletingOrderId === order.id}
                              onClick={() => setConfirmDeleteOrderId(null)}
                              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOrderId(order.id)}
                            className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50/70 px-4 py-2.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
                          >
                            <Trash2 className="h-4 w-4" />
                            <span>Hapus Pesanan</span>
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => void handleActivateReady(order.id)}
                        className="inline-flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
                      >
                        {isUpdating ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Mengaktifkan Status Siap...</span>
                          </>
                        ) : (
                          <span>Aktifkan Status Siap</span>
                        )}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Bagian 3: Ulasan Pembeli */}
      <section id="seller-ulasan" className="scroll-mt-20 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 sm:text-xl">
              Ulasan Pembeli
            </h2>
            <p className="text-xs text-slate-500">
              Rating bintang dan komentar yang dikirim pembeli tampil otomatis di sini.
            </p>
          </div>
          <span className="shrink-0 text-xs font-medium text-slate-500 tabular-nums">
            {reviews.length} ulasan
          </span>
        </div>

        {reviews.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-12 text-center">
            <MessageSquare className="h-8 w-8 text-slate-400 stroke-[1.5]" />
            <p className="mt-3 text-sm font-semibold text-slate-800">Belum ada ulasan pembeli</p>
            <p className="mt-1 text-xs text-slate-500">
              Ulasan akan muncul setelah pembeli menyelesaikan pesanan berstatus Siap.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {reviews.map((review) => (
              <article
                key={review.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1" aria-label={`Rating ${review.rating} dari 5`}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`h-4 w-4 ${
                            star <= review.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-xs font-semibold text-slate-700 tabular-nums">
                      {review.rating}/5 Bintang
                    </span>
                  </div>

                  {review.comment ? (
                    <p className="mt-3 break-words text-sm leading-relaxed text-slate-800">
                      &ldquo;{review.comment}&rdquo;
                    </p>
                  ) : (
                    <p className="mt-3 text-xs italic text-slate-400">
                      (Pembeli hanya memberikan rating bintang tanpa pesan)
                    </p>
                  )}
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <p className="font-semibold text-slate-900">{review.buyerName}</p>
                  <p className="mt-0.5 truncate">{review.productNames}</p>
                  <p className="mt-1 tabular-nums">{formatTanggalWaktu(review.createdAt)}</p>

                  <div className="mt-3 pt-2.5 border-t border-slate-100">
                    {confirmDeleteReviewId === review.id ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={deletingReviewId === review.id}
                          onClick={() => void handleDeleteReview(review.id)}
                          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
                        >
                          {deletingReviewId === review.id ? 'Menghapus...' : 'Ya, Hapus'}
                        </button>
                        <button
                          type="button"
                          disabled={deletingReviewId === review.id}
                          onClick={() => setConfirmDeleteReviewId(null)}
                          className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteReviewId(review.id)}
                        className="inline-flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-3 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Hapus Ulasan</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Modal Preview Screenshot Bukti Pembayaran */}
      {previewProofUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
          onClick={() => setPreviewProofUrl(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-2xl bg-white p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Preview Bukti Pembayaran DANA
              </h3>
              <button
                type="button"
                onClick={() => setPreviewProofUrl(null)}
                aria-label="Tutup preview"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <img
              src={previewProofUrl}
              alt="Bukti pembayaran DANA ukuran penuh"
              referrerPolicy="no-referrer"
              className="mx-auto max-h-[75vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}

      {/* Floating error alert agar selalu terlihat meski halaman sedang di-scroll ke bawah */}
      {sellerError && (
        <div
          role="alert"
          className="fixed bottom-4 left-4 right-4 z-50 mx-auto flex max-w-xl items-start justify-between gap-3 rounded-2xl border border-red-300 bg-red-50 p-4 text-xs font-medium text-red-800 shadow-xl"
        >
          <p className="leading-relaxed">{sellerError}</p>
          <button
            type="button"
            onClick={() => setSellerError('')}
            aria-label="Tutup pesan error"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-red-600 hover:bg-red-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
};
