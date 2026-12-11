import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Crosshair,
  ExternalLink,
  Loader2,
  MapPin,
  MessageCircle,
  Minus,
  Navigation,
  PackageOpen,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
  Wallet,
} from 'lucide-react';
import type {
  CartItem,
  LocationSource,
  ManualZoneKey,
  Order,
  PaymentMethod,
  Product,
} from '../types';
import { formatDistanceKm, formatRupiah } from '../utils/formatters';
import {
  buildGoogleMapsUrl,
  buildWhatsAppOrderUrl,
  calculateRoadDistanceFromStoreKm,
  calculateShippingQuote,
  DANA_NUMBER_DISPLAY,
  DANA_NUMBER_RAW,
  generateOrderId,
  MANUAL_ZONE_OPTIONS,
  STORE_LOCATION_NAME,
} from '../utils/shipping';
import { ProductImage } from './ProductImage';

interface ShopViewProps {
  products: Product[];
  cartItems: CartItem[];
  isCheckoutOpen: boolean;
  onOpenCheckout: () => void;
  onCloseCheckout: () => void;
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onOrderPlaced: (order: Order, purchasedProductIds: string[]) => void;
}

type GpsStatus = 'idle' | 'loading' | 'success' | 'error';

export const ShopView: React.FC<ShopViewProps> = ({
  products,
  cartItems,
  isCheckoutOpen,
  onOpenCheckout,
  onCloseCheckout,
  onAddToCart,
  onUpdateQuantity,
  onRemoveItem,
  onOrderPlaced,
}) => {
  const [addedId, setAddedId] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  // GPS & Location State
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>('idle');
  const [gpsMessage, setGpsMessage] = useState<string>('');
  const [locationSource, setLocationSource] = useState<LocationSource | null>(null);
  const [gpsLat, setGpsLat] = useState<number | null>(null);
  const [gpsLng, setGpsLng] = useState<number | null>(null);
  const [detectedDistanceKm, setDetectedDistanceKm] = useState<number | null>(null);
  const [manualZone, setManualZone] = useState<ManualZoneKey | null>(null);
  const [manualSubDistance, setManualSubDistance] = useState<number | null>(null);

  // Payment & Form State
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('DANA');
  const [copiedDana, setCopiedDana] = useState(false);
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [formError, setFormError] = useState('');

  const autoRequestedGpsRef = useRef(false);

  const activeCartItems = useMemo(
    () => cartItems.filter((item) => item.quantity > 0),
    [cartItems]
  );

  const totalCartQty = useMemo(
    () => activeCartItems.reduce((sum, item) => sum + item.quantity, 0),
    [activeCartItems]
  );

  const subtotal = useMemo(
    () => activeCartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [activeCartItems]
  );

  const requestGpsLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGpsStatus('error');
      setGpsMessage(
        'Browser Anda tidak mendukung GPS otomatis. Silakan pilih area lokasi manual di bawah.'
      );
      return;
    }

    setGpsStatus('loading');
    setGpsMessage('Meminta izin lokasi browser dan menghitung jarak dari Bantul, Yogyakarta...');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const roadKm = calculateRoadDistanceFromStoreKm(lat, lng);

        setGpsLat(lat);
        setGpsLng(lng);
        setDetectedDistanceKm(roadKm);
        setLocationSource('gps');
        setManualZone(null);
        setManualSubDistance(null);
        setGpsStatus('success');
        setGpsMessage(
          `Lokasi GPS terdeteksi (${lat.toFixed(5)}, ${lng.toFixed(5)}) · Estimasi jarak jalan ${formatDistanceKm(roadKm)} km dari ${STORE_LOCATION_NAME}.`
        );
      },
      (err) => {
        setGpsStatus('error');
        if (err.code === err.PERMISSION_DENIED) {
          setGpsMessage(
            'Izin lokasi ditolak atau belum diaktifkan. Anda dapat menekan tombol di atas lagi atau memilih area cadangan manual di bawah.'
          );
        } else if (err.code === err.TIMEOUT) {
          setGpsMessage(
            'Waktu deteksi GPS habis. Silakan coba lagi atau pilih area cadangan manual di bawah.'
          );
        } else {
          setGpsMessage(
            'Lokasi GPS tidak tersedia saat ini. Silakan pilih area cadangan manual di bawah.'
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  }, []);

  // Minta izin GPS browser secara otomatis saat halaman Checkout dibuka
  useEffect(() => {
    if (isCheckoutOpen && activeCartItems.length > 0 && !autoRequestedGpsRef.current) {
      autoRequestedGpsRef.current = true;
      requestGpsLocation();
    }
    if (!isCheckoutOpen) {
      autoRequestedGpsRef.current = false;
    }
  }, [isCheckoutOpen, activeCartItems.length, requestGpsLocation]);

  const handleSelectManualZone = (zoneKey: ManualZoneKey, subDistanceKm?: number) => {
    const option = MANUAL_ZONE_OPTIONS.find((z) => z.key === zoneKey);
    if (!option) return;
    const distance = subDistanceKm ?? option.defaultDistanceKm;
    setManualZone(zoneKey);
    setManualSubDistance(distance);
    setLocationSource(zoneKey);
    setDetectedDistanceKm(distance);
    setGpsLat(null);
    setGpsLng(null);
  };

  const activeLocationLabel = useMemo(() => {
    if (locationSource === 'gps') {
      return 'Koordinat GPS Otomatis';
    }
    if (manualZone) {
      const zone = MANUAL_ZONE_OPTIONS.find((z) => z.key === manualZone);
      const sub = zone?.subOptions?.find((s) => s.distanceKm === manualSubDistance);
      return sub ? `${zone?.title} (${sub.label})` : (zone?.title ?? 'Area Manual');
    }
    return '';
  }, [locationSource, manualZone, manualSubDistance]);

  const shippingQuote = useMemo(() => {
    if (detectedDistanceKm === null) return null;
    return calculateShippingQuote(detectedDistanceKm, subtotal);
  }, [detectedDistanceKm, subtotal]);

  // Sinkronkan metode pembayaran otomatis jika COD terkunci (jarak > 15km atau subtotal < 15rb)
  useEffect(() => {
    if (!shippingQuote) return;
    if (!shippingQuote.codAllowed && paymentMethod === 'COD') {
      setPaymentMethod('DANA');
    }
  }, [shippingQuote, paymentMethod]);

  const effectivePaymentMethod: PaymentMethod =
    shippingQuote && !shippingQuote.codAllowed ? 'DANA' : paymentMethod;

  const totalAmount = useMemo(() => {
    return subtotal + (shippingQuote ? shippingQuote.shippingCost : 0);
  }, [subtotal, shippingQuote]);

  const handleAdd = (product: Product) => {
    setConfirmedOrder(null);
    onAddToCart(product);
    setAddedId(product.id);
    setTimeout(() => {
      setAddedId((curr) => (curr === product.id ? null : curr));
    }, 1100);
  };

  const handleCopyDana = async () => {
    try {
      await navigator.clipboard.writeText(DANA_NUMBER_RAW);
      setCopiedDana(true);
      setTimeout(() => setCopiedDana(false), 2000);
    } catch {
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

  const isFormComplete =
    buyerName.trim().length >= 2 &&
    buyerPhone.trim().length >= 8 &&
    buyerAddress.trim().length >= 5 &&
    detectedDistanceKm !== null &&
    locationSource !== null &&
    shippingQuote !== null &&
    activeCartItems.length > 0;

  const handlePlaceOrderWhatsApp = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (activeCartItems.length === 0) {
      setFormError('Keranjang belanja masih kosong.');
      return;
    }
    if (detectedDistanceKm === null || !locationSource || !shippingQuote) {
      setFormError(
        'Aktifkan akses lokasi GPS atau pilih salah satu area cadangan manual untuk menghitung ongkir.'
      );
      return;
    }
    if (buyerName.trim().length < 2) {
      setFormError('Nama lengkap penerima wajib diisi.');
      return;
    }
    if (buyerPhone.trim().length < 8) {
      setFormError('Nomor WhatsApp aktif wajib diisi minimal 8 digit.');
      return;
    }
    if (buyerAddress.trim().length < 5) {
      setFormError('Alamat lengkap / patokan rumah wajib diisi.');
      return;
    }

    const orderId = generateOrderId();
    const orderItems = activeCartItems.map((item) => ({
      productId: item.product.id,
      name: item.product.name,
      price: item.product.price,
      quantity: item.quantity,
    }));

    const cleanName = buyerName.trim();
    const cleanPhone = buyerPhone.trim();
    const cleanAddress = buyerAddress.trim();

    const whatsappUrl = buildWhatsAppOrderUrl({
      orderId,
      items: orderItems,
      distanceKm: shippingQuote.distanceKm,
      shippingMethod: shippingQuote.shippingMethod,
      paymentMethod: effectivePaymentMethod,
      subtotal,
      shippingCost: shippingQuote.shippingCost,
      totalAmount,
      buyerName: cleanName,
      buyerPhone: cleanPhone,
      buyerAddress: cleanAddress,
      gpsLat,
      gpsLng,
      locationSource,
      locationLabel: activeLocationLabel,
    });

    const newOrder: Order = {
      id: orderId,
      createdAt: new Date().toISOString(),
      items: orderItems,
      subtotal,
      shippingCost: shippingQuote.shippingCost,
      totalAmount,
      distanceKm: shippingQuote.distanceKm,
      locationSource,
      locationLabel: activeLocationLabel,
      gpsLat,
      gpsLng,
      googleMapsUrl: buildGoogleMapsUrl(gpsLat, gpsLng, cleanAddress),
      shippingMethod: shippingQuote.shippingMethod,
      shippingTierLabel: shippingQuote.shippingTierLabel,
      paymentMethod: effectivePaymentMethod,
      paymentLabel:
        effectivePaymentMethod === 'COD'
          ? 'COD / Bayar Tunai ke Kurir Toko (Rp0 biaya admin)'
          : `Transfer DANA (${DANA_NUMBER_DISPLAY})`,
      buyerName: cleanName,
      buyerPhone: cleanPhone,
      buyerAddress: cleanAddress,
      status: 'Pesanan Baru',
      whatsappUrl,
    };

    const purchasedIds = activeCartItems.map((i) => i.product.id);
    onOrderPlaced(newOrder, purchasedIds);
    setConfirmedOrder(newOrder);
    setBuyerName('');
    setBuyerPhone('');
    setBuyerAddress('');

    // Buka aplikasi WhatsApp dengan link auto-fill tanpa menggunakan window.open
    const waAnchor = document.createElement('a');
    waAnchor.href = whatsappUrl;
    waAnchor.target = '_blank';
    waAnchor.rel = 'noopener noreferrer';
    document.body.appendChild(waAnchor);
    waAnchor.click();
    document.body.removeChild(waAnchor);
  };

  // Halaman Konfirmasi Setelah Pesanan Disimpan & Diarahkan ke WhatsApp
  if (confirmedOrder) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 sm:p-7">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-emerald-800">
                Pesanan Tersimpan · #{confirmedOrder.id}
              </p>
              <h1 className="mt-1 font-display text-lg font-bold text-slate-900 sm:text-xl">
                Pesanan Siap Dikonfirmasi via WhatsApp
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                Data pesanan sudah direkap otomatis di Tab Penjual. Jika WhatsApp belum terbuka
                otomatis di perangkat Anda, klik tombol di bawah untuk mengirim pesan pesanan.
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <a
              href={confirmedOrder.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4 shrink-0" />
              <span>Buka WhatsApp Sekarang</span>
              <ExternalLink className="h-4 w-4 shrink-0" />
            </a>
            <button
              type="button"
              onClick={() => {
                setConfirmedOrder(null);
                onCloseCheckout();
              }}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
            >
              <span>Kembali ke Katalog</span>
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="font-display text-base font-bold text-slate-900">Ringkasan Pesanan</h2>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between gap-3 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">ID Pesanan</dt>
              <dd className="font-mono font-semibold text-slate-900">#{confirmedOrder.id}</dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Jarak Lokasi</dt>
              <dd className="font-medium text-slate-900 tabular-nums">
                {formatDistanceKm(confirmedOrder.distanceKm)} km dari Bantul
              </dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Pengiriman</dt>
              <dd className="text-right font-medium text-slate-900">
                {confirmedOrder.shippingMethod}
              </dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Metode Pembayaran</dt>
              <dd className="text-right font-medium text-slate-900">
                {confirmedOrder.paymentLabel}
              </dd>
            </div>
            <div className="flex justify-between gap-3 pt-1">
              <dt className="font-semibold text-slate-900">Total Bayar</dt>
              <dd className="font-display text-lg font-extrabold text-slate-900 tabular-nums">
                {formatRupiah(confirmedOrder.totalAmount)}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    );
  }

  // Halaman Checkout Lengkap (GPS + Haversine + Ongkir + DANA/COD + Data Pembeli + WhatsApp)
  if (isCheckoutOpen) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center">
          <div>
            <button
              type="button"
              onClick={onCloseCheckout}
              className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-slate-600 transition-colors hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Kembali ke Katalog Produk</span>
            </button>
            <h1 className="mt-1 font-display text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Checkout & Hitung Ongkir Otomatis
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
              Titik pengiriman toko: {STORE_LOCATION_NAME} · Tarif dihitung otomatis sesuai jarak jalan.
            </p>
          </div>
        </div>

        {activeCartItems.length === 0 ? (
          <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
            <ShoppingBag className="h-9 w-9 text-slate-400 stroke-[1.5]" />
            <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
              Keranjang Belanja Kosong
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Tambahkan produk dari katalog terlebih dahulu sebelum melanjutkan checkout.
            </p>
            <button
              type="button"
              onClick={onCloseCheckout}
              className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Pilih Produk di Katalog
            </button>
          </div>
        ) : (
          <form
            onSubmit={handlePlaceOrderWhatsApp}
            className="grid gap-6 lg:grid-cols-12 lg:items-start"
          >
            {/* Kolom Kiri: Keranjang, Lokasi GPS/Manual, Pengiriman, Pembayaran, Form Data */}
            <div className="space-y-6 lg:col-span-7">
              {/* 1. Produk di Keranjang */}
              <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <h2 className="font-display text-base font-bold text-slate-900">
                    01. Produk Dipesan
                  </h2>
                  <span className="text-xs font-medium text-slate-500 tabular-nums">
                    {totalCartQty} item
                  </span>
                </div>

                <ul className="mt-3 divide-y divide-slate-100">
                  {activeCartItems.map((item) => (
                    <li
                      key={item.product.id}
                      className="flex items-start gap-3 py-3 first:pt-1 last:pb-0 sm:gap-4"
                    >
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:h-20 sm:w-20">
                        <ProductImage src={item.product.imageUrl} alt={item.product.name} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="break-words font-display text-sm font-bold text-slate-900">
                          {item.product.name}
                        </h3>
                        <p className="mt-0.5 text-sm font-semibold text-slate-700 tabular-nums">
                          {formatRupiah(item.product.price)}
                        </p>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50">
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(item.product.id, -1)}
                              aria-label="Kurangi jumlah"
                              className="inline-flex h-10 w-10 items-center justify-center rounded-l-xl text-slate-700 hover:bg-slate-200/70"
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <span className="min-w-[2.25rem] text-center text-sm font-bold text-slate-900 tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(item.product.id, 1)}
                              aria-label="Tambah jumlah"
                              className="inline-flex h-10 w-10 items-center justify-center rounded-r-xl text-slate-700 hover:bg-slate-200/70"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-slate-900 tabular-nums">
                              {formatRupiah(item.product.price * item.quantity)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.product.id)}
                              aria-label={`Hapus ${item.product.name}`}
                              className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              {/* 2. Deteksi Lokasi Otomatis (GPS) & Fallback Manual */}
              <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
                <h2 className="font-display text-base font-bold text-slate-900">
                  02. Lokasi Pembeli & Hitung Jarak Ongkir
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Jarak dihitung otomatis dari toko kami di {STORE_LOCATION_NAME} (-7.8881, 110.3289)
                  dikalikan estimasi rute jalan raya 1.3x.
                </p>

                <button
                  type="button"
                  onClick={requestGpsLocation}
                  disabled={gpsStatus === 'loading'}
                  className="mt-4 inline-flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-70"
                >
                  {gpsStatus === 'loading' ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                      <span>Mendeteksi Lokasi GPS...</span>
                    </>
                  ) : (
                    <>
                      <Crosshair className="h-4 w-4 shrink-0" />
                      <span>Izinkan Akses Lokasi untuk Hitung Ongkir</span>
                    </>
                  )}
                </button>

                {/* Status GPS */}
                {gpsStatus === 'success' && locationSource === 'gps' && detectedDistanceKm !== null && (
                  <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950">
                    <div className="flex items-start gap-2.5">
                      <Navigation className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="font-bold text-emerald-900">
                          GPS Aktif · Jarak Terdeteksi: {formatDistanceKm(detectedDistanceKm)} km dari
                          Bantul, Yogyakarta
                        </p>
                        <p className="break-all text-emerald-800 tabular-nums">{gpsMessage}</p>
                      </div>
                    </div>
                  </div>
                )}

                {gpsStatus === 'error' && (
                  <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                      <p className="leading-relaxed">{gpsMessage}</p>
                    </div>
                  </div>
                )}

                {/* Pilihan Cadangan Manual */}
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <p className="text-xs font-semibold text-slate-700">
                    Pilihan Cadangan Manual (Jika GPS mati/ditolak atau ingin pilih area):
                  </p>
                  <div className="mt-2.5 space-y-2.5">
                    {MANUAL_ZONE_OPTIONS.map((zone) => {
                      const isSelected = locationSource === zone.key;
                      return (
                        <div
                          key={zone.key}
                          className={`rounded-xl border transition-colors ${
                            isSelected
                              ? 'border-slate-900 bg-slate-50'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectManualZone(zone.key)}
                            className="flex w-full min-h-[48px] items-start gap-3 p-3.5 text-left"
                          >
                            <span
                              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                                isSelected
                                  ? 'border-slate-900 bg-slate-900 text-white'
                                  : 'border-slate-400 bg-white'
                              }`}
                            >
                              {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-slate-900">{zone.title}</p>
                              <p className="mt-0.5 text-xs text-slate-500">{zone.subtitle}</p>
                            </div>
                          </button>

                          {isSelected && zone.subOptions && (
                            <div className="border-t border-slate-200/80 px-3.5 py-2.5">
                              <p className="mb-2 text-[11px] font-semibold text-slate-600">
                                Sesuaikan estimasi jarak area Anda:
                              </p>
                              <div className="flex flex-wrap gap-2">
                                {zone.subOptions.map((sub) => {
                                  const activeSub = manualSubDistance === sub.distanceKm;
                                  return (
                                    <button
                                      key={sub.id}
                                      type="button"
                                      onClick={() =>
                                        handleSelectManualZone(zone.key, sub.distanceKm)
                                      }
                                      className={`min-h-[36px] rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                                        activeSub
                                          ? 'border-blue-700 bg-blue-50 text-blue-800'
                                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                                      }`}
                                    >
                                      {sub.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* 3. Pengiriman & Metode Pembayaran Otomatis */}
              <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
                <h2 className="font-display text-base font-bold text-slate-900">
                  03. Pengiriman & Metode Pembayaran
                </h2>

                {!shippingQuote ? (
                  <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                    Aktifkan GPS atau pilih area lokasi di Langkah 02 terlebih dahulu untuk menentukan
                    layanan kirim dan metode pembayaran yang tersedia.
                  </div>
                ) : (
                  <div className="mt-4 space-y-4">
                    {/* Kategori Pengiriman Otomatis */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                      <div className="flex items-start gap-2.5">
                        <Truck className="mt-0.5 h-4 w-4 shrink-0 text-slate-700" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-slate-500">
                            Kategori Pengiriman Otomatis
                          </p>
                          <p className="mt-0.5 font-display text-sm font-bold text-slate-900">
                            {shippingQuote.shippingMethod}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                            {shippingQuote.shippingTierLabel} · Ongkir:{' '}
                            <strong className="text-slate-900">
                              {shippingQuote.shippingCost === 0
                                ? 'Rp0 (Gratis Ongkir)'
                                : formatRupiah(shippingQuote.shippingCost)}
                            </strong>
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Pemberitahuan Jarak > 15 km */}
                    {shippingQuote.farDistanceNotice && (
                      <div
                        role="alert"
                        className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs leading-relaxed font-medium text-amber-950"
                      >
                        {shippingQuote.farDistanceNotice}
                      </div>
                    )}

                    {/* Pilihan Metode Pembayaran */}
                    <div className="space-y-2.5">
                      <p className="text-xs font-semibold text-slate-700">Pilih Metode Pembayaran:</p>

                      {/* Opsi COD */}
                      <button
                        type="button"
                        disabled={!shippingQuote.codAllowed}
                        onClick={() => setPaymentMethod('COD')}
                        className={`flex w-full min-h-[52px] items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                          !shippingQuote.codAllowed
                            ? 'cursor-not-allowed border-slate-200 bg-slate-100/80 text-slate-400'
                            : effectivePaymentMethod === 'COD'
                              ? 'border-slate-900 bg-slate-50'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            effectivePaymentMethod === 'COD' && shippingQuote.codAllowed
                              ? 'border-slate-900 bg-slate-900'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {effectivePaymentMethod === 'COD' && shippingQuote.codAllowed && (
                            <span className="h-1.5 w-1.5 rounded-full bg-white" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-semibold ${
                              shippingQuote.codAllowed ? 'text-slate-900' : 'text-slate-400'
                            }`}
                          >
                            COD / Bayar Tunai ke Kurir Toko (Rp0 biaya admin)
                          </p>
                          <p className="mt-0.5 text-xs">
                            {shippingQuote.codDisabledReason ??
                              'Bayar tunai langsung saat kurir toko mengantarkan pesanan ke alamat Anda.'}
                          </p>
                        </div>
                      </button>

                      {/* Opsi Transfer DANA */}
                      <button
                        type="button"
                        onClick={() => setPaymentMethod('DANA')}
                        className={`flex w-full min-h-[52px] items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                          effectivePaymentMethod === 'DANA'
                            ? 'border-sky-600 bg-sky-50/70'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            effectivePaymentMethod === 'DANA'
                              ? 'border-sky-700 bg-sky-700'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {effectivePaymentMethod === 'DANA' && (
                            <span className="h-1.5 w-1.5 rounded-full bg-white" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-900">
                            Transfer DANA ({DANA_NUMBER_DISPLAY})
                          </p>
                          <p className="mt-0.5 text-xs text-slate-600">
                            Transfer langsung ke DANA toko dan kirim bukti transfer lewat WhatsApp.
                          </p>
                        </div>
                      </button>
                    </div>

                    {/* Kotak Info Pembayaran DANA Otomatis */}
                    {effectivePaymentMethod === 'DANA' && (
                      <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
                        <div className="flex items-center gap-2 text-sky-900">
                          <Wallet className="h-4 w-4 shrink-0" />
                          <span className="font-display text-sm font-bold">
                            Informasi Pembayaran Transfer DANA
                          </span>
                        </div>

                        <div className="mt-3 flex flex-col items-start justify-between gap-3 border-t border-sky-200/80 pt-3 sm:flex-row sm:items-center">
                          <div>
                            <p className="text-xs text-sky-800">Tujuan Transfer:</p>
                            <p className="mt-0.5 font-display text-lg font-extrabold text-slate-900 tabular-nums">
                              DANA - {DANA_NUMBER_DISPLAY}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleCopyDana()}
                            className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-sky-300 bg-white px-3.5 py-2 text-xs font-semibold text-sky-900 transition-colors hover:bg-sky-100 sm:w-auto"
                          >
                            {copiedDana ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                                <span>Tersalin!</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>Salin Nomor DANA</span>
                              </>
                            )}
                          </button>
                        </div>

                        <p className="mt-3 text-xs font-semibold text-slate-900 tabular-nums">
                          Total Bayar: {formatRupiah(totalAmount)}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-sky-900">
                          Silakan transfer sesuai Total Bayar ke nomor DANA di atas, lalu kirimkan
                          bukti transfer saat dialihkan ke WhatsApp.
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* 4. Formulir Data Pembeli */}
              <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
                <h2 className="font-display text-base font-bold text-slate-900">
                  04. Data Lengkap Penerima
                </h2>
                <div className="mt-4 space-y-4">
                  <div>
                    <label
                      htmlFor="checkout-name"
                      className="block text-sm font-semibold text-slate-900"
                    >
                      Nama Lengkap Penerima <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      required
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="Contoh: Siti Rahmawati"
                      className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-phone"
                      className="block text-sm font-semibold text-slate-900"
                    >
                      Nomor WhatsApp Aktif <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      required
                      value={buyerPhone}
                      onChange={(e) => setBuyerPhone(e.target.value)}
                      placeholder="Contoh: 081234567890"
                      className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none tabular-nums"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="checkout-address"
                      className="block text-sm font-semibold text-slate-900"
                    >
                      Alamat Lengkap / Patokan Rumah <span className="text-red-600">*</span>
                    </label>
                    <textarea
                      id="checkout-address"
                      rows={3}
                      required
                      value={buyerAddress}
                      onChange={(e) => setBuyerAddress(e.target.value)}
                      placeholder="Contoh: Jl. Parangtritis Km 11, Manding, Sabdodadi, Bantul (dekat Masjid Al-Ikhlas, pagar hitam)"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                </div>
              </section>
            </div>

            {/* Kolom Kanan: Ringkasan Biaya Real-Time & Tombol Pesan WhatsApp */}
            <aside className="lg:sticky lg:top-20 lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Ringkasan Biaya Real-time
                </h2>

                <ul className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs">
                  {activeCartItems.map((item) => (
                    <li
                      key={item.product.id}
                      className="flex items-start justify-between gap-2 text-slate-700"
                    >
                      <span className="min-w-0 break-words">
                        {item.product.name}{' '}
                        <span className="font-semibold text-slate-500 tabular-nums">
                          (x{item.quantity})
                        </span>
                      </span>
                      <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(item.product.price * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                <dl className="mt-3 space-y-3 border-t border-slate-100 pt-3 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-slate-500">Jarak Terdeteksi</dt>
                    <dd className="text-right font-semibold text-slate-900 tabular-nums">
                      {detectedDistanceKm !== null
                        ? `${formatDistanceKm(detectedDistanceKm)} km dari Bantul, Yogyakarta`
                        : 'Menunggu lokasi'}
                    </dd>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-slate-500">Metode Kirim</dt>
                    <dd className="text-right font-medium text-slate-900">
                      {shippingQuote ? shippingQuote.shippingMethod : '-'}
                    </dd>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-slate-500">Metode Bayar</dt>
                    <dd className="text-right font-medium text-slate-900">
                      {shippingQuote
                        ? effectivePaymentMethod === 'COD'
                          ? 'COD Kurir Toko'
                          : `Transfer DANA (${DANA_NUMBER_DISPLAY})`
                        : '-'}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                    <dt className="text-slate-600">Subtotal Produk</dt>
                    <dd className="font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(subtotal)}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-600">Ongkos Kirim</dt>
                    <dd className="font-semibold text-slate-900 tabular-nums">
                      {shippingQuote
                        ? shippingQuote.shippingCost === 0
                          ? 'Rp0 (Gratis)'
                          : formatRupiah(shippingQuote.shippingCost)
                        : '-'}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-3">
                    <dt className="font-display text-base font-bold text-slate-900">Total Bayar</dt>
                    <dd className="font-display text-xl font-extrabold text-slate-900 tabular-nums">
                      {formatRupiah(totalAmount)}
                    </dd>
                  </div>
                </dl>

                {formError && (
                  <div
                    role="alert"
                    className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
                  >
                    {formError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!isFormComplete}
                  className="mt-5 inline-flex w-full min-h-[50px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  <span>Pesan Sekarang via WhatsApp</span>
                </button>

                {!isFormComplete && (
                  <p className="mt-2.5 text-center text-xs text-slate-500">
                    Lengkapi lokasi ongkir dan data penerima (*) untuk mengaktifkan tombol pesan.
                  </p>
                )}
              </div>
            </aside>
          </form>
        )}
      </div>
    );
  }

  // Tampilan Katalog Produk (Tab Toko / Belanja)
  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Hero / Intro Toko */}
      <section className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-blue-700">
            Pengiriman dari {STORE_LOCATION_NAME} · Kurir Toko & J&amp;T Express
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl text-balance">
            Katalog Toko Online Kiel
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Hitung ongkos kirim otomatis berbasis GPS dari Bantul, Yogyakarta. Area dekat bisa COD
            kurir toko atau transfer DANA praktis, area luar kota kirim via J&amp;T Express.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3 text-xs font-medium text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-slate-400" />
            Bantul, DIY
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{products.length} produk tersedia</span>
        </div>
      </section>

      {/* Banner Cepat Jika Keranjang Sudah Terisi */}
      {totalCartQty > 0 && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:px-5">
          <div className="text-sm text-slate-700">
            <span className="font-semibold text-slate-900 tabular-nums">
              {totalCartQty} produk
            </span>{' '}
            di keranjang · Subtotal{' '}
            <span className="font-bold text-slate-900 tabular-nums">{formatRupiah(subtotal)}</span>
          </div>
          <button
            type="button"
            onClick={onOpenCheckout}
            className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 sm:w-auto"
          >
            <span>Lanjut ke Checkout &amp; Hitung Ongkir</span>
          </button>
        </div>
      )}

      {/* Grid Produk */}
      {products.length === 0 ? (
        <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
          <PackageOpen className="h-9 w-9 text-slate-400 stroke-[1.5]" />
          <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
            Belum ada produk tersedia
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Penjual belum menambahkan produk ke katalog saat ini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const justAdded = addedId === product.id;
            const inCartQty =
              activeCartItems.find((item) => item.product.id === product.id)?.quantity ?? 0;

            return (
              <article
                key={product.id}
                className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <ProductImage
                    src={product.imageUrl}
                    alt={product.name}
                    className="transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>

                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                      <span>{product.category?.trim() || 'Produk Toko'}</span>
                      <span aria-hidden="true">·</span>
                      <span>Siap Kirim</span>
                    </div>
                    <h2 className="mt-1.5 font-display text-base font-bold text-slate-900 break-words">
                      {product.name}
                    </h2>
                    {product.description && (
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600 line-clamp-2 break-words">
                        {product.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-display text-xl font-extrabold text-slate-900 tabular-nums">
                        {formatRupiah(product.price)}
                      </p>
                      {inCartQty > 0 && (
                        <span className="text-xs font-semibold text-blue-700 tabular-nums">
                          {inCartQty} di keranjang
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleAdd(product)}
                        className={`inline-flex flex-1 min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                          justAdded
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-900 text-white hover:bg-slate-800'
                        }`}
                      >
                        {justAdded ? (
                          <>
                            <Check className="h-4 w-4 shrink-0" />
                            <span>Ditambahkan</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-4 w-4 shrink-0" />
                            <span>Tambah ke Keranjang</span>
                          </>
                        )}
                      </button>

                      {inCartQty > 0 && (
                        <button
                          type="button"
                          onClick={onOpenCheckout}
                          className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl border border-blue-700 bg-blue-50 px-3.5 py-2.5 text-xs font-bold text-blue-800 transition-colors hover:bg-blue-100"
                        >
                          Checkout
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
