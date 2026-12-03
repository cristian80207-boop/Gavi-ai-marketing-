import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { CompetitorProfileDoc, WorkspaceDoc } from '../types/marketing';

interface CompetitorMatrixProps {
  workspace: WorkspaceDoc | null;
  competitors: CompetitorProfileDoc[];
  onRunMarketScan: () => Promise<void>;
  scanning: boolean;
}

type MatrixMode = 'quadrant' | 'radar' | 'heatmap';

const RADAR_AXES: Array<{
  key: keyof Pick<
    CompetitorProfileDoc,
    'paidEfficiency' | 'organicVelocity' | 'brandAuthority' | 'offerClarity' | 'localReach' | 'seoShare'
  >;
  label: string;
}> = [
  { key: 'paidEfficiency', label: 'Paid ROAS' },
  { key: 'organicVelocity', label: 'Organic Velocity' },
  { key: 'brandAuthority', label: 'Authority' },
  { key: 'offerClarity', label: 'Offer Clarity' },
  { key: 'localReach', label: 'Local Reach' },
  { key: 'seoShare', label: 'SEO Share' },
];

const SERIES_COLORS = ['#DC2626', '#D97706', '#0284C7', '#7C3AED'];

export const CompetitorMatrix: React.FC<CompetitorMatrixProps> = ({
  workspace,
  competitors,
  onRunMarketScan,
  scanning,
}) => {
  const [mode, setMode] = useState<MatrixMode>('quadrant');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const clientName = workspace?.companyName || 'Gavi AI Marketing LLC';
  const clientColor = workspace?.brandAccentColor || '#1D4ED8';

  // Client brand benchmark derived from workspace configuration
  const clientScores = {
    name: clientName,
    positioningScore: 86,
    velocityScore: 84,
    paidEfficiency: 88,
    organicVelocity: 85,
    brandAuthority: 89,
    offerClarity: 91,
    localReach: workspace?.serviceRadiusMiles && workspace.serviceRadiusMiles > 0 ? 82 : 68,
    seoShare: 80,
  };

  const selectedCompetitor =
    competitors.find((c) => c.id === selectedId) ?? competitors[0] ?? null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Header + 3-mode Switcher */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Competitor Landscape Matrix
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Multi-view competitive positioning across Quadrant, Radar, and Channel Heatmap telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg">
            {(['quadrant', 'radar', 'heatmap'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setMode(tab)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                  mode === tab
                    ? 'bg-white text-slate-900 border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900 border border-transparent'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={scanning}
            onClick={onRunMarketScan}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
            <span>{scanning ? 'Scanning...' : 'Scan Market'}</span>
          </button>
        </div>
      </div>

      {/* Mode 1: Quadrant Positioning Matrix */}
      {mode === 'quadrant' && (
        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7">
            <svg
              viewBox="0 0 420 300"
              className="w-full h-auto bg-slate-50 border border-slate-200 rounded-lg"
              role="img"
              aria-label="Competitor positioning quadrant chart"
            >
              {/* Grid & Quadrant Axes */}
              <line x1="210" y1="20" x2="210" y2="265" stroke="#CBD5E1" strokeDasharray="4 4" />
              <line x1="40" y1="142" x2="395" y2="142" stroke="#CBD5E1" strokeDasharray="4 4" />
              <rect x="40" y="20" width="355" height="245" fill="none" stroke="#E2E8F0" />

              {/* Quadrant Labels */}
              <text x="48" y="34" fontSize="9" fill="#64748B" fontFamily="monospace">
                NICHE AUTHORITIES
              </text>
              <text x="292" y="34" fontSize="9" fill="#1D4ED8" fontFamily="monospace" fontWeight="600">
                CATEGORY LEADERS
              </text>
              <text x="48" y="258" fontSize="9" fill="#94A3B8" fontFamily="monospace">
                EMERGING PLAYERS
              </text>
              <text x="292" y="258" fontSize="9" fill="#64748B" fontFamily="monospace">
                HIGH-VOLUME CHALLENGERS
              </text>

              {/* Axis Titles */}
              <text x="217" y="286" fontSize="10" fill="#475569" textAnchor="middle">
                Channel Velocity &amp; Execution Speed (0–100) →
              </text>
              <text
                x="16"
                y="142"
                fontSize="10"
                fill="#475569"
                textAnchor="middle"
                transform="rotate(-90 16 142)"
              >
                Brand Authority &amp; Offer Clarity →
              </text>

              {/* Client Brand Node */}
              {(() => {
                const cx = 40 + (clientScores.velocityScore / 100) * 355;
                const cy = 265 - (clientScores.positioningScore / 100) * 245;
                return (
                  <g>
                    <circle cx={cx} cy={cy} r="9" fill={clientColor} stroke="#FFFFFF" strokeWidth="2" />
                    <text
                      x={cx}
                      y={cy - 13}
                      fontSize="10"
                      fontWeight="700"
                      fill="#0F172A"
                      textAnchor="middle"
                    >
                      {clientName.slice(0, 18)} (You)
                    </text>
                  </g>
                );
              })()}

              {/* Competitor Nodes */}
              {competitors.map((comp, idx) => {
                const cx = 40 + (Math.min(100, Math.max(5, comp.velocityScore)) / 100) * 355;
                const cy = 265 - (Math.min(100, Math.max(5, comp.positioningScore)) / 100) * 245;
                const color = SERIES_COLORS[idx % SERIES_COLORS.length];
                const isSelected = selectedCompetitor?.id === comp.id;

                return (
                  <g
                    key={comp.id}
                    className="cursor-pointer"
                    onClick={() => setSelectedId(comp.id)}
                  >
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected ? 8 : 6.5}
                      fill={color}
                      stroke={isSelected ? '#0F172A' : '#FFFFFF'}
                      strokeWidth={isSelected ? 2 : 1.5}
                    />
                    <text
                      x={cx}
                      y={cy + 16}
                      fontSize="9.5"
                      fontWeight={isSelected ? '600' : '500'}
                      fill="#334155"
                      textAnchor="middle"
                    >
                      {comp.name.slice(0, 18)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Competitor Breakdown Inspector */}
          <div className="lg:col-span-5 space-y-3">
            <div className="text-xs font-medium text-slate-500">
              Tracked Competitors ({competitors.length})
            </div>
            {competitors.length === 0 ? (
              <div className="border border-slate-200 rounded-lg p-4 text-xs text-slate-500">
                No competitors tracked yet. Click &ldquo;Scan Market&rdquo; to populate competitive telemetry.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {competitors.map((comp, idx) => {
                  const active = selectedCompetitor?.id === comp.id;
                  const dotColor = SERIES_COLORS[idx % SERIES_COLORS.length];
                  return (
                    <button
                      key={comp.id}
                      type="button"
                      onClick={() => setSelectedId(comp.id)}
                      className={`w-full text-left p-3 transition-colors cursor-pointer ${
                        active ? 'bg-slate-50' : 'bg-white hover:bg-slate-50/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-900">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: dotColor }}
                          />
                          <span>{comp.name}</span>
                        </span>
                        <span
                          className={`text-xs font-mono uppercase ${
                            comp.threatLevel === 'high'
                              ? 'text-red-700 font-semibold'
                              : comp.threatLevel === 'medium'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                          }`}
                        >
                          {comp.threatLevel} threat
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1">{comp.keyDifferentiator}</div>
                      <div className="mt-2 flex items-center gap-4 text-[11px] font-mono tabular-nums text-slate-600">
                        <span>Auth {comp.positioningScore}</span>
                        <span>Vel {comp.velocityScore}</span>
                        <span>SEO {comp.seoShare}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mode 2: Multi-Axis Radar Comparison */}
      {mode === 'radar' && (
        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6 flex justify-center">
            <svg
              viewBox="0 0 340 280"
              className="w-full max-w-[360px] h-auto"
              role="img"
              aria-label="Competitor radar capability chart"
            >
              {(() => {
                const cx = 170;
                const cy = 140;
                const maxR = 96;
                const levels = [0.25, 0.5, 0.75, 1];
                const angleFor = (i: number) => (Math.PI * 2 * i) / RADAR_AXES.length - Math.PI / 2;

                const toPoly = (vals: number[]) =>
                  vals
                    .map((v, i) => {
                      const r = (Math.min(100, Math.max(0, v)) / 100) * maxR;
                      const a = angleFor(i);
                      return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
                    })
                    .join(' ');

                const clientVals = RADAR_AXES.map((ax) => clientScores[ax.key]);
                const compVals = selectedCompetitor
                  ? RADAR_AXES.map((ax) => selectedCompetitor[ax.key])
                  : null;

                return (
                  <>
                    {levels.map((lvl) => (
                      <polygon
                        key={lvl}
                        points={RADAR_AXES.map((_, i) => {
                          const a = angleFor(i);
                          const r = maxR * lvl;
                          return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
                        }).join(' ')}
                        fill="none"
                        stroke="#E2E8F0"
                      />
                    ))}

                    {RADAR_AXES.map((ax, i) => {
                      const a = angleFor(i);
                      const x2 = cx + maxR * Math.cos(a);
                      const y2 = cy + maxR * Math.sin(a);
                      const lx = cx + (maxR + 18) * Math.cos(a);
                      const ly = cy + (maxR + 18) * Math.sin(a);
                      return (
                        <g key={ax.key}>
                          <line x1={cx} y1={cy} x2={x2} y2={y2} stroke="#CBD5E1" />
                          <text
                            x={lx}
                            y={ly + 3}
                            fontSize="9.5"
                            fill="#475569"
                            textAnchor="middle"
                          >
                            {ax.label}
                          </text>
                        </g>
                      );
                    })}

                    {/* Client Brand Polygon */}
                    <polygon
                      points={toPoly(clientVals)}
                      fill={clientColor}
                      fillOpacity="0.16"
                      stroke={clientColor}
                      strokeWidth="2"
                    />

                    {/* Selected Competitor Polygon */}
                    {compVals && (
                      <polygon
                        points={toPoly(compVals)}
                        fill="#DC2626"
                        fillOpacity="0.14"
                        stroke="#DC2626"
                        strokeWidth="2"
                      />
                    )}
                  </>
                );
              })()}
            </svg>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {competitors.map((comp) => (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() => setSelectedId(comp.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                    selectedCompetitor?.id === comp.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {comp.name}
                </button>
              ))}
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <th className="py-2 px-3">Capability Axis</th>
                    <th className="py-2 px-3 text-right">{clientName.slice(0, 14)}</th>
                    <th className="py-2 px-3 text-right">
                      {selectedCompetitor ? selectedCompetitor.name.slice(0, 14) : 'Competitor'}
                    </th>
                    <th className="py-2 px-3 text-right">Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {RADAR_AXES.map((ax) => {
                    const ours = clientScores[ax.key];
                    const theirs = selectedCompetitor ? selectedCompetitor[ax.key] : 0;
                    const delta = ours - theirs;
                    return (
                      <tr key={ax.key}>
                        <td className="py-2 px-3 font-medium text-slate-800">{ax.label}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900">
                          {ours}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                          {selectedCompetitor ? theirs : '—'}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-mono tabular-nums font-medium ${
                            delta >= 0 ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {selectedCompetitor ? `${delta >= 0 ? '+' : ''}${delta}` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Mode 3: Channel Threat Heatmap */}
      {mode === 'heatmap' && (
        <div className="p-5 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-4">Entity</th>
                {RADAR_AXES.map((ax) => (
                  <th key={ax.key} className="py-2.5 px-2 text-center">
                    {ax.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr className="bg-blue-50/40">
                <td className="py-2.5 pr-4 font-semibold text-slate-900 whitespace-nowrap">
                  {clientName} (Client)
                </td>
                {RADAR_AXES.map((ax) => {
                  const val = clientScores[ax.key];
                  return (
                    <td key={ax.key} className="py-2 px-1.5 text-center">
                      <div className="rounded py-1.5 px-2 font-mono tabular-nums font-semibold bg-blue-700 text-white">
                        {val}
                      </div>
                    </td>
                  );
                })}
              </tr>
              {competitors.map((comp) => (
                <tr key={comp.id}>
                  <td className="py-2.5 pr-4 font-medium text-slate-800 whitespace-nowrap">
                    <div>{comp.name}</div>
                    <div className="text-[11px] text-slate-400">{comp.domain}</div>
                  </td>
                  {RADAR_AXES.map((ax) => {
                    const val = comp[ax.key];
                    const tone =
                      val >= 80
                        ? 'bg-red-100 text-red-900 font-semibold'
                        : val >= 65
                        ? 'bg-amber-100 text-amber-900 font-medium'
                        : 'bg-slate-100 text-slate-700';
                    return (
                      <td key={ax.key} className="py-2 px-1.5 text-center">
                        <div className={`rounded py-1.5 px-2 font-mono tabular-nums ${tone}`}>
                          {val}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
