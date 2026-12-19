import React, { useEffect, useState, useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useReactFlow,
} from '@xyflow/react';
import {
  Maximize2,
  Map as MapIcon,
  RotateCcw,
  ArrowDownUp,
  ArrowLeftRight,
  Network,
} from 'lucide-react';
import ConceptNode from './ConceptNode.jsx';
import ConceptEdge from './ConceptEdge.jsx';
import ProvenanceInspector from './ProvenanceInspector.jsx';

const nodeTypes = { conceptNode: ConceptNode };
const edgeTypes = { conceptEdge: ConceptEdge };

export default function ConceptMapCanvas({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  direction,
  onDirectionChange,
  onRelayout,
  inspectedItem,
  onInspectNode,
  onInspectEdge,
  onHoverNode,
  onHoverEdge,
  onClearInspection,
  focusRequest,
  onRenameNode,
  onDeleteNode,
  onRenameEdge,
  onDeleteEdge,
}) {
  const { fitView, setCenter } = useReactFlow();
  const [showMinimap, setShowMinimap] = useState(false);

  useEffect(() => {
    if (nodes.length > 0) {
      const timer = setTimeout(() => {
        fitView({ padding: 0.18, duration: 350 });
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [nodes.length, direction, fitView]);

  useEffect(() => {
    if (!focusRequest || nodes.length === 0) return;

    if (focusRequest.type === 'node') {
      const targetNode = nodes.find((n) => n.id === focusRequest.id);
      if (targetNode) {
        const w = targetNode.data?.width || 180;
        const h = targetNode.data?.height || 54;
        setCenter(targetNode.position.x + w / 2, targetNode.position.y + h / 2, {
          zoom: 1.1,
          duration: 420,
        });
      }
    } else if (focusRequest.type === 'edge') {
      const targetEdge = edges.find((e) => e.id === focusRequest.id);
      if (targetEdge) {
        const src = nodes.find((n) => n.id === targetEdge.source);
        const tgt = nodes.find((n) => n.id === targetEdge.target);
        if (src && tgt) {
          const cx =
            (src.position.x + (src.data?.width || 180) / 2 + tgt.position.x + (tgt.data?.width || 180) / 2) /
            2;
          const cy =
            (src.position.y + (src.data?.height || 54) / 2 + tgt.position.y + (tgt.data?.height || 54) / 2) /
            2;
          setCenter(cx, cy, { zoom: 1.0, duration: 420 });
        }
      }
    }
  }, [focusRequest, nodes, edges, setCenter]);

  const minimapNodeColor = useMemo(
    () => (node) => {
      if (node.data?.tier === 'core') return '#4f46e5';
      if (node.data?.tier === 'main') return '#0d9488';
      return '#f59e0b';
    },
    []
  );

  if (nodes.length === 0) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-slate-50/70 p-8 text-center">
        <div className="mb-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <Network className="h-8 w-8 text-indigo-500" />
        </div>
        <h3 className="text-sm font-semibold text-slate-800">Your concept map will appear here</h3>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
          Pick a sample chapter, upload a PDF, or paste textbook text on the left to generate an
          interactive map.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full bg-slate-50">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={(_, node) => onInspectNode?.(node.id)}
        onEdgeClick={(_, edge) => onInspectEdge?.(edge.id)}
        onPaneClick={() => onClearInspection?.()}
        minZoom={0.2}
        maxZoom={2.2}
        panOnDrag
        zoomOnPinch
        zoomOnScroll
        fitView
        proOptions={{ hideAttribution: true }}
      >
        <svg style={{ position: 'absolute', width: 0, height: 0 }}>
          <defs>
            <marker
              id="mapitup-arrow-default"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6.5"
              markerHeight="6.5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#64748b" />
            </marker>
            <marker
              id="mapitup-arrow-active"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#4f46e5" />
            </marker>
          </defs>
        </svg>

        <Background gap={24} size={1} color="#cbd5e1" />
        <Controls position="bottom-right" showInteractive={false} />

        {showMinimap && (
          <MiniMap
            position="bottom-left"
            nodeColor={minimapNodeColor}
            maskColor="rgba(248, 250, 252, 0.72)"
            className="!bg-white/95 !border !border-slate-200 hidden sm:block"
          />
        )}
      </ReactFlow>

      {/* Top-Left Minimal Legend */}
      <div className="pointer-events-auto absolute top-3 left-3 z-20 flex items-center gap-3 rounded-full border border-slate-200/80 bg-white/90 px-3 py-1 text-[11px] font-medium text-slate-600 shadow-2xs backdrop-blur-sm">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
          Core
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-teal-500" />
          Main
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          Sub
        </span>
      </div>

      {/* Top-Right Compact Toolbar */}
      <div className="pointer-events-auto absolute top-3 right-3 z-20 flex items-center gap-0.5 rounded-full border border-slate-200/80 bg-white/90 p-1 shadow-2xs backdrop-blur-sm">
        <button
          type="button"
          onClick={() => onDirectionChange(direction === 'TB' ? 'LR' : 'TB')}
          className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100 hover:text-indigo-600"
          title={direction === 'TB' ? 'Switch to Left-Right layout' : 'Switch to Top-Down layout'}
        >
          {direction === 'TB' ? (
            <ArrowDownUp className="h-3.5 w-3.5" />
          ) : (
            <ArrowLeftRight className="h-3.5 w-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onRelayout}
          className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100 hover:text-indigo-600"
          title="Reset layout"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => fitView({ padding: 0.18, duration: 350 })}
          className="rounded-full p-1.5 text-slate-600 hover:bg-slate-100 hover:text-indigo-600"
          title="Fit map to screen"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setShowMinimap((prev) => !prev)}
          className={`hidden sm:inline-flex rounded-full p-1.5 transition-colors ${
            showMinimap ? 'bg-indigo-50 text-indigo-600' : 'text-slate-600 hover:bg-slate-100'
          }`}
          title="Toggle minimap"
        >
          <MapIcon className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Provenance Inspector Overlay */}
      {inspectedItem && (
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 sm:left-3 sm:right-auto z-30 flex justify-start">
          <ProvenanceInspector
            inspectedItem={inspectedItem}
            onClear={onClearInspection}
            onRenameNode={onRenameNode}
            onDeleteNode={onDeleteNode}
            onRenameEdge={onRenameEdge}
            onDeleteEdge={onDeleteEdge}
          />
        </div>
      )}
    </div>
  );
}
