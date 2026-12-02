import React, { useState } from 'react';
import { Play } from 'lucide-react';
import {
  AGENT_PODS,
  type AgentRunDoc,
  type DeliverableDoc,
  type PodId,
} from '../types/marketing';

interface AgentPodsViewProps {
  selectedPodId: PodId;
  onSelectPod: (podId: PodId) => void;
  runs: AgentRunDoc[];
  deliverables: DeliverableDoc[];
  onRunAgent: (params: {
    podId: PodId;
    podName: string;
    agentName: string;
    objective: string;
  }) => Promise<void>;
  runningAgent: boolean;
}

const PRESET_OBJECTIVES: Record<PodId, string> = {
  research:
    'Identify 2 high-converting B2B marketing automation hooks from recent Rollero Assets wins and draft a LinkedIn authority post + executive email.',
  creative:
    'Write a 45-second TikTok system walkthrough script and a companion Instagram carousel brief explaining why 8 human-handoff triggers protect brand trust.',
  distribution:
    'Prepare a cross-channel release schedule for TikTok, LinkedIn, and YouTube plus community DM qualification scripts for inbound commenters.',
  email:
    'Create a 2-part founder newsletter and win-back sequence targeting B2B SaaS leaders who downloaded our attribution guide.',
  leads:
    'Design an inbound Lead Scorer rubric and discovery call booking sequence for multi-brand operators evaluating a $4,500/mo retainer.',
  search:
    'Draft a commercial SEO comparison guide targeting "autonomous AI marketing team for B2B" and refresh the main website hero CTA.',
  analytics:
    'Synthesize channel attribution priorities across LinkedIn, TikTok, and Search and update /reporting recommendations for Pod 01.',
};

export const AgentPodsView: React.FC<AgentPodsViewProps> = ({
  selectedPodId,
  onSelectPod,
  runs,
  deliverables,
  onRunAgent,
  runningAgent,
}) => {
  const activePod = AGENT_PODS.find((p) => p.id === selectedPodId) ?? AGENT_PODS[0];
  const [selectedAgentName, setSelectedAgentName] = useState(activePod.agents[0].name);
  const [objective, setObjective] = useState(PRESET_OBJECTIVES[activePod.id]);

  const handlePodChange = (podId: PodId) => {
    onSelectPod(podId);
    const nextPod = AGENT_PODS.find((p) => p.id === podId) ?? AGENT_PODS[0];
    setSelectedAgentName(nextPod.agents[0].name);
    setObjective(PRESET_OBJECTIVES[podId]);
  };

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!objective.trim()) return;
    await onRunAgent({
      podId: activePod.id,
      podName: activePod.name,
      agentName: selectedAgentName,
      objective: objective.trim(),
    });
  };

  const podDeliverables = deliverables.filter((d) => d.podId === activePod.id);
  const podRuns = runs.filter((r) => r.podId === activePod.id);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Pod Selector */}
      <div className="lg:col-span-4 space-y-2">
        <div className="px-1 pb-1">
          <h2 className="text-sm font-semibold text-slate-900">Autonomous Pods (35 Agents)</h2>
          <p className="text-xs text-slate-500">Select a pod to configure and dispatch.</p>
        </div>
        {AGENT_PODS.map((pod) => {
          const isActive = pod.id === activePod.id;
          return (
            <button
              key={pod.id}
              type="button"
              onClick={() => handlePodChange(pod.id)}
              className={`w-full text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-mono ${
                    isActive ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {pod.index} · {pod.serverRole}
                </span>
                <span
                  className={`text-xs font-mono tabular-nums ${
                    isActive ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  5 agents
                </span>
              </div>
              <div className="text-sm font-semibold mt-1">{pod.name}</div>
              <div
                className={`text-xs mt-1 line-clamp-1 ${
                  isActive ? 'text-slate-300' : 'text-slate-600'
                }`}
              >
                {pod.subtitle}
              </div>
            </button>
          );
        })}
      </div>

      {/* Right Pod Command Studio */}
      <div className="lg:col-span-8 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-mono text-slate-500">
                Pod {activePod.index} · {activePod.serverRole}
              </div>
              <h2 className="text-xl font-semibold text-slate-900 mt-0.5">{activePod.name}</h2>
              <p className="text-sm text-slate-600 mt-1">{activePod.subtitle}</p>
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
              {podRuns.length} runs · {podDeliverables.length} deliverables
            </div>
          </div>

          {/* 5 Specialized Agents in this Pod */}
          <div className="space-y-2.5">
            <div className="text-xs font-medium text-slate-700">Select Specialized Agent</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activePod.agents.map((agent) => {
                const chosen = agent.name === selectedAgentName;
                return (
                  <button
                    key={agent.name}
                    type="button"
                    onClick={() => setSelectedAgentName(agent.name)}
                    className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                      chosen
                        ? 'border-blue-700 bg-blue-50/60'
                        : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">{agent.name}</span>
                      <span className="text-xs text-slate-500">{agent.defaultChannel}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {agent.responsibility}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dispatch Form */}
          <form onSubmit={handleDispatch} className="space-y-4 pt-2 border-t border-slate-200">
            <div className="space-y-1.5">
              <label htmlFor="agent-objective" className="block text-xs font-medium text-slate-700">
                Directive for {selectedAgentName}
              </label>
              <textarea
                id="agent-objective"
                rows={4}
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                placeholder="Specify target audience, angle, or campaign objective..."
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Grounded automatically in all 8 System of Record brand files.
              </span>
              <button
                type="submit"
                disabled={runningAgent || !objective.trim()}
                className="px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>
                  {runningAgent ? `Running ${selectedAgentName}...` : `Dispatch ${selectedAgentName}`}
                </span>
              </button>
            </div>
          </form>
        </div>

        {/* Recent Outputs from this Pod */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Latest Outputs from {activePod.name}
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {podDeliverables.length} total
            </span>
          </div>

          {podDeliverables.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No deliverables generated by this pod yet. Dispatch an agent above to create assets.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {podDeliverables.slice(0, 6).map((item) => (
                <div key={item.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      {item.agentName} · {item.channel} · {item.format}
                    </span>
                    <span className="font-medium text-slate-700 capitalize">
                      {item.status.replace('_', ' ')}
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900">{item.title}</h4>
                  <p className="text-xs text-slate-600 whitespace-pre-wrap leading-relaxed line-clamp-4">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
