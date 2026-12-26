# Security Specification — Diversion Transient House Firestore Rules

## 1. Data Invariants
1. **PII Isolation (`bookings/{bookingId}`):** Guest names, mobile numbers, emails, and notes are strictly readable only by the authenticated owner (`resource.data.userId == request.auth.uid`) or a verified admin (`diversionvigan@gmail.com` with `email_verified == true` or UID present in `/admins/{uid}`).
2. **Verified Identity:** Every create/update/delete operation requires `request.auth != null && request.auth.token.email_verified == true`.
3. **Owner Integrity & Immutability:** On `bookings` and `roomLocks` creation, `userId` must equal `request.auth.uid`, `bookingId` must equal the path wildcard, and `status` must start as `'pending'`. `userId`, `bookingId`, and `createdAt` are immutable on update.
4. **Atomic Pairing:** Creating or cancelling a `bookings/{bookingId}` document requires the paired `roomLocks/{bookingId}` document to be created/updated atomically in the same batch with matching `roomId`, `checkIn`, `checkOut`, `userId`, and `status`.
5. **Non-PII Availability (`roomLocks/{bookingId}`):** Contains zero PII fields (`guestName`, `guestPhone`, `guestEmail`, `notes` are forbidden). `list` queries are restricted to active `'pending'` / `'confirmed'` locks or the user's own / admin's locks.
6. **Temporal Integrity:** `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
7. **Strict Keys & Bounds:** Every document enforces `keys().hasAll([...]) && keys().hasOnly([...])` and exact type, enum, regex, and `.size()` limits synchronized with `firebase-blueprint.json`.
8. **Terminal State Locking:** Non-admin guests cannot modify a booking once its status leaves `'pending'` (i.e., `'confirmed'`, `'completed'`, `'cancelled'`), and may only transition `'pending' -> 'cancelled'`.
9. **Path Variable Hardening:** All single-document operations (`get`, `create`, `update`, `delete`) validate document IDs with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `size <= 128`).
10. **Admin RBAC (`admins/{adminId}`):** No user can self-assign admin privileges; only an existing verified admin can read or write `/admins/{adminId}`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated booking read:** Anonymous GET `/bookings/bk_1001` -> `PERMISSION_DENIED`.
2. **Cross-user booking read (PII leak):** User B GET `/bookings/bk_userA` -> `PERMISSION_DENIED`.
3. **Blanket booking list scrape:** User B LIST `/bookings` without `where('userId', '==', userB.uid)` -> `PERMISSION_DENIED`.
4. **Unverified email admin spoof:** User with `email: 'diversionvigan@gmail.com'`, `email_verified: false` GET `/bookings` -> `PERMISSION_DENIED`.
5. **Identity spoofing on create:** User A creates `/bookings/bk_spoof` with `userId: 'userB'` -> `PERMISSION_DENIED`.
6. **Shadow field injection:** User A creates `/bookings/bk_shadow` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
7. **Status shortcutting on create:** User A creates `/bookings/bk_conf` with `status: 'confirmed'` -> `PERMISSION_DENIED`.
8. **Orphaned booking without atomic roomLock:** User A creates `/bookings/bk_orphan` without batched `/roomLocks/bk_orphan` -> `PERMISSION_DENIED`.
9. **Forged client timestamp:** User A creates `/bookings/bk_time` with `createdAt: '2020-01-01T00:00:00Z'` -> `PERMISSION_DENIED`.
10. **Oversized ID poisoning:** User A creates `/bookings/<200-char-invalid-id>` -> `PERMISSION_DENIED`.
11. **Value poisoning on update:** User A cancels `/bookings/bk_userA` setting `status: 12345` or `totalAmount: 0` -> `PERMISSION_DENIED`.
12. **Self-assigned admin escalation:** User A creates `/admins/<userA.uid>` -> `PERMISSION_DENIED`.
