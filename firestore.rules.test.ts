/**
 * Phase 0 Security TDD Verification Suite for Gavi AI Marketing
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
    name: 'Shadow / Ghost Field Injection',
    targetPath: '/workspaces/ws_user_a/deliverables/deliv_1',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      ownerId: 'user_a',
      workspaceId: 'ws_user_a',
      podId: 'research',
      agentName: 'Post Writer',
      channel: 'LinkedIn',
      format: 'Long-Form Post',
      title: 'Test Post',
      body: 'Body content',
      status: 'draft',
      isVerified: true,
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
    targetPath: '/workspaces/nonexistent_ws/leads/lead_1',
    operation: 'create',
    auth: { uid: 'user_a', email_verified: true },
    payload: {
      ownerId: 'user_a',
      workspaceId: 'nonexistent_ws',
      name: 'Alex',
      company: 'Acme',
      contactHandle: 'alex@acme.com',
      sourceChannel: 'LinkedIn',
      intentSummary: 'Requested demo',
      score: 90,
      tier: 'hot',
      stage: 'captured',
      dealValue: 5000,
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
    name: 'Terminal State Bypass on Interruption',
    targetPath: '/workspaces/ws_user_a/interruptions/int_resolved',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { status: 'waiting', resolutionNote: 'Reopen' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value Poisoning on Lead Update',
    targetPath: '/workspaces/ws_user_a/leads/lead_1',
    operation: 'update',
    auth: { uid: 'user_a', email_verified: true },
    payload: { score: 99999, tier: 'invalid_tier' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Cross-Tenant List Query Bypass',
    targetPath: '/workspaces/ws_user_a/leads',
    operation: 'list',
    auth: { uid: 'user_b', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
];
