import React, { useState, useMemo } from 'react';
import { Search, ArrowRight, Pencil, Trash2, Check, X } from 'lucide-react';

export default function TriplesPanel({
  triples,
  activeEdgeId,
  quizMode,
  quizHiddenIds,
  quizResults,
  onSelectTriple,
  onRenameEdge,
  onDeleteEdge,
}) {
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [draftRel, setDraftRel] = useState('');

  const filteredTriples = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return triples;
    return triples.filter(
      (t) =>
        t.sourceLabel.toLowerCase().includes(q) ||
        t.targetLabel.toLowerCase().includes(q) ||
        t.relation.toLowerCase().includes(q) ||
        (t.source_sentence || '').toLowerCase().includes(q)
    );
  }, [triples, query]);

  const startEdit = (e, triple) => {
    e.stopPropagation();
    setEditingId(triple.id);
    setDraftRel(triple.relation);
  };

  const commitEdit = (e, id) => {
    e.stopPropagation();
    const trimmed = draftRel.trim();
    if (trimmed) {
      onRenameEdge?.(id, trimmed);
    }
    setEditingId(null);
  };

  return (
    <div className="flex h-full flex-col bg-white">
      {/* Compact Header + Search */}
      <div className="border-b border-slate-100 px-3.5 py-2.5 space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold text-slate-700">
            Key Links ({filteredTriples.length})
          </h2>
          <span className="text-[10.5px] text-slate-400">Click row to inspect</span>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter key links..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:border-indigo-400 focus:bg-white"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Clean Scannable Triples List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {filteredTriples.length === 0 ? (
          <div className="flex h-full items-center justify-center p-6 text-center text-xs text-slate-400">
            {triples.length === 0
              ? 'No key links yet.'
              : 'No key links match your filter.'}
          </div>
        ) : (
          filteredTriples.map((triple) => {
            const isSelected = activeEdgeId === triple.id;
            const isQuizHidden =
              quizMode && quizHiddenIds?.has(triple.id) && !(triple.id in (quizResults || {}));

            return (
              <div
                key={triple.id}
                onClick={() => onSelectTriple?.(triple)}
                className={`group flex cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 transition-colors ${
                  isSelected
                    ? 'bg-indigo-50/75 border-l-2 border-l-indigo-600'
                    : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex flex-wrap items-center gap-1.5 text-xs min-w-0">
                  <span className="font-medium text-slate-800">{triple.sourceLabel}</span>
                  <ArrowRight className="h-3 w-3 text-slate-300 shrink-0" />

                  {editingId === triple.id ? (
                    <span
                      className="inline-flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="text"
                        value={draftRel}
                        onChange={(e) => setDraftRel(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') commitEdit(e, triple.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        autoFocus
                        className="w-24 rounded border border-indigo-400 bg-white px-1.5 py-0.5 text-[11px] font-medium outline-none"
                      />
                      <button
                        type="button"
                        onClick={(e) => commitEdit(e, triple.id)}
                        className="rounded bg-indigo-600 p-0.5 text-white"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                    </span>
                  ) : (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        isQuizHidden
                          ? 'bg-amber-100 text-amber-800 font-bold'
                          : 'bg-slate-100 text-indigo-700'
                      }`}
                    >
                      {isQuizHidden ? '???' : triple.relation}
                    </span>
                  )}

                  <ArrowRight className="h-3 w-3 text-slate-300 shrink-0" />
                  <span className="font-medium text-teal-800">{triple.targetLabel}</span>
                </div>

                <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0">
                  {!isQuizHidden && (
                    <button
                      type="button"
                      onClick={(e) => startEdit(e, triple)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-indigo-600"
                      title="Edit relation"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteEdge?.(triple.id);
                    }}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Delete link"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
