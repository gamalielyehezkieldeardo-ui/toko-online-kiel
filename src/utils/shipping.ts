import type {
  LocationSource,
  ManualZoneKey,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  ShippingCategory,
} from '../types';
import { formatRupiah } from './formatters';

export const STORE_LAT = -7.8881;
export const STORE_LNG = 110.3289;
export const STORE_LOCATION_NAME = 'Kabupaten Bantul, Yogyakarta';
export const ROAD_DISTANCE_FACTOR = 1.3;

export const DANA_NUMBER_DISPLAY = '0895-3209-50607';
export const DANA_NUMBER_RAW = '0895320950607';
export const ADMIN_WA_NUMBER = '62895320950607';
export const COD_MIN_SUBTOTAL = 15000;

export const ORDER_STATUS_OPTIONS: OrderStatus[] = [
  'Pesanan Baru',
  'Menunggu Bukti DANA',
  'Sedang Diantar / Dibawa ke J&T',
  'Selesai / Lunas',
  'Dibatalkan',
];

export interface ManualZoneOption {
  key: ManualZoneKey;
  title: string;
  subtitle: string;
  defaultDistanceKm: number;
  subOptions?: {
    id: string;
    label: string;
    distanceKm: number;
  }[];
}

export const MANUAL_ZONE_OPTIONS: ManualZoneOption[] = [
  {
    key: 'manual_bantul',
    title: 'Area Kabupaten Bantul & Sekitarnya (Kurir Toko Antar Sendiri)',
    subtitle: 'Jarak <= 15 km · Diantar kurir toko · Bisa COD (min. Rp15.000) atau DANA',
    defaultDistanceKm: 5,
    subOptions: [
      { id: 'bantul_dekat', label: 'Dekat Toko (<= 2 km · Rp0)', distanceKm: 1.5 },
      { id: 'bantul_sedang', label: 'Bantul Kota / Sekitar (2.1 - 7 km · Rp5.000)', distanceKm: 5 },
      { id: 'bantul_pinggir', label: 'Pinggiran Bantul (7.1 - 15 km · Rp8.000)', distanceKm: 12 },
    ],
  },
  {
    key: 'manual_jateng_diy',
    title: 'Luar Area Bantul - DIY & Jawa Tengah (Kirim via Kantor J&T)',
    subtitle: 'Jarak 15.1 - 150 km · J&T Express Reguler (Rp10.000) · Transfer DANA',
    defaultDistanceKm: 45,
  },
  {
    key: 'manual_indonesia',
    title: 'Luar DIY / Seluruh Indonesia (Kirim via Kantor J&T)',
    subtitle: 'Jarak > 150 km · J&T Express Reguler · Transfer DANA',
    defaultDistanceKm: 350,
    subOptions: [
      { id: 'indo_jawa', label: 'Pulau Jawa (150.1 - 700 km · Rp16.000)', distanceKm: 350 },
      { id: 'indo_luar_jawa', label: 'Luar Pulau Jawa (> 700 km · Rp26.000)', distanceKm: 900 },
    ],
  },
];

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Menghitung jarak antara dua koordinat GPS menggunakan Rumus Haversine
 * lalu dikalikan faktor jalan raya 1.3.
 */
export function calculateRoadDistanceFromStoreKm(buyerLat: number, buyerLng: number): number {
  const earthRadiusKm = 6371;
  const dLat = toRadians(buyerLat - STORE_LAT);
  const dLon = toRadians(buyerLng - STORE_LNG);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(STORE_LAT)) *
      Math.cos(toRadians(buyerLat)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const straightDistanceKm = earthRadiusKm * c;
  const roadDistanceKm = straightDistanceKm * ROAD_DISTANCE_FACTOR;
  return Math.max(0.1, Math.round(roadDistanceKm * 10) / 10);
}

export interface ShippingQuote {
  distanceKm: number;
  isLocalCourier: boolean;
  shippingMethod: ShippingCategory;
  shippingCost: number;
  shippingTierLabel: string;
  codAllowed: boolean;
  codDisabledReason: string | null;
  farDistanceNotice: string | null;
}

