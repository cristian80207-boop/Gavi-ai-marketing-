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

const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const TIME_PATTERN = /^[0-9]{2}:[0-9]{2}$/;
const DATE_KEY_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || 'id_' + Date.now().toString(36);
}

export function assertValidId(id: string, label = 'id'): string {
  if (!id || id.length > 128 || !ID_PATTERN.test(id)) {
    throw new Error(`Invalid ${label}: must match ^[a-zA-Z0-9_-]+$ and be <= 128 chars.`);
  }
  return id;
}

export function clampStr(val: string | undefined | null, maxLen: number, fallback = ''): string {
  const s = (val ?? fallback).toString().trim();
  if (!s && fallback) return fallback.slice(0, maxLen);
  return s.slice(0, maxLen);
}

export function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function normalizeHexColor(val: string | undefined, fallback: string): string {
  const trimmed = (val || '').trim();
  return HEX_COLOR_PATTERN.test(trimmed) ? trimmed : fallback;
}

export function normalizeBusinessModel(raw: unknown): BusinessModelType {
  if (
    raw === 'B2B_SAAS' ||
    raw === 'ECOMMERCE_ETSY' ||
    raw === 'ECOMMERCE_SHOPIFY' ||
    raw === 'LOCAL_SERVICE'
  ) {
    return raw;
  }
  return 'B2B_SAAS';
}

export function validateWorkspacePayload(input: {
  companyName: string;
  parentCompany: string;
  dailyBriefTime: string;
  creditsRemaining: number;
  businessModel?: BusinessModelType;
  headquarters?: string;
  serviceRadiusMiles?: number;
  productsCatalog?: string;
  icpSummary?: string;
  brandVoiceSummary?: string;
  brandPrimaryColor?: string;
  brandAccentColor?: string;
  onboardingCompleted?: boolean;
  monthlyBudgetCap?: number;
  dailyAdSpendLimit?: number;
  targetRoas?: number;
  maxCpa?: number;
  hitlGatePaidAds?: boolean;
  hitlGateLocalMedia?: boolean;
  hitlGateDiscounts?: boolean;
}) {
  return {
    companyName: clampStr(input.companyName, 120, 'Gavi AI Marketing LLC'),
    parentCompany: clampStr(input.parentCompany, 120, 'Rollero Assets'),
    dailyBriefTime: TIME_PATTERN.test(input.dailyBriefTime) ? input.dailyBriefTime : '07:00',
    creditsRemaining: Math.round(clampNum(input.creditsRemaining, 0, 10000000, 12450)),
    businessModel: normalizeBusinessModel(input.businessModel),
    headquarters: clampStr(input.headquarters, 160, 'Austin, TX'),
    serviceRadiusMiles: Math.round(clampNum(input.serviceRadiusMiles, 0, 5000, 50)),
    productsCatalog: clampStr(
      input.productsCatalog,
      2000,
      'Autonomous 7-Pod Growth System ($4,500/mo retainer)'
    ),
    icpSummary: clampStr(
      input.icpSummary,
      1500,
      'Founders, Growth VPs, and Multi-Channel Operators'
    ),
    brandVoiceSummary: clampStr(
      input.brandVoiceSummary,
      1500,
      'Clear, authoritative, unit-economics-first, zero hype'
    ),
    brandPrimaryColor: normalizeHexColor(input.brandPrimaryColor, '#0F172A'),
    brandAccentColor: normalizeHexColor(input.brandAccentColor, '#1D4ED8'),
    onboardingCompleted: Boolean(input.onboardingCompleted ?? true),
    monthlyBudgetCap: Math.round(clampNum(input.monthlyBudgetCap, 0, 10000000, 15000)),
    dailyAdSpendLimit: Math.round(clampNum(input.dailyAdSpendLimit, 0, 1000000, 500)),
    targetRoas: Number(clampNum(input.targetRoas, 0.5, 50, 4.35).toFixed(2)),
    maxCpa: Math.round(clampNum(input.maxCpa, 1, 100000, 180)),
    hitlGatePaidAds: input.hitlGatePaidAds ?? true,
    hitlGateLocalMedia: input.hitlGateLocalMedia ?? true,
    hitlGateDiscounts: input.hitlGateDiscounts ?? true,
  };
}

export function validateKnowledgePayload(input: {
  slug: KnowledgeSlug;
  title: string;
  content: string;
}) {
  return {
    slug: input.slug,
    title: clampStr(input.title, 120, `/${input.slug}`),
    content: clampStr(input.content, 12000, 'Pending brand definition.'),
  };
}

