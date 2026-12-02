import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  assertValidId,
  clampStr,
  sanitizeId,
  validateDeliverablePayload,
  validateInterruptionPayload,
  validateKnowledgePayload,
  validateLeadPayload,
  validateMorningBriefPayload,
  validateWorkspacePayload,
} from './validation';
import type {
  ChannelName,
  DeliverableStatus,
  InterruptionTrigger,
  KnowledgeSlug,
  LeadStage,
  LeadTier,
  PodId,
} from '../types/marketing';

const INITIAL_KNOWLEDGE: Array<{ slug: KnowledgeSlug; title: string; content: string }> = [
  {
    slug: 'voice',
    title: 'Brand Voice & Editorial Tone',
    content:
      'Gavi AI Marketing LLC (a subsidiary of Rollero Assets) speaks with operational precision, institutional credibility, and zero hype. Never use buzzwords like "revolutionary" or "game-changing." Lead with measurable unit economics, clear systems architecture, and transparent execution.',
  },
  {
    slug: 'offer',
    title: 'Core Offer & Pricing Architecture',
    content:
      'Flagship Offer: Autonomous Growth Engine Deployment ($4,500/mo retainer or $18,000 quarterly sprint) for B2B operators, portfolio companies, and high-velocity consumer brands under the Rollero Assets umbrella and external enterprise partners. Includes 7-pod content, outbound, lead scoring, and weekly executive attribution.',
  },
  {
    slug: 'rules',
    title: 'Non-Negotiable Operating Rules',
    content:
      '1. Never publish unverified financial ROI guarantees.\n2. Escalate any comment requesting a human operator within 15 minutes.\n3. Verify commercial music licensing before scheduling TikTok or Reels video renders.\n4. Pause automated outbound if daily unsubscribe rate exceeds 1.8%.',
  },
  {
    slug: 'audience',
    title: 'Ideal Customer Profile (ICP)',
    content:
      'Primary Buyers: Founders, Managing Directors, Portfolio Operators, and Growth VPs at companies with $1M–$40M ARR seeking predictable pipeline without expanding full-time marketing headcount. Secondary Buyers: Rollero Assets portfolio ventures needing immediate cross-channel distribution.',
  },
  {
    slug: 'content',
    title: 'Content Pillars & Hook Library',
    content:
      'Pillar 1: Zero-Employee Marketing Architecture (breakdowns of autonomous workflows).\nPillar 2: Portfolio Growth Case Studies (concrete CAC, reply rate, and call-booking benchmarks).\nPillar 3: Search-to-Short-Form Repurposing (turning one technical insight into 6 channel-native assets).',
  },
  {
    slug: 'channels',
    title: 'Active Channel Cadence',
    content:
      'LinkedIn: 1 executive breakdown daily (08:30 PT).\nTikTok & Instagram Reels: 1 vertical 45s system walkthrough daily.\nYouTube: 2 deep-dive architecture videos per week.\nNewsletter: Tuesday & Friday 07:00 PT dispatch.\nWebsite/SEO: 3 commercial comparison guides per week.',
  },
  {
    slug: 'compliance',
    title: 'Compliance & Claim Guardrails',
    content:
      'All case-study metrics must include timeframe and baseline context. Any draft containing absolute guarantees ("guaranteed 10x", "risk-free returns") or mentioning third-party trademarks without attribution must route to the Approval Desk as a risky_claim interruption.',
  },
  {
    slug: 'reporting',
    title: 'Morning Brief & Analytics Loop',
    content:
      'Every morning at 07:00 PT, the Analytics Loop compiles postsWritten, videosPosted, commentsReplied, callsBooked, and waitingOnYou into morning-brief.md, feeding top-quartile hook patterns back into Pod 01 (Research & Content).',
  },
];

