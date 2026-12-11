import { useCallback, useEffect, useMemo, useState } from 'react';
import { ShoppingCart } from 'lucide-react';
import { BuyerView } from './components/BuyerView';
import { CartDrawer } from './components/CartDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SellerView } from './components/SellerView';
import type { CartItem, Product } from './types';

type ActiveTab = 'pembeli' | 'penjual';

const ACTIVE_ORDER_STORAGE_KEY = 'kiel_active_order_id';
const CART_STORAGE_KEY = 'kiel_cart_items';

function loadInitialActiveOrderId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_ORDER_STORAGE_KEY);
  } catch {
    return null;
  }
}

function loadInitialCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('pembeli');
  const [sellerUnlocked, setSellerUnlocked] = useState(false);

  const [cartItems, setCartItems] = useState<CartItem[]>(loadInitialCart);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(loadInitialActiveOrderId);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [cartItems]);

  const totalCartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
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

  const handleToggleSelect = useCallback((productId: string) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, selected: !item.selected } : item
      )
    );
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

  const handleOrderCreated = useCallback((orderId: string, purchasedProductIds: string[]) => {
    try {
      window.localStorage.setItem(ACTIVE_ORDER_STORAGE_KEY, orderId);
    } catch {
      // Ignore storage error
    }
    setActiveOrderId(orderId);
    setCartItems((prev) =>
      prev.filter((item) => !purchasedProductIds.includes(item.product.id))
    );
    setIsCartOpen(false);
  }, []);

  const handleStartNewOrder = useCallback(() => {
    try {
      window.localStorage.removeItem(ACTIVE_ORDER_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
    setActiveOrderId(null);
  }, []);

  return (
    <ErrorBoundary>
      <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
        {/* Top Bar Navigation (2 Tabs: Pembeli & Penjual + Keranjang) */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:h-16 sm:gap-6 sm:px-6">
            {/* Zone 1: Brand Wordmark */}
            <button
              type="button"
              onClick={() => setActiveTab('pembeli')}
              className="min-w-0 truncate text-left font-display text-sm font-extrabold tracking-tight text-slate-900 sm:text-lg sm:shrink-0"
            >
              Toko Online Kiel
            </button>

            {/* Zone 2: 2 Navigation Tabs */}
            <nav
              aria-label="Navigasi utama"
              className="flex shrink-0 items-center gap-0.5 rounded-xl bg-slate-100 p-1 sm:gap-1"
            >
              <button
                type="button"
                onClick={() => setActiveTab('pembeli')}
                className={`min-h-[36px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:min-h-[38px] sm:px-4 sm:text-sm ${
                  activeTab === 'pembeli'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pembeli
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('penjual')}
                className={`min-h-[36px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:min-h-[38px] sm:px-4 sm:text-sm ${
                  activeTab === 'penjual'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Penjual
              </button>
            </nav>

            {/* Zone 3: Primary Action (Keranjang + Install PWA) */}
            <div className="flex shrink-0 items-center gap-2">
              <div className="hidden sm:block">
                <PWAInstallButton />
              </div>
              {activeTab === 'pembeli' && (
                <button
                  type="button"
                  disabled={Boolean(activeOrderId)}
                  onClick={() => setIsCartOpen(true)}
                  aria-label="Buka Keranjang"
                  className="relative inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 px-2.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 whitespace-nowrap shrink-0 sm:min-h-[44px] sm:gap-2 sm:px-4 sm:text-sm"
                >
                  <ShoppingCart className="h-4 w-4 shrink-0" />
                  <span className="hidden sm:inline">Keranjang</span>
                  <span className="inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-md bg-blue-600 px-1.5 text-[11px] font-bold text-white tabular-nums">
                    {totalCartCount}
                  </span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-9">
          <div className="mb-4 flex justify-end empty:hidden sm:hidden">
            <PWAInstallButton />
          </div>
          {activeTab === 'pembeli' ? (
            <BuyerView
              activeOrderId={activeOrderId}
              onAddToCart={handleAddToCart}
              onStartNewOrder={handleStartNewOrder}
            />
          ) : (
            <SellerView
              isUnlocked={sellerUnlocked}
              onUnlock={() => setSellerUnlocked(true)}
              onLock={() => setSellerUnlocked(false)}
            />
          )}
        </main>

        {/* Quiet Footer */}
        <footer className="border-t border-slate-200 bg-white py-5">
          <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-1.5 px-4 text-center text-xs text-slate-500 sm:flex-row sm:px-6 sm:text-left">
            <span>© {new Date().getFullYear()} Toko Online Kiel</span>
            <span>Pembayaran DANA · Pembaruan Pesanan Real-Time</span>
          </div>
        </footer>

        {/* Cart & Checkout Drawer */}
        <CartDrawer
          isOpen={isCartOpen}
          onClose={() => setIsCartOpen(false)}
          cartItems={cartItems}
          onToggleSelect={handleToggleSelect}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveItem={handleRemoveItem}
          onOrderCreated={handleOrderCreated}
        />

        {/* Offline Connectivity Toast */}
        <OfflineIndicator />
      </div>
    </ErrorBoundary>
  );
}
