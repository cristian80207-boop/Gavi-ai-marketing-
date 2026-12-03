import React, { useMemo, useState } from 'react';
import { Check, MapPin, Newspaper, Send, ShieldAlert, Sparkles, Tv } from 'lucide-react';
import type { LocalMediaOutreachDoc, WorkspaceDoc } from '../types/marketing';
import { RichMediaPreviewPlayer } from './RichMediaPreviewPlayer';

interface LocalMediaOutreachViewProps {
  workspace: WorkspaceDoc | null;
  outreachItems: LocalMediaOutreachDoc[];
  onDiscoverLocalMedia: (campaignAngle: string) => Promise<void>;
  discovering: boolean;
  onUpdateStatus: (
    outreachId: string,
    status: 'approved' | 'sent' | 'rejected',
    note?: string
  ) => Promise<void>;
}

export const LocalMediaOutreachView: React.FC<LocalMediaOutreachViewProps> = ({
  workspace,
  outreachItems,
  onDiscoverLocalMedia,
  discovering,
  onUpdateStatus,
}) => {
  const [typeFilter, setTypeFilter] = useState<'all' | 'newspaper' | 'television'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [campaignAngle, setCampaignAngle] = useState(
    `How ${workspace?.companyName || 'our team'} drives measurable regional growth in ${
      workspace?.headquarters || 'our metro area'
    } with human-governed AI.`
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return outreachItems.filter((item) =>
      typeFilter === 'all' ? true : item.outletType === typeFilter
    );
  }, [outreachItems, typeFilter]);

  const activeItem = filtered.find((i) => i.id === selectedId) ?? filtered[0] ?? null;

  const handleDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campaignAngle.trim()) return;
    await onDiscoverLocalMedia(campaignAngle.trim());
  };

  const handleStatus = async (
    id: string,
    status: 'approved' | 'sent' | 'rejected',
    note?: string
  ) => {
    setBusyId(id);
    try {
      await onUpdateStatus(id, status, note);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Geo Radius Summary */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Local Media Outreach Agent · Regional Newspapers &amp; Television
          </h2>
          <p className="text-sm text-slate-600 inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-blue-700" />
            <span>
              Geo-targeted within{' '}
              <strong className="font-mono tabular-nums">
                {workspace?.serviceRadiusMiles ?? 75} miles
              </strong>{' '}
              of {workspace?.headquarters ?? 'Austin, TX'}. All pitches pass HITL approval before dispatch.
            </span>
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg self-start">
          {(['all', 'newspaper', 'television'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                typeFilter === t
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t === 'all' ? 'All Outlets' : t === 'newspaper' ? 'Newspapers' : 'Television'}
            </button>
          ))}
        </div>
      </div>

      {/* Discovery Generator Form */}
      <form
        onSubmit={handleDiscover}
        className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-end gap-4"
      >
        <div className="flex-1 space-y-1.5">
          <label className="block text-xs font-medium text-slate-700">
            Regional News Hook / Story Angle
          </label>
          <input
            type="text"
            value={campaignAngle}
            onChange={(e) => setCampaignAngle(e.target.value)}
            placeholder="Describe your local community story, product launch, or economic impact..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:bg-white"
          />
        </div>
        <button
          type="submit"
          disabled={discovering || !campaignAngle.trim()}
          className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{discovering ? 'Discovering Regional Outlets...' : 'Discover & Draft Media Pitches'}</span>
        </button>
      </form>

      {/* Master-Detail Split */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          No regional media targets queued yet. Run discovery above to target local newspapers and TV desks.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Outlet List */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
            {filtered.map((item) => {
              const selected = activeItem?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left p-4 space-y-1.5 transition-colors cursor-pointer ${
                    selected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      {item.outletType === 'television' ? (
                        <Tv className="w-3.5 h-3.5 text-blue-700" />
                      ) : (
                        <Newspaper className="w-3.5 h-3.5 text-slate-700" />
                      )}
                      <span>{item.outletName}</span>
                    </span>
                    <span className="font-mono tabular-nums">{item.distanceMiles} mi</span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 line-clamp-1">
                    {item.pitchTitle}
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {item.deskBeat} · {item.contactRole}
                    </span>
                    <span
                      className={`capitalize font-medium ${
                        item.status === 'pending_approval'
                          ? 'text-amber-700'
                          : item.status === 'approved' || item.status === 'sent'
                          ? 'text-emerald-700'
                          : 'text-slate-600'
                      }`}
                    >
                      {item.status.replace('_', ' ')}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Pitch + TV Broadcast Inspector */}
          {activeItem && (
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="border-b border-slate-200 pb-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    {activeItem.outletType === 'television' ? 'Local Television' : 'Regional Newspaper'} ·{' '}
                    {activeItem.regionLabel} ({activeItem.distanceMiles} mi)
                  </span>
                  <span className="font-mono capitalize text-slate-700">
                    Status: {activeItem.status.replace('_', ' ')}
                  </span>
                </div>
                <h3 className="text-lg font-semibold text-slate-900">{activeItem.pitchTitle}</h3>
                <div className="text-xs text-slate-600">
                  Target Desk: <span className="font-medium">{activeItem.deskBeat}</span> ·{' '}
                  {activeItem.contactRole}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-medium text-slate-700">Editorial Pitch / Press Release</div>
                <div className="text-xs sm:text-sm text-slate-800 whitespace-pre-wrap leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-4">
                  {activeItem.pitchBody}
                </div>
              </div>

              {activeItem.broadcastScript && (
                <div className="space-y-2.5">
                  <div className="text-xs font-medium text-slate-700">
                    Playable Television Segment Preview
                  </div>
                  <RichMediaPreviewPlayer
                    title={activeItem.pitchTitle}
                    body={activeItem.broadcastScript}
                    cta={`Schedule Segment: ${activeItem.outletName}`}
                    channel="LocalTV"
                    format="Broadcast TV Segment"
                    durationSec={60}
                    workspace={workspace}
                  />
                </div>
              )}

              {/* HITL Gate Controls */}
              {activeItem.status === 'pending_approval' || activeItem.status === 'draft' ? (
                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800">
                    <ShieldAlert className="w-4 h-4 text-amber-700" />
                    <span>HITL Gate Required Before Dispatching Pitch</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={busyId === activeItem.id}
                      onClick={() => handleStatus(activeItem.id, 'rejected', 'Rejected by operator.')}
                      className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={busyId === activeItem.id}
                      onClick={() =>
                        handleStatus(activeItem.id, 'approved', 'HITL pitch review approved.')
                      }
                      className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve Pitch (HITL)</span>
                    </button>
                  </div>
                </div>
              ) : activeItem.status === 'approved' ? (
                <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
                  <span className="text-xs text-emerald-700 font-medium">
                    HITL Approved — Ready for Regional Desk Dispatch
                  </span>
                  <button
                    type="button"
                    disabled={busyId === activeItem.id}
                    onClick={() =>
                      handleStatus(activeItem.id, 'sent', 'Dispatched to regional media desk.')
                    }
                    className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Mark Pitch Dispatched</span>
                  </button>
                </div>
              ) : (
                <div className="pt-3 border-t border-slate-200 text-xs text-slate-500">
                  Terminal state ({activeItem.status}) locked. {activeItem.resolutionNote || ''}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
