# House of Rashid — Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every undefined Firestore path fails closed (`allow read, write: if false`).
2. **Verified Identity**: Every authenticated write requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Owner Binding & Anti-Spoofing**: All user-owned documents (`reviews`, `orders`, `contactMessages`, `newsletterSubscribers`, `users/{userId}/...`) must bind `userId == request.auth.uid` on creation and preserve `userId` immutability on updates.
4. **Master Gate on Subcollections**: `orders/{orderId}/items/{itemId}` verifies parent `/orders/{orderId}` ownership (`userId == request.auth.uid || isAdmin()`) using `get()` / `getAfter()`.
5. **Atomicity Guarantee**: Creating an `/orders/{orderId}` item requires `/orders/{orderId}` to exist (or `existsAfter` within the same atomic `writeBatch`), and `/orderTracking/{trackingId}` creation requires `existsAfter` on its parent `/orders/{orderId}`.
6. **PII Isolation**: User contact/shipping details (`users/{userId}/private/profile`), `/orders/{orderId}`, `/contactMessages/{messageId}`, and `/newsletterSubscribers/{subscriberId}` are readable ONLY by the document owner or `isAdmin()`. Public order status checks read ONLY non-PII `/orderTracking/{trackingId}` (single-document `get`, never `list`).
7. **Terminal State Locking**: Once an order reaches `Delivered` or `Cancelled`, non-admin clients cannot mutate `orders/{orderId}` or `orderTracking/{trackingId}`.
8. **Strict Key & Size Whitelists**: Every entity enforces `hasAll` + `hasOnly` on `create`, action-scoped `affectedKeys().hasOnly(...)` on `update`, `.size()` limits on every string and bounded array, and `request.time` server timestamp equality.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Order**: Creating `/orders/{orderId}` with extra ghost field `isPaidOverride: true` -> `PERMISSION_DENIED` (`hasOnly` rejects).
2. **Identity Spoofing on Review**: Creating `/reviews/{reviewId}` with `userId: "victim-uid"` -> `PERMISSION_DENIED` (`userId == request.auth.uid` fails).
3. **Role Self-Escalation**: Non-admin creating `/admins/{uid}` -> `PERMISSION_DENIED` (`isAdmin()` fails).
4. **Unverified Email Spoofing**: Request claiming admin email with `email_verified: false` -> `PERMISSION_DENIED`.
5. **ID Poisoning**: Creating `/reviews/<200-char-junk>` -> `PERMISSION_DENIED` (`isValidId` fails).
6. **Product Catalog Tampering**: Non-admin updating `/products/1` price to `1` -> `PERMISSION_DENIED`.
7. **Cross-Tenant PII Read**: Authenticated Customer B reading Customer A's `/users/custA/private/profile` or `/orders/orderA` -> `PERMISSION_DENIED`.
8. **Blanket Order List Scraping**: Authenticated Customer B querying `/orders` without `where('userId', '==', uid)` -> `PERMISSION_DENIED`.
9. **Terminal State Tampering**: Customer updating `/orders/{orderId}` after status reaches `Delivered` -> `PERMISSION_DENIED`.
10. **Orphaned Order Item**: Creating `/orders/missingOrder/items/item1` without parent order -> `PERMISSION_DENIED` (`exists` / `existsAfter` fails).
11. **Timestamp Forgery**: Submitting `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` -> `PERMISSION_DENIED` (`== request.time` fails).
12. **Unbounded Array / Type Poisoning on Product**: Admin/attacker submitting `imageUrls` with `size() > 10` or non-string element `[123]` -> `PERMISSION_DENIED`.
