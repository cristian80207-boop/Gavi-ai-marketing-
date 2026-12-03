import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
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
  clampNum,
  clampStr,
  normalizeBusinessModel,
  normalizeHexColor,
  sanitizeId,
  validateCampaignPayload,
  validateCompetitorPayload,
  validateDeliverablePayload,
  validateInterruptionPayload,
  validateKnowledgePayload,
  validateLeadPayload,
  validateMarketSignalPayload,
  validateMediaOutreachPayload,
  validateMorningBriefPayload,
  validateWorkspacePayload,
} from './validation';
import type {
  BusinessModelType,
  ChannelName,
  DeliverableMediaType,
  DeliverableStatus,
  InterruptionTrigger,
  KnowledgeSlug,
  LeadStage,
  LeadTier,
  PodId,
  SignalCategory,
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
      'Flagship Offer: Autonomous Growth Engine Deployment ($4,500/mo retainer or $18,000 quarterly sprint) for B2B SaaS growth teams, Etsy/Shopify e-commerce brands, and regional service operators. Target ROAS benchmark: 4.35x across paid & organic attribution.',
  },
  {
    slug: 'rules',
    title: 'Non-Negotiable Operating Rules & HITL Gates',
    content:
      '1. Never publish unverified financial ROI guarantees.\n2. Route paid-ad budget increases over daily limits to mandatory HITL Approval Desk.\n3. Require operator approval before dispatching regional newspaper or TV outreach pitches.\n4. Pause automated outbound if daily unsubscribe rate exceeds 1.8%.',
  },
  {
    slug: 'audience',
    title: 'Ideal Customer Profile (ICP)',
    content:
      'Primary Buyers: Founders, Managing Directors, E-Commerce Store Owners, and Growth VPs at companies seeking predictable 4.35x+ ROAS pipeline without expanding full-time marketing headcount.',
  },
  {
    slug: 'content',
    title: 'Content Pillars & Hook Library',
    content:
      'Pillar 1: Human-Governed Autonomous Architecture (breakdowns of HITL-gated workflows).\nPillar 2: Portfolio ROAS & Attribution Benchmarks (4.35x target metrics).\nPillar 3: Local Media & Rich Video Repurposing across social, print, and TV.',
  },
  {
    slug: 'channels',
    title: 'Active Channel Cadence',
    content:
      'LinkedIn: 1 executive breakdown daily (08:30 PT).\nTikTok & Reels: 1 playable 45s system walkthrough daily.\nPaid Search & Meta Ads: Monitored hourly against 4.35x ROAS floor.\nLocal Print & TV: Weekly regional desk pitches within service radius.',
  },
  {
    slug: 'compliance',
    title: 'Compliance & Claim Guardrails',
    content:
      'All case-study metrics must include timeframe and baseline context. Any draft containing absolute guarantees or unapproved discounts must route to the Approval Desk as a mandatory HITL interruption.',
  },
  {
    slug: 'reporting',
    title: 'Morning Brief & Analytics Loop',
    content:
      'Every morning at 07:00 PT, the Analytics Loop compiles postsWritten, videosPosted, commentsReplied, callsBooked, blended ROAS, and pending HITL gates into morning-brief.md.',
  },
];

function buildModelTailoredKnowledge(input: {
  companyName: string;
  parentCompany: string;
  businessModel: BusinessModelType;
  headquarters: string;
  serviceRadiusMiles: number;
  productsCatalog: string;
  icpSummary: string;
  brandVoiceSummary: string;
  targetRoas: number;
  monthlyBudgetCap: number;
  dailyAdSpendLimit: number;
}): Array<{ slug: KnowledgeSlug; title: string; content: string }> {
  return INITIAL_KNOWLEDGE.map((item) => {
    if (item.slug === 'voice') {
      return {
        ...item,
        content: `${input.companyName} (${input.parentCompany}) voice profile: ${input.brandVoiceSummary}`,
      };
    }
    if (item.slug === 'offer') {
      return {
        ...item,
        content: `Business Model: ${input.businessModel}\nProducts & Catalog: ${input.productsCatalog}\nTarget ROAS Benchmark: ${input.targetRoas}x`,
      };
    }
    if (item.slug === 'audience') {
      return {
        ...item,
        content: `ICP Summary: ${input.icpSummary}\nHeadquarters: ${input.headquarters}\nGeographic Service Radius: ${input.serviceRadiusMiles} miles`,
      };
    }
    if (item.slug === 'rules') {
      return {
        ...item,
        content: `Monthly Budget Cap: $${input.monthlyBudgetCap.toLocaleString()}\nDaily Paid-Ad Limit: $${input.dailyAdSpendLimit.toLocaleString()}\nTarget ROAS Floor: ${input.targetRoas}x\nMandatory HITL Gates: Paid budget increases, regional newspaper/TV pitches, risky claims, and discount overrides pause for human approval.`,
      };
    }
    return item;
  });
}