export function validateDeliverablePayload(input: {
  podId: PodId;
  agentName: string;
  channel: ChannelName;
  format: string;
  title: string;
  body: string;
  cta?: string;
  mediaType?: DeliverableMediaType;
  mediaDurationSec?: number;
  hitlApprovedBy?: string;
  status: DeliverableStatus;
  scheduledFor?: string;
}) {
  const base: {
    podId: PodId;
    agentName: string;
    channel: ChannelName;
    format: string;
    title: string;
    body: string;
    status: DeliverableStatus;
    cta?: string;
    mediaType?: DeliverableMediaType;
    mediaDurationSec?: number;
    hitlApprovedBy?: string;
    scheduledFor?: string;
  } = {
    podId: input.podId,
    agentName: clampStr(input.agentName, 100, 'Gavi Agent'),
    channel: input.channel,
    format: clampStr(input.format, 80, 'Campaign Asset'),
    title: clampStr(input.title, 200, 'Untitled Deliverable'),
    body: clampStr(input.body, 12000, 'Generated content.'),
    status: input.status,
  };
  if (input.cta && input.cta.trim()) {
    base.cta = clampStr(input.cta, 300);
  }
  if (input.mediaType) {
    base.mediaType = input.mediaType;
  }
  if (typeof input.mediaDurationSec === 'number' && Number.isFinite(input.mediaDurationSec)) {
    base.mediaDurationSec = Math.round(clampNum(input.mediaDurationSec, 0, 600, 45));
  }
  if (input.hitlApprovedBy && input.hitlApprovedBy.trim()) {
    base.hitlApprovedBy = clampStr(input.hitlApprovedBy, 180);
  }
  if (input.scheduledFor && input.scheduledFor.trim()) {
    base.scheduledFor = clampStr(input.scheduledFor, 64);
  }
  return base;
}

export function validateInterruptionPayload(input: {
  triggerType: InterruptionTrigger;
  title: string;
  context: string;
  sourceChannel: string;
  severity: 'high' | 'medium' | 'low';
  aiDraftResolution?: string;
}) {
  const out: {
    triggerType: InterruptionTrigger;
    title: string;
    context: string;
    sourceChannel: string;
    severity: 'high' | 'medium' | 'low';
    aiDraftResolution?: string;
  } = {
    triggerType: input.triggerType,
    title: clampStr(input.title, 200, 'Human review required'),
    context: clampStr(input.context, 4000, 'Escalated by autonomous pod.'),
    sourceChannel: clampStr(input.sourceChannel, 64, 'LinkedIn'),
    severity: input.severity,
  };
  if (input.aiDraftResolution && input.aiDraftResolution.trim()) {
    out.aiDraftResolution = clampStr(input.aiDraftResolution, 6000);
  }
  return out;
}

export function validateLeadPayload(input: {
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
}) {
  const out: {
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
  } = {
    name: clampStr(input.name, 120, 'Prospect'),
    company: clampStr(input.company, 120, 'Independent'),
    contactHandle: clampStr(input.contactHandle, 180, 'inbound@prospect'),
    sourceChannel: clampStr(input.sourceChannel, 64, 'Website'),
    intentSummary: clampStr(input.intentSummary, 1500, 'Inbound interest.'),
    score: Math.round(clampNum(input.score, 0, 100, 65)),
    tier: input.tier,
    stage: input.stage,
    dealValue: Math.round(clampNum(input.dealValue, 0, 100000000, 0)),
  };
  if (input.aiQualificationNote && input.aiQualificationNote.trim()) {
    out.aiQualificationNote = clampStr(input.aiQualificationNote, 2000);
  }
  if (input.nextAction && input.nextAction.trim()) {
    out.nextAction = clampStr(input.nextAction, 240);
  }
  return out;
}

export function validateMorningBriefPayload(input: {
  dateKey: string;
  postsWritten: number;
  videosPosted: number;
  commentsReplied: number;
  callsBooked: number;
  waitingOnYou: number;
  markdownContent: string;
}) {
  const today = new Date().toISOString().slice(0, 10);
  return {
    dateKey: DATE_KEY_PATTERN.test(input.dateKey) ? input.dateKey : today,
    postsWritten: Math.round(clampNum(input.postsWritten, 0, 100000, 0)),
    videosPosted: Math.round(clampNum(input.videosPosted, 0, 100000, 0)),
    commentsReplied: Math.round(clampNum(input.commentsReplied, 0, 1000000, 0)),
    callsBooked: Math.round(clampNum(input.callsBooked, 0, 100000, 0)),
    waitingOnYou: Math.round(clampNum(input.waitingOnYou, 0, 100000, 0)),
    markdownContent: clampStr(input.markdownContent, 12000, '# Morning Brief'),
  };
}

