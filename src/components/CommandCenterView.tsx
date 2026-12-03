import React, { useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Check,
  Pause,
  Play,
  Plus,
  Radio,
  ShieldAlert,
  Terminal,
} from 'lucide-react';
import {
  AGENT_PODS,
  BUSINESS_MODEL_META,
  type AgentRunDoc,
  type CampaignBenchmarkDoc,
  type CompetitorProfileDoc,
  type DeliverableDoc,
  type InterruptionDoc,
  type LeadDoc,
  type MarketSignalDoc,
  type MorningBriefDoc,
  type PodId,
  type WorkspaceDoc,
} from '../types/marketing';
import { CompetitorMatrix } from './CompetitorMatrix';

interface CommandCenterViewProps {
  workspace: WorkspaceDoc | null;
  deliverables: DeliverableDoc[];
  interruptions: InterruptionDoc[];
  leads: LeadDoc[];
  runs: AgentRunDoc[];
  competitors: CompetitorProfileDoc[];
  signals: MarketSignalDoc[];
  campaigns: CampaignBenchmarkDoc[];
  latestBrief: MorningBriefDoc | null;
  onRunAutopilot: (focusTheme: string) => Promise<void>;
  autopilotLoading: boolean;
  onRunMarketScan: () => Promise<void>;
  scanningMarket: boolean;
  onMarkSignalActioned: (signalId: string) => Promise<void>;
  onCreateCampaign: (input: {
    name: string;
    channel: string;
    dailyCap: number;
    spend: number;
    attributedRevenue: number;
    conversions: number;
  }) => Promise<void>;
  onToggleCampaignGate: (campaign: CampaignBenchmarkDoc) => Promise<void>;
  onSelectPod: (podId: PodId) => void;
  onNavigate: (
    tab:
      | 'pods'
      | 'approvals'
      | 'deliverables'
      | 'leads'
      | 'knowledge'
      | 'onboarding'
      | 'local-media'
      | 'governance'
  ) => void;
  onToggleAutopilot: () => Promise<void>;
}

const CATEGORY_LABELS: Record<MarketSignalDoc['category'], string> = {
  competitor_move: 'Competitor Move',
  roas_anomaly: 'ROAS Telemetry',
  regional_news: 'Regional Press',
  keyword_shift: 'Search Shift',
  viral_hook: 'Viral Hook',
};

