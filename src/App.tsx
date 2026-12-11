import { useCallback, useEffect, useMemo, useState } from 'react';
import { ShoppingCart } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SellerTabView } from './components/SellerTabView';
import { ShopView } from './components/ShopView';
import type { CartItem, Order, OrderStatus, Product } from './types';
import {
  CART_STORAGE_KEY,
  loadCart,
  loadOrders,
  loadProducts,
  ORDERS_STORAGE_KEY,
  PRODUCTS_STORAGE_KEY,
  saveCart,
  saveOrders,
  saveProducts,
} from './utils/storage';

type ActiveTab = 'toko' | 'penjual';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('toko');
  const [sellerUnlocked, setSellerUnlocked] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>(loadProducts);
  const [orders, setOrders] = useState<Order[]>(loadOrders);
  const [cartItems, setCartItems] = useState<CartItem[]>(loadCart);

  useEffect(() => {
    saveProducts(products);
  }, [products]);

  useEffect(() => {
    saveOrders(orders);
  }, [orders]);

  useEffect(() => {
    saveCart(cartItems);
  }, [cartItems]);

  // Sinkronisasi otomatis lintas tab browser via localStorage
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === ORDERS_STORAGE_KEY) {
        setOrders(loadOrders());
      } else if (e.key === PRODUCTS_STORAGE_KEY) {
        setProducts(loadProducts());
      } else if (e.key === CART_STORAGE_KEY) {
        setCartItems(loadCart());
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const totalCartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const newOrdersCount = useMemo(
    () => orders.filter((order) => order.status === 'Pesanan Baru').length,
    [orders]
  );

  const handleAddToCart = useCallback((product: Product) => {
    setCartItems((prev) => {
      const existingIndex = prev.findIndex((item) => item.product.id === product.id);
      if (existingIndex >= 0) {
        return prev.map((item, idx) =>
          idx === existingIndex
            ? { ...item, product, quantity: Math.min(99, item.quantity + 1), selected: true }
            : item
        );
      }
      return [...prev, { product, quantity: 1, selected: true }];
    });
  }, []);

  const handleUpdateQuantity = useCallback((productId: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: Math.min(99, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const handleRemoveItem = useCallback((productId: string) => {
    setCartItems((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  const handleOrderPlaced = useCallback((order: Order, purchasedProductIds: string[]) => {
    setOrders((prev) => {
      const updated = [order, ...prev];
      saveOrders(updated);
      return updated;
    });
    setCartItems((prev) =>
      prev.filter((item) => !purchasedProductIds.includes(item.product.id))
    );
  }, []);

  const handleUpdateOrderStatus = useCallback((orderId: string, status: OrderStatus) => {
    setOrders((prev) =>
      prev.map((order) => (order.id === orderId ? { ...order, status } : order))
    );
  }, []);

  const handleDeleteOrder = useCallback((orderId: string) => {
    setOrders((prev) => prev.filter((order) => order.id !== orderId));
  }, []);

  const handleAddProduct = useCallback((newProduct: Product) => {
    setProducts((prev) => [newProduct, ...prev]);
  }, []);

  const handleDeleteProduct = useCallback((productId: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    setCartItems((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  return (
    <ErrorBoundary>
      <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
        {/* Top Bar Navigation: Toko / Belanja & Tab Penjual */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-1.5 px-3 sm:h-16 sm:gap-6 sm:px-6">
            {/* Brand Wordmark */}
            <button
              type="button"
              onClick={() => {
                setActiveTab('toko');
                setIsCheckoutOpen(false);
              }}
              className="min-w-0 truncate text-left font-display text-[13px] font-extrabold tracking-tight text-slate-900 sm:shrink-0 sm:text-lg"
            >
              Toko Online Kiel
            </button>

            {/* 2 Tab Utama */}
            <nav
              aria-label="Navigasi utama"
              className="flex shrink-0 items-center gap-0.5 rounded-xl bg-slate-100 p-1 sm:gap-1"
            >
              <button
                type="button"
                onClick={() => setActiveTab('toko')}
                className={`min-h-[36px] rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 sm:min-h-[38px] sm:px-3.5 sm:text-sm ${
                  activeTab === 'toko'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Toko / Belanja
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('penjual')}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 sm:min-h-[38px] sm:px-3.5 sm:text-sm ${
                  activeTab === 'penjual'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>Tab Penjual</span>
                {newOrdersCount > 0 && (
                  <span
                    aria-label={`${newOrdersCount} pesanan baru`}
                    className="inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-blue-700 px-1 text-[10px] font-bold text-white tabular-nums sm:h-5 sm:min-w-[1.25rem] sm:px-1.5 sm:text-[11px]"
                  >
                    {newOrdersCount}
                  </span>
                )}
              </button>
            </nav>

            {/* Action Kanan: Pasang PWA + Keranjang / Checkout */}
            <div className="flex shrink-0 items-center gap-2">
              <div className="hidden md:block">
                <PWAInstallButton />
              </div>

              {activeTab === 'toko' && (
                <button
                  type="button"
                  onClick={() => setIsCheckoutOpen((prev) => !prev)}
                  aria-label="Buka halaman Checkout dan Keranjang"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-slate-900 px-2.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 sm:min-h-[44px] sm:gap-2 sm:px-4 sm:text-sm"
                >
                  <ShoppingCart className="h-4 w-4 shrink-0" />
                  <span className="hidden sm:inline">
                    {isCheckoutOpen ? 'Katalog' : 'Checkout'}
                  </span>
                  <span className="inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-md bg-blue-600 px-1.5 text-[11px] font-bold text-white tabular-nums">
                    {totalCartCount}
                  </span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-8">
          <div className="mb-4 flex justify-end empty:hidden md:hidden">
            <PWAInstallButton />
          </div>

          {activeTab === 'toko' ? (
            <ShopView
              products={products}
              cartItems={cartItems}
              isCheckoutOpen={isCheckoutOpen}
              onOpenCheckout={() => setIsCheckoutOpen(true)}
              onCloseCheckout={() => setIsCheckoutOpen(false)}
              onAddToCart={handleAddToCart}
              onUpdateQuantity={handleUpdateQuantity}
              onRemoveItem={handleRemoveItem}
              onOrderPlaced={handleOrderPlaced}
            />
          ) : (
            <SellerTabView
              isUnlocked={sellerUnlocked}
              onUnlock={() => setSellerUnlocked(true)}
              onLock={() => setSellerUnlocked(false)}
              orders={orders}
              products={products}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onDeleteOrder={handleDeleteOrder}
              onAddProduct={handleAddProduct}
              onDeleteProduct={handleDeleteProduct}
            />
          )}
        </main>

        {/* Quiet Footer */}
        <footer className="border-t border-slate-200 bg-white py-5">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-1.5 px-4 text-center text-xs text-slate-500 sm:flex-row sm:px-6 sm:text-left">
            <span>© {new Date().getFullYear()} Toko Online Kiel · Bantul, Yogyakarta</span>
            <span>COD Kurir Toko &amp; J&amp;T Express · Transfer DANA 0895-3209-50607</span>
          </div>
        </footer>

        <OfflineIndicator />
      </div>
    </ErrorBoundary>
  );
}
