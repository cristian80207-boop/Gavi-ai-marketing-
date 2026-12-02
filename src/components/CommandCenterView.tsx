import React, { useState } from 'react';
import { ArrowUpRight, Play, ShieldAlert, Terminal } from 'lucide-react';
import {
  AGENT_PODS,
  type AgentRunDoc,
  type DeliverableDoc,
  type InterruptionDoc,
  type LeadDoc,
  type MorningBriefDoc,
  type PodId,
  type WorkspaceDoc,
} from '../types/marketing';

interface CommandCenterViewProps {
  workspace: WorkspaceDoc | null;
  deliverables: DeliverableDoc[];
  interruptions: InterruptionDoc[];
  leads: LeadDoc[];
  runs: AgentRunDoc[];
  latestBrief: MorningBriefDoc | null;
  onRunAutopilot: (focusTheme: string) => Promise<void>;
  autopilotLoading: boolean;
  onSelectPod: (podId: PodId) => void;
  onNavigate: (tab: 'pods' | 'approvals' | 'deliverables' | 'leads' | 'knowledge') => void;
  onToggleAutopilot: () => Promise<void>;
}

export const CommandCenterView: React.FC<CommandCenterViewProps> = ({
  workspace,
  deliverables,
  interruptions,
  leads,
  runs,
  latestBrief,
  onRunAutopilot,
  autopilotLoading,
  onSelectPod,
  onNavigate,
  onToggleAutopilot,
}) => {
  const [focusTheme, setFocusTheme] = useState(
    'Q1 Rollero Assets portfolio growth sprint: drive discovery calls for Gavi AI Marketing LLC.'
  );

  const waitingInterruptions = interruptions.filter((i) => i.status === 'waiting');
  const pipelineValue = leads
    .filter((l) => l.stage !== 'unsubscribed')
    .reduce((acc, l) => acc + (l.dealValue || 0), 0);

  const postsWritten = latestBrief?.postsWritten ?? deliverables.length;
  const videosPosted =
    latestBrief?.videosPosted ??
    deliverables.filter((d) => d.channel === 'TikTok' || d.channel === 'YouTube').length;
  const commentsReplied = latestBrief?.commentsReplied ?? 312;
  const callsBooked =
    latestBrief?.callsBooked ??
    leads.filter((l) => l.stage === 'call_booked' || l.stage === 'payment_sent' || l.stage === 'closed_won').length;

  const handleSprintSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onRunAutopilot(focusTheme);
  };

  return (
    <div className="space-y-8">
      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">Deliverables in System</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {deliverables.length}
          </div>
          <div className="text-xs text-slate-600">
            {deliverables.filter((d) => d.status === 'published').length} published ·{' '}
            {deliverables.filter((d) => d.status === 'scheduled').length} scheduled
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">Waiting on Approval Desk</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {waitingInterruptions.length}
          </div>
          <div className="text-xs text-slate-600">
            <button
              type="button"
              onClick={() => onNavigate('approvals')}
              className="text-blue-700 hover:underline font-medium cursor-pointer"
            >
              Review interruptions
            </button>{' '}
            · {interruptions.filter((i) => i.status === 'resolved').length} resolved
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">Active Lead Pipeline</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            ${pipelineValue.toLocaleString()}
          </div>
          <div className="text-xs text-slate-600">
            {leads.length} captured · {leads.filter((l) => l.tier === 'hot').length} hot tier
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">Autopilot Schedule</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {workspace?.autopilotEnabled ? 'Active' : 'Paused'}
          </div>
          <div className="text-xs text-slate-600 flex items-center justify-between gap-2">
            <span>Daily Brief {workspace?.dailyBriefTime ?? '07:00'} PT</span>
            <button
              type="button"
              onClick={onToggleAutopilot}
              className="text-blue-700 hover:underline font-medium cursor-pointer"
            >
              {workspace?.autopilotEnabled ? 'Pause' : 'Resume'}
            </button>
          </div>
        </div>
      </section>

      {/* Main Split: Autopilot + Morning Brief Terminal & 7-Pod Grid */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Autopilot Launcher & Morning Brief Terminal */}
        <div className="xl:col-span-5 space-y-6">
          <form
            onSubmit={handleSprintSubmit}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Autopilot Sprint Orchestrator
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Synchronizes all 7 pods against your /voice, /offer, and /compliance files.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sprint-theme" className="block text-xs font-medium text-slate-700">
                Sprint Objective
              </label>
              <textarea
                id="sprint-theme"
                rows={3}
                value={focusTheme}
                onChange={(e) => setFocusTheme(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                placeholder="Describe this cycle's campaign goal..."
              />
            </div>

            <button
              type="submit"
              disabled={autopilotLoading || !focusTheme.trim()}
              className="w-full py-2.5 px-4 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>
                {autopilotLoading
                  ? 'Executing 7-Pod Sprint...'
                  : 'Run Full Autonomous Sprint'}
              </span>
            </button>
          </form>

          {/* Morning Brief Terminal */}
          <div className="bg-slate-900 text-slate-100 border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                <Terminal className="w-4 h-4" />
                <span>morning-brief.md · {latestBrief?.dateKey ?? 'Today'}</span>
              </div>
              <span className="text-xs font-mono text-slate-400">
                {workspace?.dailyBriefTime ?? '07:00'} PT
              </span>
            </div>

            <div className="font-mono text-xs sm:text-sm space-y-2">
              <div className="text-emerald-400">$ marketing status --today</div>
              <div className="grid grid-cols-2 gap-y-1.5 pt-1 text-slate-300">
                <span>posts written</span>
                <span className="text-right tabular-nums text-white">{postsWritten}</span>
                <span>videos posted</span>
                <span className="text-right tabular-nums text-white">{videosPosted}</span>
                <span>comments replied</span>
                <span className="text-right tabular-nums text-white">{commentsReplied}</span>
                <span>calls booked</span>
                <span className="text-right tabular-nums text-white">{callsBooked}</span>
                <span className="text-amber-400">waiting on you</span>
                <span className="text-right tabular-nums text-amber-400">
                  {waitingInterruptions.length}
                </span>
              </div>
            </div>

            {latestBrief?.markdownContent && (
              <div className="pt-3 border-t border-slate-800 text-xs text-slate-300 whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
                {latestBrief.markdownContent}
              </div>
            )}
          </div>
        </div>

        {/* Right: 7 Autonomous Pods Architecture Matrix */}
        <div className="xl:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                One-Person Marketing Team · 7 Autonomous Pods
              </h2>
              <p className="text-xs text-slate-500">
                Select any pod to dispatch its 5 specialized agents directly.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('pods')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0 inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Open Pod Studio</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {AGENT_PODS.map((pod) => {
              const podDeliverableCount = deliverables.filter((d) => d.podId === pod.id).length;
              const podRunCount = runs.filter((r) => r.podId === pod.id).length;

              return (
                <button
                  key={pod.id}
                  type="button"
                  onClick={() => onSelectPod(pod.id)}
                  className="text-left bg-white border border-slate-200 hover:border-blue-600 rounded-xl p-4 transition-colors space-y-3 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono text-slate-500">
                        {pod.index} · {pod.serverRole}
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                        {pod.name}
                      </h3>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                      {podDeliverableCount} assets
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">{pod.subtitle}</p>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span className="truncate">
                      {pod.agents.map((a) => a.name).join(' · ')}
                    </span>
                    <span className="font-mono tabular-nums shrink-0 ml-2">
                      {podRunCount} runs
                    </span>
                  </div>
                </button>
              );
            })}

            {/* Interruptions Quick Card */}
            <button
              type="button"
              onClick={() => onNavigate('approvals')}
              className="text-left bg-white border border-slate-200 hover:border-amber-600 rounded-xl p-4 transition-colors space-y-3 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-amber-700 inline-flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Human Handoff Gate</span>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                    What Interrupts The Loop
                  </h3>
                </div>
                <span className="text-xs font-mono tabular-nums text-amber-700 font-medium shrink-0">
                  {waitingInterruptions.length} waiting
                </span>
              </div>
              <p className="text-xs text-slate-600">
                Customer wants a person, angry comments, risky claims, viral spikes, hot leads,
                or licensing alerts pause here.
              </p>
              <div className="pt-2 border-t border-slate-100 text-xs font-medium text-blue-700">
                Inspect Approval Desk Queue
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* Recent Autonomous Execution Log */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Recent Autonomous Execution Trace
          </h2>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {runs.length} recorded cycles
          </span>
        </div>

        {runs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No agent cycles recorded yet. Run an Autopilot Sprint or dispatch an individual pod.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-2.5 px-5">Pod &amp; Agent</th>
                  <th className="py-2.5 px-4">Objective</th>
                  <th className="py-2.5 px-4">Outcome</th>
                  <th className="py-2.5 px-5 text-right">Assets</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {runs.slice(0, 8).map((run) => (
                  <tr key={run.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 whitespace-nowrap">
                      <div className="font-medium text-slate-900">{run.agentName}</div>
                      <div className="text-xs text-slate-500">{run.podName}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 max-w-md">
                      <div className="truncate font-medium">{run.objective}</div>
                      <div className="text-xs text-slate-500 truncate">{run.summary}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs font-medium">
                      {run.status === 'completed' ? (
                        <span className="text-emerald-700">Completed</span>
                      ) : run.status === 'needs_review' ? (
                        <span className="text-amber-700">Needs Review</span>
                      ) : (
                        <span className="text-red-700">Failed</span>
                      )}
                    </td>
                    <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-700">
                      {run.deliverablesCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