export async function ensureUserAndWorkspace(user: User): Promise<string> {
  const uid = assertValidId(sanitizeId(user.uid), 'uid');
  const defaultWsId = assertValidId(`ws_${uid}`, 'workspaceId');
  const userRef = doc(db, 'users', uid);

  let activeWorkspaceId = defaultWsId;
  try {
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid,
        displayName: clampStr(user.displayName || 'Gavi Operator', 120, 'Gavi Operator'),
        ...(user.email ? { email: clampStr(user.email, 254) } : {}),
        defaultWorkspaceId: defaultWsId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingDefault = userSnap.data()?.defaultWorkspaceId;
      if (typeof existingDefault === 'string' && existingDefault.trim()) {
        activeWorkspaceId = assertValidId(existingDefault, 'defaultWorkspaceId');
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  const wsRef = doc(db, 'workspaces', activeWorkspaceId);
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
        businessModel: 'B2B_SAAS',
        headquarters: 'Austin, TX',
        serviceRadiusMiles: 75,
        productsCatalog:
          'Autonomous 7-Pod Growth Engine ($4,500/mo), Multi-Brand Portfolio Rollout ($18,000/qtr)',
        icpSummary:
          'B2B SaaS Founders, Growth VPs, E-Commerce Operators, and Regional Service Leaders ($1M–$40M revenue).',
        brandVoiceSummary:
          'Institutional, unit-economics-first, crisp systems precision with zero hype.',
        brandPrimaryColor: '#0F172A',
        brandAccentColor: '#1D4ED8',
        onboardingCompleted: true,
        monthlyBudgetCap: 15000,
        dailyAdSpendLimit: 500,
        targetRoas: 4.35,
        maxCpa: 185,
        hitlGatePaidAds: true,
        hitlGateLocalMedia: true,
        hitlGateDiscounts: true,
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
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${activeWorkspaceId}`);
  }

  if (isNewWorkspace) {
    await seedInitialWorkspaceData(uid, activeWorkspaceId);
  } else {
    try {
      const kfCheck = await getDocs(
        query(
          collection(db, 'workspaces', activeWorkspaceId, 'knowledgeFiles'),
          where('ownerId', '==', uid),
          limit(1)
        )
      );
      if (kfCheck.empty) {
        await seedInitialWorkspaceData(uid, activeWorkspaceId);
      } else {
        // Hydrate v2.0 intelligence collections if upgrading from v1.0 workspace
        const compCheck = await getDocs(
          query(
            collection(db, 'workspaces', activeWorkspaceId, 'competitors'),
            where('ownerId', '==', uid),
            limit(1)
          )
        );
        if (compCheck.empty) {
          await seedV2IntelligenceCollections(uid, activeWorkspaceId, {
            companyName: 'Gavi AI Marketing LLC',
            headquarters: 'Austin, TX',
            serviceRadiusMiles: 75,
            businessModel: 'B2B_SAAS',
            targetRoas: 4.35,
          });
        }
      }
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.LIST,
        `workspaces/${activeWorkspaceId}/knowledgeFiles`
      );
    }
  }

  return activeWorkspaceId;
}

async function seedV2IntelligenceCollections(
  uid: string,
  workspaceId: string,
  opts: {
    companyName: string;
    headquarters: string;
    serviceRadiusMiles: number;
    businessModel: BusinessModelType;
    targetRoas: number;
  }
) {
  const batch = writeBatch(db);

  const competitors =
    opts.businessModel === 'ECOMMERCE_ETSY' || opts.businessModel === 'ECOMMERCE_SHOPIFY'
      ? [
          {
            id: 'comp_seed_1',
            name: 'ArtisanCraft Collective',
            domain: 'artisancraft.shop',
            positioningScore: 72,
            velocityScore: 68,
            paidEfficiency: 64,
            organicVelocity: 78,
            brandAuthority: 70,
            offerClarity: 74,
            localReach: 45,
            seoShare: 62,
            threatLevel: 'high' as const,
            keyDifferentiator: 'High TikTok Shop UGC cadence with 20% bundle discounts.',
          },
          {
            id: 'comp_seed_2',
            name: 'NordicStudio Goods',
            domain: 'nordicstudiogoods.com',
            positioningScore: 81,
            velocityScore: 54,
            paidEfficiency: 76,
            organicVelocity: 52,
            brandAuthority: 84,
            offerClarity: 79,
            localReach: 38,
            seoShare: 71,
            threatLevel: 'medium' as const,
            keyDifferentiator: 'Strong Pinterest & Etsy Ads placement on gift-intent keywords.',
          },
        ]
      : opts.businessModel === 'LOCAL_SERVICE'
      ? [
          {
            id: 'comp_seed_1',
            name: 'MetroPrime Services',
            domain: 'metroprimeservices.com',
            positioningScore: 69,
            velocityScore: 74,
            paidEfficiency: 71,
            organicVelocity: 58,
            brandAuthority: 66,
            offerClarity: 70,
            localReach: 88,
            seoShare: 75,
            threatLevel: 'high' as const,
            keyDifferentiator: 'Dominates local Google LSA and regional cable TV sponsorship spots.',
          },
          {
            id: 'comp_seed_2',
            name: 'Heritage Regional Co.',
            domain: 'heritageregional.com',
            positioningScore: 76,
            velocityScore: 49,
            paidEfficiency: 55,
            organicVelocity: 46,
            brandAuthority: 82,
            offerClarity: 64,
            localReach: 79,
            seoShare: 61,
            threatLevel: 'medium' as const,
            keyDifferentiator: 'Long-standing print newspaper column partnerships.',
          },
        ]
      : [
          {
            id: 'comp_seed_1',
            name: 'ScalePulse Agency AI',
            domain: 'scalepulse.ai',
            positioningScore: 68,
            velocityScore: 79,
            paidEfficiency: 61,
            organicVelocity: 82,
            brandAuthority: 65,
            offerClarity: 70,
            localReach: 34,
            seoShare: 76,
            threatLevel: 'high' as const,
            keyDifferentiator: 'Aggressive cold outbound automation without HITL claim safeguards.',
          },
          {
            id: 'comp_seed_2',
            name: 'Vektor Revenue Systems',
            domain: 'vektorrev.io',
            positioningScore: 82,
            velocityScore: 57,
            paidEfficiency: 78,
            organicVelocity: 54,
            brandAuthority: 81,
            offerClarity: 75,
            localReach: 42,
            seoShare: 69,
            threatLevel: 'medium' as const,
            keyDifferentiator: 'Enterprise attribution consulting with high-retainer onboarding.',
          },
          {
            id: 'comp_seed_3',
            name: 'GrowthLoop Studio',
            domain: 'growthloopstudio.com',
            positioningScore: 55,
            velocityScore: 63,
            paidEfficiency: 58,
            organicVelocity: 69,
            brandAuthority: 52,
            offerClarity: 61,
            localReach: 64,
            seoShare: 48,
            threatLevel: 'low' as const,
            keyDifferentiator: 'Short-form creator retainers bundled with Meta ad buying.',
          },
        ];

  for (const c of competitors) {
    const ref = doc(db, 'workspaces', workspaceId, 'competitors', c.id);
    batch.set(ref, {
      ownerId: uid,
      workspaceId,
      ...validateCompetitorPayload(c),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const signals: Array<{
    id: string;
    source: string;
    category: SignalCategory;
    title: string;
    summary: string;
    impactScore: number;
    severity: 'high' | 'medium' | 'low';
    actioned: boolean;
  }> = [
    {
      id: 'sig_seed_1',
      source: 'ROAS Telemetry Monitor',
      category: 'roas_anomaly',
      title: 'LinkedIn & Search Retargeting Exceeding 4.35x Target (4.82x)',
      summary:
        'High-intent comparison traffic pushed blended 7-day ROAS to 4.82x (+10.8% above 4.35x floor). Reallocation proposal queued behind HITL budget gate.',
      impactScore: 91,
      severity: 'high',
      actioned: false,
    },
    {
      id: 'sig_seed_2',
      source: 'Competitor Ad Radar',
      category: 'competitor_move',
      title: 'ScalePulse AI increased Meta & Search bid density by 24%',
      summary:
        'Detected new comparison landing page targeting mid-market retainers. Counter-angle drafted for Pod 06 SEO Writer.',
      impactScore: 84,
      severity: 'medium',
      actioned: false,
    },
    {
      id: 'sig_seed_3',
      source: 'Regional Press Desk Monitor',
      category: 'regional_news',
      title: `${opts.headquarters} Business Journal seeking Q1 AI operations profiles`,
      summary: `Editorial callout within ${opts.serviceRadiusMiles}mi radius for local growth firms automating operations with human governance.`,
      impactScore: 79,
      severity: 'medium',
      actioned: false,
    },
  ];

  for (const s of signals) {
    const ref = doc(db, 'workspaces', workspaceId, 'marketSignals', s.id);
    batch.set(ref, {
      ownerId: uid,
      workspaceId,
      ...validateMarketSignalPayload(s),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const campaigns = [
    {
      id: 'camp_seed_1',
      name: `${opts.companyName} — High-Intent Search Capture`,
      channel: 'GoogleAds',
      status: 'active' as const,
      dailyCap: 220,
      spend: 3420,
      attributedRevenue: 16480,
      targetRoas: opts.targetRoas,
      conversions: 14,
      hitlGateStatus: 'approved' as const,
    },
    {
      id: 'camp_seed_2',
      name: 'Executive Authority & Case Study Retargeting',
      channel: 'LinkedIn',
      status: 'active' as const,
      dailyCap: 180,
      spend: 2650,
      attributedRevenue: 11925,
      targetRoas: opts.targetRoas,
      conversions: 9,
      hitlGateStatus: 'approved' as const,
    },
    {
      id: 'camp_seed_3',
      name: 'Short-Form Video Prospecting Scale-Up',
      channel: 'MetaAds',
      status: 'paused_hitl' as const,
      dailyCap: 150,
      spend: 1280,
      attributedRevenue: 4736,
      targetRoas: opts.targetRoas,
      conversions: 6,
      hitlGateStatus: 'pending_gate' as const,
    },
  ];

  for (const camp of campaigns) {
    const ref = doc(db, 'workspaces', workspaceId, 'campaigns', camp.id);
    batch.set(ref, {
      ownerId: uid,
      workspaceId,
      ...validateCampaignPayload(camp),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  const outreachItems = [
    {
      id: 'media_seed_1',
      outletName: `${opts.headquarters.split(',')[0]} Business Journal`,
      outletType: 'newspaper' as const,
      regionLabel: opts.headquarters,
      distanceMiles: 8,
      deskBeat: 'Small Business & Technology',
      contactRole: 'Managing Business Editor',
      pitchTitle: `How ${opts.companyName} Pairs Autonomous AI Pods With Human Approval Gates`,
      pitchBody: `Dear Managing Editor,\n\nAs regional businesses evaluate AI marketing in 2026, most teams struggle between slow manual agencies and risky unmonitored automation. Headquartered in ${opts.headquarters}, ${opts.companyName} operates a human-governed 7-pod orchestration engine that keeps operator sign-off mandatory on claims, budgets, and customer escalations while sustaining a 4.35x+ ROAS benchmark.\n\nOur leadership team is available for a brief local interview or contributed commentary on safe AI adoption for regional SMBs.`,
      status: 'pending_approval' as const,
    },
    {
      id: 'media_seed_2',
      outletName: 'KXAN / Regional Morning News Desk',
      outletType: 'television' as const,
      regionLabel: `${opts.headquarters} Metro (${opts.serviceRadiusMiles}mi)`,
      distanceMiles: 14,
      deskBeat: 'Morning Business & Consumer Spotlight',
      contactRole: 'Segment Producer',
      pitchTitle: '60-Second Segment: Inside a Human-Governed AI Marketing Command Center',
      pitchBody:
        'Live studio or on-location walkthrough showing how local retailers, Etsy makers, and service firms protect brand trust while automating daily content.',
      broadcastScript: `[0:00-0:15 ANCHOR INTRO] Small businesses around ${opts.headquarters} are turning to AI to keep up with social media and ads—but one local firm says automation only works when humans hold the final approval switch.\n[0:15-0:40 B-ROLL & DEMO] Cut to ${opts.companyName} dashboard showing live ROAS telemetry, competitor radar, and the HITL Approval Desk pausing a risky ad claim in real time.\n[0:40-0:60 LOWER THIRD & CTA] Spokesperson soundbite on protecting regional brand voice and driving 4.35x return on local ad spend.`,
      status: 'pending_approval' as const,
    },
  ];

  for (const m of outreachItems) {
    const ref = doc(db, 'workspaces', workspaceId, 'mediaOutreach', m.id);
    batch.set(ref, {
      ownerId: uid,
      workspaceId,
      ...validateMediaOutreachPayload(m),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  await batch.commit();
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
    mediaType: DeliverableMediaType;
    mediaDurationSec?: number;
    status: DeliverableStatus;
    scheduledFor?: string;
  }> = [
    {
      id: 'deliv_seed_tiktok_1',
      podId: 'creative',
      agentName: 'Video Maker',
      channel: 'TikTok',
      format: 'Playable Short Video',
      title: '45s Walkthrough: Why Mandatory HITL Gates Protect 4.35x ROAS',
      body: '[0:00-0:08 HOOK] If your AI marketing system never pauses to ask for approval, it is going to burn your ad budget and brand trust.\n[0:08-0:22 PROBLEM] Most autonomous tools auto-publish risky claims and raise Meta ad caps blindly overnight.\n[0:22-0:36 MECHANISM] Inside Gavi AI Marketing v2.0, 35 agents run across 7 pods—but mandatory HITL gates pause every paid-budget spike, local media pitch, and risky claim right in your Approval Desk.\n[0:36-0:45 CTA] Lock in 4.35x target ROAS with zero blind publishing. Book your onboarding audit today.',
      cta: 'Launch AI Onboarding Agent',
      mediaType: 'video',
      mediaDurationSec: 45,
      status: 'pending_approval',
      scheduledFor: `${today} 12:15 PT`,
    },
    {
      id: 'deliv_seed_linkedin_1',
      podId: 'research',
      agentName: 'Post Writer',
      channel: 'LinkedIn',
      format: 'Executive Breakdown',
      title: 'How Gavi AI Marketing Sustains 4.35x+ ROAS With Mandatory HITL Governance',
      body: 'Most marketing teams stall between competitive telemetry and execution. Inside Gavi AI Marketing LLC (Rollero Assets), our System of Record holds 8 brand files—while v2.0 adds real-time competitor quadrant/radar matrices, client-isolated budget caps, and mandatory HITL approval gates.\n\nResult: 4.58x blended ROAS across Search and LinkedIn with zero unauthorized ad spend.',
      cta: 'Reply "SYSTEM" for the v2.0 architecture brief.',
      mediaType: 'social',
      status: 'scheduled',
      scheduledFor: `${today} 08:30 PT`,
    },
    {
      id: 'deliv_seed_seo_1',
      podId: 'search',
      agentName: 'SEO Writer',
      channel: 'Search',
      format: 'Pillar Guide',
      title: 'Multi-Tenant Marketing Attribution & ROAS Governance Blueprint (v2.0)',
      body: 'Modern growth teams lose 38% of paid spend to unmonitored bid drift and slow lead qualification. By pairing isolated per-client budget rules with an AI Lead Scorer and playable creative QA, operators maintain 4.35x+ ROAS across B2B SaaS, Etsy, Shopify, and local service verticals.',
      cta: 'Download the Rollero Assets Attribution Checklist',
      mediaType: 'article',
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
      id: 'int_seed_paid_gate',
      triggerType: 'paid_budget_gate',
      title: 'HITL Budget Gate: Scale Google & Meta Retargeting Cap (+20%)',
      context:
        'Blended Search ROAS hit 4.82x (above 4.35x target), but MetaAds prospecting is at 3.70x. Increasing daily spend limit from $500 to $600 requires mandatory HITL sign-off under client budget rules.',
      sourceChannel: 'GoogleAds',
      severity: 'high',
      aiDraftResolution:
        'Approve +$100/day reallocation strictly to High-Intent Search Capture (4.82x ROAS) while keeping MetaAds prospecting capped at $150/day until creative refresh clears QA.',
    },
    {
      id: 'int_seed_hot_lead',
      triggerType: 'hot_lead',
      title: 'Hot Lead Inbound: Managing Partner at Northstar Logistics',
      context:
        'Commented on LinkedIn executive breakdown requesting immediate deployment timeline and pricing for 3 portfolio brands.',
      sourceChannel: 'LinkedIn',
      severity: 'high',
      aiDraftResolution:
        'Thanks for reaching out, Marcus. Gavi AI Marketing deploys isolated multi-brand workspaces with full HITL governance in 10 business days. Sending direct Thursday morning calendar link.',
    },
    {
      id: 'int_seed_risky_claim',
      triggerType: 'risky_claim',
      title: 'Risky Claim Flagged in TikTok Walkthrough Draft #14',
      context:
        'Compliance guard detected phrase "doubles pipeline in 14 days guaranteed" in Creative Studio Video Maker script.',
      sourceChannel: 'TikTok',
      severity: 'medium',
      aiDraftResolution:
        'Rewrite to: "Designed to protect a 4.35x ROAS benchmark while compressing campaign turnaround from 3 weeks to 48 hours."',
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
      intentSummary: 'Submitted website intake form after reading v2.0 Attribution Blueprint.',
      score: 88,
      tier: 'hot',
      stage: 'payment_sent',
      dealValue: 9000,
      aiQualificationNote: 'Completed discovery call; retainer link dispatched for Q1 sprint.',
      nextAction: 'Follow up on invoice confirmation.',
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
    markdownContent: `# Gavi AI Marketing v2.0 — Morning Brief (${today})
**Entity:** Gavi AI Marketing LLC (Subsidiary of Rollero Assets)
**Blended ROAS:** 4.58x (Target Benchmark: 4.35x)

## Executive Summary
All 7 autonomous pods completed overnight cycles with mandatory HITL governance active.
- **Market Intelligence:** Tracked 3 competitors; Search retargeting exceeded 4.35x target (4.82x).
- **Creative Studio:** Rendered playable 45s video script; queued for rich media preview & QA.
- **Local Media Outreach:** Prepared 2 regional newspaper & TV pitches within 75mi radius.
- **Leads & Booking:** Booked 9 calls this week ($31,500 active pipeline).`,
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
    objective: 'Compile 07:00 PT morning-brief.md and verify 4.35x ROAS attribution benchmarks.',
    status: 'completed',
    summary: 'Morning brief compiled at 4.58x blended ROAS with 3 HITL approval gates awaiting operator sign-off.',
    deliverablesCount: 3,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    await seedV2IntelligenceCollections(uid, workspaceId, {
      companyName: 'Gavi AI Marketing LLC',
      headquarters: 'Austin, TX',
      serviceRadiusMiles: 75,
      businessModel: 'B2B_SAAS',
      targetRoas: 4.35,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${workspaceId}`);
  }
}

