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
  LogOut,
  Menu,
  Play,
  ShieldAlert,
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
import {
  createAgentRun,
  createDeliverable,
  createInterruption,
  createLead,
  ensureUserAndWorkspace,
  resolveInterruption,
  saveKnowledgeFile,
  toggleWorkspaceAutopilot,
  updateDeliverableStatus,
  updateInterruptionDraft,
  updateLeadScore,
  updateLeadStage,
  upsertMorningBrief,
} from './lib/workspaceStore';
import {
  CHANNEL_LIST,
  type AgentRunDoc,
  type ChannelName,
  type DeliverableDoc,
  type DeliverableStatus,
  type InterruptionDoc,
  type InterruptionTrigger,
  type KnowledgeFileDoc,
  type KnowledgeSlug,
  type LeadDoc,
  type LeadStage,
  type LeadTier,
  type MorningBriefDoc,
  type PodId,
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

type NavTab = 'command' | 'pods' | 'approvals' | 'deliverables' | 'leads' | 'knowledge';

const TAB_LABELS: Record<NavTab, string> = {
  command: 'Command Center',
  pods: 'Agent Pods',
  approvals: 'Approval Desk',
  deliverables: 'Deliverables Queue',
  leads: 'Leads & Booking',
  knowledge: 'Knowledge Base',
};

function sortByTimestampDesc<T extends { createdAt?: unknown }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const getMs = (val: unknown) => {
      if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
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

  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceDoc | null>(null);
  const [knowledgeFiles, setKnowledgeFiles] = useState<KnowledgeFileDoc[]>([]);
  const [runs, setRuns] = useState<AgentRunDoc[]>([]);
  const [deliverables, setDeliverables] = useState<DeliverableDoc[]>([]);
  const [interruptions, setInterruptions] = useState<InterruptionDoc[]>([]);
  const [leads, setLeads] = useState<LeadDoc[]>([]);
  const [morningBriefs, setMorningBriefs] = useState<MorningBriefDoc[]>([]);

  const [activeTab, setActiveTab] = useState<NavTab>('command');
  const [selectedPodId, setSelectedPodId] = useState<PodId>('research');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [autopilotLoading, setAutopilotLoading] = useState(false);
  const [runningAgent, setRunningAgent] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          const wsId = await ensureUserAndWorkspace(nextUser);
          setWorkspaceId(wsId);
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Workspace initialization failed.');
        }
      } else {
        setWorkspaceId(null);
        setWorkspace(null);
        setKnowledgeFiles([]);
        setRuns([]);
        setDeliverables([]);
        setInterruptions([]);
        setLeads([]);
        setMorningBriefs([]);
      }
    });
    return () => unsub();
  }, []);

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
      query(
        collection(db, 'workspaces', workspaceId, 'agentRuns'),
        where('ownerId', '==', uid)
      ),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AgentRunDoc, 'id'>),
        }));
        setRuns(sortByTimestampDesc(list));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/agentRuns`)
    );

    const unsubDeliverables = onSnapshot(
      query(
        collection(db, 'workspaces', workspaceId, 'deliverables'),
        where('ownerId', '==', uid)
      ),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DeliverableDoc, 'id'>),
        }));
        setDeliverables(sortByTimestampDesc(list));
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
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<InterruptionDoc, 'id'>),
        }));
        setInterruptions(sortByTimestampDesc(list));
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `workspaces/${workspaceId}/interruptions`)
    );

    const unsubLeads = onSnapshot(
      query(
        collection(db, 'workspaces', workspaceId, 'leads'),
        where('ownerId', '==', uid)
      ),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<LeadDoc, 'id'>),
        }));
        setLeads(sortByTimestampDesc(list));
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

    return () => {
      unsubWs();
      unsubKb();
      unsubRuns();
      unsubDeliverables();
      unsubInterruptions();
      unsubLeads();
      unsubBriefs();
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
      const response = await fetch('/api/agents/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...params,
          knowledgeFiles: knowledgeFiles.map((k) => ({
            slug: k.slug,
            title: k.title,
            content: k.content,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Agent execution failed.');
      }

      const generatedDeliverables = Array.isArray(data.deliverables) ? data.deliverables : [];
      for (const item of generatedDeliverables) {
        await createDeliverable(user.uid, workspaceId, {
          podId: params.podId,
          agentName: params.agentName,
          channel: normalizeChannel(item.channel),
          format: item.format || 'Campaign Asset',
          title: item.title || 'Untitled Asset',
          body: item.body || '',
          cta: item.cta || '',
          status: item.requiresApproval ? 'pending_approval' : 'scheduled',
          scheduledFor: item.scheduledFor || new Date().toISOString().slice(0, 10) + ' 10:00 PT',
        });
      }

      const hasInterruption = Boolean(data.interruption?.shouldInterrupt);
      if (hasInterruption) {
        await createInterruption(user.uid, workspaceId, {
          triggerType: normalizeTrigger(data.interruption.triggerType),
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
          hasInterruption ? ' and flagged 1 item in Approval Desk.' : '.'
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
      const response = await fetch('/api/agents/autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          focusTheme,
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
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Autopilot sprint failed.');
      }

      const sprintDeliverables = Array.isArray(data.deliverables) ? data.deliverables : [];
      for (const item of sprintDeliverables) {
        const status: DeliverableStatus =
          item.status === 'pending_approval' || item.status === 'draft'
            ? item.status
            : 'scheduled';
        await createDeliverable(user.uid, workspaceId, {
          podId: normalizePodId(item.podId),
          agentName: item.agentName || 'Gavi Orchestrator',
          channel: normalizeChannel(item.channel),
          format: item.format || 'Campaign Asset',
          title: item.title || 'Sprint Deliverable',
          body: item.body || '',
          cta: item.cta || '',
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

  const handleRedraftInterruption = async (
    interruption: InterruptionDoc,
    guidance: string
  ): Promise<string> => {
    if (!workspaceId) return '';
    setApiError(null);
    const response = await fetch('/api/agents/resolve-interruption', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        interruption,
        operatorGuidance: guidance,
        knowledgeFiles: knowledgeFiles.map((k) => ({
          slug: k.slug,
          title: k.title,
          content: k.content,
        })),
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      const msg = data.error || 'Failed to draft resolution.';
      setApiError(msg);
      throw new Error(msg);
    }
    const draft = data.draftResolution || '';
    await updateInterruptionDraft(workspaceId, interruption.id, draft);
    return draft;
  };

  const handleScoreLead = async (lead: LeadDoc) => {
    if (!workspaceId) return;
    setApiError(null);
    const response = await fetch('/api/leads/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lead,
        knowledgeFiles: knowledgeFiles.map((k) => ({
          slug: k.slug,
          title: k.title,
          content: k.content,
        })),
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      setApiError(data.error || 'Failed to score lead.');
      return;
    }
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
          Connecting to Gavi AI Marketing...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LandingGate
        onSignIn={handleSignIn}
        signingIn={signingIn}
        authError={authError}
      />
    );
  }

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'command', label: 'Command Center', icon: LayoutDashboard },
    { id: 'pods', label: 'Agent Pods', icon: Cpu },
    { id: 'approvals', label: 'Approval Desk', icon: ShieldAlert, count: waitingCount },
    { id: 'deliverables', label: 'Deliverables', icon: FileText, count: deliverables.length },
    { id: 'leads', label: 'Leads & Booking', icon: Users, count: leads.length },
    { id: 'knowledge', label: 'Knowledge Base', icon: BookOpen },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="px-5 py-5 border-b border-slate-200">
          <div className="text-base font-semibold tracking-tight text-slate-900">
            Gavi AI Marketing
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {workspace?.companyName ?? 'Gavi AI Marketing LLC'}
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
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
            <div className="font-medium text-slate-700">
              {workspace?.parentCompany ?? 'Rollero Assets'} Subsidiary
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
              <span className="text-base font-semibold text-slate-900">
                Gavi AI Marketing
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium ${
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
              Gavi AI Marketing <span aria-hidden="true">/</span>{' '}
              <span className="text-slate-900 font-semibold">{TAB_LABELS[activeTab]}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={autopilotLoading || !workspaceId}
              onClick={() =>
                handleRunAutopilot(
                  'Autonomous full-funnel campaign sprint for Gavi AI Marketing LLC (Rollero Assets).'
                )
              }
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{autopilotLoading ? 'Running Sprint...' : 'Run Autopilot'}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-[1280px] w-full mx-auto space-y-6">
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
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              Initializing Gavi AI Marketing workspace and syncing Firestore rules...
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
                  latestBrief={latestBrief}
                  onRunAutopilot={handleRunAutopilot}
                  autopilotLoading={autopilotLoading}
                  onSelectPod={(podId) => {
                    setSelectedPodId(podId);
                    setActiveTab('pods');
                  }}
                  onNavigate={(tab) => setActiveTab(tab)}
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
                    setStatusBanner(`Interruption marked as ${status}.`);
                  }}
                />
              )}

              {activeTab === 'deliverables' && (
                <DeliverablesView
                  deliverables={deliverables}
                  onUpdateStatus={async (id, status, scheduledFor) => {
                    await updateDeliverableStatus(workspaceId, id, status, scheduledFor);
                    setStatusBanner(`Deliverable updated to ${status.replace('_', ' ')}.`);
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
                        : 'Onboard to Rollero Growth Pod'
                    );
                    setStatusBanner(`${lead.name} moved to ${nextStage.replace('_', ' ')}.`);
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
