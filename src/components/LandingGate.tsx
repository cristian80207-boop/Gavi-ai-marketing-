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
            Gavi AI Marketing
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
              Approval Desk
            </a>
            <a
              href="#brief"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Morning Brief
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
                  Autonomous marketing operations across seven specialized agent pods.
                </h1>
                <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
                  Define your brand rules once in the System of Record. Gavi AI Marketing
                  orchestrates 35 specialized agents across research, creative studio,
                  multi-channel distribution, email nurture, lead scoring, SEO, and
                  revenue attribution—pausing only when human judgment is required.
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
                  <span>{signingIn ? 'Connecting Workspace...' : 'Open Command Center'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <span className="text-sm text-slate-500">
                  Firebase Auth · Firestore Persistence · Gemini Execution
                </span>
              </div>
            </div>

            {/* Morning Brief Terminal Preview */}
            <div
              id="brief"
              className="lg:col-span-5 bg-slate-900 text-slate-100 rounded-xl border border-slate-800 p-6 flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                    <Terminal className="w-4 h-4 text-slate-400" />
                    <span>morning-brief.md · 07:00 PT</span>
                  </div>
                  <span className="text-xs font-mono text-slate-400">Rollero Assets</span>
                </div>

                <div className="font-mono text-sm space-y-2.5 pt-2">
                  <div className="text-emerald-400">$ marketing status --today</div>
                  <div className="grid grid-cols-2 gap-y-2 pt-2 text-slate-300">
                    <span>posts written</span>
                    <span className="text-right tabular-nums text-white font-medium">14</span>
                    <span>videos posted</span>
                    <span className="text-right tabular-nums text-white font-medium">7</span>
                    <span>comments replied</span>
                    <span className="text-right tabular-nums text-white font-medium">312</span>
                    <span>calls booked</span>
                    <span className="text-right tabular-nums text-white font-medium">9</span>
                    <span className="text-amber-400">waiting on you</span>
                    <span className="text-right tabular-nums text-amber-400 font-medium">3</span>
                    <span>morning-brief.md</span>
                    <span className="text-right tabular-nums text-slate-400">07:00</span>
                  </div>
                </div>
              </div>

              <div className="pt-6 mt-6 border-t border-slate-800 text-xs text-slate-400 leading-relaxed">
                Every morning brief summarizes overnight output and isolates the exact
                decisions requiring operator approval.
              </div>
            </div>
          </div>

          {/* 4-column architecture strip */}
          <div
            id="architecture"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-12 pt-12 border-t border-slate-200"
          >
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-1.5">
              <div className="text-xs font-medium text-slate-500">System of Record</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                8 Files
              </div>
              <p className="text-xs text-slate-600">
                /voice, /offer, /rules, /audience, /content, /channels, /compliance, /reporting
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-1.5">
              <div className="text-xs font-medium text-slate-500">Autonomous Pods</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                7 Pods · 35 Agents
              </div>
              <p className="text-xs text-slate-600">
                Coordinated across Signal, Render, and Agent servers
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-1.5">
              <div className="text-xs font-medium text-slate-500">Active Channels</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                7 Channels
              </div>
              <p className="text-xs text-slate-600">
                TikTok, YouTube, Instagram, LinkedIn, Email, Website, Search
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-1.5">
              <div className="text-xs font-medium text-slate-500">Human Handoff Gates</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                8 Triggers
              </div>
              <p className="text-xs text-slate-600">
                Hot leads, risky claims, angry replies, viral spikes, licensing checks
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
                Each pod runs five specialized agents synced directly to your workspace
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
                <span>Approval Desk Governance</span>
              </div>
              <h2 className="text-2xl font-semibold text-slate-900">
                What Interrupts The Loop
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed max-w-lg">
                Autonomous execution never means blind publishing. Whenever an agent detects
                high-stakes buyer intent or compliance risk, execution pauses and queues a
                resolution draft for your sign-off.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                'Customer wants a person',
                'Angry comment detected',
                'Post makes a risky claim',
                'Post goes viral',
                'Hot lead comes in',
                'Music is not licensed',
                'Unsubscribe spike detected',
                'Credits running low',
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