export const CommandCenterView: React.FC<CommandCenterViewProps> = ({
  workspace,
  deliverables,
  interruptions,
  leads,
  runs,
  competitors,
  signals,
  campaigns,
  latestBrief,
  onRunAutopilot,
  autopilotLoading,
  onRunMarketScan,
  scanningMarket,
  onMarkSignalActioned,
  onCreateCampaign,
  onToggleCampaignGate,
  onSelectPod,
  onNavigate,
  onToggleAutopilot,
}) => {
  const [focusTheme, setFocusTheme] = useState(
    `Drive qualified demand for ${workspace?.companyName || 'Gavi AI Marketing LLC'} while protecting ${workspace?.targetRoas ?? 4.35}x ROAS target.`
  );
  const [showAddCampaign, setShowAddCampaign] = useState(false);
  const [campName, setCampName] = useState('');
  const [campChannel, setCampChannel] = useState('GoogleAds');
  const [campDailyCap, setCampDailyCap] = useState('250');
  const [campSpend, setCampSpend] = useState('1200');
  const [campRevenue, setCampRevenue] = useState('5400');
  const [campConversions, setCampConversions] = useState('8');

  const waitingInterruptions = interruptions.filter((i) => i.status === 'waiting');
  const pipelineValue = leads
    .filter((l) => l.stage !== 'unsubscribed')
    .reduce((acc, l) => acc + (l.dealValue || 0), 0);

  const totalSpend = campaigns.reduce((acc, c) => acc + (c.spend || 0), 0);
  const totalRevenue = campaigns.reduce((acc, c) => acc + (c.attributedRevenue || 0), 0);
  const blendedRoas = totalSpend > 0 ? totalRevenue / totalSpend : workspace?.targetRoas ?? 4.35;
  const targetRoas = workspace?.targetRoas ?? 4.35;
  const roasDeltaPct = ((blendedRoas - targetRoas) / targetRoas) * 100;

  const modelMeta =
    BUSINESS_MODEL_META[workspace?.businessModel ?? 'B2B_SAAS'] ?? BUSINESS_MODEL_META.B2B_SAAS;

  const postsWritten = latestBrief?.postsWritten ?? deliverables.length;
  const videosPosted =
    latestBrief?.videosPosted ??
    deliverables.filter((d) => d.mediaType === 'video' || d.channel === 'TikTok').length;
  const commentsReplied = latestBrief?.commentsReplied ?? 312;
  const callsBooked =
    latestBrief?.callsBooked ??
    leads.filter(
      (l) => l.stage === 'call_booked' || l.stage === 'payment_sent' || l.stage === 'closed_won'
    ).length;

  const handleSprintSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onRunAutopilot(focusTheme);
  };

  const handleCampaignCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campName.trim()) return;
    await onCreateCampaign({
      name: campName.trim(),
      channel: campChannel,
      dailyCap: Number(campDailyCap) || 250,
      spend: Number(campSpend) || 0,
      attributedRevenue: Number(campRevenue) || 0,
      conversions: Number(campConversions) || 0,
    });
    setCampName('');
    setShowAddCampaign(false);
  };

  return (
    <div className="space-y-6">
      {/* Pending HITL Approval Alert Banner */}
      {waitingInterruptions.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <div className="text-sm font-semibold text-amber-950">
                Mandatory HITL Approval Gate Active ·{' '}
                <span className="font-mono tabular-nums">{waitingInterruptions.length}</span>{' '}
                {waitingInterruptions.length === 1 ? 'item' : 'items'} awaiting sign-off
              </div>
              <div className="text-xs text-amber-800 mt-0.5 line-clamp-1">
                Latest: {waitingInterruptions[0].title}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('approvals')}
            className="px-3.5 py-2 text-xs font-medium text-amber-950 bg-white border border-amber-300 rounded-lg hover:bg-amber-100/70 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Inspect HITL Queue
          </button>
        </div>
      )}

      {/* Client Workspace Profile Summary Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs">
          <div>
            <span className="text-slate-500">Client Tenant:</span>{' '}
            <span className="font-semibold text-slate-900">
              {workspace?.companyName ?? 'Gavi AI Marketing LLC'}
            </span>
          </div>
          <div>
            <span className="text-slate-500">Model:</span>{' '}
            <span className="font-medium text-slate-800">{modelMeta.label}</span>
          </div>
          <div>
            <span className="text-slate-500">HQ &amp; Radius:</span>{' '}
            <span className="font-mono tabular-nums text-slate-800">
              {workspace?.headquarters ?? 'Austin, TX'} ({workspace?.serviceRadiusMiles ?? 75} mi)
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => onNavigate('onboarding')}
            className="font-medium text-blue-700 hover:underline cursor-pointer"
          >
            AI Onboarding Agent
          </button>
          <span className="text-slate-300" aria-hidden="true">|</span>
          <button
            type="button"
            onClick={() => onNavigate('governance')}
            className="font-medium text-slate-700 hover:underline cursor-pointer"
          >
            Budget &amp; Key Vault
          </button>
        </div>
      </div>

      {/* 4-Column Executive Telemetry KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Blended Campaign ROAS</span>
            <span className="font-mono tabular-nums text-slate-400">
              Target {targetRoas.toFixed(2)}x
            </span>
          </div>
          <div className="flex items-baseline gap-2.5">
            <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {blendedRoas.toFixed(2)}x
            </div>
            <span
              className={`text-xs font-mono tabular-nums font-medium ${
                roasDeltaPct >= 0 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {roasDeltaPct >= 0 ? '+' : ''}
              {roasDeltaPct.toFixed(1)}% vs target
            </span>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600">
            ${totalRevenue.toLocaleString()} rev on ${totalSpend.toLocaleString()} spend
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">Pending HITL Gates</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {waitingInterruptions.length}
          </div>
          <div className="text-xs text-slate-600">
            <button
              type="button"
              onClick={() => onNavigate('approvals')}
              className="text-blue-700 hover:underline font-medium cursor-pointer"
            >
              Review Approval Desk
            </button>{' '}
            · {interruptions.filter((i) => i.status === 'resolved').length} approved
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">Attributed Lead Pipeline</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            ${pipelineValue.toLocaleString()}
          </div>
          <div className="text-xs text-slate-600">
            {leads.length} prospects · {leads.filter((l) => l.tier === 'hot').length} hot tier
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-slate-500">Isolated Spend Rules &amp; Loop</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            ${(workspace?.dailyAdSpendLimit ?? 500).toLocaleString()}/day
          </div>
          <div className="text-xs text-slate-600 flex items-center justify-between gap-2">
            <span className="font-mono tabular-nums">
              Cap ${(workspace?.monthlyBudgetCap ?? 15000).toLocaleString()}/mo
            </span>
            <button
              type="button"
              onClick={onToggleAutopilot}
              className="text-blue-700 hover:underline font-medium cursor-pointer"
            >
              {workspace?.autopilotEnabled ? 'Loop: Active (Pause)' : 'Loop: Paused (Resume)'}
            </button>
          </div>
        </div>
      </section>

      {/* Intelligence Split: Competitor Matrix (Quadrant/Radar/Heatmap) + Real-Time Signal Stream */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7">
          <CompetitorMatrix
            workspace={workspace}
            competitors={competitors}
            onRunMarketScan={onRunMarketScan}
            scanning={scanningMarket}
          />
        </div>

        {/* Real-Time Signal Stream */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-blue-700" />
              <h2 className="text-sm font-semibold text-slate-900">Real-Time Signal Stream</h2>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {signals.filter((s) => !s.actioned).length} unactioned
            </span>
          </div>

          {signals.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 space-y-3">
              <div>No surveillance signals captured yet.</div>
              <button
                type="button"
                disabled={scanningMarket}
                onClick={onRunMarketScan}
                className="px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
              >
                Scan Market Signals
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[395px] overflow-y-auto">
              {signals.map((sig) => (
                <div key={sig.id} className="p-4 space-y-2 hover:bg-slate-50/60">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-slate-500">
                      {CATEGORY_LABELS[sig.category] ?? sig.category} · {sig.source}
                    </span>
                    <span
                      className={`font-mono tabular-nums font-medium ${
                        sig.severity === 'high'
                          ? 'text-red-700'
                          : sig.severity === 'medium'
                          ? 'text-amber-700'
                          : 'text-slate-500'
                      }`}
                    >
                      Impact {sig.impactScore}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900">{sig.title}</div>
                  <p className="text-xs text-slate-600 leading-relaxed">{sig.summary}</p>
                  <div className="pt-1 flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      {sig.actioned ? 'Routed to Pods' : 'Live Signal'}
                    </span>
                    {!sig.actioned && (
                      <button
                        type="button"
                        onClick={() => onMarkSignalActioned(sig.id)}
                        className="text-blue-700 hover:underline font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>Acknowledge</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Active Campaign ROAS Benchmarks (4.35x Target) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-700" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Active Campaign ROAS Benchmarks ({targetRoas.toFixed(2)}x Target)
              </h2>
              <p className="text-xs text-slate-500">
                Client-isolated spend caps and HITL gate enforcement per channel campaign.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAddCampaign((v) => !v)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddCampaign ? 'Cancel' : 'Add Campaign'}</span>
          </button>
        </div>

        {showAddCampaign && (
          <form
            onSubmit={handleCampaignCreate}
            className="p-5 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
          >
            <div className="lg:col-span-2 space-y-1">
              <label className="block text-xs font-medium text-slate-700">Campaign Name</label>
              <input
                type="text"
                required
                value={campName}
                onChange={(e) => setCampName(e.target.value)}
                placeholder="Etsy Holiday Gift Guide Ads"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Channel</label>
              <select
                value={campChannel}
                onChange={(e) => setCampChannel(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              >
                <option value="GoogleAds">GoogleAds</option>
                <option value="MetaAds">MetaAds</option>
                <option value="LinkedIn">LinkedIn</option>
                <option value="TikTok">TikTok</option>
                <option value="Etsy">Etsy</option>
                <option value="Shopify">Shopify</option>
                <option value="LocalPrint">LocalPrint</option>
                <option value="LocalTV">LocalTV</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Daily Cap ($)</label>
              <input
                type="number"
                min={0}
                value={campDailyCap}
                onChange={(e) => setCampDailyCap(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-900"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Spend / Rev ($)</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  value={campSpend}
                  onChange={(e) => setCampSpend(e.target.value)}
                  className="w-1/2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-mono tabular-nums text-slate-900"
                  title="Spend"
                />
                <input
                  type="number"
                  min={0}
                  value={campRevenue}
                  onChange={(e) => setCampRevenue(e.target.value)}
                  className="w-1/2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-mono tabular-nums text-slate-900"
                  title="Attributed Revenue"
                />
              </div>
            </div>
            <button
              type="submit"
              className="py-1.5 px-4 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 cursor-pointer"
            >
              Save Campaign
            </button>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                <th className="py-2.5 px-5">Campaign &amp; Channel</th>
                <th className="py-2.5 px-4 text-right">Daily Cap</th>
                <th className="py-2.5 px-4 text-right">Spend</th>
                <th className="py-2.5 px-4 text-right">Attributed Rev</th>
                <th className="py-2.5 px-4 text-right">ROAS vs {targetRoas.toFixed(2)}x</th>
                <th className="py-2.5 px-4">HITL Gate</th>
                <th className="py-2.5 px-5 text-right">Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {campaigns.map((camp) => {
                const meetsTarget = camp.roas >= camp.targetRoas;
                return (
                  <tr key={camp.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5">
                      <div className="font-semibold text-slate-900">{camp.name}</div>
                      <div className="text-slate-500">
                        {camp.channel} · {camp.conversions} conversions
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      ${camp.dailyCap.toLocaleString()}/d
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      ${camp.spend.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      ${camp.attributedRevenue.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      <span
                        className={`font-semibold ${
                          meetsTarget ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {camp.roas.toFixed(2)}x
                      </span>
                      <span className="text-slate-400 ml-1">
                        ({meetsTarget ? 'On Target' : 'Below Floor'})
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {camp.hitlGateStatus === 'pending_gate' ? (
                        <span className="font-medium text-amber-700">Paused · HITL Gate</span>
                      ) : camp.status === 'active' ? (
                        <span className="font-medium text-emerald-700">Approved · Active</span>
                      ) : (
                        <span className="text-slate-500 capitalize">
                          {camp.status.replace('_', ' ')}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      {camp.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => onToggleCampaignGate(camp)}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer"
                        >
                          {camp.status === 'active' ? (
                            <>
                              <Pause className="w-3 h-3" />
                              <span>Gate / Pause</span>
                            </>
                          ) : (
                            <>
                              <Check className="w-3 h-3 text-emerald-700" />
                              <span>Approve &amp; Resume</span>
                            </>
                          )}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Main Split: Autopilot + Morning Brief Terminal & 7-Pod Grid */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-5 space-y-6">
          <form
            onSubmit={handleSprintSubmit}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Autopilot Sprint Orchestrator
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Synchronizes all 7 pods with mandatory HITL gates against your System of Record.
              </p>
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
              />
            </div>

            <button
              type="submit"
              disabled={autopilotLoading || !focusTheme.trim()}
              className="w-full py-2.5 px-4 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>
                {autopilotLoading ? 'Executing 7-Pod Sprint...' : 'Run Full Autonomous Sprint'}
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
              <div className="text-emerald-400">$ gavi telemetry --summary</div>
              <div className="grid grid-cols-2 gap-y-1.5 pt-1 text-slate-300">
                <span>blended roas</span>
                <span className="text-right tabular-nums text-emerald-400">
                  {blendedRoas.toFixed(2)}x
                </span>
                <span>posts written</span>
                <span className="text-right tabular-nums text-white">{postsWritten}</span>
                <span>videos posted</span>
                <span className="text-right tabular-nums text-white">{videosPosted}</span>
                <span>comments replied</span>
                <span className="text-right tabular-nums text-white">{commentsReplied}</span>
                <span>calls booked</span>
                <span className="text-right tabular-nums text-white">{callsBooked}</span>
                <span className="text-amber-400">waiting hitl gate</span>
                <span className="text-right tabular-nums text-amber-400">
                  {waitingInterruptions.length}
                </span>
              </div>
            </div>

            {latestBrief?.markdownContent && (
              <div className="pt-3 border-t border-slate-800 text-xs text-slate-300 whitespace-pre-wrap leading-relaxed max-h-52 overflow-y-auto">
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
                7 Autonomous Marketing Pods (35 Agents)
              </h2>
              <p className="text-xs text-slate-500">
                Select any pod to dispatch its specialized agents directly.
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
                      <h3 className="text-sm font-semibold text-slate-900 mt-0.5">{pod.name}</h3>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                      {podDeliverableCount} assets
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">{pod.subtitle}</p>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <span className="truncate">{pod.agents.map((a) => a.name).join(' · ')}</span>
                    <span className="font-mono tabular-nums shrink-0 ml-2">{podRunCount} runs</span>
                  </div>
                </button>
              );
            })}

            {/* Local Media Quick Card */}
            <button
              type="button"
              onClick={() => onNavigate('local-media')}
              className="text-left bg-white border border-slate-200 hover:border-blue-600 rounded-xl p-4 transition-colors space-y-3 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-blue-700">
                    08 · Regional PR &amp; Broadcast
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                    Local Media Outreach Agent
                  </h3>
                </div>
                <span className="text-xs font-mono tabular-nums text-blue-700 font-medium shrink-0">
                  {workspace?.serviceRadiusMiles ?? 75}mi radius
                </span>
              </div>
              <p className="text-xs text-slate-600">
                Discovers regional newspapers and TV stations around {workspace?.headquarters ?? 'HQ'} and drafts HITL-gated pitches.
              </p>
              <div className="pt-2 border-t border-slate-100 text-xs font-medium text-blue-700">
                Open Local Media Agent
              </div>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