export async function createOnboardedWorkspace(
  uid: string,
  input: {
    companyName: string;
    parentCompany: string;
    businessModel: BusinessModelType;
    headquarters: string;
    serviceRadiusMiles: number;
    productsCatalog: string;
    icpSummary: string;
    brandVoiceSummary: string;
    brandPrimaryColor: string;
    brandAccentColor: string;
    monthlyBudgetCap: number;
    dailyAdSpendLimit: number;
    targetRoas: number;
    maxCpa: number;
    hitlGatePaidAds: boolean;
    hitlGateLocalMedia: boolean;
    hitlGateDiscounts: boolean;
    vaultedKeys?: Array<{
      provider: string;
      label: string;
      maskedPreview: string;
      ciphertext: string;
      iv: string;
      authTag: string;
      algorithm: 'AES-256-GCM';
    }>;
  }
): Promise<string> {
  const newWorkspaceId = assertValidId(
    sanitizeId(`ws_${uid}_${Date.now().toString(36)}`),
    'workspaceId'
  );
  const wsData = validateWorkspacePayload({
    ...input,
    dailyBriefTime: '07:00',
    creditsRemaining: 12450,
    onboardingCompleted: true,
  });

  try {
    await setDoc(doc(db, 'workspaces', newWorkspaceId), {
      ownerId: uid,
      ...wsData,
      autopilotEnabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `workspaces/${newWorkspaceId}`);
  }

  const batch = writeBatch(db);
  const today = new Date().toISOString().slice(0, 10);

  const tailoredKb = buildModelTailoredKnowledge({
    companyName: wsData.companyName,
    parentCompany: wsData.parentCompany,
    businessModel: wsData.businessModel,
    headquarters: wsData.headquarters,
    serviceRadiusMiles: wsData.serviceRadiusMiles,
    productsCatalog: wsData.productsCatalog,
    icpSummary: wsData.icpSummary,
    brandVoiceSummary: wsData.brandVoiceSummary,
    targetRoas: wsData.targetRoas,
    monthlyBudgetCap: wsData.monthlyBudgetCap,
    dailyAdSpendLimit: wsData.dailyAdSpendLimit,
  });

  for (const kf of tailoredKb) {
    batch.set(doc(db, 'workspaces', newWorkspaceId, 'knowledgeFiles', kf.slug), {
      ownerId: uid,
      workspaceId: newWorkspaceId,
      ...validateKnowledgePayload(kf),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  if (Array.isArray(input.vaultedKeys)) {
    for (const vk of input.vaultedKeys) {
      const keyId = sanitizeId(`vk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      batch.set(doc(db, 'workspaces', newWorkspaceId, 'vaultKeys', keyId), {
        ownerId: uid,
        workspaceId: newWorkspaceId,
        provider: clampStr(vk.provider, 80),
        label: clampStr(vk.label, 120),
        maskedPreview: clampStr(vk.maskedPreview, 64),
        ciphertext: clampStr(vk.ciphertext, 4096),
        iv: clampStr(vk.iv, 128),
        authTag: clampStr(vk.authTag, 128),
        algorithm: 'AES-256-GCM',
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  const launchChannel: ChannelName =
    wsData.businessModel === 'ECOMMERCE_ETSY'
      ? 'Etsy'
      : wsData.businessModel === 'ECOMMERCE_SHOPIFY'
      ? 'Shopify'
      : wsData.businessModel === 'LOCAL_SERVICE'
      ? 'LocalTV'
      : 'LinkedIn';

  batch.set(doc(db, 'workspaces', newWorkspaceId, 'deliverables', 'deliv_onboard_1'), {
    ownerId: uid,
    workspaceId: newWorkspaceId,
    ...validateDeliverablePayload({
      podId: 'creative',
      agentName: 'Video Maker',
      channel: launchChannel === 'LocalTV' ? 'LocalTV' : 'TikTok',
      format: 'Launch Video Script',
      title: `${wsData.companyName} — Launch Spotlight (${wsData.headquarters})`,
      body: `[0:00-0:08 HOOK] Meet ${wsData.companyName} in ${wsData.headquarters}—built for ${wsData.icpSummary}.\n[0:08-0:24 OFFER] Featuring ${wsData.productsCatalog}.\n[0:24-0:38 PROOF] Brand tone: ${wsData.brandVoiceSummary}.\n[0:38-0:45 CTA] Tap below to explore our launch offer today.`,
      cta: 'Explore Launch Offer',
      mediaType: 'video',
      mediaDurationSec: 45,
      status: 'pending_approval',
      scheduledFor: `${today} 10:00 PT`,
    }),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'workspaces', newWorkspaceId, 'morningBriefs', today), {
    ownerId: uid,
    workspaceId: newWorkspaceId,
    ...validateMorningBriefPayload({
      dateKey: today,
      postsWritten: 2,
      videosPosted: 1,
      commentsReplied: 0,
      callsBooked: 0,
      waitingOnYou: 1,
      markdownContent: `# ${wsData.companyName} — Initialized v2.0 Workspace (${today})\n- **Model:** ${wsData.businessModel}\n- **HQ & Radius:** ${wsData.headquarters} (${wsData.serviceRadiusMiles} mi)\n- **Budget Rules:** $${wsData.monthlyBudgetCap.toLocaleString()}/mo cap · $${wsData.dailyAdSpendLimit.toLocaleString()}/day ad limit · ${wsData.targetRoas}x Target ROAS`,
    }),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'workspaces', newWorkspaceId, 'interruptions', 'int_onboard_gate'), {
    ownerId: uid,
    workspaceId: newWorkspaceId,
    ...validateInterruptionPayload({
      triggerType: 'paid_budget_gate',
      title: `Confirm Initial Launch Budget & Creative Gate for ${wsData.companyName}`,
      context: `AI Onboarding Agent provisioned ${wsData.businessModel} workspace with $${wsData.dailyAdSpendLimit}/day cap and ${wsData.targetRoas}x ROAS floor. Approve initial campaign launch.`,
      sourceChannel: launchChannel,
      severity: 'medium',
      aiDraftResolution: `Approve initial $${wsData.dailyAdSpendLimit}/day paid allocation and release launch creative script.`,
    }),
    status: 'waiting',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    await seedV2IntelligenceCollections(uid, newWorkspaceId, {
      companyName: wsData.companyName,
      headquarters: wsData.headquarters,
      serviceRadiusMiles: wsData.serviceRadiusMiles,
      businessModel: wsData.businessModel,
      targetRoas: wsData.targetRoas,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${newWorkspaceId}`);
  }

  return newWorkspaceId;
}

export async function updateWorkspaceDiscovery(
  workspaceId: string,
  input: {
    companyName: string;
    parentCompany: string;
    businessModel: BusinessModelType;
    headquarters: string;
    serviceRadiusMiles: number;
    productsCatalog: string;
    icpSummary: string;
    brandVoiceSummary: string;
    brandPrimaryColor: string;
    brandAccentColor: string;
  }
) {
  const path = `workspaces/${workspaceId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      companyName: clampStr(input.companyName, 120, 'Gavi AI Marketing LLC'),
      parentCompany: clampStr(input.parentCompany, 120, 'Rollero Assets'),
      businessModel: normalizeBusinessModel(input.businessModel),
      headquarters: clampStr(input.headquarters, 160, 'Austin, TX'),
      serviceRadiusMiles: Math.round(clampNum(input.serviceRadiusMiles, 0, 5000, 50)),
      productsCatalog: clampStr(input.productsCatalog, 2000),
      icpSummary: clampStr(input.icpSummary, 1500),
      brandVoiceSummary: clampStr(input.brandVoiceSummary, 1500),
      brandPrimaryColor: normalizeHexColor(input.brandPrimaryColor, '#0F172A'),
      brandAccentColor: normalizeHexColor(input.brandAccentColor, '#1D4ED8'),
      onboardingCompleted: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateWorkspaceBudgetRules(
  workspaceId: string,
  input: {
    monthlyBudgetCap: number;
    dailyAdSpendLimit: number;
    targetRoas: number;
    maxCpa: number;
    hitlGatePaidAds: boolean;
    hitlGateLocalMedia: boolean;
    hitlGateDiscounts: boolean;
  }
) {
  const path = `workspaces/${workspaceId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId), {
      monthlyBudgetCap: Math.round(clampNum(input.monthlyBudgetCap, 0, 10000000, 15000)),
      dailyAdSpendLimit: Math.round(clampNum(input.dailyAdSpendLimit, 0, 1000000, 500)),
      targetRoas: Number(clampNum(input.targetRoas, 0.5, 50, 4.35).toFixed(2)),
      maxCpa: Math.round(clampNum(input.maxCpa, 1, 100000, 180)),
      hitlGatePaidAds: Boolean(input.hitlGatePaidAds),
      hitlGateLocalMedia: Boolean(input.hitlGateLocalMedia),
      hitlGateDiscounts: Boolean(input.hitlGateDiscounts),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setDefaultUserWorkspace(uid: string, workspaceId: string) {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      defaultWorkspaceId: assertValidId(workspaceId, 'workspaceId'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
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
    mediaType?: DeliverableMediaType;
    mediaDurationSec?: number;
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
  scheduledFor?: string,
  hitlApprovedBy?: string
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
    if (hitlApprovedBy !== undefined) {
      updatePayload.hitlApprovedBy = clampStr(hitlApprovedBy, 180);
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
      resolutionNote: clampStr(
        resolutionNote,
        2000,
        status === 'resolved' ? 'Approved and executed.' : 'Dismissed.'
      ),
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
      score: Math.round(clampNum(input.score, 0, 100, 75)),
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
      payload.dealValue = Math.round(clampNum(dealValue, 0, 100000000, 0));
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

export async function createCompetitor(
  uid: string,
  workspaceId: string,
  input: Parameters<typeof validateCompetitorPayload>[0]
) {
  const id = sanitizeId(`comp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `workspaces/${workspaceId}/competitors/${id}`;
  const validated = validateCompetitorPayload(input);
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'competitors', id), {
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

export async function createMarketSignal(
  uid: string,
  workspaceId: string,
  input: Parameters<typeof validateMarketSignalPayload>[0]
) {
  const id = sanitizeId(`sig_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `workspaces/${workspaceId}/marketSignals/${id}`;
  const validated = validateMarketSignalPayload(input);
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'marketSignals', id), {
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

export async function markSignalActioned(workspaceId: string, signalId: string) {
  const path = `workspaces/${workspaceId}/marketSignals/${signalId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'marketSignals', signalId), {
      actioned: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCampaign(
  uid: string,
  workspaceId: string,
  input: Parameters<typeof validateCampaignPayload>[0]
) {
  const id = sanitizeId(`camp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `workspaces/${workspaceId}/campaigns/${id}`;
  const validated = validateCampaignPayload(input);
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'campaigns', id), {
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

export async function updateCampaignStatus(
  workspaceId: string,
  campaignId: string,
  status: 'active' | 'paused_hitl' | 'paused_budget' | 'completed',
  hitlGateStatus: 'approved' | 'pending_gate'
) {
  const path = `workspaces/${workspaceId}/campaigns/${campaignId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'campaigns', campaignId), {
      status,
      hitlGateStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createMediaOutreach(
  uid: string,
  workspaceId: string,
  input: Parameters<typeof validateMediaOutreachPayload>[0]
) {
  const id = sanitizeId(`media_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `workspaces/${workspaceId}/mediaOutreach/${id}`;
  const validated = validateMediaOutreachPayload(input);
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'mediaOutreach', id), {
      ownerId: uid,
      workspaceId,
      ...validated,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMediaOutreachStatus(
  workspaceId: string,
  outreachId: string,
  status: 'draft' | 'pending_approval' | 'approved' | 'sent' | 'rejected',
  resolutionNote?: string
) {
  const path = `workspaces/${workspaceId}/mediaOutreach/${outreachId}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (resolutionNote !== undefined) {
      payload.resolutionNote = clampStr(resolutionNote, 1000);
    }
    await updateDoc(doc(db, 'workspaces', workspaceId, 'mediaOutreach', outreachId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createVaultKeyRecord(
  uid: string,
  workspaceId: string,
  input: {
    provider: string;
    label: string;
    maskedPreview: string;
    ciphertext: string;
    iv: string;
    authTag: string;
    algorithm: 'AES-256-GCM';
  }
) {
  const id = sanitizeId(`vk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `workspaces/${workspaceId}/vaultKeys/${id}`;
  try {
    await setDoc(doc(db, 'workspaces', workspaceId, 'vaultKeys', id), {
      ownerId: uid,
      workspaceId,
      provider: clampStr(input.provider, 80, 'Custom'),
      label: clampStr(input.label, 120, 'Channel Key'),
      maskedPreview: clampStr(input.maskedPreview, 64, '••••'),
      ciphertext: clampStr(input.ciphertext, 4096),
      iv: clampStr(input.iv, 128),
      authTag: clampStr(input.authTag, 128),
      algorithm: 'AES-256-GCM',
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function revokeVaultKeyRecord(workspaceId: string, keyId: string) {
  const path = `workspaces/${workspaceId}/vaultKeys/${keyId}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'vaultKeys', keyId), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
