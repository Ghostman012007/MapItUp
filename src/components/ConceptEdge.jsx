import React, { memo, useState, useEffect, useRef } from 'react';
import { BaseEdge, EdgeLabelRenderer, getBezierPath } from '@xyflow/react';
import { HelpCircle, Pencil, Trash2, Check, X, Eye } from 'lucide-react';

function ConceptEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftRelation, setDraftRelation] = useState(data?.relation || '');
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizGuess, setQuizGuess] = useState('');
  const [quizFeedback, setQuizFeedback] = useState(null); // null | 'wrong' | 'correct'
  const inputRef = useRef(null);
  const quizInputRef = useRef(null);

  useEffect(() => {
    setDraftRelation(data?.relation || '');
  }, [data?.relation]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  useEffect(() => {
    if (quizOpen && quizInputRef.current) {
      quizInputRef.current.focus();
    }
  }, [quizOpen]);

  // Offset parallel or bidirectional edges cleanly so arrows & labels don't overlap
  const parallelIdx = data?.parallelIndex || 0;
  const parallelTotal = data?.parallelTotal || 1;
  const isHorizontal = data?.direction === 'LR';
  const offsetStep = parallelTotal > 1 ? (parallelIdx - (parallelTotal - 1) / 2) * 26 : 0;

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX: sourceX + (isHorizontal ? 0 : offsetStep * 0.35),
    sourceY: sourceY + (isHorizontal ? offsetStep * 0.35 : 0),
    sourcePosition,
    targetX: targetX + (isHorizontal ? 0 : offsetStep * 0.35),
    targetY: targetY + (isHorizontal ? offsetStep * 0.35 : 0),
    targetPosition,
  });

  const adjustedLabelX = labelX + (isHorizontal ? 0 : offsetStep * 0.65);
  const adjustedLabelY = labelY + (isHorizontal ? offsetStep * 0.65 : 0);

  const highlightState = data?.highlightState || 'normal'; // 'normal' | 'focused' | 'dimmed'
  const isQuizHidden = Boolean(data?.quizHidden && !data?.quizRevealed);
  const isQuizCorrect = Boolean(data?.quizRevealed && data?.quizCorrect);
  const isQuizWasHidden = Boolean(data?.quizRevealed);

  const strokeColor =
    highlightState === 'focused' || selected
      ? '#4f46e5'
      : isQuizHidden
      ? '#d97706'
      : isQuizCorrect
      ? '#059669'
      : '#64748b';

  const strokeWidth = highlightState === 'focused' || selected ? 2.6 : 1.8;
  const opacity = highlightState === 'dimmed' ? 0.18 : 1;

  const saveEdit = (e) => {
    e?.stopPropagation();
    const trimmed = draftRelation.trim();
    if (trimmed && trimmed !== data?.relation) {
      data?.onRenameEdge?.(id, trimmed);
    } else {
      setDraftRelation(data?.relation || '');
    }
    setIsEditing(false);
  };

  const handleQuizSubmit = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const guess = quizGuess.trim().toLowerCase();
    const actual = (data?.relation || '').trim().toLowerCase();
    if (!guess) return;

    // Accept exact match or strong semantic overlap (same core verb word)
    const guessWords = new Set(guess.split(/\s+/).filter((w) => w.length > 2));
    const actualWords = actual.split(/\s+/).filter((w) => w.length > 2);
    const hasCoreMatch =
      guess === actual ||
      actual.includes(guess) ||
      (actualWords.length > 0 && actualWords.some((w) => guessWords.has(w)));

    if (hasCoreMatch) {
      setQuizFeedback('correct');
      data?.onQuizAnswer?.(id, true);
      setQuizOpen(false);
      setQuizGuess('');
    } else {
      setQuizFeedback('wrong');
    }
  };

  const handleQuizReveal = (e) => {
    e.stopPropagation();
    data?.onQuizAnswer?.(id, false);
    setQuizOpen(false);
    setQuizGuess('');
    setQuizFeedback(null);
  };

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={
          highlightState === 'focused' || selected
            ? 'url(#mapitup-arrow-active)'
            : 'url(#mapitup-arrow-default)'
        }
        style={{
          stroke: strokeColor,
          strokeWidth,
          opacity,
          transition: 'opacity 150ms ease, stroke 150ms ease',
        }}
      />

      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${adjustedLabelX}px,${adjustedLabelY}px)`,
            pointerEvents: 'all',
            opacity,
          }}
          className="nodrag nopan group z-10"
          onMouseEnter={() => data?.onHoverEdge?.(id)}
          onMouseLeave={() => data?.onHoverEdge?.(null)}
          onClick={(e) => {
            e.stopPropagation();
            data?.onSelectEdge?.(id);
          }}
        >
          {isEditing ? (
            <div className="flex items-center gap-1 rounded-full border border-indigo-400 bg-white px-2 py-0.5 shadow-md">
              <input
                ref={inputRef}
                type="text"
                value={draftRelation}
                onChange={(e) => setDraftRelation(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveEdit(e);
                  if (e.key === 'Escape') {
                    setDraftRelation(data?.relation || '');
                    setIsEditing(false);
                  }
                }}
                className="w-28 text-center text-[11px] font-medium text-slate-800 outline-none"
              />
              <button
                type="button"
                onClick={saveEdit}
                className="rounded-full bg-indigo-600 p-0.5 text-white hover:bg-indigo-700"
              >
                <Check className="h-2.5 w-2.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDraftRelation(data?.relation || '');
                  setIsEditing(false);
                }}
                className="rounded-full bg-slate-200 p-0.5 text-slate-700 hover:bg-slate-300"
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </div>
          ) : isQuizHidden ? (
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setQuizOpen((prev) => !prev);
                  setQuizFeedback(null);
                }}
                className="inline-flex items-center gap-1 rounded-full border-2 border-amber-500 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 shadow-sm hover:bg-amber-100 transition-colors"
                title="Click to test your recall or reveal answer"
              >
                <HelpCircle className="h-3 w-3 text-amber-600" />
                <span>???</span>
              </button>

              {quizOpen && (
                <form
                  onSubmit={handleQuizSubmit}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute left-1/2 bottom-full mb-2 w-56 -translate-x-1/2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xl z-50"
                >
                  <div className="mb-1.5 text-[11px] font-semibold text-slate-700">
                    What connects <span className="text-indigo-700">{data?.sourceLabel}</span> →{' '}
                    <span className="text-teal-700">{data?.targetLabel}</span>?
                  </div>
                  <input
                    ref={quizInputRef}
                    type="text"
                    value={quizGuess}
                    onChange={(e) => {
                      setQuizGuess(e.target.value);
                      setQuizFeedback(null);
                    }}
                    placeholder="Type relation..."
                    className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                  />
                  {quizFeedback === 'wrong' && (
                    <p className="mt-1 text-[10.5px] font-medium text-rose-600">
                      Not quite — try again or reveal the answer.
                    </p>
                  )}
                  <div className="mt-2 flex items-center justify-between gap-1.5">
                    <button
                      type="submit"
                      className="flex-1 rounded-lg bg-indigo-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                    >
                      Check
                    </button>
                    <button
                      type="button"
                      onClick={handleQuizReveal}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Eye className="h-3 w-3" />
                      Reveal
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <div
              onDoubleClick={(e) => {
                e.stopPropagation();
                setIsEditing(true);
              }}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium shadow-xs transition-all ${
                highlightState === 'focused' || selected
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-200'
                  : isQuizCorrect
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                  : isQuizWasHidden
                  ? 'border-amber-400 bg-amber-50 text-amber-900'
                  : 'border-slate-300 bg-white/95 text-slate-700 hover:border-slate-400'
              }`}
            >
              <span>{data?.relation}</span>
              <span className="hidden group-hover:inline-flex items-center gap-0.5 ml-0.5 border-l border-slate-200 pl-1">
                <button
                  type="button"
                  title="Edit relation label"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsEditing(true);
                  }}
                  className="text-slate-400 hover:text-indigo-600"
                >
                  <Pencil className="h-2.5 w-2.5" />
                </button>
                <button
                  type="button"
                  title="Delete relationship"
                  onClick={(e) => {
                    e.stopPropagation();
                    data?.onDeleteEdge?.(id);
                  }}
                  className="text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-2.5 w-2.5" />
                </button>
              </span>
            </div>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

export default memo(ConceptEdge);