export function calculateShippingQuote(distanceKm: number, subtotal: number): ShippingQuote {
  const safeDistance = Math.max(0, Math.round(distanceKm * 10) / 10);

  if (safeDistance <= 15) {
    let shippingCost = 8000;
    let shippingTierLabel = 'Jarak 7.1 km - 15 km · Kurir Toko Bantul';

    if (safeDistance <= 2) {
      shippingCost = 0;
      shippingTierLabel = 'Jarak <= 2 km · Gratis Ongkir / COD Ketemuan';
    } else if (safeDistance <= 7) {
      shippingCost = 5000;
      shippingTierLabel = 'Jarak 2.1 km - 7 km · Kurir Toko Bantul';
    }

    const codAllowed = subtotal >= COD_MIN_SUBTOTAL;
    const codDisabledReason = codAllowed
      ? null
      : 'Minimal total belanja Rp15.000 untuk mengaktifkan COD';

    return {
      distanceKm: safeDistance,
      isLocalCourier: true,
      shippingMethod: 'Kurir Toko / Antar Langsung',
      shippingCost,
      shippingTierLabel,
      codAllowed,
      codDisabledReason,
      farDistanceNotice: null,
    };
  }

  let shippingCost = 26000;
  let shippingTierLabel = 'Jarak > 700 km · Luar Pulau Jawa / Seluruh Indonesia';

  if (safeDistance <= 150) {
    shippingCost = 10000;
    shippingTierLabel = 'Jarak 15.1 km - 150 km · Area DIY & Jawa Tengah';
  } else if (safeDistance <= 700) {
    shippingCost = 16000;
    shippingTierLabel = 'Jarak 150.1 km - 700 km · Area Pulau Jawa';
  }

  return {
    distanceKm: safeDistance,
    isLocalCourier: false,
    shippingMethod: 'Ekspedisi J&T Express Reguler (Drop Point)',
    shippingCost,
    shippingTierLabel,
    codAllowed: false,
    codDisabledReason:
      'Jarak > 15 km dari Bantul otomatis menggunakan Ekspedisi J&T Express dengan pembayaran Transfer DANA.',
    farDistanceNotice: `Jarak Anda >15 km dari Bantul, Yogyakarta. Pengiriman via kantor J&T Express dengan pembayaran ke DANA ${DANA_NUMBER_DISPLAY} terlebih dahulu.`,
  };
}

export function generateOrderId(): string {
  const year = new Date().getFullYear();
  const randomDigits = Math.floor(1000 + Math.random() * 9000);
  return `ORD-${year}${randomDigits}`;
}

export function buildGoogleMapsUrl(
  gpsLat: number | null,
  gpsLng: number | null,
  fallbackAddress: string
): string {
  if (gpsLat !== null && gpsLng !== null) {
    return `https://www.google.com/maps?q=${gpsLat.toFixed(6)},${gpsLng.toFixed(6)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fallbackAddress)}`;
}

export function normalizeWhatsAppPhone(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export interface BuildWhatsAppParams {
  orderId: string;
  items: OrderItem[];
  distanceKm: number;
  shippingMethod: ShippingCategory;
  paymentMethod: PaymentMethod;
  subtotal: number;
  shippingCost: number;
  totalAmount: number;
  buyerName: string;
  buyerPhone: string;
  buyerAddress: string;
  gpsLat: number | null;
  gpsLng: number | null;
  locationSource: LocationSource;
  locationLabel: string;
}

export function buildWhatsAppOrderUrl(params: BuildWhatsAppParams): string {
  const productLines = params.items
    .map(
      (item) =>
        `- ${item.name} (x${item.quantity}) = ${formatRupiah(item.price * item.quantity)}`
    )
    .join('\n');

  const shortShipping =
    params.shippingMethod === 'Kurir Toko / Antar Langsung'
      ? 'Kurir Toko'
      : 'J&T Express';

  const paymentDisplay =
    params.paymentMethod === 'COD'
      ? 'COD'
      : `Transfer DANA ke ${DANA_NUMBER_DISPLAY}`;

  const distanceText = `${params.distanceKm} km`;
  const gpsMapsLine =
    params.gpsLat !== null && params.gpsLng !== null
      ? `https://www.google.com/maps?q=${params.gpsLat.toFixed(6)},${params.gpsLng.toFixed(6)}`
      : `Estimasi manual (${params.locationLabel})`;

  const message = [
    'Halo Admin, saya mau konfirmasi pesanan dari website:',
    `*ID Pesanan:* #${params.orderId}`,
    '*Daftar Pesanan:*',
    productLines,
    '',
    `*Jarak Lokasi:* ${distanceText} dari Bantul, Yogyakarta`,
    `*Pengiriman:* ${shortShipping}`,
    `*Metode Pembayaran:* ${paymentDisplay}`,
    '',
    '*Rincian Biaya:*',
    `- Subtotal Produk: ${formatRupiah(params.subtotal)}`,
    `- Ongkos Kirim: ${formatRupiah(params.shippingCost)}`,
    `- *Total Bayar:* ${formatRupiah(params.totalAmount)}`,
    '',
    '*Data Penerima:*',
    `Nama: ${params.buyerName}`,
    `No. WA: ${params.buyerPhone}`,
    `Alamat/Patokan: ${params.buyerAddress}`,
    `Titik GPS Maps: ${gpsMapsLine}`,
    '',
    '*(Jika memilih Transfer DANA, saya akan lampirkan bukti transfer DANA di chat ini).*',
  ].join('\n');

  return `https://wa.me/${ADMIN_WA_NUMBER}?text=${encodeURIComponent(message)}`;
}
