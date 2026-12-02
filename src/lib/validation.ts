import type {
  ChannelName,
  DeliverableStatus,
  InterruptionTrigger,
  KnowledgeSlug,
  LeadStage,
  LeadTier,
  PodId,
} from '../types/marketing';

const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const TIME_PATTERN = /^[0-9]{2}:[0-9]{2}$/;
const DATE_KEY_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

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

export function validateWorkspacePayload(input: {
  companyName: string;
  parentCompany: string;
  dailyBriefTime: string;
  creditsRemaining: number;
}) {
  return {
    companyName: clampStr(input.companyName, 120, 'Gavi AI Marketing LLC'),
    parentCompany: clampStr(input.parentCompany, 120, 'Rollero Assets'),
    dailyBriefTime: TIME_PATTERN.test(input.dailyBriefTime) ? input.dailyBriefTime : '07:00',
    creditsRemaining: Math.max(0, Math.min(10000000, Math.round(input.creditsRemaining))),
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
    score: Math.max(0, Math.min(100, Math.round(input.score))),
    tier: input.tier,
    stage: input.stage,
    dealValue: Math.max(0, Math.min(100000000, Math.round(input.dealValue))),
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
    postsWritten: Math.max(0, Math.min(100000, Math.round(input.postsWritten))),
    videosPosted: Math.max(0, Math.min(100000, Math.round(input.videosPosted))),
    commentsReplied: Math.max(0, Math.min(1000000, Math.round(input.commentsReplied))),
    callsBooked: Math.max(0, Math.min(100000, Math.round(input.callsBooked))),
    waitingOnYou: Math.max(0, Math.min(100000, Math.round(input.waitingOnYou))),
    markdownContent: clampStr(input.markdownContent, 12000, '# Morning Brief'),
  };
}
