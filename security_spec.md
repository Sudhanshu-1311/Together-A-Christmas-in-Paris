# Stage 3 Security Specification – Together: A Christmas in Paris

## 1. Core Data Invariants
1. **Owner-Only PII Isolation (`/users/{userId}`)**: A player's profile (including email, saved position, avatar customization, and preferences) can ONLY be read, created, or updated by the verified authenticated user whose `request.auth.uid == userId`. No `list` queries are allowed on `/users`.
2. **Permanent Avatar Role Binding**: A user account stores `role` (`BOYFRIEND` or `GIRLFRIEND`). Once linked to a private couple room (`roomId != ""`), `role` becomes immutable so the Boyfriend account always controls the male avatar and the Girlfriend account always controls the female avatar.
3. **Zero-Trust Private Couple Room (`/rooms/{roomId}`)**:
   - No user can `list` `/rooms`.
   - Non-members CANNOT `get` any `/rooms/{roomId}` document.
   - A second partner can ONLY join an empty opposite-role slot (`boyfriendUid == ""` or `girlfriendUid == ""`) by supplying the exact room passcode (`joinAttemptCode == existing().passcode`).
   - Once both slots are filled (`boyfriendUid != ""` and `girlfriendUid != ""`), no unauthorized third user can read, join, or write to the room.
4. **Live Partner Presence Subcollection (`/rooms/{roomId}/presence/{userId}`)**:
   - Master-gated by `isParentRoomMember(roomId)` so ONLY verified Boyfriend/Girlfriend members of that private room can read or write presence documents.
   - Zero `list` access (`allow list: if false`); each client subscribes directly to its paired partner's document via `get`.
   - Each member can ONLY create, update, or delete their own presence doc (`request.auth.uid == userId`), with role immutable and matching their `/users/{uid}` account role.
5. **Strict Validation & Temporal Integrity**: Every string enforces `.size()` limits, every ID enforces `^[a-zA-Z0-9_\-]+$`, every document enforces `hasAll` + `hasOnly` (blocking shadow/ghost fields), and every `createdAt` / `updatedAt` enforces `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unverified Email Spoof**: Write to `/users/{uid}` when `email_verified == false`.
2. **Cross-User PII Read**: Authenticated user B calls `get(/users/{uidA})`.
3. **User Collection Scraping**: Authenticated user calls `list(/users)`.
4. **Ghost Field Injection (Shadow Update)**: Updating `/users/{uid}` or `/rooms/{roomId}/presence/{uid}` with extra field `isAdmin: true`.
5. **Role Hijack While Paired**: Changing `role` on `/users/{uid}` while `roomId` is non-empty, or spoofing partner `role` in `presence`.
6. **Orphan Room Binding**: Setting `roomId` on `/users/{uid}` to a non-existent room ID.
7. **Room Enumeration**: Calling `list(/rooms)` or `list(/rooms/{roomId}/presence)`.
8. **Stranger Room / Presence Read**: Non-member calling `get(/rooms/{roomId})` or `get(/rooms/{roomId}/presence/{uid})`.
9. **Wrong Passcode Join**: Non-member attempting to claim empty partner slot with wrong `joinAttemptCode`.
10. **Third-Party Hijack of Full Room**: Third user attempting to overwrite `boyfriendUid` or `girlfriendUid` after both slots are filled, or writing another player's `presence/{partnerUid}` doc.
11. **Value Poisoning / Denial of Wallet**: Writing a 2KB string into `roomName` or out-of-bounds numbers into `gardenWaterLevel: 999` or `presence.x: 9999`.
12. **Timestamp Forgery / Creator Tampering**: Updating a room or presence doc while changing `creatorUid`, `createdAt`, or sending a backdated client timestamp instead of `request.time`.

