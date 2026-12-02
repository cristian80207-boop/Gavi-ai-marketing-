import React, { useState } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import type { LeadDoc, LeadStage } from '../types/marketing';

interface LeadsPipelineViewProps {
  leads: LeadDoc[];
  onCreateLead: (input: {
    name: string;
    company: string;
    contactHandle: string;
    sourceChannel: string;
    intentSummary: string;
    dealValue: number;
  }) => Promise<void>;
  onScoreLead: (lead: LeadDoc) => Promise<void>;
  onAdvanceStage: (lead: LeadDoc, nextStage: LeadStage) => Promise<void>;
}

const STAGE_LABEL: Record<LeadStage, string> = {
  captured: 'Captured',
  scored: 'Scored',
  call_booked: 'Call Booked',
  payment_sent: 'Payment Sent',
  closed_won: 'Closed Won',
  unsubscribed: 'Unsubscribed',
};

export const LeadsPipelineView: React.FC<LeadsPipelineViewProps> = ({
  leads,
  onCreateLead,
  onScoreLead,
  onAdvanceStage,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [contactHandle, setContactHandle] = useState('');
  const [sourceChannel, setSourceChannel] = useState('LinkedIn');
  const [intentSummary, setIntentSummary] = useState('');
  const [dealValue, setDealValue] = useState('4500');
  const [submitting, setSubmitting] = useState(false);
  const [scoringId, setScoringId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !company.trim() || !contactHandle.trim() || !intentSummary.trim()) {
      return;
    }
    setSubmitting(true);
    try {
      await onCreateLead({
        name: name.trim(),
        company: company.trim(),
        contactHandle: contactHandle.trim(),
        sourceChannel,
        intentSummary: intentSummary.trim(),
        dealValue: Number(dealValue) || 4500,
      });
      setName('');
      setCompany('');
      setContactHandle('');
      setIntentSummary('');
      setDealValue('4500');
      setShowForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleScore = async (lead: LeadDoc) => {
    setScoringId(lead.id);
    try {
      await onScoreLead(lead);
    } finally {
      setScoringId(null);
    }
  };

  const totalPipeline = leads
    .filter((l) => l.stage !== 'unsubscribed')
    .reduce((acc, l) => acc + (l.dealValue || 0), 0);

  const closedRevenue = leads
    .filter((l) => l.stage === 'closed_won')
    .reduce((acc, l) => acc + (l.dealValue || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header & Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Leads &amp; Booking Pipeline
          </h2>
          <p className="text-sm text-slate-600">
            Pod 05 captures inbound intent, scores ICP fit against /offer, books calls, and issues payment links.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap self-start cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{showForm ? 'Cancel Intake' : 'Capture Inbound Lead'}</span>
        </button>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs text-slate-500">Active Pipeline Value</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-slate-900">
            ${totalPipeline.toLocaleString()}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs text-slate-500">Calls Booked &amp; Payment Sent</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-slate-900">
            {leads.filter((l) => l.stage === 'call_booked' || l.stage === 'payment_sent').length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="text-xs text-slate-500">Closed Won Revenue</div>
          <div className="text-xl font-semibold font-mono tabular-nums text-emerald-700">
            ${closedRevenue.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Add Lead Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-900">
            Lead Catcher · Manual Intake
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Contact Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jordan Ellis"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Company</label>
              <input
                type="text"
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Summit Freight Partners"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Email or Handle</label>
              <input
                type="text"
                required
                value={contactHandle}
                onChange={(e) => setContactHandle(e.target.value)}
                placeholder="jordan@summitfreight.com"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Source Channel</label>
              <select
                value={sourceChannel}
                onChange={(e) => setSourceChannel(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="LinkedIn">LinkedIn</option>
                <option value="TikTok">TikTok</option>
                <option value="YouTube">YouTube</option>
                <option value="Instagram">Instagram</option>
                <option value="Search">Search</option>
                <option value="Website">Website</option>
                <option value="Email">Email</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Est. Deal Value ($)</label>
              <input
                type="number"
                min={0}
                value={dealValue}
                onChange={(e) => setDealValue(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Intent Summary</label>
              <input
                type="text"
                required
                value={intentSummary}
                onChange={(e) => setIntentSummary(e.target.value)}
                placeholder="Asked for Q1 multi-channel deployment quote"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {submitting ? 'Capturing Lead...' : 'Save Lead to Pipeline'}
            </button>
          </div>
        </form>
      )}

      {/* Leads Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {leads.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No leads captured yet. Add an inbound prospect or run an Autopilot Sprint.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-5">Prospect &amp; Source</th>
                  <th className="py-3 px-4">Intent &amp; Qualification</th>
                  <th className="py-3 px-4 text-right">Score</th>
                  <th className="py-3 px-4 text-right">Value</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {leads.map((lead) => {
                  const isTerminal =
                    lead.stage === 'closed_won' || lead.stage === 'unsubscribed';
                  const tierLabel =
                    lead.tier === 'hot'
                      ? 'text-red-700'
                      : lead.tier === 'warm'
                      ? 'text-amber-700'
                      : 'text-slate-600';

                  return (
                    <tr key={lead.id} className="hover:bg-slate-50/60 align-top">
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{lead.name}</div>
                        <div className="text-xs text-slate-600">{lead.company}</div>
                        <div className="text-xs text-slate-400 mt-0.5">
                          {lead.sourceChannel} · {lead.contactHandle}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 max-w-md space-y-1">
                        <div className="text-xs text-slate-800">{lead.intentSummary}</div>
                        {lead.aiQualificationNote && (
                          <div className="text-xs text-slate-500">
                            {lead.aiQualificationNote}
                          </div>
                        )}
                        {lead.nextAction && (
                          <div className="text-xs font-medium text-blue-700">
                            Next: {lead.nextAction}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="font-mono tabular-nums font-semibold text-slate-900">
                          {lead.score}/100
                        </div>
                        <div className={`text-xs font-medium uppercase ${tierLabel}`}>
                          {lead.tier}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        ${(lead.dealValue || 0).toLocaleString()}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium text-slate-700">
                        {STAGE_LABEL[lead.stage] ?? lead.stage}
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {!isTerminal ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={scoringId === lead.id}
                              onClick={() => handleScore(lead)}
                              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-60 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Sparkles className="w-3 h-3 text-blue-700" />
                              <span>{scoringId === lead.id ? 'Scoring...' : 'AI Score'}</span>
                            </button>

                            {lead.stage !== 'call_booked' && lead.stage !== 'payment_sent' && (
                              <button
                                type="button"
                                onClick={() => onAdvanceStage(lead, 'call_booked')}
                                className="px-2.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
                              >
                                Book Call
                              </button>
                            )}

                            {lead.stage === 'call_booked' && (
                              <button
                                type="button"
                                onClick={() => onAdvanceStage(lead, 'payment_sent')}
                                className="px-2.5 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 cursor-pointer"
                              >
                                Send Payment Link
                              </button>
                            )}

                            {lead.stage === 'payment_sent' && (
                              <button
                                type="button"
                                onClick={() => onAdvanceStage(lead, 'closed_won')}
                                className="px-2.5 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer"
                              >
                                Mark Closed Won
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Locked</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
