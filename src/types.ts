import type { Timestamp } from 'firebase/firestore';

export interface Product {
  id: string;
  name: string;
  price: number;
  description: string;
  imageBase64: string;
  createdAt: Timestamp | null;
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

export type OrderStatus = 'Menunggu Balasan' | 'Siap';

export interface Order {
  id: string;
  items: OrderItem[];
  totalPrice: number;
  buyerName: string;
  buyerPhone: string;
  buyerAddress: string;
  buyerNote: string;
  paymentProofBase64: string;
  status: OrderStatus;
  reviewSubmitted: boolean;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface Review {
  id: string;
  orderId: string;
  buyerName: string;
  productNames: string;
  rating: number;
  comment: string;
  createdAt: Timestamp | null;
}
