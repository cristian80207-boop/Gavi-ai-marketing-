export type PodId =
  | 'research'
  | 'creative'
  | 'distribution'
  | 'email'
  | 'leads'
  | 'search'
  | 'analytics';

export type KnowledgeSlug =
  | 'voice'
  | 'offer'
  | 'rules'
  | 'audience'
  | 'content'
  | 'channels'
  | 'compliance'
  | 'reporting';

export type ChannelName =
  | 'TikTok'
  | 'YouTube'
  | 'Instagram'
  | 'LinkedIn'
  | 'Email'
  | 'Website'
  | 'Search';

export type DeliverableStatus =
  | 'draft'
  | 'pending_approval'
  | 'scheduled'
  | 'published'
  | 'rejected';

export type InterruptionTrigger =
  | 'customer_wants_person'
  | 'angry_comment'
  | 'risky_claim'
  | 'post_viral'
  | 'hot_lead'
  | 'unlicensed_music'
  | 'unsubscribe_spike'
  | 'credits_low';

export type InterruptionStatus = 'waiting' | 'resolved' | 'dismissed';

export type LeadTier = 'hot' | 'warm' | 'nurture';

export type LeadStage =
  | 'captured'
  | 'scored'
  | 'call_booked'
  | 'payment_sent'
  | 'closed_won'
  | 'unsubscribed';

