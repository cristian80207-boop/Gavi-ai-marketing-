import React from 'react';
import { ArrowRight, CheckCircle2, Layers, ShieldAlert, Terminal } from 'lucide-react';
import { AGENT_PODS } from '../types/marketing';

interface LandingGateProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  authError: string | null;
}

export const LandingGate: React.FC<LandingGateProps> = ({
  onSignIn,
  signingIn,
  authError,
}) => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-[1200px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Gavi AI Marketing <span className="text-xs font-mono text-blue-700 ml-1">v2.0</span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#architecture"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Architecture
            </a>
            <a
              href="#pods"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Agent Pods
            </a>
            <a
              href="#interruptions"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              HITL Gates
            </a>
            <a
              href="#brief"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Telemetry
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer"
            >
              <span>{signingIn ? 'Signing in...' : 'Sign In with Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Split Section */}
        <section className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
              <div className="space-y-5">
                <p className="text-sm font-medium text-blue-700">
                  Gavi AI Marketing LLC · A Subsidiary of Rollero Assets
                </p>
                <h1 className="text-4xl lg:text-[44px] font-semibold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance]">
                  Human-governed market intelligence and multi-channel GTM orchestration.
                </h1>
                <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
                  Built for B2B SaaS growth teams, Etsy &amp; Shopify stores, and local service operators.
                  Version 2.0 pairs competitive Quadrant/Radar telemetry and a 4.35x ROAS command center
                  with mandatory HITL approval gates, encrypted channel key vaulting, playable rich media
                  previews, and regional newspaper &amp; TV outreach.
                </p>
              </div>

              {authError && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
                  Sign-in error: {authError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={signingIn}
                  className="px-6 py-3 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>{signingIn ? 'Connecting Workspace...' : 'Open Intelligence Dashboard'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <span className="text-sm text-slate-500">
                  Multi-Tenant Firebase · AES-256-GCM Vault · Gemini Execution
                </span>
              </div>
            </div>

            {/* Telemetry Terminal Preview */}
            <div
              id="brief"
              className="lg:col-span-5 bg-slate-900 text-slate-100 rounded-xl border border-slate-800 p-6 flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                    <Terminal className="w-4 h-4 text-slate-400" />
                    <span>telemetry-v2.log · 07:00 PT</span>
                  </div>
                  <span className="text-xs font-mono text-slate-400">Rollero Assets</span>
                </div>

                <div className="font-mono text-sm space-y-2.5 pt-2">
                  <div className="text-emerald-400">$ gavi dashboard --roas-benchmark</div>
                  <div className="grid grid-cols-2 gap-y-2 pt-2 text-slate-300">
                    <span>blended roas</span>
                    <span className="text-right tabular-nums text-emerald-400 font-medium">
                      4.58x (target 4.35x)
                    </span>
                    <span>client tenants</span>
                    <span className="text-right tabular-nums text-white font-medium">Isolated</span>
                    <span>local media desks</span>
                    <span className="text-right tabular-nums text-white font-medium">Print + TV</span>
                    <span>playable previews</span>
                    <span className="text-right tabular-nums text-white font-medium">9:16 / 16:9</span>
                    <span className="text-amber-400">hitl gates waiting</span>
                    <span className="text-right tabular-nums text-amber-400 font-medium">3</span>
                    <span>key vault cipher</span>
                    <span className="text-right tabular-nums text-slate-400">AES-256-GCM</span>
                  </div>
                </div>
              </div>

              <div className="pt-6 mt-6 border-t border-slate-800 text-xs text-slate-400 leading-relaxed">
                Every morning brief summarizes overnight output, ROAS benchmarks, and the exact
                HITL gates requiring operator sign-off.
              </div>
            </div>
          </div>

          {/* 4-column architecture strip */}
          <div
            id="architecture"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-12 pt-12 border-t border-slate-200"
          >
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-1.5">
              <div className="text-xs font-medium text-slate-500">Intelligence Matrix</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                4.35x Target
              </div>
              <p className="text-xs text-slate-600">
                Quadrant, Radar &amp; Heatmap views + live signal stream
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-1.5">
              <div className="text-xs font-medium text-slate-500">Business Models</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                4 Verticals
              </div>
              <p className="text-xs text-slate-600">
                B2B SaaS, Etsy, Shopify D2C, and Local Service firms
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-1.5">
              <div className="text-xs font-medium text-slate-500">Regional Outreach</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                Print + TV
              </div>
              <p className="text-xs text-slate-600">
                Geo-radius discovery for regional newspapers and local television
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-1.5">
              <div className="text-xs font-medium text-slate-500">HITL Governance</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                12 Gate Triggers
              </div>
              <p className="text-xs text-slate-600">
                Paid budget scaling, local media pitches, risky claims &amp; hot leads
              </p>
            </div>
          </div>
        </section>

        {/* 7 Pods Section */}
        <section id="pods" className="border-t border-slate-200 bg-white py-16">
          <div className="max-w-[1200px] mx-auto px-6 space-y-8">
            <div className="space-y-2 max-w-2xl">
              <h2 className="text-2xl font-semibold text-slate-900">
                Seven Autonomous Marketing Pods
              </h2>
              <p className="text-sm text-slate-600">
                Each pod runs five specialized agents synced directly to your client workspace
                Knowledge Base and Firestore pipeline.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {AGENT_PODS.map((pod) => (
                <div
                  key={pod.id}
                  className="border border-slate-200 rounded-lg p-5 bg-slate-50/50 space-y-4"
                >
                  <div className="space-y-1">
                    <div className="text-xs font-mono text-slate-500">
                      {pod.index} · {pod.serverRole}
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">{pod.name}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{pod.subtitle}</p>
                  </div>
                  <ul className="space-y-1.5 pt-2 border-t border-slate-200">
                    {pod.agents.map((ag) => (
                      <li
                        key={ag.name}
                        className="text-xs text-slate-700 flex items-center justify-between gap-2"
                      >
                        <span className="font-medium">{ag.name}</span>
                        <span className="text-slate-400">{ag.defaultChannel}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Interruptions Section */}
        <section id="interruptions" className="border-t border-slate-200 bg-slate-50 py-16">
          <div className="max-w-[1200px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-amber-700">
                <ShieldAlert className="w-4 h-4" />
                <span>Mandatory HITL Approval Governance</span>
              </div>
              <h2 className="text-2xl font-semibold text-slate-900">
                What Interrupts The Loop
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed max-w-lg">
                Autonomous execution never means blind spending or unreviewed PR. Whenever an agent
                crosses a client budget rule, prepares a local TV pitch, or flags a risky claim,
                execution pauses until you sign off.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                'Paid-ad budget increase gate',
                'Regional newspaper & TV pitch gate',
                'Discount or promo offer override',
                'Post makes a risky claim',
                'Hot lead comes in',
                'Competitor threat anomaly',
                'Customer wants a person',
                'Angry comment detected',
              ].map((item) => (
                <div
                  key={item}
                  className="bg-white border border-slate-200 rounded-lg px-4 py-3 text-sm text-slate-800 flex items-center gap-2.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1200px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Layers className="w-3.5 h-3.5 text-slate-400" />
            <span>Gavi AI Marketing LLC · A Subsidiary of Rollero Assets</span>
          </div>
          <span>Powered by Firebase &amp; Gemini</span>
        </div>
      </footer>
    </div>
  );
};
