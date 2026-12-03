import React, { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import {
  BookOpen,
  Cpu,
  FileText,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Newspaper,
  Play,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './lib/firebase';
import { authorizedPost } from './lib/apiClient';
import {
  createAgentRun,
  createCampaign,
  createCompetitor,
  createDeliverable,
  createInterruption,
  createLead,
  createMarketSignal,
  createMediaOutreach,
  createOnboardedWorkspace,
  createVaultKeyRecord,
  ensureUserAndWorkspace,
  markSignalActioned,
  resolveInterruption,
  revokeVaultKeyRecord,
  saveKnowledgeFile,
  setDefaultUserWorkspace,
  toggleWorkspaceAutopilot,
  updateCampaignStatus,
  updateDeliverableStatus,
  updateInterruptionDraft,
  updateLeadScore,
  updateLeadStage,
  updateMediaOutreachStatus,
  updateWorkspaceBudgetRules,
  updateWorkspaceDiscovery,
  upsertMorningBrief,
} from './lib/workspaceStore';
import {
  CHANNEL_LIST,
  type AgentRunDoc,
  type CampaignBenchmarkDoc,
  type ChannelName,
  type CompetitorProfileDoc,
  type DeliverableDoc,
  type DeliverableMediaType,
  type DeliverableStatus,
  type InterruptionDoc,
  type InterruptionTrigger,
  type KnowledgeFileDoc,
  type KnowledgeSlug,
  type LeadDoc,
  type LeadStage,
  type LeadTier,
  type LocalMediaOutreachDoc,
  type MarketSignalDoc,
  type MorningBriefDoc,
  type PodId,
  type SignalCategory,
  type VaultedApiKeyDoc,
  type WorkspaceDoc,
} from './types/marketing';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingGate } from './components/LandingGate';
import { CommandCenterView } from './components/CommandCenterView';
import { AgentPodsView } from './components/AgentPodsView';
import { ApprovalDeskView } from './components/ApprovalDeskView';
import { DeliverablesView } from './components/DeliverablesView';
import { LeadsPipelineView } from './components/LeadsPipelineView';
import { KnowledgeBaseView } from './components/KnowledgeBaseView';
import { OnboardingAgentView, type OnboardingSubmission } from './components/OnboardingAgentView';
import { LocalMediaOutreachView } from './components/LocalMediaOutreachView';
import { BudgetAndVaultView } from './components/BudgetAndVaultView';

type NavTab =
  | 'command'
  | 'onboarding'
  | 'pods'
  | 'approvals'
  | 'deliverables'
  | 'local-media'
  | 'leads'
  | 'governance'
  | 'knowledge';

const TAB_LABELS: Record<NavTab, string> = {
  command: 'Intelligence Dashboard',
  onboarding: 'AI Onboarding Agent',
  pods: 'Agent Pods',
  approvals: 'HITL Approval Desk',
  deliverables: 'Deliverables & Previews',
  'local-media': 'Local Media Outreach',
  leads: 'Leads & Booking',
  governance: 'Budget & Key Vault',
  knowledge: 'Knowledge Base',
};

const TAB_PATHS: Record<NavTab, string> = {
  command: '/dashboard',
  onboarding: '/onboarding/agent',
  pods: '/pods',
  approvals: '/approvals',
  deliverables: '/deliverables',
  'local-media': '/local-media',
  leads: '/leads',
  governance: '/governance',
  knowledge: '/knowledge',
};

function tabFromPathname(pathname: string): NavTab {
  if (pathname.startsWith('/onboarding/agent')) return 'onboarding';
  if (pathname.startsWith('/pods')) return 'pods';
  if (pathname.startsWith('/approvals')) return 'approvals';
  if (pathname.startsWith('/deliverables')) return 'deliverables';
  if (pathname.startsWith('/local-media')) return 'local-media';
  if (pathname.startsWith('/leads')) return 'leads';
  if (pathname.startsWith('/governance')) return 'governance';
  if (pathname.startsWith('/knowledge')) return 'knowledge';
  return 'command';
}

function sortByTimestampDesc<T extends { createdAt?: unknown }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const getMs = (val: unknown) => {
      if (
        val &&
        typeof val === 'object' &&
        'toMillis' in val &&
        typeof (val as { toMillis: () => number }).toMillis === 'function'
      ) {
        return (val as { toMillis: () => number }).toMillis();
      }
      return 0;
    };
    return getMs(b.createdAt) - getMs(a.createdAt);
  });
}

function normalizeChannel(raw: string): ChannelName {
  const found = CHANNEL_LIST.find((c) => c.toLowerCase() === (raw || '').toLowerCase());
  return found ?? 'LinkedIn';
}

function normalizeMediaType(raw: string | undefined, channel: ChannelName): DeliverableMediaType {
  if (
    raw === 'video' ||
    raw === 'audio' ||
    raw === 'visual' ||
    raw === 'article' ||
    raw === 'social' ||
    raw === 'print_tv'
  ) {
    return raw;
  }
  if (channel === 'TikTok' || channel === 'YouTube' || channel === 'LocalTV') return 'video';
  if (channel === 'LocalPrint') return 'print_tv';
  if (channel === 'Search' || channel === 'Website') return 'article';
  return 'social';
}

