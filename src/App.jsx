import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  ReactFlowProvider,
  useNodesState,
  useEdgesState,
} from '@xyflow/react';
import { FileText, Network, ListTree } from 'lucide-react';
import HeaderBar from './components/HeaderBar.jsx';
import InputPanel from './components/InputPanel.jsx';
import ConceptMapCanvas from './components/ConceptMapCanvas.jsx';
import TriplesPanel from './components/TriplesPanel.jsx';
import { extractTextFromPdf } from './nlp/pdfExtractor.js';
import { cleanTextbookText, splitIntoSentences } from './nlp/textCleaner.js';
import { extractWithOfflineNlp } from './nlp/offlineExtractor.js';
import { extractWithLlm } from './nlp/llmExtractor.js';
import { buildRankedGraph, applyDagreLayout } from './graph/graphBuilder.js';
import { exportMapAsJson, exportMapAsSvg, exportMapAsPng } from './utils/exportMap.js';

function MapItUpWorkspace() {
  // Input & extraction settings
  const [rawText, setRawText] = useState('');
  const [extractionMode, setExtractionMode] = useState('offline'); // 'offline' | 'llm'
  const [llmConfig, setLlmConfig] = useState({
    provider: 'gemini',
    apiKey: '',
    model: 'gemini-2.5-flash',
    baseUrl: 'https://api.openai.com/v1',
  });
  const [maxConcepts, setMaxConcepts] = useState(20);
  const [direction, setDirection] = useState('TB');

  // Processing status & errors
  const [isProcessing, setIsProcessing] = useState(false);
  const [pdfProgress, setPdfProgress] = useState(null);
  const [pdfMeta, setPdfMeta] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  // Full extracted pool (re-filtered instantaneously by slider / edits)
  const [extractedData, setExtractedData] = useState({
    concepts: [],
    triples: [],
    cleanStats: null,
  });

  // Active React Flow nodes/edges (preserve dragged positions)
  const [flowNodes, setFlowNodes, onNodesChange] = useNodesState([]);
  const [flowEdges, setFlowEdges, onEdgesChange] = useEdgesState([]);
  const [activeTriples, setActiveTriples] = useState([]);
  const [graphStats, setGraphStats] = useState(null);

  // Desktop Triples drawer visibility & Mobile/Tablet active tab
  const [showTriplesDesktop, setShowTriplesDesktop] = useState(true);
  const [mobileTab, setMobileTab] = useState('input'); // 'input' | 'map' | 'triples'

  // Inspection & Focus
  const [hoveredItem, setHoveredItem] = useState(null); // { type, id }
  const [pinnedItem, setPinnedItem] = useState(null); // { type, id }
  const [focusRequest, setFocusRequest] = useState(null); // { type, id, nonce }

  // Highlight Search Bar
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedNodeId, setHighlightedNodeId] = useState(null);

  // Revision / Quiz Mode
  const [quizMode, setQuizMode] = useState(false);
  const [quizHiddenIds, setQuizHiddenIds] = useState(() => new Set());
  const [quizResults, setQuizResults] = useState({}); // { edgeId: boolean }

  // Rebuild ranked + Dagre-layouted graph whenever extracted pool, slider, or direction changes
  const rebuildGraph = useCallback(
    (concepts, triples, limit, dir) => {
      const built = buildRankedGraph(concepts, triples, limit, dir);
      setFlowNodes(built.nodes);
      setFlowEdges(built.edges);
      setActiveTriples(built.triples);
      setGraphStats(built.stats);
    },
    [setFlowNodes, setFlowEdges]
  );

  useEffect(() => {
    if (extractedData.concepts.length === 0) {
      setFlowNodes([]);
      setFlowEdges([]);
      setActiveTriples([]);
      setGraphStats(null);
      return;
    }
    rebuildGraph(extractedData.concepts, extractedData.triples, maxConcepts, direction);
  }, [extractedData, maxConcepts, direction, rebuildGraph, setFlowNodes, setFlowEdges]);

  // Run extraction pipeline on raw text or PDF page array
  const runPipeline = useCallback(
    async (inputSource, { mode = extractionMode } = {}) => {
      setErrorMsg('');
      setIsProcessing(true);
      setPinnedItem(null);
      setHoveredItem(null);
      setHighlightedNodeId(null);
      setSearchQuery('');
      setQuizMode(false);
      setQuizHiddenIds(new Set());
      setQuizResults({});

      try {
        const { cleanedText, stats: cStats } = cleanTextbookText(inputSource);
        const sentences = splitIntoSentences(cleanedText);

        if (sentences.length === 0) {
          throw new Error(
            'Could not find enough valid sentences in the input text. Please provide at least a paragraph of textbook content.'
          );
        }

        let result;
        if (mode === 'llm') {
          result = await extractWithLlm(sentences, llmConfig);
        } else {
          result = extractWithOfflineNlp(sentences);
        }

        if (!result.triples || result.triples.length === 0) {
          throw new Error(
            'No directional concept relationships could be extracted from this text. Try providing richer explanatory sentences or switching to LLM Mode.'
          );
        }

        setExtractedData({
          concepts: result.concepts,
          triples: result.triples,
          cleanStats: {
            ...cStats,
            sentenceCount: sentences.length,
          },
        });

        // On mobile/tablet, switch straight to the generated Concept Map tab
        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
          setMobileTab('map');
        }
      } catch (err) {
        setErrorMsg(err?.message || 'Failed to extract concept map.');
      } finally {
        setIsProcessing(false);
      }
    },
    [extractionMode, llmConfig]
  );

  const handleGenerateFromText = useCallback(
    (text) => {
      if (!text || !text.trim()) return;
      runPipeline(text);
    },
    [runPipeline]
  );

  const handleLoadSample = useCallback(
    (sample) => {
      setPdfMeta(null);
      setErrorMsg('');
      setRawText(sample.text);
      runPipeline(sample.text);
    },
    [runPipeline]
  );

  const handlePdfFileSelected = useCallback(
    async (file) => {
      if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
        setErrorMsg('Please upload a valid .pdf file.');
        return;
      }

      setErrorMsg('');
      setIsProcessing(true);
      setPdfProgress({ current: 0, total: 1 });

      try {
        const { pages, numPages } = await extractTextFromPdf(file, (current, total) => {
          setPdfProgress({ current, total });
        });
        setPdfProgress(null);
        setPdfMeta({ name: file.name, numPages });

        const joinedPreview = pages.join('\n\n');
        setRawText(joinedPreview);
        await runPipeline(pages);
      } catch (err) {
        setPdfProgress(null);
        setPdfMeta(null);
        setIsProcessing(false);
        setErrorMsg(err?.message || 'Failed to read PDF file.');
      }
    },
    [runPipeline]
  );

  const handleClearAll = useCallback(() => {
    setRawText('');
    setPdfMeta(null);
    setErrorMsg('');
    setExtractedData({ concepts: [], triples: [], cleanStats: null });
    setPinnedItem(null);
    setHoveredItem(null);
    setHighlightedNodeId(null);
    setSearchQuery('');
    setQuizMode(false);
    setQuizHiddenIds(new Set());
    setQuizResults({});
  }, []);

  // Quick Edit Handlers (synchronized across Graph, Triples Table, and Provenance)
  const handleRenameNode = useCallback((nodeId, newLabel) => {
    setExtractedData((prev) => ({
      ...prev,
      concepts: prev.concepts.map((c) => (c.id === nodeId ? { ...c, label: newLabel } : c)),
    }));
  }, []);

  const handleDeleteNode = useCallback(
    (nodeId) => {
      setExtractedData((prev) => ({
        ...prev,
        concepts: prev.concepts.filter((c) => c.id !== nodeId),
        triples: prev.triples.filter((t) => t.source !== nodeId && t.target !== nodeId),
      }));
      if (pinnedItem?.id === nodeId) setPinnedItem(null);
      if (hoveredItem?.id === nodeId) setHoveredItem(null);
      if (highlightedNodeId === nodeId) {
        setHighlightedNodeId(null);
        setSearchQuery('');
      }
    },
    [pinnedItem, hoveredItem, highlightedNodeId]
  );

  const handleRenameEdge = useCallback((edgeId, newRelation) => {
    setExtractedData((prev) => ({
      ...prev,
      triples: prev.triples.map((t) => (t.id === edgeId ? { ...t, relation: newRelation } : t)),
    }));
  }, []);

  const handleDeleteEdge = useCallback(
    (edgeId) => {
      setExtractedData((prev) => ({
        ...prev,
        triples: prev.triples.filter((t) => t.id !== edgeId),
      }));
      if (pinnedItem?.id === edgeId) setPinnedItem(null);
      if (hoveredItem?.id === edgeId) setHoveredItem(null);
    },
    [pinnedItem, hoveredItem]
  );

  // Re-layout current nodes cleanly with Dagre
  const handleRelayout = useCallback(() => {
    if (flowNodes.length === 0) return;
    const rawNodes = flowNodes.map((n) => n.data);
    const layouted = applyDagreLayout(rawNodes, activeTriples, direction);
    setFlowNodes(layouted.nodes);
    setFlowEdges(layouted.edges);
  }, [flowNodes, activeTriples, direction, setFlowNodes, setFlowEdges]);

  // Highlight Search Bar handler
  const handleSelectSearchNode = useCallback((nodeId) => {
    setHighlightedNodeId(nodeId);
    if (nodeId) {
      setPinnedItem({ type: 'node', id: nodeId });
      setFocusRequest({ type: 'node', id: nodeId, nonce: Date.now() });
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setMobileTab('map');
      }
    }
  }, []);

  // Clicking a triple row focuses that edge in the graph
  const handleSelectTriple = useCallback((triple) => {
    setPinnedItem({ type: 'edge', id: triple.id });
    setFocusRequest({ type: 'edge', id: triple.id, nonce: Date.now() });
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileTab('map');
    }
  }, []);

  // Quiz Mode toggle (~35% random edges hidden)
  const handleToggleQuizMode = useCallback(() => {
    setQuizMode((prev) => {
      const next = !prev;
      if (next && activeTriples.length > 0) {
        const countToHide = Math.max(1, Math.round(activeTriples.length * 0.35));
        const shuffled = [...activeTriples].sort(() => Math.random() - 0.5);
        setQuizHiddenIds(new Set(shuffled.slice(0, countToHide).map((t) => t.id)));
        setQuizResults({});
      } else {
        setQuizHiddenIds(new Set());
        setQuizResults({});
      }
      return next;
    });
  }, [activeTriples]);

  const handleQuizAnswer = useCallback((edgeId, isCorrect) => {
    setQuizResults((prev) => ({
      ...prev,
      [edgeId]: isCorrect,
    }));
  }, []);

  const quizStats = useMemo(() => {
    const total = quizHiddenIds.size;
    const revealed = Object.keys(quizResults).length;
    const correct = Object.values(quizResults).filter(Boolean).length;
    return { total, revealed, correct };
  }, [quizHiddenIds, quizResults]);

  // Compute 1-hop neighborhood highlight sets when search is active
  const highlightSets = useMemo(() => {
    if (!highlightedNodeId) return null;
    const neighborNodes = new Set([highlightedNodeId]);
    const connectedEdges = new Set();

    for (const edge of flowEdges) {
      if (edge.source === highlightedNodeId || edge.target === highlightedNodeId) {
        connectedEdges.add(edge.id);
        neighborNodes.add(edge.source);
        neighborNodes.add(edge.target);
      }
    }
    return { focusedNode: highlightedNodeId, neighborNodes, connectedEdges };
  }, [highlightedNodeId, flowEdges]);

  // Decorate React Flow nodes & edges with highlight state, quiz state, and callbacks
  const renderedNodes = useMemo(() => {
    return flowNodes.map((n) => {
      let highlightState = 'normal';
      if (highlightSets) {
        if (n.id === highlightSets.focusedNode) highlightState = 'focused';
        else if (highlightSets.neighborNodes.has(n.id)) highlightState = 'neighbor';
        else highlightState = 'dimmed';
      } else if (pinnedItem?.type === 'node' && pinnedItem.id === n.id) {
        highlightState = 'focused';
      }

      return {
        ...n,
        data: {
          ...n.data,
          highlightState,
          onHoverNode: (id) => setHoveredItem(id ? { type: 'node', id } : null),
          onRenameNode: handleRenameNode,
          onDeleteNode: handleDeleteNode,
        },
      };
    });
  }, [flowNodes, highlightSets, pinnedItem, handleRenameNode, handleDeleteNode]);

  const renderedEdges = useMemo(() => {
    return flowEdges.map((e) => {
      let highlightState = 'normal';
      if (highlightSets) {
        highlightState = highlightSets.connectedEdges.has(e.id) ? 'focused' : 'dimmed';
      } else if (pinnedItem?.type === 'edge' && pinnedItem.id === e.id) {
        highlightState = 'focused';
      }

      const isHiddenInQuiz = quizMode && quizHiddenIds.has(e.id);
      const hasQuizResult = e.id in quizResults;

      return {
        ...e,
        data: {
          ...e.data,
          highlightState,
          quizHidden: isHiddenInQuiz,
          quizRevealed: hasQuizResult,
          quizCorrect: Boolean(quizResults[e.id]),
          onHoverEdge: (id) => setHoveredItem(id ? { type: 'edge', id } : null),
          onSelectEdge: (id) => setPinnedItem({ type: 'edge', id }),
          onRenameEdge: handleRenameEdge,
          onDeleteEdge: handleDeleteEdge,
          onQuizAnswer: handleQuizAnswer,
        },
      };
    });
  }, [
    flowEdges,
    highlightSets,
    pinnedItem,
    quizMode,
    quizHiddenIds,
    quizResults,
    handleRenameEdge,
    handleDeleteEdge,
    handleQuizAnswer,
  ]);

  // Resolve inspected item (pinned takes priority over hover, or hover shows preview when unpinned)
  const inspectedItem = useMemo(() => {
    const active = hoveredItem || pinnedItem;
    if (!active) return null;
    const isPinned = Boolean(pinnedItem && (!hoveredItem || hoveredItem.id === pinnedItem.id));

    if (active.type === 'node') {
      const node = renderedNodes.find((n) => n.id === active.id);
      if (!node) return null;
      return { type: 'node', data: node.data, pinned: isPinned };
    }
    const edge = renderedEdges.find((e) => e.id === active.id);
    if (!edge) return null;
    return { type: 'edge', data: edge.data, pinned: isPinned };
  }, [hoveredItem, pinnedItem, renderedNodes, renderedEdges]);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-slate-100">
      <HeaderBar
        nodes={renderedNodes}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        highlightedNodeId={highlightedNodeId}
        onSelectSearchNode={handleSelectSearchNode}
        quizMode={quizMode}
        onToggleQuizMode={handleToggleQuizMode}
        quizStats={quizStats}
        showTriples={showTriplesDesktop}
        onToggleTriples={() => setShowTriplesDesktop((p) => !p)}
        triplesCount={activeTriples.length}
        onExportPng={() => exportMapAsPng(renderedNodes, renderedEdges, direction)}
        onExportSvg={() => exportMapAsSvg(renderedNodes, renderedEdges, direction)}
        onExportJson={() => exportMapAsJson(renderedNodes, activeTriples, graphStats)}
      />

      {/* Mobile / Tablet Tab Switcher */}
      <nav className="flex lg:hidden border-b border-slate-200 bg-white px-2 py-1.5 gap-1">
        <button
          type="button"
          onClick={() => setMobileTab('input')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
            mobileTab === 'input'
              ? 'bg-indigo-50 text-indigo-700'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          Input
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('map')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
            mobileTab === 'map'
              ? 'bg-indigo-50 text-indigo-700'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Network className="h-3.5 w-3.5" />
          Concept Map
          {renderedNodes.length > 0 && (
            <span className="rounded-full bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
              {renderedNodes.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('triples')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
            mobileTab === 'triples'
              ? 'bg-indigo-50 text-indigo-700'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <ListTree className="h-3.5 w-3.5" />
          Key Links
          {activeTriples.length > 0 && (
            <span className="rounded-full bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold text-teal-800">
              {activeTriples.length}
            </span>
          )}
        </button>
      </nav>

      {/* Main Responsive Workspace */}
      <main className="flex flex-1 min-h-0 flex-col lg:flex-row overflow-hidden">
        {/* Left Input Panel */}
        <aside
          className={`${
            mobileTab === 'input' ? 'flex' : 'hidden'
          } lg:flex h-full w-full lg:w-[310px] xl:w-[330px] shrink-0 flex-col border-r border-slate-200 overflow-hidden`}
        >
          <InputPanel
            rawText={rawText}
            onRawTextChange={setRawText}
            extractionMode={extractionMode}
            onExtractionModeChange={setExtractionMode}
            llmConfig={llmConfig}
            onLlmConfigChange={setLlmConfig}
            maxConcepts={maxConcepts}
            onMaxConceptsChange={setMaxConcepts}
            onGenerateFromText={handleGenerateFromText}
            onPdfFileSelected={handlePdfFileSelected}
            onLoadSample={handleLoadSample}
            onClearAll={handleClearAll}
            isProcessing={isProcessing}
            pdfProgress={pdfProgress}
            pdfMeta={pdfMeta}
            errorMsg={errorMsg}
            stats={graphStats}
          />
        </aside>

        {/* Right Area: Concept Map + Optional Triples Verification */}
        <div className="flex flex-1 min-h-0 min-w-0 flex-col xl:flex-row overflow-hidden">
          {/* Interactive Concept Map Canvas */}
          <section
            className={`${
              mobileTab === 'map' ? 'flex' : 'hidden'
            } lg:flex flex-1 min-h-0 min-w-0 flex-col relative`}
          >
            <ConceptMapCanvas
              nodes={renderedNodes}
              edges={renderedEdges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              direction={direction}
              onDirectionChange={setDirection}
              onRelayout={handleRelayout}
              inspectedItem={inspectedItem}
              onInspectNode={(id) => setPinnedItem({ type: 'node', id })}
              onInspectEdge={(id) => setPinnedItem({ type: 'edge', id })}
              onHoverNode={(id) => setHoveredItem(id ? { type: 'node', id } : null)}
              onHoverEdge={(id) => setHoveredItem(id ? { type: 'edge', id } : null)}
              onClearInspection={() => setPinnedItem(null)}
              focusRequest={focusRequest}
              onRenameNode={handleRenameNode}
              onDeleteNode={handleDeleteNode}
              onRenameEdge={handleRenameEdge}
              onDeleteEdge={handleDeleteEdge}
            />
          </section>

          {/* Triples Verification Panel */}
          <aside
            className={`${
              mobileTab === 'triples' ? 'flex' : 'hidden'
            } ${
              showTriplesDesktop ? 'lg:flex' : 'lg:hidden'
            } h-full lg:h-60 xl:h-full w-full xl:w-[320px] 2xl:w-[350px] shrink-0 flex-col border-t xl:border-t-0 xl:border-l border-slate-200 overflow-hidden`}
          >
            <TriplesPanel
              triples={activeTriples}
              activeEdgeId={pinnedItem?.type === 'edge' ? pinnedItem.id : null}
              quizMode={quizMode}
              quizHiddenIds={quizHiddenIds}
              quizResults={quizResults}
              onSelectTriple={handleSelectTriple}
              onRenameEdge={handleRenameEdge}
              onDeleteEdge={handleDeleteEdge}
            />
          </aside>
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ReactFlowProvider>
      <MapItUpWorkspace />
    </ReactFlowProvider>
  );
}