export interface WorkspaceDoc {
  id: string;
  ownerId: string;
  companyName: string;
  parentCompany: string;
  autopilotEnabled: boolean;
  dailyBriefTime: string;
  creditsRemaining: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface KnowledgeFileDoc {
  id: string;
  ownerId: string;
  workspaceId: string;
  slug: KnowledgeSlug;
  title: string;
  content: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AgentRunDoc {
  id: string;
  ownerId: string;
  workspaceId: string;
  podId: PodId;
  podName: string;
  agentName: string;
  objective: string;
  status: 'completed' | 'needs_review' | 'failed';
  summary: string;
  deliverablesCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DeliverableDoc {
  id: string;
  ownerId: string;
  workspaceId: string;
  podId: PodId;
  agentName: string;
  channel: ChannelName;
  format: string;
  title: string;
  body: string;
  cta?: string;
  status: DeliverableStatus;
  scheduledFor?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InterruptionDoc {
  id: string;
  ownerId: string;
  workspaceId: string;
  triggerType: InterruptionTrigger;
  title: string;
  context: string;
  sourceChannel: string;
  severity: 'high' | 'medium' | 'low';
  status: InterruptionStatus;
  aiDraftResolution?: string;
  resolutionNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeadDoc {
  id: string;
  ownerId: string;
  workspaceId: string;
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
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MorningBriefDoc {
  id: string;
  ownerId: string;
  workspaceId: string;
  dateKey: string;
  postsWritten: number;
  videosPosted: number;
  commentsReplied: number;
  callsBooked: number;
  waitingOnYou: number;
  markdownContent: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AgentPodSpec {
  id: PodId;
  index: string;
  name: string;
  subtitle: string;
  serverRole: string;
  agents: {
    name: string;
    responsibility: string;
    defaultChannel: ChannelName;
  }[];
}

export const AGENT_PODS: AgentPodSpec[] = [
  {
    id: 'research',
    index: '01',
    name: 'Research & Content',
    subtitle: 'Signal mining, ICP synthesis, and long-to-short copywriting',
    serverRole: 'Signal Server',
    agents: [
      { name: 'Trend Spotter', responsibility: 'Detects emerging industry signals across TikTok, YouTube & LinkedIn', defaultChannel: 'LinkedIn' },
      { name: 'Audience Researcher', responsibility: 'Extracts buyer objections and pain points from community threads', defaultChannel: 'LinkedIn' },
      { name: 'Keyword Finder', responsibility: 'Identifies high-intent commercial search terms and topic clusters', defaultChannel: 'Search' },
      { name: 'Post Writer', responsibility: 'Drafts authoritative social posts anchored in /voice and /offer', defaultChannel: 'LinkedIn' },
      { name: 'Email Writer', responsibility: 'Produces conversion-focused email copy for outbound and lifecycle flows', defaultChannel: 'Email' },
    ],
  },
  {
    id: 'creative',
    index: '02',
    name: 'Creative Studio',
    subtitle: 'Video scripting, visual direction, voiceover, and compliance review',
    serverRole: 'Render Server',
    agents: [
      { name: 'Video Maker', responsibility: 'Writes 45-60s vertical video scripts with hook, retention beats, and CTA', defaultChannel: 'TikTok' },
      { name: 'Graphic Designer', responsibility: 'Produces carousel layouts, visual art direction, and thumbnail concepts', defaultChannel: 'Instagram' },
      { name: 'Voiceover', responsibility: 'Generates paced narration scripts with cadence and emphasis cues', defaultChannel: 'YouTube' },
      { name: 'Editor', responsibility: 'Tightens pacing, trims filler, and adds retention pattern interrupts', defaultChannel: 'YouTube' },
      { name: 'Approval Desk', responsibility: 'Audits claims and licensing before queuing assets for release', defaultChannel: 'Website' },
    ],
  },
  {
    id: 'distribution',
    index: '03',
    name: 'Distribution & Community',
    subtitle: 'Multi-channel publishing, comment triage, and live escalation',
    serverRole: 'Agent Server',
    agents: [
      { name: 'Scheduler', responsibility: 'Maps optimal release windows across all active social channels', defaultChannel: 'LinkedIn' },
      { name: 'Short-Form Poster', responsibility: 'Packages hooks, captions, and tags for TikTok, Reels, and Shorts', defaultChannel: 'TikTok' },
      { name: 'Long-Form Poster', responsibility: 'Publishes deep-dive YouTube descriptions and LinkedIn articles', defaultChannel: 'YouTube' },
      { name: 'Comment & DM Agent', responsibility: 'Replies to routine comments and qualifies inbound DMs 24/7', defaultChannel: 'Instagram' },
      { name: 'Escalation', responsibility: 'Routes angry comments, human requests, and viral spikes to Approval Desk', defaultChannel: 'LinkedIn' },
    ],
  },
  {
    id: 'email',
    index: '04',
    name: 'Email & Nurture',
    subtitle: 'Editorial newsletters, automated sequences, and win-back campaigns',
    serverRole: 'Agent Server',
    agents: [
      { name: 'Newsletter', responsibility: 'Compiles weekly executive dispatches for subscribers and partners', defaultChannel: 'Email' },
      { name: 'Sequences', responsibility: 'Builds multi-step onboarding and post-download nurture cadences', defaultChannel: 'Email' },
      { name: 'Lead Magnet', responsibility: 'Creates gated playbooks, ROI calculators, and audit checklists', defaultChannel: 'Website' },
      { name: 'Segmenter', responsibility: 'Clusters subscribers by engagement depth, role, and buying intent', defaultChannel: 'Email' },
      { name: 'Win-Back', responsibility: 'Re-engages stalled prospects and dormant accounts with targeted offers', defaultChannel: 'Email' },
    ],
  },
  {
    id: 'leads',
    index: '05',
    name: 'Leads & Booking',
    subtitle: 'Inbound capture, ICP scoring, calendar booking, and payment links',
    serverRole: 'Agent Server',
    agents: [
      { name: 'Lead Catcher', responsibility: 'Unifies inbound form, DM, and comment inquiries into the pipeline', defaultChannel: 'Website' },
      { name: 'Lead Scorer', responsibility: 'Scores every prospect 0–100 against /offer and /audience criteria', defaultChannel: 'Website' },
      { name: 'Call Booker', responsibility: 'Dispatches personalized discovery call invitations to qualified leads', defaultChannel: 'Email' },
      { name: 'Reminder', responsibility: 'Sends pre-call prep briefs to reduce no-shows on booked calls', defaultChannel: 'Email' },
      { name: 'Payment Link', responsibility: 'Prepares checkout and retainer links for ready-to-buy prospects', defaultChannel: 'Website' },
    ],
  },
  {
    id: 'search',
    index: '06',
    name: 'Search & Website',
    subtitle: 'SEO authority articles, rank tracking, and landing page conversion',
    serverRole: 'Signal Server',
    agents: [
      { name: 'SEO Writer', responsibility: 'Writes search-grounded pillar guides and comparison pages', defaultChannel: 'Search' },
      { name: 'Rank Tracker', responsibility: 'Monitors keyword movement and flags slipping commercial pages', defaultChannel: 'Search' },
      { name: 'Page Updater', responsibility: 'Refreshes hero copy, proof metrics, and CTAs on conversion pages', defaultChannel: 'Website' },
      { name: 'Repurposer', responsibility: 'Transforms top-performing videos into search-indexed articles', defaultChannel: 'Website' },
      { name: 'Lead Forms', responsibility: 'Optimizes intake questions and routing rules for higher completion', defaultChannel: 'Website' },
    ],
  },
  {
    id: 'analytics',
    index: '07',
    name: 'The Analytics Loop',
    subtitle: 'Attribution, revenue tracking, and recursive strategy optimization',
    serverRole: 'Signal Server',
    agents: [
      { name: 'Post Analyst', responsibility: 'Measures watch time, saves, and share velocity per content hook', defaultChannel: 'TikTok' },
      { name: 'Call Tracker', responsibility: 'Connects booked discovery calls back to originating touchpoints', defaultChannel: 'Website' },
      { name: 'Revenue Tracker', responsibility: 'Attributes closed revenue and retainer MRR by channel and offer', defaultChannel: 'Website' },
      { name: 'Email Analyst', responsibility: 'Tracks open rates, reply sentiment, and unsubscribe anomalies', defaultChannel: 'Email' },
      { name: 'Loop Feeder', responsibility: 'Updates /reporting and feeds winning hooks back to Research & Content', defaultChannel: 'LinkedIn' },
    ],
  },
];

export const TRIGGER_LABELS: Record<InterruptionTrigger, string> = {
  customer_wants_person: 'Customer Wants a Person',
  angry_comment: 'Angry Comment Detected',
  risky_claim: 'Risky Claim Flagged',
  post_viral: 'Post Going Viral',
  hot_lead: 'Hot Lead Inbound',
  unlicensed_music: 'Unlicensed Music Warning',
  unsubscribe_spike: 'Unsubscribe Anomaly',
  credits_low: 'Credits Running Low',
};

export const CHANNEL_LIST: ChannelName[] = [
  'TikTok',
  'YouTube',
  'Instagram',
  'LinkedIn',
  'Email',
  'Website',
  'Search',
];
