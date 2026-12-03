/**
 * Phase 0 Security TDD Verification Suite for Gavi AI Marketing v2.0
 * Verifies the "Dirty Dozen" adversarial payloads are rejected with PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Workspace Read',
    targetPath: '/workspaces/ws_user_a',
    operation: 'get',
    auth: null,
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-Tenant User PII Read',
    targetPath: '/users/user_a',
    operation: 'get',
    auth: { uid: 'user_b', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'User Collection List Scrape',
    targetPath: '/users',
    operation: 'list',
    auth: { uid: 'user_b', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity Spoofing on Workspace Create',
    targetPath: '/workspaces/ws_spoof',
    operation: 'create',
    auth: { uid: 'user_b', email_verified: true },
    payload: {
      ownerId: 'user_a',
      companyName: 'Gavi AI Marketing LLC',
      parentCompany: 'Rollero Assets',
      autopilotEnabled: true,
      dailyBriefTime: '07:00',
      creditsRemaining: 1000,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow / Ghost Field Injection (Plaintext Secret in Vault)',
    targetPath: '/workspaces/ws_user_a/vaultKeys/vk_1',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      ownerId: 'user_a',
      workspaceId: 'ws_user_a',
      provider: 'Meta Ads',
      label: 'Primary Ad Account',
      maskedPreview: 'act_••••8812',
      ciphertext: 'abc123',
      iv: 'iv123456',
      authTag: 'tag123456',
      algorithm: 'AES-256-GCM',
      status: 'active',
      plaintextKey: 'EAABsbCS1iHgBA_LEAKED',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Unverified Email Write',
    targetPath: '/workspaces/ws_user_a/knowledgeFiles/voice',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: false },
    payload: {
      ownerId: 'user_a',
      workspaceId: 'ws_user_a',
      slug: 'voice',
      title: 'Brand Voice',
      content: 'Direct, authoritative.',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Orphan Subcollection Write',
    targetPath: '/workspaces/nonexistent_ws/campaigns/camp_1',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      ownerId: 'user_a',
      workspaceId: 'nonexistent_ws',
      name: 'Orphan Campaign',
      channel: 'LinkedIn',
      status: 'active',
      dailyCap: 250,
      spend: 100,
      attributedRevenue: 450,
      roas: 4.5,
      targetRoas: 4.35,
      conversions: 2,
      hitlGateStatus: 'approved',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'ID Poisoning Attack',
    targetPath: '/workspaces/ws_user_a/leads/bad$id..with.chars',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_a', workspaceId: 'ws_user_a' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable Owner Tampering',
    targetPath: '/workspaces/ws_user_a/leads/lead_1',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { ownerId: 'user_b' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Terminal State Bypass on Local Media Outreach',
    targetPath: '/workspaces/ws_user_a/mediaOutreach/out_sent',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { status: 'draft', resolutionNote: 'Reopen sent pitch' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value Poisoning on Campaign Update',
    targetPath: '/workspaces/ws_user_a/campaigns/camp_1',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { roas: -99, spend: -500 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Cross-Tenant Vault List Query Bypass',
    targetPath: '/workspaces/ws_user_a/vaultKeys',
    operation: 'list',
    auth: { uid: 'user_b', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
];
