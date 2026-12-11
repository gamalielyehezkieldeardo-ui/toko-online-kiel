import React, { useMemo, useState } from 'react';
import {
  Clock,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  User,
  Wallet,
} from 'lucide-react';
import type { Order, OrderStatus, Product } from '../types';
import { formatDistanceKm, formatRupiah, formatTanggalWaktu } from '../utils/formatters';
import { compressImageToBase64 } from '../utils/imageCompression';
import { normalizeWhatsAppPhone, ORDER_STATUS_OPTIONS } from '../utils/shipping';
import { ProductImage } from './ProductImage';

interface SellerTabViewProps {
  isUnlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
  orders: Order[];
  products: Product[];
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onDeleteOrder: (orderId: string) => void;
  onAddProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
}

const SELLER_PIN = '1234';

type SellerSubTab = 'orders' | 'products';

const STATUS_STYLE_MAP: Record<OrderStatus, string> = {
  'Pesanan Baru': 'text-blue-700',
  'Menunggu Bukti DANA': 'text-amber-700',
  'Sedang Diantar / Dibawa ke J&T': 'text-indigo-700',
  'Selesai / Lunas': 'text-emerald-700',
  Dibatalkan: 'text-red-700',
};

export const SellerTabView: React.FC<SellerTabViewProps> = ({
  isUnlocked,
  onUnlock,
  onLock,
  orders,
  products,
  onUpdateOrderStatus,
  onDeleteOrder,
  onAddProduct,
  onDeleteProduct,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState('');

  const [subTab, setSubTab] = useState<SellerSubTab>('orders');
  const [statusFilter, setStatusFilter] = useState<'Semua' | OrderStatus>('Semua');
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);

  // Add Product Form State
  const [productName, setProductName] = useState('');
  const [productPrice, setProductPrice] = useState('');
  const [productCategory, setProductCategory] = useState('');
  const [productDesc, setProductDesc] = useState('');
  const [imageMode, setImageMode] = useState<'upload' | 'url'>('upload');
  const [productImage, setProductImage] = useState('');
  const [productImageUrlInput, setProductImageUrlInput] = useState('');
  const [compressingImg, setCompressingImg] = useState(false);
  const [productFormError, setProductFormError] = useState('');
  const [productFormSuccess, setProductFormSuccess] = useState('');

  const totalOmzet = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'Dibatalkan')
        .reduce((sum, o) => sum + o.totalAmount, 0),
    [orders]
  );

  const newOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'Pesanan Baru').length,
    [orders]
  );

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'Semua') return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === SELLER_PIN) {
      setPinError('');
      setPinInput('');
      onUnlock();
    } else {
      setPinError('PIN salah. Masukkan PIN penjual yang benar (4 digit).');
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProductFormError('');
    setCompressingImg(true);
    try {
      const base64 = await compressImageToBase64(file, 800, 0.78);
      setProductImage(base64);
    } catch (err) {
      setProductFormError(err instanceof Error ? err.message : 'Gagal memproses foto produk.');
    } finally {
      setCompressingImg(false);
    }
  };

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    setProductFormError('');
    setProductFormSuccess('');

    const parsedPrice = Number(productPrice);
    if (!productName.trim()) {
      setProductFormError('Nama produk wajib diisi.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setProductFormError('Harga produk harus lebih dari Rp0.');
      return;
    }

    const chosenImage =
      imageMode === 'url' ? productImageUrlInput.trim() : productImage;

    const newProduct: Product = {
      id: `prod-${Date.now()}`,
      name: productName.trim(),
      price: Math.round(parsedPrice),
      category: productCategory.trim() || 'Produk Toko',
      description: productDesc.trim(),
      imageUrl: chosenImage,
      createdAt: Date.now(),
    };

    onAddProduct(newProduct);
    setProductName('');
    setProductPrice('');
    setProductCategory('');
    setProductDesc('');
    setProductImage('');
    setProductImageUrlInput('');
    setProductFormSuccess('Produk baru berhasil ditambahkan ke katalog Toko / Belanja.');
    setTimeout(() => setProductFormSuccess(''), 3500);
  };

  // Layar Kunci PIN Penjual (PIN: 1234)
  if (!isUnlocked) {
    return (
      <div className="mx-auto max-w-md py-8 sm:py-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-center font-display text-xl font-bold text-slate-900">
            Tab Penjual Terkunci
          </h1>
          <p className="mt-1.5 text-center text-sm text-slate-600">
            Masukkan PIN admin untuk membuka rekap pesanan masuk, omzet, dan kelola katalog.
          </p>

          <form onSubmit={handlePinSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="seller-pin" className="block text-sm font-semibold text-slate-900">
                PIN Penjual
              </label>
              <div className="relative mt-1.5">
                <input
                  id="seller-pin"
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={12}
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    if (pinError) setPinError('');
                  }}
                  placeholder="Masukkan PIN..."
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-12 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((prev) => !prev)}
                  aria-label={showPin ? 'Sembunyikan PIN' : 'Lihat PIN'}
                  className="absolute right-1 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                >
                  {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {pinError && <p className="mt-2 text-xs font-medium text-red-600">{pinError}</p>}
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
            >
              Buka Tab Penjual
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header Admin */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Tab Penjual · Rekap Pesanan Masuk
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pantau total omzet, koordinat GPS pembeli, status pengiriman, dan hubungi pembeli via WA.
          </p>
        </div>

        <button
          type="button"
          onClick={onLock}
          className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 sm:w-auto"
        >
          <LogOut className="h-4 w-4" />
          <span>Kunci PIN</span>
        </button>
      </div>

      {/* Ringkasan Total Omzet & Jumlah Pesanan */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 sm:col-span-1 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Total Omzet (Aktif &amp; Lunas)</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
            {formatRupiah(totalOmzet)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Jumlah Pesanan Masuk</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums">
            {orders.length}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Status Pesanan Baru</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-blue-700 tabular-nums">
            {newOrdersCount}
          </p>
        </div>
      </div>

      {/* Sub-navigasi Tab Penjual */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setSubTab('orders')}
            className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              subTab === 'orders'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Rekap Pesanan ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('products')}
            className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              subTab === 'products'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Kelola Produk ({products.length})
          </button>
        </div>

        {subTab === 'orders' && orders.length > 0 && (
          <div className="flex items-center gap-2">
            <label htmlFor="filter-order-status" className="text-xs font-medium text-slate-500">
              Filter:
            </label>
            <select
              id="filter-order-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'Semua' | OrderStatus)}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-slate-900 focus:outline-none"
            >
              <option value="Semua">Semua Status</option>
              {ORDER_STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Konten Sub-Tab: Rekap Pesanan */}
      {subTab === 'orders' ? (
        filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
            <ShoppingBag className="h-9 w-9 text-slate-400 stroke-[1.5]" />
            <h2 className="mt-3 font-display text-base font-bold text-slate-900">
              {orders.length === 0
                ? 'Belum ada pesanan masuk'
                : `Tidak ada pesanan berstatus "${statusFilter}"`}
            </h2>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
              Setiap pesanan yang dikirim pembeli melalui tombol &ldquo;Pesan Sekarang via
              WhatsApp&rdquo; akan otomatis tersimpan dan tampil di sini.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {filteredOrders.map((order) => {
              const buyerWaDigits = normalizeWhatsAppPhone(order.buyerPhone);
              const buyerWaLink = buyerWaDigits
                ? `https://wa.me/${buyerWaDigits}?text=${encodeURIComponent(
                    `Halo Kak ${order.buyerName}, kami dari Toko Online Kiel menindaklanjuti pesanan #${order.id}.`
                  )}`
                : '#';

              return (
                <article
                  key={order.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 sm:p-6"
                >
                  <div>
                    {/* Header Kartu Pesanan */}
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3.5">
                      <div className="min-w-0">
                        <p className="font-mono text-sm font-bold text-slate-900">#{order.id}</p>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 tabular-nums">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          <span>{formatTanggalWaktu(order.createdAt)}</span>
                        </p>
                      </div>
                      <span className={`text-xs font-bold ${STATUS_STYLE_MAP[order.status]}`}>
                        {order.status}
                      </span>
                    </div>

                    {/* Daftar Produk & Rincian Biaya */}
                    <div className="mt-4">
                      <p className="text-xs font-semibold text-slate-500">Produk &amp; Jumlah</p>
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

                      <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                        <div className="flex justify-between gap-2">
                          <span>Subtotal Produk</span>
                          <span className="font-semibold text-slate-900 tabular-nums">
                            {formatRupiah(order.subtotal)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span>Ongkos Kirim ({formatDistanceKm(order.distanceKm)} km)</span>
                          <span className="font-semibold text-slate-900 tabular-nums">
                            {order.shippingCost === 0
                              ? 'Rp0 (Gratis)'
                              : formatRupiah(order.shippingCost)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2 pt-1 text-sm">
                          <span className="font-bold text-slate-900">Total Bayar</span>
                          <span className="font-display text-base font-extrabold text-slate-900 tabular-nums">
                            {formatRupiah(order.totalAmount)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Info Penerima, Pengiriman, & Pembayaran */}
                    <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
                      <div className="flex items-start gap-2.5">
                        <User className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-500">Pembeli</p>
                          <p className="break-words font-semibold text-slate-900">
                            {order.buyerName}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <Phone className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-500">Nomor WhatsApp</p>
                          <p className="break-all font-medium text-slate-900 tabular-nums">
                            {order.buyerPhone}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-500">
                            Alamat &amp; Lokasi ({formatDistanceKm(order.distanceKm)} km dari Bantul)
                          </p>
                          <p className="break-words text-slate-800">{order.buyerAddress}</p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {order.gpsLat !== null && order.gpsLng !== null
                              ? `GPS: ${order.gpsLat.toFixed(5)}, ${order.gpsLng.toFixed(5)}`
                              : order.locationLabel}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <Truck className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-500">Pengiriman</p>
                          <p className="font-medium text-slate-900">{order.shippingMethod}</p>
                        </div>
                      </div>

                      <div className="flex items-start gap-2.5">
                        <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-500">Metode Pembayaran</p>
                          <p className="font-medium text-slate-900">{order.paymentLabel}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 3 Tombol Aksi Cepat di Tab Penjual */}
                  <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-4">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <a
                        href={order.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
                      >
                        <MapPin className="h-4 w-4 shrink-0 text-blue-700" />
                        <span>Buka Lokasi di Google Maps</span>
                      </a>

                      <a
                        href={buyerWaLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
                      >
                        <MessageCircle className="h-4 w-4 shrink-0" />
                        <span>Chat Pembeli (WA)</span>
                      </a>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <div className="flex-1">
                        <label htmlFor={`status-${order.id}`} className="sr-only">
                          Ubah Status Pesanan
                        </label>
                        <select
                          id={`status-${order.id}`}
                          value={order.status}
                          onChange={(e) =>
                            onUpdateOrderStatus(order.id, e.target.value as OrderStatus)
                          }
                          className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
                        >
                          {ORDER_STATUS_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              Status: {opt}
                            </option>
                          ))}
                        </select>
                      </div>

                      {confirmDeleteOrderId === order.id ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteOrder(order.id);
                              setConfirmDeleteOrderId(null);
                            }}
                            className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 sm:flex-initial"
                          >
                            Ya, Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOrderId(null)}
                            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOrderId(order.id)}
                          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-3.5 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        /* Sub-Tab: Kelola Produk */
        <section className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-5">
            <h2 className="font-display text-lg font-bold text-slate-900">Tambah Produk Baru</h2>
            <p className="mt-1 text-xs text-slate-500">
              Tambahkan produk lain selain Paket Hemat ke katalog Toko / Belanja.
            </p>

            <form onSubmit={handleCreateProduct} className="mt-4 space-y-4">
              <div>
                <label htmlFor="admin-prod-name" className="block text-sm font-semibold text-slate-900">
                  Nama Produk <span className="text-red-600">*</span>
                </label>
                <input
                  id="admin-prod-name"
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Contoh: Buku Gambar A4"
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="admin-prod-price" className="block text-sm font-semibold text-slate-900">
                  Harga (Rupiah) <span className="text-red-600">*</span>
                </label>
                <input
                  id="admin-prod-price"
                  type="number"
                  min={1}
                  value={productPrice}
                  onChange={(e) => setProductPrice(e.target.value)}
                  placeholder="Contoh: 12000"
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="admin-prod-category" className="block text-sm font-semibold text-slate-900">
                  Kategori Produk
                </label>
                <input
                  id="admin-prod-category"
                  type="text"
                  value={productCategory}
                  onChange={(e) => setProductCategory(e.target.value)}
                  placeholder="Contoh: Alat Tulis, Buku, Aksesoris"
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="admin-prod-desc" className="block text-sm font-semibold text-slate-900">
                  Deskripsi Singkat
                </label>
                <textarea
                  id="admin-prod-desc"
                  rows={2}
                  value={productDesc}
                  onChange={(e) => setProductDesc(e.target.value)}
                  placeholder="Keterangan singkat produk..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="block text-sm font-semibold text-slate-900">
                    Foto / URL Gambar (Opsional)
                  </span>
                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setImageMode('upload')}
                      className={`rounded-md px-2.5 py-1 transition-colors ${
                        imageMode === 'upload'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Upload Foto
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageMode('url')}
                      className={`rounded-md px-2.5 py-1 transition-colors ${
                        imageMode === 'url'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      URL Gambar
                    </button>
                  </div>
                </div>

                {imageMode === 'upload' ? (
                  <label className="mt-2 flex min-h-[100px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-center hover:border-slate-400">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleImageUpload(e)}
                      className="sr-only"
                    />
                    {compressingImg ? (
                      <div className="flex items-center gap-2 text-xs text-slate-600">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Mengompres gambar...</span>
                      </div>
                    ) : productImage ? (
                      <img
                        src={productImage}
                        alt="Preview produk"
                        className="max-h-32 rounded-lg object-contain"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-slate-500">
                        <ImagePlus className="h-5 w-5" />
                        <span className="text-xs font-medium">Pilih Foto Produk</span>
                      </div>
                    )}
                  </label>
                ) : (
                  <div className="mt-2 space-y-2">
                    <input
                      id="admin-prod-image-url"
                      type="url"
                      value={productImageUrlInput}
                      onChange={(e) => setProductImageUrlInput(e.target.value)}
                      placeholder="https://contoh.com/gambar-produk.jpg"
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                    />
                    {productImageUrlInput.trim() && (
                      <div className="h-28 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                        <ProductImage
                          src={productImageUrlInput.trim()}
                          alt={productName.trim() || 'Preview gambar URL'}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {productFormError && (
                <p className="text-xs font-medium text-red-600">{productFormError}</p>
              )}
              {productFormSuccess && (
                <p className="text-xs font-medium text-emerald-700">{productFormSuccess}</p>
              )}

              <button
                type="submit"
                disabled={compressingImg}
                className="inline-flex w-full min-h-[46px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                <span>Simpan Produk</span>
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-display text-lg font-bold text-slate-900">Daftar Produk Katalog</h2>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                {products.length} item
              </span>
            </div>

            {products.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                <Package className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2">Belum ada produk di katalog.</p>
              </div>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {products.map((prod) => (
                  <li key={prod.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="h-14 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                        <ProductImage src={prod.imageUrl} alt={prod.name} />
                      </div>
                      <div className="min-w-0">
                        <p className="break-words text-sm font-bold text-slate-900">{prod.name}</p>
                        <p className="text-xs text-slate-500">
                          <span className="font-bold text-blue-700 tabular-nums">
                            {formatRupiah(prod.price)}
                          </span>
                          {prod.category && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{prod.category}</span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteProduct(prod.id)}
                      className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border border-red-200 bg-red-50/70 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Hapus</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
