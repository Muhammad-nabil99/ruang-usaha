# Security Specification — Ruang Usaha

## 1. Data Invariants
1. **Strict Tenant Isolation & Super Admin Oversight**: Every user profile (`/users/{userId}`) and every business record (`/users/{userId}/records/{recordId}`) belongs exclusively to one authenticated, email-verified user (`request.auth.uid == userId` and `resource.data.ownerId == request.auth.uid`). Cross-user read/list is strictly denied for standard users and permitted read-only exclusively for verified Super Admins (`isSuperAdmin()`).
2. **Master Gate Parent Existence**: A record in `/users/{userId}/records/{recordId}` cannot be created or updated unless the parent `/users/{userId}` document exists.
3. **Verified Identity Enforcement**: All business record operations and Super Admin operations require `request.auth.token.email_verified == true`.
4. **Privilege Escalation Prevention**: Only verified Super Admins (`infodikbudsultra@gmail.com` or existing `/admins/{uid}` members) can list `/admins` or grant/revoke Super Admin documents in `/admins/{adminId}`. Standard users cannot self-assign admin roles in `/admins` or `/users`.
5. **Immutable Ownership & Identity**: `ownerId`, `ref_id`, `kind`, and `createdAt` cannot be modified after creation.
6. **Terminal Void State Locking**: Once `voided == true`, a record cannot be un-voided or modified (`update` is denied).
7. **Server Timestamp Integrity**: `createdAt` and `updatedAt` must strictly equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads

| # | Attack Vector | Target Path | Expected Result |
| --- | --- | --- | --- |
| 1 | Unauthenticated read/write | `/users/userA/records/rec1` | `PERMISSION_DENIED` |
| 2 | Unverified email write or spoofed admin email (`email_verified: false`) | `/users/userA` or `/users` | `PERMISSION_DENIED` |
| 3 | Cross-tenant read (`userB` reads `userA` profile/records) | `/users/userA/records/rec1` | `PERMISSION_DENIED` |
| 4 | Cross-tenant list (`userB` lists `users` or `userA` records) | `/users` or `/users/userA/records` | `PERMISSION_DENIED` |
| 5 | Identity spoofing (`userA` writes `ownerId: "userB"`) | `/users/userA/records/rec1` | `PERMISSION_DENIED` |
| 6 | Self-assigned admin escalation (`userA` writes `/admins/userA` or injects `isAdmin: true`) | `/admins/userA` or `/users/userA` | `PERMISSION_DENIED` |
| 7 | Path ID poisoning (`recordId` > 128 chars or containing invalid symbols) | `/users/userA/records/bad$id` | `PERMISSION_DENIED` |
| 8 | Client-forged timestamps (`createdAt` != `request.time`) | `/users/userA/records/rec1` | `PERMISSION_DENIED` |
| 9 | Mutating immutable fields (`ownerId`, `kind`, `ref_id`, `createdAt`) | `/users/userA/records/rec1` | `PERMISSION_DENIED` |
| 10 | Reversing terminal `voided` state (`voided: true` -> `false`) | `/users/userA/records/rec1` | `PERMISSION_DENIED` |
| 11 | Type/size poisoning (`name` > 200 chars or `buy` as string) | `/users/userA/records/rec1` | `PERMISSION_DENIED` |
| 12 | Unbounded list poisoning (`items` > 200 elements or `items[0]` non-map) | `/users/userA/records/rec1` | `PERMISSION_DENIED` |
