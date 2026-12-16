# Burnstore Security Specification (Payload-First TDD)

## 1. Data Invariants
1. **Product Integrity**: Only verified admins may create, delete, or edit product metadata, prices, descriptions, or Qikink SKUs. Verified customers may only decrement existing variant stock counts atomically during checkout.
2. **PII Isolation**: `/users/{userId}` and `/orders/{orderId}` contain customer emails, mobile numbers, `pincode`, and street addresses; neither `get` nor `list` is ever permitted for non-owners or unauthenticated callers.
3. **Payment & Pricing Integrity**: `shippingFee` must equal `0` when `subtotal >= 999` and `69` otherwise, and `total == subtotal + shippingFee`. COD orders start as `status: "pending_fulfillment"` with `paymentStatus: "cod"` and `paid: false`; Razorpay orders start as `status: "awaiting_payment"` with `paymentStatus: "pending"` and `paid: false`.
4. **Immutable Ownership & Timestamps**: `userId` and `createdAt` cannot be modified after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. **Terminal State Locking**: Orders in `delivered` or `cancelled` cannot be modified by non-admins.
6. **Verified Admin Gate**: Admin privileges require `request.auth.token.email_verified == true` alongside either `/admins/{uid}` membership or the bootstrapped owner email (`burnster1826@gmail.com`).
7. **Admin REST API Isolation**: All `/api/admin/*` endpoints require a constant-time `Authorization: Bearer <ADMIN_API_TOKEN>` check read from server `process.env.ADMIN_API_TOKEN`, never hardcoded or exposed to the browser.

## 2. Dirty Dozen Adversarial Payloads
1. **Identity Spoofing on Order**: Customer A submits `{ userId: "victim-uid", ... }` -> `PERMISSION_DENIED` (`incoming().userId == request.auth.uid`).
2. **Shadow Field Injection**: Customer includes `isAdmin: true` or `discountApplied: 999` on `/users` or `/orders` -> `PERMISSION_DENIED` (`hasOnly(...)` gate).
3. **Price / Shipping Tampering**: Customer submits `{ subtotal: 349, shippingFee: 0, total: 349 }` -> `PERMISSION_DENIED` (`shippingFee == 69` enforced).
4. **Fake Paid COD Order**: Customer creates a `cod` order with `{ paid: true, status: "delivered" }` -> `PERMISSION_DENIED`.
5. **Stock Inflation Attack**: Non-admin customer updates `/products/p0` setting `variants.S: 999` -> `PERMISSION_DENIED` (`variants[k] <= existing().variants[k]`).
6. **Product Price Tampering**: Non-admin customer updates `/products/p0` setting `price: 1` -> `PERMISSION_DENIED` (`affectedKeys().hasOnly(['variants', 'updatedAt'])`).
7. **PII Scraping via List**: Customer queries `/orders` without `where('userId', '==', uid)` -> `PERMISSION_DENIED` (`allow list` checks `existing().userId == request.auth.uid || isAdmin()`).
8. **Cross-User Order Read**: Customer A calls `get(/orders/order-of-user-b)` -> `PERMISSION_DENIED`.
9. **Self-Admin Escalation**: Customer creates `/admins/{myUid}` -> `PERMISSION_DENIED` (`isAdmin()` required).
10. **Email Spoofing**: Unverified account (`email_verified: false`) claims owner email -> `PERMISSION_DENIED` (`email_verified == true` required).
11. **ID Poisoning**: Write with a 500-char or slash-containing document ID -> `PERMISSION_DENIED` (`isValidId()`).
12. **Terminal State Re-opening**: Customer attempts to revert a `delivered` or `cancelled` order back to `pending_fulfillment` -> `PERMISSION_DENIED`.
