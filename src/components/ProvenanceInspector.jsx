import React, { useState, useEffect } from 'react';
import { BookOpen, ArrowRight, Pencil, Trash2, Check, X, Sparkles } from 'lucide-react';

function highlightTermsInSentence(sentence, terms) {
  if (!sentence) return null;
  const cleanTerms = terms.filter((t) => t && t.trim().length >= 2);
  if (cleanTerms.length === 0) return sentence;

  const escaped = cleanTerms
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = sentence.split(re);

  return parts.map((part, idx) => {
    const isMatch = cleanTerms.some((t) => t.toLowerCase() === part.toLowerCase());
    if (isMatch) {
      return (
        <mark
          key={idx}
          className="rounded bg-indigo-100 px-1 py-0.5 font-semibold text-indigo-900"
        >
          {part}
        </mark>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const TIER_BADGES = {
  core: { label: 'Core Concept', cls: 'bg-indigo-100 text-indigo-800 border-indigo-200' },
  main: { label: 'Main Topic', cls: 'bg-teal-100 text-teal-800 border-teal-200' },
  sub: { label: 'Sub-Concept', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
};

export default function ProvenanceInspector({
  inspectedItem,
  onClear,
  onRenameNode,
  onDeleteNode,
  onRenameEdge,
  onDeleteEdge,
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    setEditing(false);
    if (inspectedItem?.type === 'node') {
      setDraft(inspectedItem.data.label || '');
    } else if (inspectedItem?.type === 'edge') {
      setDraft(inspectedItem.data.relation || '');
    }
  }, [inspectedItem]);

  if (!inspectedItem) return null;

  const isNode = inspectedItem.type === 'node';
  const item = inspectedItem.data;

  const sentences = isNode
    ? item.source_sentences || []
    : item.source_sentences?.length
    ? item.source_sentences
    : item.source_sentence
    ? [item.source_sentence]
    : [];

  const highlightTerms = isNode
    ? [item.label]
    : [item.sourceLabel, item.targetLabel, item.relation];

  const handleSave = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (isNode) {
      onRenameNode?.(item.id, trimmed);
    } else {
      onRenameEdge?.(item.id, trimmed);
    }
    setEditing(false);
  };

  const tierInfo = isNode ? TIER_BADGES[item.tier] || TIER_BADGES.sub : null;

  return (
    <div className="pointer-events-auto w-full max-w-md rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-md p-3.5 shadow-xl">
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
            <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
            <span>Source Provenance</span>
            {tierInfo && (
              <span className={`ml-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold normal-case ${tierInfo.cls}`}>
                {tierInfo.label}
              </span>
            )}
          </div>

          {editing ? (
            <div className="flex items-center gap-1.5 mt-1">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSave();
                  if (e.key === 'Escape') setEditing(false);
                }}
                autoFocus
                className="flex-1 rounded-lg border border-indigo-300 px-2 py-1 text-xs font-medium text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={handleSave}
                className="rounded-lg bg-indigo-600 p-1 text-white hover:bg-indigo-700"
                title="Save"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-lg bg-slate-100 p-1 text-slate-600 hover:bg-slate-200"
                title="Cancel"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : isNode ? (
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-slate-900 truncate">{item.label}</h4>
              <span className="text-[11px] font-mono text-slate-500">
                score {(item.importance * 100).toFixed(0)}
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-slate-800">
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-indigo-900">
                {item.sourceLabel}
              </span>
              <ArrowRight className="h-3 w-3 text-slate-400 shrink-0" />
              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-indigo-700">
                {item.quizHidden && !item.quizRevealed ? '???' : item.relation}
              </span>
              <ArrowRight className="h-3 w-3 text-slate-400 shrink-0" />
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-teal-900">
                {item.targetLabel}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!editing && (
            <>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                title={isNode ? 'Rename concept' : 'Edit relation'}
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => (isNode ? onDeleteNode?.(item.id) : onDeleteEdge?.(item.id))}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                title={isNode ? 'Delete concept' : 'Delete edge'}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          {inspectedItem.pinned && (
            <button
              type="button"
              onClick={onClear}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              title="Close inspector"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
        {sentences.length === 0 ? (
          <p className="text-xs italic text-slate-400">No source sentence recorded.</p>
        ) : (
          sentences.slice(0, 4).map((s, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-100 bg-slate-50/90 px-2.5 py-2 text-xs leading-relaxed text-slate-700"
            >
              “{highlightTermsInSentence(s, isNode ? highlightTerms : [item.sourceLabel, item.targetLabel])}”
            </div>
          ))
        )}
        {sentences.length > 4 && (
          <p className="flex items-center gap-1 text-[11px] text-slate-400 px-1">
            <Sparkles className="h-3 w-3" /> +{sentences.length - 4} more supporting sentences
          </p>
        )}
      </div>
    </div>
  );
}
