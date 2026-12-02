import React, { useState } from 'react';
import { Check, RefreshCw, ShieldAlert, X } from 'lucide-react';
import { TRIGGER_LABELS, type InterruptionDoc } from '../types/marketing';

interface ApprovalDeskViewProps {
  interruptions: InterruptionDoc[];
  onRedraftResolution: (interruption: InterruptionDoc, guidance: string) => Promise<string>;
  onResolve: (
    interruptionId: string,
    status: 'resolved' | 'dismissed',
    note: string
  ) => Promise<void>;
}

export const ApprovalDeskView: React.FC<ApprovalDeskViewProps> = ({
  interruptions,
  onRedraftResolution,
  onResolve,
}) => {
  const [filter, setFilter] = useState<'waiting' | 'history'>('waiting');
  const [guidanceMap, setGuidanceMap] = useState<Record<string, string>>({});
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const visibleItems = interruptions.filter((item) =>
    filter === 'waiting' ? item.status === 'waiting' : item.status !== 'waiting'
  );

  const handleRedraft = async (item: InterruptionDoc) => {
    setBusyId(item.id);
    try {
      const nextDraft = await onRedraftResolution(item, guidanceMap[item.id] ?? '');
      setNoteMap((prev) => ({ ...prev, [item.id]: nextDraft }));
    } finally {
      setBusyId(null);
    }
  };

  const handleDecision = async (item: InterruptionDoc, status: 'resolved' | 'dismissed') => {
    setBusyId(item.id);
    try {
      const note =
        noteMap[item.id]?.trim() ||
        item.aiDraftResolution ||
        (status === 'resolved' ? 'Approved and executed by operator.' : 'Dismissed by operator.');
      await onResolve(item.id, status, note);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Segmented Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Approval Desk · What Interrupts The Loop
          </h2>
          <p className="text-sm text-slate-600">
            Autonomous agents pause execution here whenever high-stakes human review is triggered.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setFilter('waiting')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              filter === 'waiting'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Waiting on You ({interruptions.filter((i) => i.status === 'waiting').length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('history')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              filter === 'history'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Resolved Log ({interruptions.filter((i) => i.status !== 'waiting').length})
          </button>
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <ShieldAlert className="w-6 h-6 text-slate-400 mx-auto" />
          <div className="text-sm font-medium text-slate-900">
            {filter === 'waiting'
              ? 'Zero interruptions waiting for approval'
              : 'No resolved interruptions yet'}
          </div>
          <p className="text-xs text-slate-500">
            {filter === 'waiting'
              ? 'All 7 autonomous marketing pods are operating within brand and compliance boundaries.'
              : 'Approved or dismissed interruptions will appear here for audit tracking.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleItems.map((item) => {
            const currentNote = noteMap[item.id] ?? item.aiDraftResolution ?? '';
            const isBusy = busyId === item.id;
            const severityText =
              item.severity === 'high'
                ? 'text-red-700'
                : item.severity === 'medium'
                ? 'text-amber-700'
                : 'text-slate-600';

            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className={`font-semibold uppercase tracking-wide ${severityText}`}>
                        {item.severity} priority
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{TRIGGER_LABELS[item.triggerType] ?? item.triggerType}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.sourceChannel}</span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
                  </div>

                  <span className="text-xs font-medium text-slate-600 capitalize">
                    {item.status}
                  </span>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                  {item.context}
                </p>

                {item.status === 'waiting' ? (
                  <div className="space-y-3 pt-1">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700">
                        Proposed Resolution / Response
                      </label>
                      <textarea
                        rows={3}
                        value={currentNote}
                        onChange={(e) =>
                          setNoteMap((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                      <input
                        type="text"
                        value={guidanceMap[item.id] ?? ''}
                        onChange={(e) =>
                          setGuidanceMap((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        placeholder="Optional instruction to redraft with Gemini (e.g. offer 15-min audit)..."
                        className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRedraft(item)}
                        className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-60 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>{isBusy ? 'Drafting...' : 'Redraft with AI'}</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDecision(item, 'dismissed')}
                        className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Dismiss</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDecision(item, 'resolved')}
                        className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve &amp; Execute</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-slate-600 pt-2 border-t border-slate-100">
                    <span className="font-medium text-slate-800">Resolution Note:</span>{' '}
                    {item.resolutionNote || item.aiDraftResolution}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
