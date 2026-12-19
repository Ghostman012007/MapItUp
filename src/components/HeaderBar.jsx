import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Share2,
  Search,
  X,
  Brain,
  Download,
  Image as ImageIcon,
  FileCode2,
  FileJson,
  Trophy,
  PanelRight,
} from 'lucide-react';

export default function HeaderBar({
  nodes,
  searchQuery,
  onSearchQueryChange,
  highlightedNodeId,
  onSelectSearchNode,
  quizMode,
  onToggleQuizMode,
  quizStats,
  showTriples,
  onToggleTriples,
  triplesCount,
  onExportPng,
  onExportSvg,
  onExportJson,
}) {
  const [searchFocused, setSearchFocused] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const searchBoxRef = useRef(null);
  const exportRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setSearchFocused(false);
      }
      if (exportRef.current && !exportRef.current.contains(e.target)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const matchingNodes = useMemo(() => {
    if (!nodes || nodes.length === 0) return [];
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? nodes.filter((n) => n.data.label.toLowerCase().includes(q))
      : nodes.slice(0, 8);
    return list.slice(0, 8);
  }, [nodes, searchQuery]);

  const hasMap = nodes && nodes.length > 0;

  return (
    <header className="z-30 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-4 py-2.5">
      {/* Brand */}
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
          <Share2 className="h-4 w-4" />
        </div>
        <span className="text-base font-bold tracking-tight text-slate-900">MapItUp</span>
      </div>

      {/* Clean Right Controls */}
      <div className="flex flex-1 flex-wrap items-center justify-end gap-2 sm:flex-initial">
        {/* Highlight Search Bar */}
        {hasMap && (
          <div ref={searchBoxRef} className="relative w-full sm:w-52 md:w-60 order-4 sm:order-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                onSearchQueryChange(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Find & highlight concept..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
            {(searchQuery || highlightedNodeId) && (
              <button
                type="button"
                onClick={() => {
                  onSearchQueryChange('');
                  onSelectSearchNode(null);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                title="Clear highlight"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}

            {searchFocused && matchingNodes.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg z-50">
                {matchingNodes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      onSelectSearchNode(n.id);
                      onSearchQueryChange(n.data.label);
                      setSearchFocused(false);
                    }}
                    className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-indigo-50 ${
                      highlightedNodeId === n.id
                        ? 'bg-indigo-50 font-semibold text-indigo-700'
                        : 'text-slate-700'
                    }`}
                  >
                    <span className="truncate">{n.data.label}</span>
                    <span className="ml-2 shrink-0 text-[10px] uppercase text-slate-400">
                      {n.data.tier}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Quiz Mode Toggle */}
        <button
          type="button"
          disabled={!hasMap}
          onClick={onToggleQuizMode}
          className={`order-1 sm:order-2 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
            quizMode
              ? 'border-amber-400 bg-amber-50 text-amber-900'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
          title="Hide ~35% of edge labels to test yourself"
        >
          <Brain className={`h-3.5 w-3.5 ${quizMode ? 'text-amber-600' : 'text-slate-500'}`} />
          <span>Quiz</span>
          {quizMode && quizStats.total > 0 && (
            <span className="ml-0.5 inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-800">
              <Trophy className="h-2.5 w-2.5" />
              {quizStats.correct}/{quizStats.total}
            </span>
          )}
        </button>

        {/* Desktop Triples Drawer Toggle */}
        <button
          type="button"
          onClick={onToggleTriples}
          className={`hidden lg:inline-flex order-2 sm:order-3 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
            showTriples
              ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
          title="Show or hide key links list"
        >
          <PanelRight className="h-3.5 w-3.5" />
          <span>Key Links{triplesCount > 0 ? ` (${triplesCount})` : ''}</span>
        </button>

        {/* Export Menu */}
        <div ref={exportRef} className="relative order-3 sm:order-4">
          <button
            type="button"
            disabled={!hasMap}
            onClick={() => setExportMenuOpen((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            <span>Export</span>
          </button>

          {exportMenuOpen && hasMap && (
            <div className="absolute right-0 top-full mt-1 w-40 rounded-xl border border-slate-200 bg-white p-1 shadow-lg z-50">
              <button
                type="button"
                onClick={() => {
                  onExportPng();
                  setExportMenuOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50"
              >
                <ImageIcon className="h-3.5 w-3.5 text-indigo-500" />
                PNG Image
              </button>
              <button
                type="button"
                onClick={() => {
                  onExportSvg();
                  setExportMenuOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50"
              >
                <FileCode2 className="h-3.5 w-3.5 text-teal-600" />
                SVG Vector
              </button>
              <button
                type="button"
                onClick={() => {
                  onExportJson();
                  setExportMenuOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50"
              >
                <FileJson className="h-3.5 w-3.5 text-amber-600" />
                JSON Data
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
