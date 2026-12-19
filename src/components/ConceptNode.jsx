import React, { memo, useState, useEffect, useRef } from 'react';
import { Handle, Position } from '@xyflow/react';
import { Pencil, Trash2, Check, X } from 'lucide-react';

const TIER_STYLES = {
  core: {
    container: 'bg-indigo-600 border-indigo-700 shadow-indigo-600/20 shadow-md',
    title: 'text-white font-semibold text-[13.5px]',
    handle: '!bg-white !border-indigo-700',
    actionBtn: 'text-indigo-100 hover:bg-indigo-500 hover:text-white',
  },
  main: {
    container: 'bg-white border-teal-500 shadow-sm',
    title: 'text-slate-800 font-semibold text-[13px]',
    handle: '!bg-teal-600 !border-white',
    actionBtn: 'text-slate-400 hover:bg-slate-100 hover:text-indigo-600',
  },
  sub: {
    container: 'bg-amber-50/75 border-amber-400 shadow-2xs',
    title: 'text-slate-700 font-medium text-[12.5px]',
    handle: '!bg-amber-500 !border-white',
    actionBtn: 'text-slate-400 hover:bg-amber-100/80 hover:text-indigo-600',
  },
};

function ConceptNode({ id, data, selected }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftLabel, setDraftLabel] = useState(data.label);
  const inputRef = useRef(null);

  useEffect(() => {
    setDraftLabel(data.label);
  }, [data.label]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const style = TIER_STYLES[data.tier] || TIER_STYLES.sub;
  const isHorizontal = data.direction === 'LR';

  const highlightState = data.highlightState || 'normal';
  const ringClass =
    highlightState === 'focused' || selected
      ? 'ring-3 ring-indigo-400/75 ring-offset-2'
      : highlightState === 'neighbor'
      ? 'ring-2 ring-teal-400/75 ring-offset-1'
      : '';

  const opacityClass = highlightState === 'dimmed' ? 'opacity-20 saturate-50' : 'opacity-100';

  const handleSave = (e) => {
    e?.stopPropagation();
    const trimmed = draftLabel.trim();
    if (trimmed && trimmed !== data.label && data.onRenameNode) {
      data.onRenameNode(id, trimmed);
    } else {
      setDraftLabel(data.label);
    }
    setIsEditing(false);
  };

  const handleCancel = (e) => {
    e?.stopPropagation();
    setDraftLabel(data.label);
    setIsEditing(false);
  };

  return (
    <div
      onMouseEnter={() => data.onHoverNode?.(id)}
      onMouseLeave={() => data.onHoverNode?.(null)}
      onDoubleClick={(e) => {
        e.stopPropagation();
        setIsEditing(true);
      }}
      style={{ width: data.width || 176, minHeight: data.height || 48 }}
      className={`group relative flex items-center justify-center rounded-xl border-2 px-3.5 py-2.5 transition-all duration-150 select-none ${style.container} ${ringClass} ${opacityClass}`}
    >
      <Handle
        type="target"
        position={isHorizontal ? Position.Left : Position.Top}
        className={`!h-2.5 !w-2.5 !border-2 ${style.handle}`}
      />

      {/* Subtle Hover Actions */}
      {!isEditing && (
        <div className="absolute -top-2.5 right-1.5 flex items-center gap-0.5 rounded-full border border-slate-200 bg-white px-1 py-0.5 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            title="Rename concept"
            onClick={(e) => {
              e.stopPropagation();
              setIsEditing(true);
            }}
            className="nodrag rounded-full p-0.5 text-slate-500 hover:text-indigo-600"
          >
            <Pencil className="h-2.5 w-2.5" />
          </button>
          <button
            type="button"
            title="Delete concept"
            onClick={(e) => {
              e.stopPropagation();
              data.onDeleteNode?.(id);
            }}
            className="nodrag rounded-full p-0.5 text-slate-500 hover:text-rose-600"
          >
            <Trash2 className="h-2.5 w-2.5" />
          </button>
        </div>
      )}

      {isEditing ? (
        <div className="nodrag flex w-full items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <input
            ref={inputRef}
            type="text"
            value={draftLabel}
            onChange={(e) => setDraftLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSave(e);
              if (e.key === 'Escape') handleCancel(e);
            }}
            className="w-full rounded border border-indigo-300 bg-white px-1.5 py-0.5 text-xs font-medium text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="button"
            onClick={handleSave}
            className="rounded bg-indigo-600 p-0.5 text-white hover:bg-indigo-700"
            title="Save"
          >
            <Check className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={handleCancel}
            className="rounded bg-slate-200 p-0.5 text-slate-700 hover:bg-slate-300"
            title="Cancel"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ) : (
        <div className={`text-center leading-snug break-words ${style.title}`}>
          {data.label}
        </div>
      )}

      <Handle
        type="source"
        position={isHorizontal ? Position.Right : Position.Bottom}
        className={`!h-2.5 !w-2.5 !border-2 ${style.handle}`}
      />
    </div>
  );
}

export default memo(ConceptNode);
