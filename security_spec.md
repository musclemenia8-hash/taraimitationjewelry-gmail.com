# Tara Imitation Jewelry – Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: All unspecified document paths deny read and write (`match /{document=**}`).
2. **Admin Privileges**: Only verified admins (`request.auth != null && request.auth.token.email_verified == true` matching bootstrapped owner email or `/admins/{uid}`) may create, modify, or delete `categories`, `products`, `storeSettings`, `admins`, or moderate `reviews` / view `orderIntents`.
3. **Review Moderation Integrity**: Unauthenticated or non-admin visitors may submit a review ONLY with `approved == false`, bounded text lengths, and rating in `[1..5]`. Public reads (`get` and `list`) on `reviews` are strictly constrained to `resource.data.approved == true` (or `isAdmin()`).
4. **PII Isolation on Order Intents**: `orderIntents` contains customer name, phone, and physical address. Visitors may create an order intent ONLY with `status == 'whatsapp_initiated'` and valid bounded fields; `read`, `list`, `update`, and `delete` are strictly locked to `isAdmin()`.
5. **User Subcollections**: `/users/{userId}/cart/{itemId}` and `/users/{userId}/wishlist/{itemId}` are strictly owned by `request.auth.uid == userId` with verified email.
6. **Path ID & Payload Guarding**: Every single-doc rule checks `isValidId()` and strict `keys().hasAll()` / `keys().hasOnly()` and `.size()` limits to prevent shadow fields and resource exhaustion.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Product Create**: Admin or non-admin sends `{ ..., isFeaturedHack: true }` -> Rejected by `hasOnly()`.
2. **Unverified Admin Email Spoof**: Request with `email: "musclemenia8@gmail.com"` and `email_verified: false` -> Rejected by `isAdmin()`.
3. **Self-Approved Public Review**: Public visitor creates review with `{ approved: true }` -> Rejected (`incoming().approved == false`).
4. **Unapproved Review Scraping (`list`)**: Public visitor queries `reviews` without `where('approved', '==', true)` -> Rejected by `resource.data.approved == true`.
5. **PII Extraction on Order Intents (`get`/`list`)**: Non-admin authenticated user attempts `get` or `list` on `/orderIntents/{id}` -> Rejected (Admin only).
6. **Order Status Spoofing on Create**: Visitor creates `/orderIntents/{id}` with `status: "confirmed"` -> Rejected (`incoming().status == 'whatsapp_initiated'`).
7. **ID Poisoning**: Creating a document with 200-char ID or invalid characters `../admin` -> Rejected by `isValidId()`.
8. **Payload Bloat (Denial of Wallet)**: Submitting a 50KB `comment` in `reviews` or 50KB `address` in `orderIntents` -> Rejected by `.size()` checks.
9. **Cross-User Cart Tampering**: User A tries to read/write `/users/userB/cart/CAT-01-P001` -> Rejected by `isOwner(userId)`.
10. **Self-Promotion to Admin**: Non-admin user tries to create `/admins/{myUid}` -> Rejected (only existing/bootstrapped admin can write `/admins`).
11. **Value Poisoning on Update**: Updating a review `rating` to `"five"` or `99` -> Rejected by `isValidReview(incoming())`.
12. **Terminal Status Tampering**: Non-admin attempts to update `/orderIntents/{id}` -> Rejected (only admin can update order intents).
