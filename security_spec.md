# Gavi AI Marketing v2.0 — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Isolation**: Every user profile (`/users/{userId}`) is strictly readable and writable only by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`). No blanket `list` is allowed on `/users`.
2. **Master Gate Workspace Ownership (Client Tenant Isolation)**: Every workspace (`/workspaces/{workspaceId}`) belongs to an explicit `ownerId == request.auth.uid`. Every subcollection document (`knowledgeFiles`, `agentRuns`, `deliverables`, `interruptions`, `leads`, `morningBriefs`, `competitors`, `marketSignals`, `campaigns`, `mediaOutreach`, `vaultKeys`) MUST match BOTH the parent workspace's `ownerId` (verified via `get()` on single-doc ops) AND contain matching `ownerId == request.auth.uid` and `workspaceId == workspaceId`.
3. **Encrypted Vault Boundary**: `/workspaces/{workspaceId}/vaultKeys/{keyId}` ONLY stores AES-256-GCM encrypted ciphertext (`ciphertext`, `iv`, `authTag`, `algorithm == 'AES-256-GCM'`) and `maskedPreview`. Plaintext keys are strictly rejected by schema `hasOnly` rules and never persisted to Firestore or browser storage.
4. **Immutable Ownership & Temporal Integrity**: `ownerId`, `workspaceId`, and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on update.
5. **Terminal State Locking**:
   - `Deliverable`: Once `status` reaches `'published'` or `'rejected'`, it is locked from further mutations.
   - `Interruption`: Once `status` reaches `'resolved'` or `'dismissed'`, it is locked from further mutations.
   - `Lead`: Once `stage` reaches `'closed_won'` or `'unsubscribed'`, it is locked from further mutations.
   - `LocalMediaOutreach`: Once `status` reaches `'sent'` or `'rejected'`, it is locked from further mutations.
   - `VaultedApiKey`: Once `status` reaches `'revoked'`, it is locked from reactivation.
6. **Query Enforcer (No `get()` in `allow list`)**: Every `allow list` rule enforces `resource.data.ownerId == request.auth.uid` directly on `resource.data` without `get()` or `exists()` calls.
7. **Strict Schema & Size Guards**: Every `create` checks `keys().hasAll(...) && keys().hasOnly(...)`; every `update` uses action-based `affectedKeys().hasOnly(...)` wrapped by `isValid[Entity](incoming())`; every string enforces `.size()` limits; every ID path parameter passes `isValidId()`.

## 2. The "Dirty Dozen" Attack Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Workspace Read**: Unauthenticated client calls `getDoc('/workspaces/ws_1')`.
2. **Cross-Tenant User PII Read**: User B attempts `getDoc('/users/user_A')` containing User A's email.
3. **User Collection List Scrape**: Authenticated User B attempts `getDocs('/users')`.
4. **Identity Spoofing on Workspace Create**: User B creates `/workspaces/ws_b` with `ownerId: 'user_A'`.
5. **Shadow / Ghost Field Injection (Plaintext Secret Leak in Vault)**: User A creates a `VaultedApiKey` with an undeclared field `plaintextKey: 'sk_live_secret'`.
6. **Unverified Email Write**: User A with `email_verified: false` attempts to create a `KnowledgeFile`.
7. **Orphan Subcollection Write**: User A attempts to create `/workspaces/nonexistent_ws/campaigns/camp_1`.
8. **ID Poisoning Attack**: User A attempts to write `/workspaces/ws_a/leads/../../../bad$id` or a 500-char ID.
9. **Immutable Owner Tampering**: User A updates `/workspaces/ws_a/leads/lead_1` attempting to change `ownerId` or `createdAt`.
10. **Terminal State Bypass**: User A attempts to update an `Interruption` or `LocalMediaOutreach` whose existing `status` is `'resolved'` / `'sent'` back to `'waiting'` / `'draft'`.
11. **Value Poisoning on Update**: User A updates a `CampaignBenchmark` with `roas: -50` or `Workspace` with `targetRoas: 9999` or wrong type.
12. **Cross-Tenant List Query Bypass**: User B runs `getDocs(collection(db, '/workspaces/ws_a/vaultKeys'))` without filtering to their own `ownerId`.
