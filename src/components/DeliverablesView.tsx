import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Film, Search, ShieldAlert } from 'lucide-react';
import {
  CHANNEL_LIST,
  type ChannelName,
  type DeliverableDoc,
  type DeliverableStatus,
  type WorkspaceDoc,
} from '../types/marketing';
import { RichMediaPreviewPlayer } from './RichMediaPreviewPlayer';

interface DeliverablesViewProps {
  workspace: WorkspaceDoc | null;
  operatorEmail: string;
  deliverables: DeliverableDoc[];
  onUpdateStatus: (
    deliverableId: string,
    status: DeliverableStatus,
    scheduledFor?: string,
    hitlApprovedBy?: string
  ) => Promise<void>;
}

export const DeliverablesView: React.FC<DeliverablesViewProps> = ({
  workspace,
  operatorEmail,
  deliverables,
  onUpdateStatus,
}) => {
  const [channelFilter, setChannelFilter] = useState<'All' | ChannelName>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | DeliverableStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'preview' | 'script'>('preview');

  const filtered = useMemo(() => {
    return deliverables.filter((item) => {
      if (channelFilter !== 'All' && item.channel !== channelFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${item.title} ${item.body} ${item.agentName} ${item.format}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [deliverables, channelFilter, statusFilter, searchQuery]);

  const activeItem = filtered.find((d) => d.id === selectedId) ?? filtered[0] ?? null;

  const handleStatusChange = async (
    id: string,
    nextStatus: DeliverableStatus,
    scheduledFor?: string,
    hitlApprovedBy?: string
  ) => {
    setUpdatingId(id);
    try {
      await onUpdateStatus(id, nextStatus, scheduledFor, hitlApprovedBy);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['All', ...CHANNEL_LIST] as const).map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setChannelFilter(ch)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                channelFilter === ch
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {ch}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | DeliverableStatus)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="pending_approval">Pending HITL Approval</option>
            <option value="scheduled">Scheduled</option>
            <option value="published">Published</option>
            <option value="rejected">Rejected</option>
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search deliverables..."
              className="pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white w-56"
            />
          </div>
        </div>
      </div>

      {/* Master-Detail Split */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          No deliverables match your current filters. Dispatch an Agent Pod or clear filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* List */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
            {filtered.map((item) => {
              const selected = activeItem?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left p-4 transition-colors space-y-1.5 cursor-pointer ${
                    selected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      {item.channel} · {item.format}
                    </span>
                    <span
                      className={`font-medium capitalize ${
                        item.status === 'pending_approval'
                          ? 'text-amber-700'
                          : item.status === 'published'
                          ? 'text-emerald-700'
                          : 'text-slate-700'
                      }`}
                    >
                      {item.status.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 line-clamp-1">
                    {item.title}
                  </div>
                  <div className="text-xs text-slate-500">
                    {item.agentName} {item.mediaType === 'video' ? '· Playable Video Preview' : ''}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detail Inspector */}
          {activeItem && (
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="border-b border-slate-200 pb-4 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>
                      {activeItem.channel} · {activeItem.format} · {activeItem.agentName}
                    </span>
                    <span className="font-mono text-slate-700 capitalize">
                      · {activeItem.status.replace('_', ' ')}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900">{activeItem.title}</h3>
                  {activeItem.scheduledFor && (
                    <div className="text-xs font-mono text-slate-500">
                      Release window: {activeItem.scheduledFor}
                    </div>
                  )}
                </div>

                {/* Preview vs Copy Toggle */}
                <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setInspectorTab('preview')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md inline-flex items-center gap-1 cursor-pointer ${
                      inspectorTab === 'preview'
                        ? 'bg-white text-slate-900'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>Playable Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectorTab('script')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                      inspectorTab === 'script'
                        ? 'bg-white text-slate-900'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Full Copy &amp; Script
                  </button>
                </div>
              </div>

              {inspectorTab === 'preview' ? (
                <RichMediaPreviewPlayer
                  title={activeItem.title}
                  body={activeItem.body}
                  cta={activeItem.cta}
                  channel={activeItem.channel}
                  format={activeItem.format}
                  durationSec={activeItem.mediaDurationSec ?? 45}
                  workspace={workspace}
                />
              ) : (
                <div className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-4">
                  {activeItem.body}
                </div>
              )}

              {activeItem.cta && (
                <div className="text-xs text-slate-700">
                  <span className="font-semibold text-slate-900">Call to Action:</span>{' '}
                  {activeItem.cta}
                </div>
              )}

              {activeItem.hitlApprovedBy && (
                <div className="text-xs text-emerald-700 font-medium">
                  HITL Gate Cleared by: {activeItem.hitlApprovedBy}
                </div>
              )}

              {/* Mandatory HITL Approval Gate Enforcement */}
              {activeItem.status === 'pending_approval' ? (
                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800">
                    <ShieldAlert className="w-4 h-4 text-amber-700" />
                    <span>HITL Gate Required Before Publishing</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={updatingId === activeItem.id}
                      onClick={() => handleStatusChange(activeItem.id, 'rejected')}
                      className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                    >
                      Reject Asset
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === activeItem.id}
                      onClick={() =>
                        handleStatusChange(
                          activeItem.id,
                          'scheduled',
                          new Date().toISOString().slice(0, 10) + ' 09:00 PT',
                          operatorEmail
                        )
                      }
                      className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve HITL Gate &amp; Schedule</span>
                    </button>
                  </div>
                </div>
              ) : activeItem.status !== 'published' && activeItem.status !== 'rejected' ? (
                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-end gap-3">
                  <button
                    type="button"
                    disabled={updatingId === activeItem.id}
                    onClick={() => handleStatusChange(activeItem.id, 'rejected')}
                    className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                  >
                    Reject Asset
                  </button>
                  <button
                    type="button"
                    disabled={updatingId === activeItem.id}
                    onClick={() =>
                      handleStatusChange(
                        activeItem.id,
                        'scheduled',
                        new Date().toISOString().slice(0, 10) + ' 09:00 PT'
                      )
                    }
                    className="px-4 py-2 text-xs font-medium text-slate-900 bg-slate-100 rounded-lg hover:bg-slate-200 disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Schedule Release</span>
                  </button>
                  <button
                    type="button"
                    disabled={updatingId === activeItem.id}
                    onClick={() => handleStatusChange(activeItem.id, 'published')}
                    className="px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Publish Now</span>
                  </button>
                </div>
              ) : (
                <div className="pt-3 border-t border-slate-200 text-xs text-slate-500">
                  Terminal state ({activeItem.status}) locked for audit integrity.
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