function normalizePodId(raw: string): PodId {
  const valid: PodId[] = [
    'research',
    'creative',
    'distribution',
    'email',
    'leads',
    'search',
    'analytics',
  ];
  return valid.includes(raw as PodId) ? (raw as PodId) : 'research';
}

function normalizeTrigger(raw: string): InterruptionTrigger {
  const valid: InterruptionTrigger[] = [
    'customer_wants_person',
    'angry_comment',
    'risky_claim',
    'post_viral',
    'hot_lead',
    'unlicensed_music',
    'unsubscribe_spike',
    'credits_low',
    'paid_budget_gate',
    'local_media_pitch',
    'discount_offer_gate',
    'competitor_alert',
  ];
  return valid.includes(raw as InterruptionTrigger)
    ? (raw as InterruptionTrigger)
    : 'risky_claim';
}

function GaviWorkspace() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [workspaces, setWorkspaces] = useState<WorkspaceDoc[]>([]);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceDoc | null>(null);
  const [knowledgeFiles, setKnowledgeFiles] = useState<KnowledgeFileDoc[]>([]);
  const [runs, setRuns] = useState<AgentRunDoc[]>([]);
  const [deliverables, setDeliverables] = useState<DeliverableDoc[]>([]);
  const [interruptions, setInterruptions] = useState<InterruptionDoc[]>([]);
  const [leads, setLeads] = useState<LeadDoc[]>([]);
  const [morningBriefs, setMorningBriefs] = useState<MorningBriefDoc[]>([]);
  const [competitors, setCompetitors] = useState<CompetitorProfileDoc[]>([]);
  const [signals, setSignals] = useState<MarketSignalDoc[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignBenchmarkDoc[]>([]);
  const [mediaOutreach, setMediaOutreach] = useState<LocalMediaOutreachDoc[]>([]);
  const [vaultKeys, setVaultKeys] = useState<VaultedApiKeyDoc[]>([]);

  const [activeTab, setActiveTabState] = useState<NavTab>(() =>
    typeof window !== 'undefined' ? tabFromPathname(window.location.pathname) : 'command'
  );
  const [selectedPodId, setSelectedPodId] = useState<PodId>('research');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [autopilotLoading, setAutopilotLoading] = useState(false);
  const [runningAgent, setRunningAgent] = useState(false);
  const [scanningMarket, setScanningMarket] = useState(false);
  const [discoveringMedia, setDiscoveringMedia] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const navigateTab = (tab: NavTab) => {
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      const nextPath = TAB_PATHS[tab];
      if (window.location.pathname !== nextPath) {
        window.history.pushState({ tab }, '', nextPath);
      }
    }
  };

  useEffect(() => {
    const onPopState = () => {
      setActiveTabState(tabFromPathname(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const initWorkspaceForUser = async (nextUser: User) => {
    setAuthError(null);
    try {
      const wsId = await ensureUserAndWorkspace(nextUser);
      setWorkspaceId(wsId);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Workspace initialization failed.');
    }
  };

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        await initWorkspaceForUser(nextUser);
      } else {
        setWorkspaces([]);
        setWorkspaceId(null);
        setWorkspace(null);
        setKnowledgeFiles([]);
        setRuns([]);
        setDeliverables([]);
        setInterruptions([]);
        setLeads([]);
        setMorningBriefs([]);
        setCompetitors([]);
        setSignals([]);
        setCampaigns([]);
        setMediaOutreach([]);
        setVaultKeys([]);
      }
    });
    return () => unsub();
  }, []);

  // Listen to all isolated client workspaces owned by the signed-in operator
  useEffect(() => {
    if (!authReady || !user) return;
    const unsubAllWs = onSnapshot(
      query(collection(db, 'workspaces'), where('ownerId', '==', user.uid)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WorkspaceDoc, 'id'>),
        }));
        setWorkspaces(sortByTimestampDesc(list));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'workspaces')
    );
    return () => unsubAllWs();
  }, [authReady, user]);

  // Listen to active workspace + all subcollections
  useEffect(() => {
    if (!authReady || !user || !workspaceId) return;
    const uid = user.uid;

    const unsubWs = onSnapshot(
      doc(db, 'workspaces', workspaceId),
      (snap) => {
        if (snap.exists()) {
          setWorkspace({ id: snap.id, ...(snap.data() as Omit<WorkspaceDoc, 'id'>) });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `workspaces/${workspaceId}`)
    );

    const unsubKb = onSnapshot(
      query(
        collection(db, 'workspaces', workspaceId, 'knowledgeFiles'),
        where('ownerId', '==', uid)
      ),
      (snap) => {
        setKnowledgeFiles(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<KnowledgeFileDoc, 'id'>),
          }))
        );
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/knowledgeFiles`)
    );

    const unsubRuns = onSnapshot(
      query(collection(db, 'workspaces', workspaceId, 'agentRuns'), where('ownerId', '==', uid)),
      (snap) => {
        setRuns(
          sortByTimestampDesc(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AgentRunDoc, 'id'>) }))
          )
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/agentRuns`)
    );

    const unsubDeliverables = onSnapshot(
      query(
        collection(db, 'workspaces', workspaceId, 'deliverables'),
        where('ownerId', '==', uid)
      ),
      (snap) => {
        setDeliverables(
          sortByTimestampDesc(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DeliverableDoc, 'id'>) }))
          )
        );
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/deliverables`)
    );

    const unsubInterruptions = onSnapshot(
      query(
        collection(db, 'workspaces', workspaceId, 'interruptions'),
        where('ownerId', '==', uid)
      ),
      (snap) => {
        setInterruptions(
          sortByTimestampDesc(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InterruptionDoc, 'id'>) }))
          )
        );
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/interruptions`)
    );

    const unsubLeads = onSnapshot(
      query(collection(db, 'workspaces', workspaceId, 'leads'), where('ownerId', '==', uid)),
      (snap) => {
        setLeads(
          sortByTimestampDesc(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LeadDoc, 'id'>) }))
          )
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/leads`)
    );

    const unsubBriefs = onSnapshot(
      query(
        collection(db, 'workspaces', workspaceId, 'morningBriefs'),
        where('ownerId', '==', uid)
      ),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MorningBriefDoc, 'id'>),
        }));
        list.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
        setMorningBriefs(list);
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/morningBriefs`)
    );

    const unsubCompetitors = onSnapshot(
      query(
        collection(db, 'workspaces', workspaceId, 'competitors'),
        where('ownerId', '==', uid)
      ),
      (snap) => {
        setCompetitors(
          sortByTimestampDesc(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<CompetitorProfileDoc, 'id'>),
            }))
          )
        );
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/competitors`)
    );

    const unsubSignals = onSnapshot(
      query(
        collection(db, 'workspaces', workspaceId, 'marketSignals'),
        where('ownerId', '==', uid)
      ),
      (snap) => {
        setSignals(
          sortByTimestampDesc(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MarketSignalDoc, 'id'>) }))
          )
        );
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/marketSignals`)
    );

    const unsubCampaigns = onSnapshot(
      query(collection(db, 'workspaces', workspaceId, 'campaigns'), where('ownerId', '==', uid)),
      (snap) => {
        setCampaigns(
          sortByTimestampDesc(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<CampaignBenchmarkDoc, 'id'>),
            }))
          )
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/campaigns`)
    );

    const unsubMediaOutreach = onSnapshot(
      query(
        collection(db, 'workspaces', workspaceId, 'mediaOutreach'),
        where('ownerId', '==', uid)
      ),
      (snap) => {
        setMediaOutreach(
          sortByTimestampDesc(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<LocalMediaOutreachDoc, 'id'>),
            }))
          )
        );
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/mediaOutreach`)
    );

    const unsubVaultKeys = onSnapshot(
      query(collection(db, 'workspaces', workspaceId, 'vaultKeys'), where('ownerId', '==', uid)),
      (snap) => {
        setVaultKeys(
          sortByTimestampDesc(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VaultedApiKeyDoc, 'id'>) }))
          )
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/vaultKeys`)
    );

    return () => {
      unsubWs();
      unsubKb();
      unsubRuns();
      unsubDeliverables();
      unsubInterruptions();
      unsubLeads();
      unsubBriefs();
      unsubCompetitors();
      unsubSignals();
      unsubCampaigns();
      unsubMediaOutreach();
      unsubVaultKeys();
    };
  }, [authReady, user, workspaceId]);

  const latestBrief = useMemo(() => morningBriefs[0] ?? null, [morningBriefs]);
  const waitingCount = useMemo(
    () => interruptions.filter((i) => i.status === 'waiting').length,
    [interruptions]
  );

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleSwitchWorkspace = async (nextWsId: string) => {
    if (!user || !nextWsId || nextWsId === workspaceId) return;
    setWorkspaceId(nextWsId);
    await setDefaultUserWorkspace(user.uid, nextWsId);
    setStatusBanner('Switched active isolated client workspace.');
  };

  const handleRunAgent = async (params: {
    podId: PodId;
    podName: string;
    agentName: string;
    objective: string;
  }) => {
    if (!user || !workspaceId) return;
    setRunningAgent(true);
    setApiError(null);
    setStatusBanner(null);

    try {
      const data = await authorizedPost<{
        runSummary?: string;
        deliverables?: Array<{
          channel: string;
          format: string;
          title: string;
          body: string;
          cta: string;
          mediaType?: string;
          mediaDurationSec?: number;
          requiresApproval?: boolean;
          scheduledFor?: string;
        }>;
        interruption?: {
          shouldInterrupt?: boolean;
          triggerType?: string;
          title?: string;
          context?: string;
          sourceChannel?: string;
          severity?: string;
          aiDraftResolution?: string;
        };
      }>('/api/agents/run', {
        ...params,
        workspace,
        knowledgeFiles: knowledgeFiles.map((k) => ({
          slug: k.slug,
          title: k.title,
          content: k.content,
        })),
      });

      const generatedDeliverables = Array.isArray(data.deliverables) ? data.deliverables : [];
      for (const item of generatedDeliverables) {
        const channel = normalizeChannel(item.channel);
        await createDeliverable(user.uid, workspaceId, {
          podId: params.podId,
          agentName: params.agentName,
          channel,
          format: item.format || 'Campaign Asset',
          title: item.title || 'Untitled Asset',
          body: item.body || '',
          cta: item.cta || '',
          mediaType: normalizeMediaType(item.mediaType, channel),
          mediaDurationSec: item.mediaDurationSec,
          status: item.requiresApproval ? 'pending_approval' : 'scheduled',
          scheduledFor: item.scheduledFor || new Date().toISOString().slice(0, 10) + ' 10:00 PT',
        });
      }

      const hasInterruption = Boolean(data.interruption?.shouldInterrupt);
      if (hasInterruption && data.interruption) {
        await createInterruption(user.uid, workspaceId, {
          triggerType: normalizeTrigger(data.interruption.triggerType || 'risky_claim'),
          title: data.interruption.title || `${params.agentName} flagged an item`,
          context: data.interruption.context || params.objective,
          sourceChannel: data.interruption.sourceChannel || 'LinkedIn',
          severity:
            data.interruption.severity === 'high' || data.interruption.severity === 'low'
              ? data.interruption.severity
              : 'medium',
          aiDraftResolution: data.interruption.aiDraftResolution || '',
        });
      }

      await createAgentRun(user.uid, workspaceId, {
        podId: params.podId,
        podName: params.podName,
        agentName: params.agentName,
        objective: params.objective,
        status: hasInterruption ? 'needs_review' : 'completed',
        summary: data.runSummary || 'Generated autonomous deliverables.',
        deliverablesCount: generatedDeliverables.length,
      });

      setStatusBanner(
        `${params.agentName} generated ${generatedDeliverables.length} deliverable(s)${
          hasInterruption ? ' and flagged 1 HITL gate in Approval Desk.' : '.'
        }`
      );
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Agent execution error.');
    } finally {
      setRunningAgent(false);
    }
  };

  const handleRunAutopilot = async (focusTheme: string) => {
    if (!user || !workspaceId) return;
    setAutopilotLoading(true);
    setApiError(null);
    setStatusBanner(null);

    try {
      const data = await authorizedPost<{
        sprintSummary?: string;
        deliverables?: Array<{
          podId: string;
          agentName: string;
          channel: string;
          format: string;
          title: string;
          body: string;
          cta: string;
          mediaType?: string;
          mediaDurationSec?: number;
          status: string;
        }>;
        interruption?: {
          triggerType: string;
          title: string;
          context: string;
          sourceChannel: string;
          severity: string;
          aiDraftResolution: string;
        };
        lead?: {
          name: string;
          company: string;
          contactHandle: string;
          sourceChannel: string;
          intentSummary: string;
          score: number;
          tier: string;
          dealValue: number;
          aiQualificationNote: string;
          nextAction: string;
        };
        morningBriefMarkdown?: string;
        metricsIncrement?: {
          postsWritten?: number;
          videosPosted?: number;
          commentsReplied?: number;
          callsBooked?: number;
        };
      }>('/api/agents/autopilot', {
        focusTheme,
        workspace,
        knowledgeFiles: knowledgeFiles.map((k) => ({
          slug: k.slug,
          title: k.title,
          content: k.content,
        })),
        currentCounts: {
          postsWritten: latestBrief?.postsWritten ?? 14,
          videosPosted: latestBrief?.videosPosted ?? 7,
          commentsReplied: latestBrief?.commentsReplied ?? 312,
          callsBooked: latestBrief?.callsBooked ?? 9,
          waitingOnYou: waitingCount,
        },
      });

      const sprintDeliverables = Array.isArray(data.deliverables) ? data.deliverables : [];
      for (const item of sprintDeliverables) {
        const channel = normalizeChannel(item.channel);
        const status: DeliverableStatus =
          item.status === 'pending_approval' || item.status === 'draft'
            ? item.status
            : 'scheduled';
        await createDeliverable(user.uid, workspaceId, {
          podId: normalizePodId(item.podId),
          agentName: item.agentName || 'Gavi Orchestrator',
          channel,
          format: item.format || 'Campaign Asset',
          title: item.title || 'Sprint Deliverable',
          body: item.body || '',
          cta: item.cta || '',
          mediaType: normalizeMediaType(item.mediaType, channel),
          mediaDurationSec: item.mediaDurationSec,
          status,
          scheduledFor: new Date().toISOString().slice(0, 10) + ' 11:00 PT',
        });
      }

      if (data.interruption?.title) {
        await createInterruption(user.uid, workspaceId, {
          triggerType: normalizeTrigger(data.interruption.triggerType),
          title: data.interruption.title,
          context: data.interruption.context || focusTheme,
          sourceChannel: data.interruption.sourceChannel || 'LinkedIn',
          severity:
            data.interruption.severity === 'high' || data.interruption.severity === 'low'
              ? data.interruption.severity
              : 'medium',
          aiDraftResolution: data.interruption.aiDraftResolution || '',
        });
      }

      if (data.lead?.name) {
        const tier: LeadTier =
          data.lead.tier === 'hot' || data.lead.tier === 'nurture' ? data.lead.tier : 'warm';
        await createLead(user.uid, workspaceId, {
          name: data.lead.name,
          company: data.lead.company || 'Inbound Prospect',
          contactHandle: data.lead.contactHandle || 'inbound@prospect',
          sourceChannel: data.lead.sourceChannel || 'LinkedIn',
          intentSummary: data.lead.intentSummary || focusTheme,
          score: Number(data.lead.score) || 75,
          tier,
          stage: 'scored',
          dealValue: Number(data.lead.dealValue) || 4500,
          aiQualificationNote: data.lead.aiQualificationNote || '',
          nextAction: data.lead.nextAction || 'Schedule discovery call',
        });
      }

      const today = new Date().toISOString().slice(0, 10);
      const inc = data.metricsIncrement || {};
      await upsertMorningBrief(user.uid, workspaceId, {
        dateKey: today,
        postsWritten: (latestBrief?.postsWritten ?? 14) + (Number(inc.postsWritten) || 2),
        videosPosted: (latestBrief?.videosPosted ?? 7) + (Number(inc.videosPosted) || 1),
        commentsReplied: (latestBrief?.commentsReplied ?? 312) + (Number(inc.commentsReplied) || 18),
        callsBooked: (latestBrief?.callsBooked ?? 9) + (Number(inc.callsBooked) || 1),
        waitingOnYou: waitingCount + (data.interruption?.title ? 1 : 0),
        markdownContent:
          data.morningBriefMarkdown || `# Morning Brief (${today})\n\n${data.sprintSummary}`,
      });

      await createAgentRun(user.uid, workspaceId, {
        podId: 'analytics',
        podName: '7-Pod Autopilot Sprint',
        agentName: 'Central Orchestrator',
        objective: focusTheme,
        status: 'completed',
        summary: data.sprintSummary || 'Completed full autonomous marketing sprint.',
        deliverablesCount: sprintDeliverables.length,
      });

      setStatusBanner(
        `Autopilot sprint complete: ${sprintDeliverables.length} assets queued, 1 lead captured, and morning-brief.md updated.`
      );
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Autopilot sprint error.');
    } finally {
      setAutopilotLoading(false);
    }
  };

  const handleRunMarketScan = async () => {
    if (!user || !workspaceId) return;
    setScanningMarket(true);
    setApiError(null);
    setStatusBanner(null);
    try {
      const data = await authorizedPost<{
        competitors?: Array<{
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
        }>;
        signals?: Array<{
          source: string;
          category: SignalCategory;
          title: string;
          summary: string;
          impactScore: number;
          severity: 'high' | 'medium' | 'low';
        }>;
        hitlAlert?: {
          shouldGate: boolean;
          title?: string;
          context?: string;
          aiDraftResolution?: string;
        };
      }>('/api/intelligence/scan', {
        workspace,
        knowledgeFiles: knowledgeFiles.map((k) => ({
          slug: k.slug,
          title: k.title,
          content: k.content,
        })),
        existingCompetitors: competitors.map((c) => ({ name: c.name })),
      });

      const newComps = Array.isArray(data.competitors) ? data.competitors : [];
      for (const comp of newComps) {
        await createCompetitor(user.uid, workspaceId, comp);
      }

      const newSigs = Array.isArray(data.signals) ? data.signals : [];
      for (const sig of newSigs) {
        await createMarketSignal(user.uid, workspaceId, { ...sig, actioned: false });
      }

      if (data.hitlAlert?.shouldGate && data.hitlAlert.title) {
        await createInterruption(user.uid, workspaceId, {
          triggerType: 'competitor_alert',
          title: data.hitlAlert.title,
          context: data.hitlAlert.context || 'Market surveillance detected a high-impact shift.',
          sourceChannel: 'Search',
          severity: 'high',
          aiDraftResolution: data.hitlAlert.aiDraftResolution || '',
        });
      }

      setStatusBanner(
        `Market scan complete: logged ${newComps.length} competitor profiles and ${newSigs.length} real-time telemetry signals.`
      );
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Market scan failed.');
    } finally {
      setScanningMarket(false);
    }
  };

  const handleDiscoverLocalMedia = async (campaignAngle: string) => {
    if (!user || !workspaceId) return;
    setDiscoveringMedia(true);
    setApiError(null);
    setStatusBanner(null);
    try {
      const data = await authorizedPost<{
        outlets?: Array<{
          outletName: string;
          outletType: 'newspaper' | 'television';
          regionLabel: string;
          distanceMiles: number;
          deskBeat: string;
          contactRole: string;
          pitchTitle: string;
          pitchBody: string;
          broadcastScript?: string;
        }>;
      }>('/api/local-media/discover', {
        workspace,
        campaignAngle,
        knowledgeFiles: knowledgeFiles.map((k) => ({
          slug: k.slug,
          title: k.title,
          content: k.content,
        })),
      });

      const outlets = Array.isArray(data.outlets) ? data.outlets : [];
      for (const outlet of outlets) {
        await createMediaOutreach(user.uid, workspaceId, {
          ...outlet,
          status: 'pending_approval',
        });
      }

      if (outlets.length > 0 && (workspace?.hitlGateLocalMedia ?? true)) {
        await createInterruption(user.uid, workspaceId, {
          triggerType: 'local_media_pitch',
          title: `Approve ${outlets.length} Local Newspaper & TV Pitches (${workspace?.headquarters || 'Regional'})`,
          context: `Local Media Outreach Agent drafted pitches within ${
            workspace?.serviceRadiusMiles ?? 75
          } miles for: ${outlets.map((o) => o.outletName).join(', ')}.`,
          sourceChannel: 'LocalTV',
          severity: 'medium',
          aiDraftResolution: `Review regional pitches in Local Media Outreach and release approved angles to ${outlets[0].outletName}.`,
        });
      }

      setStatusBanner(
        `Discovered ${outlets.length} regional newspaper & television targets queued behind HITL approval.`
      );
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Local media discovery failed.');
    } finally {
      setDiscoveringMedia(false);
    }
  };

  const handleProvisionWorkspace = async (payload: OnboardingSubmission) => {
    if (!user) return;
    setApiError(null);

    if (payload.mode === 'create_new') {
      const newWsId = await createOnboardedWorkspace(user.uid, payload);
      await setDefaultUserWorkspace(user.uid, newWsId);
      setWorkspaceId(newWsId);
      navigateTab('command');
      setStatusBanner(
        `Provisioned isolated client workspace "${payload.companyName}" (${payload.businessModel}).`
      );
    } else if (workspaceId) {
      await updateWorkspaceDiscovery(workspaceId, payload);
      await updateWorkspaceBudgetRules(workspaceId, payload);
      await saveKnowledgeFile(
        user.uid,
        workspaceId,
        'voice',
        'Brand Voice & Editorial Tone',
        `${payload.companyName} (${payload.parentCompany}): ${payload.brandVoiceSummary}`
      );
      await saveKnowledgeFile(
        user.uid,
        workspaceId,
        'offer',
        'Core Offer & Pricing Architecture',
        `Business Model: ${payload.businessModel}\nProducts/Catalog: ${payload.productsCatalog}\nTarget ROAS: ${payload.targetRoas}x`
      );
      await saveKnowledgeFile(
        user.uid,
        workspaceId,
        'audience',
        'Ideal Customer Profile (ICP)',
        `ICP: ${payload.icpSummary}\nHQ: ${payload.headquarters} (${payload.serviceRadiusMiles}mi radius)`
      );
      navigateTab('command');
      setStatusBanner(`Updated discovery & budget rules for "${payload.companyName}".`);
    }
  };

  const handleRedraftInterruption = async (
    interruption: InterruptionDoc,
    guidance: string
  ): Promise<string> => {
    if (!workspaceId) return '';
    setApiError(null);
    const data = await authorizedPost<{ draftResolution?: string }>(
      '/api/agents/resolve-interruption',
      {
        interruption,
        operatorGuidance: guidance,
        workspace,
        knowledgeFiles: knowledgeFiles.map((k) => ({
          slug: k.slug,
          title: k.title,
          content: k.content,
        })),
      }
    );
    const draft = data.draftResolution || '';
    await updateInterruptionDraft(workspaceId, interruption.id, draft);
    return draft;
  };

  const handleScoreLead = async (lead: LeadDoc) => {
    if (!workspaceId) return;
    setApiError(null);
    const data = await authorizedPost<{
      score: number;
      tier: string;
      aiQualificationNote: string;
      nextAction: string;
      recommendedStage: string;
    }>('/api/leads/score', {
      lead,
      workspace,
      knowledgeFiles: knowledgeFiles.map((k) => ({
        slug: k.slug,
        title: k.title,
        content: k.content,
      })),
    });

    const tier: LeadTier =
      data.tier === 'hot' || data.tier === 'nurture' ? data.tier : 'warm';
    const stage: LeadStage =
      data.recommendedStage === 'call_booked' || data.recommendedStage === 'payment_sent'
        ? data.recommendedStage
        : 'scored';
    await updateLeadScore(workspaceId, lead.id, {
      score: Number(data.score) || lead.score,
      tier,
      aiQualificationNote: data.aiQualificationNote || '',
      nextAction: data.nextAction || '',
      stage,
    });
    setStatusBanner(`Lead Scorer evaluated ${lead.name} (${data.score}/100 · ${tier}).`);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-600">
          Connecting to Gavi AI Marketing v2.0...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LandingGate onSignIn={handleSignIn} signingIn={signingIn} authError={authError} />
    );
  }

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'command', label: 'Intelligence Dashboard', icon: LayoutDashboard },
    { id: 'onboarding', label: 'AI Onboarding Agent', icon: Sparkles },
    { id: 'approvals', label: 'HITL Approval Desk', icon: ShieldAlert, count: waitingCount },
    { id: 'deliverables', label: 'Deliverables & Previews', icon: FileText, count: deliverables.length },
    { id: 'local-media', label: 'Local Media Outreach', icon: Newspaper, count: mediaOutreach.length },
    { id: 'pods', label: 'Agent Pods', icon: Cpu },
    { id: 'leads', label: 'Leads & Booking', icon: Users, count: leads.length },
    { id: 'governance', label: 'Budget & Key Vault', icon: Lock, count: vaultKeys.filter((k) => k.status === 'active').length },
    { id: 'knowledge', label: 'Knowledge Base', icon: BookOpen },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="px-5 py-4 border-b border-slate-200 space-y-2.5">
          <div>
            <div className="text-base font-semibold tracking-tight text-slate-900">
              Gavi AI Marketing <span className="text-xs font-mono text-blue-700">v2.0</span>
            </div>
            <div className="text-xs text-slate-500 mt-0.5 truncate">
              {workspace?.parentCompany ?? 'Rollero Assets'}
            </div>
          </div>

          {/* Multi-Tenant Isolated Client Switcher */}
          {workspaces.length > 0 && (
            <div className="space-y-1">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-slate-400">
                Isolated Client Tenant
              </label>
              <select
                value={workspaceId ?? ''}
                onChange={(e) => handleSwitchWorkspace(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {workspaces.map((ws) => (
                  <option key={ws.id} value={ws.id}>
                    {ws.companyName}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      active ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="text-xs text-slate-500 space-y-0.5">
            <div className="font-medium text-slate-700 truncate">
              {workspace?.companyName ?? 'Gavi AI Marketing LLC'}
            </div>
            <div className="truncate">{user.email}</div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-full bg-white h-full border-r border-slate-200 flex flex-col z-50">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <span className="text-base font-semibold text-slate-900">Gavi AI Marketing</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      navigateTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium ${
                      active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.count === 'number' && (
                      <span className="text-xs font-mono tabular-nums">{item.count}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb Left — Primary Action Right */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-sm font-medium text-slate-500 truncate">
              {workspace?.companyName ?? 'Gavi AI Marketing'} <span aria-hidden="true">/</span>{' '}
              <span className="text-slate-900 font-semibold">{TAB_LABELS[activeTab]}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigateTab('onboarding')}
              className="hidden sm:inline-flex px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-700" />
              <span>Onboard Client</span>
            </button>
            <button
              type="button"
              disabled={autopilotLoading || !workspaceId}
              onClick={() =>
                handleRunAutopilot(
                  `Full-funnel campaign sprint for ${
                    workspace?.companyName || 'Gavi AI Marketing LLC'
                  } protecting ${workspace?.targetRoas ?? 4.35}x ROAS.`
                )
              }
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{autopilotLoading ? 'Running Sprint...' : 'Run Autopilot'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-[1320px] w-full mx-auto space-y-6">
          {apiError && (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-4">
              <span>{apiError}</span>
              <button
                type="button"
                onClick={() => setApiError(null)}
                className="text-xs font-medium underline shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {statusBanner && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-4">
              <span>{statusBanner}</span>
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                className="text-xs font-medium underline shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {!workspaceId ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
              {authError ? (
                <>
                  <div className="text-sm font-semibold text-red-700">
                    Workspace setup encountered an error
                  </div>
                  <p className="text-xs text-slate-600 max-w-lg mx-auto break-words">
                    {authError}
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => user && initWorkspaceForUser(user)}
                      className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
                    >
                      Retry Workspace Setup
                    </button>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      Sign Out
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-sm text-slate-500">
                  Initializing Gavi AI Marketing v2.0 workspace and syncing Firestore...
                </div>
              )}
            </div>
          ) : (
            <>
              {activeTab === 'command' && (
                <CommandCenterView
                  workspace={workspace}
                  deliverables={deliverables}
                  interruptions={interruptions}
                  leads={leads}
                  runs={runs}
                  competitors={competitors}
                  signals={signals}
                  campaigns={campaigns}
                  latestBrief={latestBrief}
                  onRunAutopilot={handleRunAutopilot}
                  autopilotLoading={autopilotLoading}
                  onRunMarketScan={handleRunMarketScan}
                  scanningMarket={scanningMarket}
                  onMarkSignalActioned={async (signalId) => {
                    await markSignalActioned(workspaceId, signalId);
                    setStatusBanner('Signal marked as acknowledged.');
                  }}
                  onCreateCampaign={async (input) => {
                    await createCampaign(user.uid, workspaceId, {
                      ...input,
                      status:
                        workspace?.hitlGatePaidAds ?? true ? 'paused_hitl' : 'active',
                      targetRoas: workspace?.targetRoas ?? 4.35,
                      hitlGateStatus:
                        workspace?.hitlGatePaidAds ?? true ? 'pending_gate' : 'approved',
                    });
                    setStatusBanner(`Added campaign "${input.name}" to ROAS tracker.`);
                  }}
                  onToggleCampaignGate={async (camp) => {
                    const nextActive = camp.status !== 'active';
                    await updateCampaignStatus(
                      workspaceId,
                      camp.id,
                      nextActive ? 'active' : 'paused_hitl',
                      nextActive ? 'approved' : 'pending_gate'
                    );
                    setStatusBanner(
                      `Campaign "${camp.name}" ${nextActive ? 'approved & resumed' : 'paused at HITL gate'}.`
                    );
                  }}
                  onSelectPod={(podId) => {
                    setSelectedPodId(podId);
                    navigateTab('pods');
                  }}
                  onNavigate={(tab) => navigateTab(tab)}
                  onToggleAutopilot={async () => {
                    if (!workspace) return;
                    await toggleWorkspaceAutopilot(
                      workspaceId,
                      !workspace.autopilotEnabled,
                      workspace.dailyBriefTime
                    );
                  }}
                />
              )}

              {activeTab === 'onboarding' && (
                <OnboardingAgentView
                  currentWorkspace={workspace}
                  onProvisionWorkspace={handleProvisionWorkspace}
                />
              )}

              {activeTab === 'pods' && (
                <AgentPodsView
                  selectedPodId={selectedPodId}
                  onSelectPod={setSelectedPodId}
                  runs={runs}
                  deliverables={deliverables}
                  onRunAgent={handleRunAgent}
                  runningAgent={runningAgent}
                />
              )}

              {activeTab === 'approvals' && (
                <ApprovalDeskView
                  interruptions={interruptions}
                  onRedraftResolution={handleRedraftInterruption}
                  onResolve={async (id, status, note) => {
                    await resolveInterruption(workspaceId, id, status, note);
                    setStatusBanner(`HITL gate marked as ${status}.`);
                  }}
                />
              )}

              {activeTab === 'deliverables' && (
                <DeliverablesView
                  workspace={workspace}
                  operatorEmail={user.email || user.uid}
                  deliverables={deliverables}
                  onUpdateStatus={async (id, status, scheduledFor, hitlApprovedBy) => {
                    await updateDeliverableStatus(
                      workspaceId,
                      id,
                      status,
                      scheduledFor,
                      hitlApprovedBy
                    );
                    setStatusBanner(`Deliverable updated to ${status.replace('_', ' ')}.`);
                  }}
                />
              )}

              {activeTab === 'local-media' && (
                <LocalMediaOutreachView
                  workspace={workspace}
                  outreachItems={mediaOutreach}
                  onDiscoverLocalMedia={handleDiscoverLocalMedia}
                  discovering={discoveringMedia}
                  onUpdateStatus={async (outreachId, status, note) => {
                    await updateMediaOutreachStatus(workspaceId, outreachId, status, note);
                    setStatusBanner(`Local media pitch marked as ${status}.`);
                  }}
                />
              )}

              {activeTab === 'leads' && (
                <LeadsPipelineView
                  leads={leads}
                  onCreateLead={async (input) => {
                    await createLead(user.uid, workspaceId, {
                      ...input,
                      score: 65,
                      tier: 'warm',
                      stage: 'captured',
                      nextAction: 'Run AI Lead Scorer',
                    });
                    setStatusBanner(`Captured inbound lead ${input.name}.`);
                  }}
                  onScoreLead={handleScoreLead}
                  onAdvanceStage={async (lead, nextStage) => {
                    await updateLeadStage(
                      workspaceId,
                      lead.id,
                      nextStage,
                      lead.dealValue,
                      nextStage === 'call_booked'
                        ? 'Send pre-call prep brief'
                        : nextStage === 'payment_sent'
                        ? 'Confirm retainer checkout'
                        : 'Onboard to Client Growth Pod'
                    );
                    setStatusBanner(`${lead.name} moved to ${nextStage.replace('_', ' ')}.`);
                  }}
                />
              )}

              {activeTab === 'governance' && (
                <BudgetAndVaultView
                  workspace={workspace}
                  vaultKeys={vaultKeys}
                  onSaveBudgetRules={async (rules) => {
                    await updateWorkspaceBudgetRules(workspaceId, rules);
                    setStatusBanner('Client-isolated budget & HITL gate rules saved.');
                  }}
                  onCreateVaultKey={async (encrypted) => {
                    await createVaultKeyRecord(user.uid, workspaceId, encrypted);
                    setStatusBanner(`Encrypted & vaulted ${encrypted.provider} credential.`);
                  }}
                  onRevokeVaultKey={async (keyId) => {
                    await revokeVaultKeyRecord(workspaceId, keyId);
                    setStatusBanner('Vaulted credential revoked.');
                  }}
                />
              )}

              {activeTab === 'knowledge' && (
                <KnowledgeBaseView
                  files={knowledgeFiles}
                  onSaveFile={async (slug: KnowledgeSlug, title: string, content: string) => {
                    await saveKnowledgeFile(user.uid, workspaceId, slug, title, content);
                    setStatusBanner(`Saved /${slug} to System of Record.`);
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <GaviWorkspace />
    </ErrorBoundary>
  );
}
