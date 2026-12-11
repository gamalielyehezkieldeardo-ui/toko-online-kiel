# Security Specification — Toko Online Kiel

## 1. Data Invariants
1. **Product Integrity**: Every product in `/products/{productId}` must have a valid ID (`^[a-zA-Z0-9_\-]+$`, max 128 chars), non-empty `name` (<= 120 chars), positive `price` (`> 0` and `<= 1000000000`), bounded `description` (<= 1000 chars), bounded `imageBase64` (`<= 600000` chars), and server-verified `createdAt == request.time`. No arbitrary extra keys allowed.
2. **Order Creation Integrity**: Every order in `/orders/{orderId}` must initialize with `status == "Menunggu Balasan"` and `reviewSubmitted == false`. `items` must be a non-empty bounded list (`1..20`) whose first item is a map containing `productId`, `name`, `price`, `quantity`. `totalPrice > 0`. `createdAt` and `updatedAt` must equal `request.time`.
3. **Order State Machine & Terminal Locking**:
   - Transitions allowed ONLY:
     - `"Menunggu Balasan"` -> `"Siap"` (only `status` and `updatedAt` may change).
     - `"Siap"` (`reviewSubmitted == false`) -> `reviewSubmitted == true` (only `reviewSubmitted` and `updatedAt` may change).
   - Once `status == "Siap"` and `reviewSubmitted == true`, the order is terminally locked and cannot be modified.
4. **Review Relational Invariant**: A review in `/reviews/{reviewId}` can ONLY be created when `orderId` references an existing order in `/orders/{orderId}` whose `status == "Siap"`, `rating` is an integer between `1` and `5`, and `comment` is `1..1000` chars.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Shadow Field on Product**: `{ name: "Kaos", price: 50000, description: "OK", imageBase64: "data:image/jpeg;base64,abc1234567", createdAt: serverTimestamp, isFeatured: true }` -> Rejected by `hasOnly`.
2. **Negative Product Price**: `{ name: "Kaos", price: -100, description: "OK", imageBase64: "data:image/jpeg;base64,abc1234567", createdAt: serverTimestamp }` -> Rejected by `price > 0`.
3. **Oversized Product Image (> 600KB)**: `{ name: "Kaos", price: 50000, description: "OK", imageBase64: "<600001 chars>", createdAt: serverTimestamp }` -> Rejected by `size() <= 600000`.
4. **Resource Poisoning via Malformed Document ID**: Writing to `/products/../../admin/hacked` or 200-char ID -> Rejected by `isValidId()`.
5. **Order State Shortcutting**: Creating order directly with `status: "Siap"` -> Rejected by `data.status == 'Menunggu Balasan'`.
6. **Order Pre-Marked Reviewed**: Creating order with `reviewSubmitted: true` -> Rejected by `data.reviewSubmitted == false`.
7. **Unbounded Order Items Array**: Creating order with 25 items -> Rejected by `items.size() <= 20`.
8. **Spoofed Server Timestamp on Order**: Creating order with client-forged `createdAt` -> Rejected by `createdAt == request.time`.
9. **Mutating Order Price on Status Update**: Updating order from `"Menunggu Balasan"` to `"Siap"` while altering `totalPrice` -> Rejected by `affectedKeys().hasOnly(['status', 'updatedAt'])`.
10. **Reverting Order Status**: Updating order from `"Siap"` back to `"Menunggu Balasan"` -> Rejected by state transition check.
11. **Orphan Review Creation**: Creating review with non-existent `orderId: "fake_order_999"` -> Rejected by `exists(/orders/fake_order_999)`.
12. **Premature Review Creation / Out-of-Range Rating**: Creating review for an order still `"Menunggu Balasan"`, or with `rating: 6` or `rating: 4.5` -> Rejected by `status == 'Siap'` and `rating is int && rating >= 1 && rating <= 5`.