export function validateCompetitorPayload(input: {
  name: string;
  domain: string;
  positioningScore: number;
  velocityScore: number;
  paidEfficiency: number;
  organicVelocity: number;
  brandAuthority: number;
  offerClarity: number;
  localReach: number;
  seoShare: number;
  threatLevel: 'high' | 'medium' | 'low';
  keyDifferentiator: string;
}) {
  return {
    name: clampStr(input.name, 120, 'Competitor'),
    domain: clampStr(input.domain, 160, 'competitor.com'),
    positioningScore: Math.round(clampNum(input.positioningScore, 0, 100, 60)),
    velocityScore: Math.round(clampNum(input.velocityScore, 0, 100, 60)),
    paidEfficiency: Math.round(clampNum(input.paidEfficiency, 0, 100, 60)),
    organicVelocity: Math.round(clampNum(input.organicVelocity, 0, 100, 60)),
    brandAuthority: Math.round(clampNum(input.brandAuthority, 0, 100, 60)),
    offerClarity: Math.round(clampNum(input.offerClarity, 0, 100, 60)),
    localReach: Math.round(clampNum(input.localReach, 0, 100, 50)),
    seoShare: Math.round(clampNum(input.seoShare, 0, 100, 55)),
    threatLevel:
      input.threatLevel === 'high' || input.threatLevel === 'low' ? input.threatLevel : 'medium',
    keyDifferentiator: clampStr(input.keyDifferentiator, 500, 'Positioned on price and volume.'),
  };
}

export function validateMarketSignalPayload(input: {
  source: string;
  category: SignalCategory;
  title: string;
  summary: string;
  impactScore: number;
  severity: 'high' | 'medium' | 'low';
  actioned: boolean;
}) {
  const validCategories: SignalCategory[] = [
    'competitor_move',
    'roas_anomaly',
    'regional_news',
    'keyword_shift',
    'viral_hook',
  ];
  return {
    source: clampStr(input.source, 80, 'Surveillance Engine'),
    category: validCategories.includes(input.category) ? input.category : 'competitor_move',
    title: clampStr(input.title, 200, 'Market signal detected'),
    summary: clampStr(input.summary, 1000, 'Telemetry update logged.'),
    impactScore: Math.round(clampNum(input.impactScore, 0, 100, 72)),
    severity:
      input.severity === 'high' || input.severity === 'low' ? input.severity : 'medium',
    actioned: Boolean(input.actioned),
  };
}

export function validateCampaignPayload(input: {
  name: string;
  channel: string;
  status: 'active' | 'paused_hitl' | 'paused_budget' | 'completed';
  dailyCap: number;
  spend: number;
  attributedRevenue: number;
  roas?: number;
  targetRoas: number;
  conversions: number;
  hitlGateStatus: 'approved' | 'pending_gate';
}) {
  const spend = Number(clampNum(input.spend, 0, 100000000, 0).toFixed(2));
  const attributedRevenue = Number(
    clampNum(input.attributedRevenue, 0, 1000000000, 0).toFixed(2)
  );
  const computedRoas = spend > 0 ? attributedRevenue / spend : Number(input.roas ?? 0);
  return {
    name: clampStr(input.name, 160, 'Growth Campaign'),
    channel: clampStr(input.channel, 64, 'LinkedIn'),
    status: input.status,
    dailyCap: Math.round(clampNum(input.dailyCap, 0, 1000000, 250)),
    spend,
    attributedRevenue,
    roas: Number(clampNum(computedRoas, 0, 500, 0).toFixed(2)),
    targetRoas: Number(clampNum(input.targetRoas, 0.5, 50, 4.35).toFixed(2)),
    conversions: Math.round(clampNum(input.conversions, 0, 10000000, 0)),
    hitlGateStatus: input.hitlGateStatus === 'pending_gate' ? 'pending_gate' : 'approved',
  };
}

export function validateMediaOutreachPayload(input: {
  outletName: string;
  outletType: 'newspaper' | 'television';
  regionLabel: string;
  distanceMiles: number;
  deskBeat: string;
  contactRole: string;
  pitchTitle: string;
  pitchBody: string;
  broadcastScript?: string;
  status: 'draft' | 'pending_approval' | 'approved' | 'sent' | 'rejected';
  resolutionNote?: string;
}) {
  const out: {
    outletName: string;
    outletType: 'newspaper' | 'television';
    regionLabel: string;
    distanceMiles: number;
    deskBeat: string;
    contactRole: string;
    pitchTitle: string;
    pitchBody: string;
    status: 'draft' | 'pending_approval' | 'approved' | 'sent' | 'rejected';
    broadcastScript?: string;
    resolutionNote?: string;
  } = {
    outletName: clampStr(input.outletName, 160, 'Regional Outlet'),
    outletType: input.outletType === 'television' ? 'television' : 'newspaper',
    regionLabel: clampStr(input.regionLabel, 120, 'Metro Area'),
    distanceMiles: Math.round(clampNum(input.distanceMiles, 0, 5000, 15)),
    deskBeat: clampStr(input.deskBeat, 120, 'Business & Economy'),
    contactRole: clampStr(input.contactRole, 120, 'Assignment Editor'),
    pitchTitle: clampStr(input.pitchTitle, 200, 'Local Innovation Story Pitch'),
    pitchBody: clampStr(input.pitchBody, 8000, 'Pitch summary.'),
    status: input.status,
  };
  if (input.broadcastScript && input.broadcastScript.trim()) {
    out.broadcastScript = clampStr(input.broadcastScript, 8000);
  }
  if (input.resolutionNote && input.resolutionNote.trim()) {
    out.resolutionNote = clampStr(input.resolutionNote, 1000);
  }
  return out;
}
