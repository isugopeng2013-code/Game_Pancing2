# Security Specification — Kampung Pisang: Angler's Legend

## Phase 0: Critical Invariants
1. **Strict Default-Deny**: All unmatched collections/documents are denied (`allow read, write: if false`).
2. **Zero PII in Public Leaderboard**: `/leaderboard/{userId}` contains ONLY `uid`, `displayName`, `avatarData`, `score`, `totalLanded`, `heaviestKg`, `bestFishName`, `updatedAt`. Never email, phone, token, or address.
3. **Owner-Only Writes with Verified Email**: Both `/leaderboard/{userId}` and `/players/{userId}` require `request.auth != null`, `request.auth.uid == userId`, and `request.auth.token.email_verified == true` for create/update/delete.
4. **Private Player Docs**: `/players/{userId}` is strictly owner-only for `get`, `list`, `create`, `update`, and `delete`.
5. **Exact Schema & Bounds Validation**:
   - `hasAll` & `hasOnly` on create; `affectedKeys().hasOnly(...)` on update.
   - `uid` immutable and matches `userId` path param.
   - `displayName` trimmed/non-empty string (`2 <= size <= 28`).
   - `avatarData` restricted to `data:image/(jpeg|png|svg+xml).*`, `https://.*`, or `/assets/.*` with `size <= 16000`.
   - Numeric bounds: `0 <= score <= 100000000`, `0 <= totalLanded <= 1000000`, `0 <= heaviestKg <= 500`, `0 <= coinsRm <= 100000000`.
   - `updatedAt == request.time` enforced on every write.
6. **Valid List Queries**: `/leaderboard/{userId}` allows public `get` and `list` only when `resource.data` invariants hold (`score >= 0 && displayName is string && displayName.size() >= 2`).

## Phase 1: Dirty Dozen Attack Payloads (Prevented)
1. Unauthenticated write to `/leaderboard/fake_user` -> denied (`!isSignedIn()`).
2. Cross-user overwrite `/leaderboard/otherUid` while signed in as `attackerUid` -> denied (`!isOwner(userId)`).
3. Unverified email write -> denied (`!email_verified`).
4. Cross-user read of `/players/otherUid` -> denied.
5. Injecting extra PII field (`email`, `isAdmin`) into `/leaderboard/{uid}` -> denied (`hasOnly`).
6. Changing `uid` field on update -> denied (`incoming().uid == existing().uid`).
7. Massive Base64 avatar bomb (e.g., 500KB string) -> denied (`size() <= 16000`).
8. XSS `javascript:` URI in `avatarData` -> denied by regex match.
9. Negative or absurdly inflated `score` (e.g., `-1` or `1e15`) -> denied by numeric bounds.
10. Backdated/spoofed `updatedAt` timestamp -> denied (`updatedAt == request.time`).
11. Unbounded collection scan on `/players` -> denied (`allow list: if isOwner(userId)`).
12. Accessing unknown collection `/admins/doc` -> denied by catch-all rule.
