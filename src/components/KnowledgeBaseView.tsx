import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import type { KnowledgeFileDoc, KnowledgeSlug } from '../types/marketing';

interface KnowledgeBaseViewProps {
  files: KnowledgeFileDoc[];
  onSaveFile: (slug: KnowledgeSlug, title: string, content: string) => Promise<void>;
}

const SLUG_ORDER: KnowledgeSlug[] = [
  'voice',
  'offer',
  'rules',
  'audience',
  'content',
  'channels',
  'compliance',
  'reporting',
];

export const KnowledgeBaseView: React.FC<KnowledgeBaseViewProps> = ({
  files,
  onSaveFile,
}) => {
  const sortedFiles = [...files].sort(
    (a, b) => SLUG_ORDER.indexOf(a.slug) - SLUG_ORDER.indexOf(b.slug)
  );
  const [selectedSlug, setSelectedSlug] = useState<KnowledgeSlug>('voice');
  const activeFile =
    sortedFiles.find((f) => f.slug === selectedSlug) ?? sortedFiles[0] ?? null;

  const [title, setTitle] = useState(activeFile?.title ?? '');
  const [content, setContent] = useState(activeFile?.content ?? '');
  const [saving, setSaving] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);

  useEffect(() => {
    if (activeFile) {
      setTitle(activeFile.title);
      setContent(activeFile.content);
      setSavedFeedback(false);
    }
  }, [activeFile?.id, activeFile?.title, activeFile?.content]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFile || !title.trim() || !content.trim()) return;
    setSaving(true);
    setSavedFeedback(false);
    try {
      await onSaveFile(activeFile.slug, title.trim(), content.trim());
      setSavedFeedback(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">
          System of Record · Brand Knowledge Files
        </h2>
        <p className="text-sm text-slate-600">
          Define your rules once. Every autonomous agent reads these 8 files before writing,
          designing, replying, or scoring leads.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden">
          {sortedFiles.map((file) => {
            const isSelected = file.slug === activeFile?.slug;
            return (
              <button
                key={file.id}
                type="button"
                onClick={() => setSelectedSlug(file.slug)}
                className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                  isSelected ? 'bg-slate-900 text-white' : 'hover:bg-slate-50 text-slate-900'
                }`}
              >
                <div
                  className={`text-xs font-mono ${
                    isSelected ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  /{file.slug}
                </div>
                <div className="text-sm font-semibold mt-0.5">{file.title}</div>
              </button>
            );
          })}
        </div>

        {activeFile && (
          <form
            onSubmit={handleSave}
            className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <div className="text-xs font-mono text-blue-700">/{activeFile.slug}</div>
                <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                  Edit Rule File
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {content.length} / 12,000 chars
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">File Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                Brand Rules &amp; Instructions
              </label>
              <textarea
                rows={12}
                required
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
              />
            </div>

            <div className="flex items-center justify-between gap-4 pt-2 border-t border-slate-100">
              <div className="text-xs text-emerald-700 font-medium">
                {savedFeedback ? 'Saved to Firestore and synced across all 7 agent pods.' : ''}
              </div>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:opacity-60 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Save Rule File'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
