import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { Check, Loader2, PackageOpen, Plus } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Order, Product } from '../types';
import { formatRupiah } from '../utils/formatters';
import { ActiveOrderView } from './ActiveOrderView';
import { ProductImage } from './ProductImage';

interface BuyerViewProps {
  activeOrderId: string | null;
  onAddToCart: (product: Product) => void;
  onStartNewOrder: () => void;
}

export const BuyerView: React.FC<BuyerViewProps> = ({
  activeOrderId,
  onAddToCart,
  onStartNewOrder,
}) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [activeOrder, setActiveOrder] = useState<Order | null>(null);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Real-time listener untuk daftar produk
  useEffect(() => {
    const productsQuery = query(
      collection(db, 'products'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      productsQuery,
      (snapshot) => {
        const list: Product[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name ?? ''),
            price: Number(data.price ?? 0),
            description: String(data.description ?? ''),
            imageBase64: String(data.imageBase64 ?? ''),
            createdAt: data.createdAt ?? null,
          };
        });
        setProducts(list);
        setLoadingProducts(false);
      },
      (error) => {
        setLoadingProducts(false);
        try {
          handleFirestoreError(error, OperationType.LIST, 'products');
        } catch {
          setErrorMsg('Gagal memuat daftar produk. Periksa koneksi internet Anda.');
        }
      }
    );

    return unsubscribe;
  }, []);

  // Real-time listener untuk pesanan aktif pembeli
  useEffect(() => {
    if (!activeOrderId) {
      setActiveOrder(null);
      setLoadingOrder(false);
      return;
    }

    setLoadingOrder(true);
    const orderRef = doc(db, 'orders', activeOrderId);

    const unsubscribe = onSnapshot(
      orderRef,
      (snapshot) => {
        if (!snapshot.exists()) {
          setActiveOrder(null);
          setLoadingOrder(false);
          onStartNewOrder();
          return;
        }
        const data = snapshot.data();
        setActiveOrder({
          id: snapshot.id,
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
        });
        setLoadingOrder(false);
      },
      (error) => {
        setLoadingOrder(false);
        try {
          handleFirestoreError(error, OperationType.GET, `orders/${activeOrderId}`);
        } catch {
          setErrorMsg('Gagal memantau status pesanan.');
        }
      }
    );

    return unsubscribe;
  }, [activeOrderId, onStartNewOrder]);

  const handleAdd = (product: Product) => {
    onAddToCart(product);
    setAddedId(product.id);
    setTimeout(() => {
      setAddedId((curr) => (curr === product.id ? null : curr));
    }, 1200);
  };

  if (errorMsg) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
        {errorMsg}
      </div>
    );
  }

  // Jika pembeli memiliki pesanan aktif, tetap berada di halaman status pesanan
  if (activeOrderId) {
    if (loadingOrder) {
      return (
        <div className="flex flex-col items-center justify-center py-20 text-slate-500">
          <Loader2 className="h-7 w-7 animate-spin text-slate-700" />
          <p className="mt-3 text-sm font-medium">Memuat status pesanan Anda...</p>
        </div>
      );
    }

    if (activeOrder) {
      return <ActiveOrderView order={activeOrder} onStartNewOrder={onStartNewOrder} />;
    }
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Storefront Intro */}
      <section className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:gap-4 sm:pb-6">
        <div className="max-w-xl">
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 sm:text-3xl text-balance">
            Katalog Toko Online Kiel
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            Pilih produk kebutuhan Anda, isi alamat pengiriman, dan lakukan pembayaran praktis via DANA.
          </p>
        </div>
        {products.length > 0 && (
          <p className="shrink-0 text-xs font-medium text-slate-500 tabular-nums">
            {products.length} produk tersedia
          </p>
        )}
      </section>

      {/* Catalog Grid / Empty State */}
      {loadingProducts ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4"
            >
              <div className="aspect-[4/3] w-full animate-pulse rounded-xl bg-slate-100" />
              <div className="mt-4 h-5 w-2/3 animate-pulse rounded bg-slate-100" />
              <div className="mt-2 h-4 w-full animate-pulse rounded bg-slate-100" />
              <div className="mt-5 h-11 w-full animate-pulse rounded-xl bg-slate-100" />
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center sm:py-16">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <PackageOpen className="h-7 w-7 stroke-[1.5]" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
            Belum ada produk tersedia
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
            Penjual belum menambahkan produk ke katalog saat ini. Produk baru akan muncul di sini
            secara otomatis.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
          {products.map((product) => {
            const justAdded = addedId === product.id;
            return (
              <article
                key={product.id}
                className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <ProductImage
                    src={product.imageBase64}
                    alt={product.name}
                    className="transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>

                <div className="flex flex-1 flex-col p-4 sm:p-5">
                  <div className="flex-1">
                    <h2 className="font-display text-base font-bold text-slate-900 line-clamp-2 break-words">
                      {product.name}
                    </h2>
                    {product.description && (
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600 line-clamp-2 break-words">
                        {product.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-4 sm:mt-5">
                    <p className="font-display text-lg font-extrabold text-slate-900 tabular-nums">
                      {formatRupiah(product.price)}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleAdd(product)}
                      className={`mt-3 inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                        justAdded
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-900 text-white hover:bg-slate-800'
                      }`}
                    >
                      {justAdded ? (
                        <>
                          <Check className="h-4 w-4" />
                          <span>Ditambahkan</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-4 w-4" />
                          <span>Masukkan Keranjang</span>
                        </>
                      )}
                    </button>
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