export async function ensureUserAndWorkspace(user: User): Promise<string> {
  const uid = assertValidId(sanitizeId(user.uid), 'uid');
  const workspaceId = assertValidId(`ws_${uid}`, 'workspaceId');
  const userRef = doc(db, 'users', uid);
  const wsRef = doc(db, 'workspaces', workspaceId);

  try {
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid,
        displayName: clampStr(user.displayName || 'Gavi Operator', 120, 'Gavi Operator'),
        ...(user.email ? { email: clampStr(user.email, 254) } : {}),
        defaultWorkspaceId: workspaceId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  let isNewWorkspace = false;
  try {
    const wsSnap = await getDoc(wsRef);
    if (!wsSnap.exists()) {
      isNewWorkspace = true;
      const wsData = validateWorkspacePayload({
        companyName: 'Gavi AI Marketing LLC',
        parentCompany: 'Rollero Assets',
        dailyBriefTime: '07:00',
        creditsRemaining: 12450,
      });
      await setDoc(wsRef, {
        ownerId: uid,
        ...wsData,
        autopilotEnabled: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${workspaceId}`);
  }

  if (isNewWorkspace) {
    await seedInitialWorkspaceData(uid, workspaceId);
  } else {
    // Ensure knowledge files exist in case an earlier bootstrap was partial
    try {
      const kfCheck = await getDocs(
        query(
          collection(db, 'workspaces', workspaceId, 'knowledgeFiles'),
          where('ownerId', '==', uid),
          limit(1)
        )
      );
      if (kfCheck.empty) {
        await seedInitialWorkspaceData(uid, workspaceId);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `workspaces/${workspaceId}/knowledgeFiles`);
    }
  }

  return workspaceId;
}

async function seedInitialWorkspaceData(uid: string, workspaceId: string) {
  const batch = writeBatch(db);
  const today = new Date().toISOString().slice(0, 10);

  for (const item of INITIAL_KNOWLEDGE) {
    const kRef = doc(db, 'workspaces', workspaceId, 'knowledgeFiles', item.slug);
    const kData = validateKnowledgePayload(item);
    batch.set(kRef, {
      ownerId: uid,
      workspaceId,
      ...kData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const initialDeliverables: Array<{
    id: string;
    podId: PodId;
    agentName: string;
    channel: ChannelName;
    format: string;
    title: string;
    body: string;
    cta: string;
    status: DeliverableStatus;
    scheduledFor?: string;
  }> = [
    {
      id: 'deliv_seed_linkedin_1',
      podId: 'research',
      agentName: 'Post Writer',
      channel: 'LinkedIn',
      format: 'Executive Breakdown',
      title: 'How Gavi AI Marketing Runs 7 Growth Pods With Zero Manual Handoffs',
      body: 'Most marketing teams stall between research and distribution. Inside Gavi AI Marketing LLC (Rollero Assets), our System of Record holds 8 rule files—/voice, /offer, /audience, /compliance—and every autonomous pod reads those same rules before writing a single line of copy.\n\nResult: 14 assets drafted, 312 community replies handled, and only 3 items escalated to the Approval Desk at 07:00.',
      cta: 'Reply "SYSTEM" for the 7-pod architecture brief.',
      status: 'scheduled',
      scheduledFor: `${today} 08:30 PT`,
    },
    {
      id: 'deliv_seed_tiktok_1',
      podId: 'creative',
      agentName: 'Video Maker',
      channel: 'TikTok',
      format: 'Short Video Script',
      title: '45s Breakdown: What Actually Interrupts an Autonomous Marketing Loop',
      body: '[0:00-0:04 HOOK] If your AI marketing system never pauses to ask you a question, it is going to burn your brand trust.\n[0:04-0:20 CORE] At Gavi AI Marketing, 35 agents run continuously—but 8 specific triggers stop the loop immediately: angry comments, risky claims, viral spikes, hot leads, and unlicensed audio.\n[0:20-0:38 PROOF] That keeps our morning review under 6 minutes while output scales across 7 channels.\n[0:38-0:45 CTA] Link in bio to book an architecture walkthrough.',
      cta: 'Book a Rollero Growth Architecture Review',
      status: 'pending_approval',
      scheduledFor: `${today} 12:15 PT`,
    },
    {
      id: 'deliv_seed_seo_1',
      podId: 'search',
      agentName: 'SEO Writer',
      channel: 'Search',
      format: 'Pillar Guide',
      title: 'Autonomous B2B Lead Scoring & Attribution Blueprint (2026)',
      body: 'Modern revenue teams lose 38% of inbound demand to slow qualification. By pairing an AI Lead Catcher with an ICP-grounded Lead Scorer, qualified buyers receive a calendar booking link in under 90 seconds while nurture prospects enter tailored email sequences.',
      cta: 'Download the Rollero Assets Attribution Checklist',
      status: 'published',
      scheduledFor: `${today} 06:00 PT`,
    },
  ];

  for (const d of initialDeliverables) {
    const dRef = doc(db, 'workspaces', workspaceId, 'deliverables', d.id);
    const payload = validateDeliverablePayload(d);
    batch.set(dRef, {
      ownerId: uid,
      workspaceId,
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const initialInterruptions: Array<{
    id: string;
    triggerType: InterruptionTrigger;
    title: string;
    context: string;
    sourceChannel: string;
    severity: 'high' | 'medium' | 'low';
    aiDraftResolution: string;
  }> = [
    {
      id: 'int_seed_hot_lead',
      triggerType: 'hot_lead',
      title: 'Hot Lead Inbound: Managing Partner at Northstar Logistics',
      context:
        'Commented on LinkedIn executive breakdown requesting immediate deployment timeline and pricing for 3 portfolio brands.',
      sourceChannel: 'LinkedIn',
      severity: 'high',
      aiDraftResolution:
        'Thanks for reaching out, Marcus. Gavi AI Marketing deploys full 7-pod growth systems for multi-brand portfolios in 10 business days. Here is a direct calendar link for Thursday morning with our Rollero Assets deployment lead.',
    },
    {
      id: 'int_seed_risky_claim',
      triggerType: 'risky_claim',
      title: 'Risky Claim Flagged in YouTube Short Draft #14',
      context:
        'Compliance guard detected phrase "doubles pipeline in 14 days guaranteed" in Creative Studio Video Maker script.',
      sourceChannel: 'YouTube',
      severity: 'medium',
      aiDraftResolution:
        'Rewrite sentence to: "Designed to compress campaign turnaround from 3 weeks to 48 hours based on Q4 Rollero Assets portfolio benchmarks."',
    },
    {
      id: 'int_seed_angry_comment',
      triggerType: 'angry_comment',
      title: 'Skeptical Reply on TikTok Workflow Thread',
      context:
        'User @ops_director_dan wrote: "Another AI agency claiming zero human oversight—show real attribution numbers or stop spamming."',
      sourceChannel: 'TikTok',
      severity: 'medium',
      aiDraftResolution:
        'Fair pushback, Dan. Zero employees does not mean zero oversight—our Approval Desk flags every risky claim and human inquiry before it ships. Happy to share our audited Q4 call-to-close attribution sheet.',
    },
  ];

  for (const intr of initialInterruptions) {
    const iRef = doc(db, 'workspaces', workspaceId, 'interruptions', intr.id);
    const payload = validateInterruptionPayload(intr);
    batch.set(iRef, {
      ownerId: uid,
      workspaceId,
      ...payload,
      status: 'waiting',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const initialLeads: Array<{
    id: string;
    name: string;
    company: string;
    contactHandle: string;
    sourceChannel: string;
    intentSummary: string;
    score: number;
    tier: LeadTier;
    stage: LeadStage;
    dealValue: number;
    aiQualificationNote: string;
    nextAction: string;
  }> = [
    {
      id: 'lead_seed_1',
      name: 'Marcus Vance',
      company: 'Northstar Logistics Group',
      contactHandle: 'mvance@northstarlogistics.io',
      sourceChannel: 'LinkedIn',
      intentSummary: 'Requested multi-brand rollout pricing for 3 B2B subsidiaries.',
      score: 94,
      tier: 'hot',
      stage: 'call_booked',
      dealValue: 18000,
      aiQualificationNote: 'Strong ICP match: multi-entity operator with immediate budget authority.',
      nextAction: 'Send pre-call brief 2 hours before Thursday 10:00 PT discovery call.',
    },
    {
      id: 'lead_seed_2',
      name: 'Elena Rostova',
      company: 'Vanguard FinOps',
      contactHandle: '@elena_finops (Instagram DM)',
      sourceChannel: 'Instagram',
      intentSummary: 'Downloaded Attribution Checklist lead magnet and asked about SEO pod.',
      score: 78,
      tier: 'warm',
      stage: 'scored',
      dealValue: 4500,
      aiQualificationNote: 'Matches SaaS growth profile; needs ROI benchmark case study.',
      nextAction: 'Enroll in 3-step Executive Case Study email sequence.',
    },
    {
      id: 'lead_seed_3',
      name: 'Devon Brooks',
      company: 'Caldera Industrial Supply',
      contactHandle: 'dbrooks@calderasupply.com',
      sourceChannel: 'Search',
      intentSummary: 'Submitted website intake form after reading 2026 Attribution Blueprint.',
      score: 88,
      tier: 'hot',
      stage: 'payment_sent',
      dealValue: 9000,
      aiQualificationNote: 'Completed discovery call; retainer link dispatched for Q1 sprint.',
      nextAction: 'Follow up on Stripe invoice confirmation.',
    },
  ];

  for (const lead of initialLeads) {
    const lRef = doc(db, 'workspaces', workspaceId, 'leads', lead.id);
    const payload = validateLeadPayload(lead);
    batch.set(lRef, {
      ownerId: uid,
      workspaceId,
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const briefRef = doc(db, 'workspaces', workspaceId, 'morningBriefs', today);
  const briefPayload = validateMorningBriefPayload({
    dateKey: today,
    postsWritten: 14,
    videosPosted: 7,
    commentsReplied: 312,
    callsBooked: 9,
    waitingOnYou: 3,
    markdownContent: `# Gavi AI Marketing — Morning Brief (${today})
**Entity:** Gavi AI Marketing LLC (Subsidiary of Rollero Assets)
**Dispatch Time:** 07:00 PT

## Executive Summary
All 7 autonomous pods completed overnight cycles against the 8 brand files in System of Record.
- **Research & Content:** Published 1 LinkedIn executive breakdown and queued 4 keyword-backed outlines.
- **Creative Studio:** Rendered 7 short-form scripts; 1 script flagged for compliance review in the Approval Desk.
- **Distribution & Community:** Replied to 312 comments/DMs across TikTok, Instagram, and LinkedIn; escalated 1 skeptical thread and 1 hot multi-brand inquiry.
- **Leads & Booking:** Booked 9 calls this week ($31,500 active pipeline).

## Items Waiting on Operator (3)
1. Approve calendar handoff for **Marcus Vance (Northstar Logistics Group)** — Hot Lead.
2. Confirm compliant rewrite for **YouTube Short Draft #14** — Risky Claim Guard.
3. Approve tone on **TikTok Workflow Thread reply** — Community Escalation.`,
  });

  batch.set(briefRef, {
    ownerId: uid,
    workspaceId,
    ...briefPayload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const runRef = doc(db, 'workspaces', workspaceId, 'agentRuns', 'run_seed_initial');
  batch.set(runRef, {
    ownerId: uid,
    workspaceId,
    podId: 'analytics',
    podName: 'The Analytics Loop',
    agentName: 'Loop Feeder',
    objective: 'Compile 07:00 PT morning-brief.md and sync attribution deltas across pods.',
    status: 'completed',
    summary: 'Morning brief compiled with 14 posts written, 7 videos posted, 312 replies, 9 calls booked, and 3 items waiting.',
    deliverablesCount: 3,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${workspaceId}`);
  }
}

export async function saveKnowledgeFile(
  uid: string,
  workspaceId: string,
  slug: KnowledgeSlug,
  title: string,
  content: string
) {
  const path = `workspaces/${workspaceId}/knowledgeFiles/${slug}`;
  const ref = doc(db, 'workspaces', workspaceId, 'knowledgeFiles', slug);
  const validated = validateKnowledgePayload({ slug, title, content });
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        title: validated.title,
        content: validated.content,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        workspaceId,
        ...validated,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createAgentRun(
  uid: string,
  workspaceId: string,
  input: {
    podId: PodId;
    podName: string;
    agentName: string;
    objective: string;
    status: 'completed' | 'needs_review' | 'failed';
    summary: string;
    deliverablesCount: number;
  }
) {
  const runId = sanitizeId(`run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `workspaces/${workspaceId}/agentRuns/${runId}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'agentRuns', runId), {
      ownerId: uid,
      workspaceId,
      podId: input.podId,
      podName: clampStr(input.podName, 100, input.podId),
      agentName: clampStr(input.agentName, 100, 'Agent'),
      objective: clampStr(input.objective, 1000, 'Autonomous run'),
      status: input.status,
      summary: clampStr(input.summary, 4000, 'Completed.'),
      deliverablesCount: Math.max(0, Math.min(100, Math.round(input.deliverablesCount))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createDeliverable(
  uid: string,
  workspaceId: string,
  input: {
    podId: PodId;
    agentName: string;
    channel: ChannelName;
    format: string;
    title: string;
    body: string;
    cta?: string;
    status: DeliverableStatus;
    scheduledFor?: string;
  }
) {
  const id = sanitizeId(`deliv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `workspaces/${workspaceId}/deliverables/${id}`;
  const validated = validateDeliverablePayload(input);
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'deliverables', id), {
      ownerId: uid,
      workspaceId,
      ...validated,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDeliverableStatus(
  workspaceId: string,
  deliverableId: string,
  status: DeliverableStatus,
  scheduledFor?: string
) {
  const path = `workspaces/${workspaceId}/deliverables/${deliverableId}`;
  try {
    const updatePayload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (scheduledFor !== undefined) {
      updatePayload.scheduledFor = clampStr(scheduledFor, 64);
    }
    await updateDoc(doc(db, 'workspaces', workspaceId, 'deliverables', deliverableId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createInterruption(
  uid: string,
  workspaceId: string,
  input: {
    triggerType: InterruptionTrigger;
    title: string;
    context: string;
    sourceChannel: string;
    severity: 'high' | 'medium' | 'low';
    aiDraftResolution?: string;
  }
) {
  const id = sanitizeId(`intr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `workspaces/${workspaceId}/interruptions/${id}`;
  const validated = validateInterruptionPayload(input);
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'interruptions', id), {
      ownerId: uid,
      workspaceId,
      ...validated,
      status: 'waiting',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateInterruptionDraft(
  workspaceId: string,
  interruptionId: string,
  aiDraftResolution: string
) {
  const path = `workspaces/${workspaceId}/interruptions/${interruptionId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'interruptions', interruptionId), {
      aiDraftResolution: clampStr(aiDraftResolution, 6000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resolveInterruption(
  workspaceId: string,
  interruptionId: string,
  status: 'resolved' | 'dismissed',
  resolutionNote: string
) {
  const path = `workspaces/${workspaceId}/interruptions/${interruptionId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'interruptions', interruptionId), {
      status,
      resolutionNote: clampStr(resolutionNote, 2000, status === 'resolved' ? 'Approved and executed.' : 'Dismissed.'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createLead(
  uid: string,
  workspaceId: string,
  input: {
    name: string;
    company: string;
    contactHandle: string;
    sourceChannel: string;
    intentSummary: string;
    score: number;
    tier: LeadTier;
    stage: LeadStage;
    dealValue: number;
    aiQualificationNote?: string;
    nextAction?: string;
  }
) {
  const id = sanitizeId(`lead_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `workspaces/${workspaceId}/leads/${id}`;
  const validated = validateLeadPayload(input);
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'leads', id), {
      ownerId: uid,
      workspaceId,
      ...validated,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateLeadScore(
  workspaceId: string,
  leadId: string,
  input: {
    score: number;
    tier: LeadTier;
    aiQualificationNote: string;
    nextAction: string;
    stage: LeadStage;
  }
) {
  const path = `workspaces/${workspaceId}/leads/${leadId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'leads', leadId), {
      score: Math.max(0, Math.min(100, Math.round(input.score))),
      tier: input.tier,
      aiQualificationNote: clampStr(input.aiQualificationNote, 2000),
      nextAction: clampStr(input.nextAction, 240),
      stage: input.stage,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateLeadStage(
  workspaceId: string,
  leadId: string,
  stage: LeadStage,
  dealValue?: number,
  nextAction?: string
) {
  const path = `workspaces/${workspaceId}/leads/${leadId}`;
  try {
    const payload: Record<string, unknown> = {
      stage,
      updatedAt: serverTimestamp(),
    };
    if (dealValue !== undefined) {
      payload.dealValue = Math.max(0, Math.min(100000000, Math.round(dealValue)));
    }
    if (nextAction !== undefined) {
      payload.nextAction = clampStr(nextAction, 240);
    }
    await updateDoc(doc(db, 'workspaces', workspaceId, 'leads', leadId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertMorningBrief(
  uid: string,
  workspaceId: string,
  input: {
    dateKey: string;
    postsWritten: number;
    videosPosted: number;
    commentsReplied: number;
    callsBooked: number;
    waitingOnYou: number;
    markdownContent: string;
  }
) {
  const validated = validateMorningBriefPayload(input);
  const path = `workspaces/${workspaceId}/morningBriefs/${validated.dateKey}`;
  const ref = doc(db, 'workspaces', workspaceId, 'morningBriefs', validated.dateKey);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        postsWritten: validated.postsWritten,
        videosPosted: validated.videosPosted,
        commentsReplied: validated.commentsReplied,
        callsBooked: validated.callsBooked,
        waitingOnYou: validated.waitingOnYou,
        markdownContent: validated.markdownContent,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        workspaceId,
        ...validated,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleWorkspaceAutopilot(
  workspaceId: string,
  autopilotEnabled: boolean,
  dailyBriefTime: string
) {
  const path = `workspaces/${workspaceId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      autopilotEnabled,
      dailyBriefTime,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
