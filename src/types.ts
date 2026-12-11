export interface Product {
  id: string;
  name: string;
  price: number;
  description: string;
  category?: string;
  imageUrl: string;
  isDefault?: boolean;
  createdAt: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selected: boolean;
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
}

export type ManualZoneKey = 'manual_bantul' | 'manual_jateng_diy' | 'manual_indonesia';

export type LocationSource = 'gps' | ManualZoneKey;

export type ShippingCategory =
  | 'Kurir Toko / Antar Langsung'
  | 'Ekspedisi J&T Express Reguler (Drop Point)';

export type PaymentMethod = 'COD' | 'DANA';

export type OrderStatus =
  | 'Pesanan Baru'
  | 'Menunggu Bukti DANA'
  | 'Sedang Diantar / Dibawa ke J&T'
  | 'Selesai / Lunas'
  | 'Dibatalkan';

export interface Order {
  id: string;
  createdAt: string;
  items: OrderItem[];
  subtotal: number;
  shippingCost: number;
  totalAmount: number;
  distanceKm: number;
  locationSource: LocationSource;
  locationLabel: string;
  gpsLat: number | null;
  gpsLng: number | null;
  googleMapsUrl: string;
  shippingMethod: ShippingCategory;
  shippingTierLabel: string;
  paymentMethod: PaymentMethod;
  paymentLabel: string;
  buyerName: string;
  buyerPhone: string;
  buyerAddress: string;
  status: OrderStatus;
  whatsappUrl: string;
}
