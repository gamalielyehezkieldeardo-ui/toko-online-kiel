import paketHematImg from '../assets/images/paket_hemat_buku_pulpen_1796962286043.jpg';
import type { CartItem, Order, Product } from '../types';

export const PRODUCTS_STORAGE_KEY = 'kiel_store_products_v2';
export const ORDERS_STORAGE_KEY = 'kiel_store_orders_v2';
export const CART_STORAGE_KEY = 'kiel_store_cart_v2';

export const DEFAULT_PRODUCTS: Product[] = [
  {
    id: 'paket-hemat-buku-kotak-pulpen',
    name: 'Paket Hemat (3 Buku Tulis Kotak Matematika + 3 Pulpen Standar)',
    price: 19000,
    category: 'Alat Tulis',
    description:
      'Paket alat tulis lengkap berisi 3 buku tulis kotak matematika kertas tebal dan 3 pulpen standar nyaman untuk menulis.',
    imageUrl: paketHematImg,
    isDefault: true,
    createdAt: 1700000000000,
  },
];

export function loadProducts(): Product[] {
  try {
    const raw = window.localStorage.getItem(PRODUCTS_STORAGE_KEY);
    if (!raw) {
      saveProducts(DEFAULT_PRODUCTS);
      return DEFAULT_PRODUCTS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      saveProducts(DEFAULT_PRODUCTS);
      return DEFAULT_PRODUCTS;
    }
    // Pastikan image produk default tetap sinkron jika path aset berubah
    return parsed.map((p: Product) =>
      p.id === DEFAULT_PRODUCTS[0].id ? { ...p, imageUrl: DEFAULT_PRODUCTS[0].imageUrl } : p
    );
  } catch {
    return DEFAULT_PRODUCTS;
  }
}

export function saveProducts(products: Product[]): void {
  try {
    window.localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(products));
  } catch {
    // Abaikan error kuota penyimpanan
  }
}

export function loadOrders(): Order[] {
  try {
    const raw = window.localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOrders(orders: Order[]): void {
  try {
    window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
  } catch {
    // Abaikan error kuota penyimpanan
  }
}

export function loadCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item: CartItem) =>
      item.product?.id === DEFAULT_PRODUCTS[0].id
        ? { ...item, product: { ...item.product, imageUrl: DEFAULT_PRODUCTS[0].imageUrl } }
        : item
    );
  } catch {
    return [];
  }
}

export function saveCart(cartItems: CartItem[]): void {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
  } catch {
    // Abaikan error kuota penyimpanan
  }
}
