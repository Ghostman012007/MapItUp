import dagre from '@dagrejs/dagre';

export const TIER_CONFIG = {
  core: {
    key: 'core',
    label: 'Core Concept',
    width: 216,
    height: 64,
  },
  main: {
    key: 'main',
    label: 'Main Topic',
    width: 188,
    height: 54,
  },
  sub: {
    key: 'sub',
    label: 'Sub-Concept',
    width: 166,
    height: 48,
  },
};

/**
 * Compute PageRank + degree centrality scores over the concept graph.
 */
function computeNodeImportance(concepts, triples) {
  const activeIds = new Set();
  for (const t of triples) {
    activeIds.add(t.source);
    activeIds.add(t.target);
  }

  const nodeIds = concepts.filter((c) => activeIds.has(c.id)).map((c) => c.id);
  const n = nodeIds.length;
  if (n === 0) return new Map();

  const neighbors = new Map();
  const degree = new Map();
  for (const id of nodeIds) {
    neighbors.set(id, new Set());
    degree.set(id, 0);
  }

  for (const t of triples) {
    if (!neighbors.has(t.source) || !neighbors.has(t.target) || t.source === t.target) continue;
    neighbors.get(t.source).add(t.target);
    neighbors.get(t.target).add(t.source);
    degree.set(t.source, degree.get(t.source) + 1);
    degree.set(t.target, degree.get(t.target) + 1);
  }

  // Iterative PageRank on undirected concept neighborhood (damping = 0.85)
  const damping = 0.85;
  let ranks = new Map();
  for (const id of nodeIds) ranks.set(id, 1 / n);

  for (let iter = 0; iter < 25; iter++) {
    const nextRanks = new Map();
    let danglingSum = 0;
    for (const id of nodeIds) {
      if (neighbors.get(id).size === 0) {
        danglingSum += ranks.get(id);
      }
    }

    for (const id of nodeIds) {
      let sum = 0;
      for (const nb of neighbors.get(id)) {
        const nbDeg = neighbors.get(nb).size;
        if (nbDeg > 0) {
          sum += ranks.get(nb) / nbDeg;
        }
      }
      nextRanks.set(id, (1 - damping) / n + damping * (sum + danglingSum / n));
    }
    ranks = nextRanks;
  }

  const maxRank = Math.max(...ranks.values(), 1e-9);
  const maxDegree = Math.max(...degree.values(), 1);
  const maxFreq = Math.max(...concepts.map((c) => c.frequency || 1), 1);
  const freqById = new Map(concepts.map((c) => [c.id, c.frequency || 1]));

  const scores = new Map();
  for (const id of nodeIds) {
    const prNorm = (ranks.get(id) || 0) / maxRank;
    const degNorm = (degree.get(id) || 0) / maxDegree;
    const freqNorm = (freqById.get(id) || 1) / maxFreq;
    const combined = 0.55 * prNorm + 0.30 * degNorm + 0.15 * freqNorm;
    scores.set(id, Number(combined.toFixed(4)));
  }

  return scores;
}

/**
 * Prune the raw extracted concepts & triples to `maxConcepts` while keeping the graph connected
 * and eliminating isolated noise nodes.
 */
export function buildRankedGraph(rawConcepts, rawTriples, maxConcepts = 20, direction = 'TB') {
  const conceptById = new Map(rawConcepts.map((c) => [c.id, c]));
  const validTriples = rawTriples.filter(
    (t) => t.source !== t.target && conceptById.has(t.source) && conceptById.has(t.target)
  );

  if (validTriples.length === 0) {
    return {
      nodes: [],
      edges: [],
      triples: [],
      stats: {
        totalExtractedConcepts: rawConcepts.length,
        totalExtractedTriples: rawTriples.length,
        displayedConcepts: 0,
        displayedTriples: 0,
      },
    };
  }

  const importanceScores = computeNodeImportance(rawConcepts, validTriples);
  const rankedIds = Array.from(importanceScores.keys()).sort(
    (a, b) => (importanceScores.get(b) || 0) - (importanceScores.get(a) || 0)
  );

  // Build undirected adjacency for connectivity-aware greedy selection
  const adj = new Map();
  for (const id of rankedIds) adj.set(id, new Set());
  for (const t of validTriples) {
    adj.get(t.source)?.add(t.target);
    adj.get(t.target)?.add(t.source);
  }

  const targetLimit = Math.max(2, Math.min(maxConcepts, rankedIds.length));
  const selected = new Set();

  if (rankedIds.length > 0) {
    selected.add(rankedIds[0]);
  }

  // Greedily add highest-importance nodes connected to already-selected nodes first
  while (selected.size < targetLimit) {
    let bestFrontier = null;
    let bestScore = -1;

    for (const id of selected) {
      for (const nb of adj.get(id) || []) {
        if (!selected.has(nb)) {
          const score = importanceScores.get(nb) || 0;
          if (score > bestScore) {
            bestScore = score;
            bestFrontier = nb;
          }
        }
      }
    }

    if (bestFrontier) {
      selected.add(bestFrontier);
    } else {
      // Jump to highest-ranked unselected node that has at least 1 neighbor we can bring along
      const nextSeed = rankedIds.find((id) => !selected.has(id));
      if (!nextSeed) break;
      selected.add(nextSeed);
    }
  }

  // Filter edges to those within selected set, then drop any isolated nodes
  let keptTriples = validTriples.filter((t) => selected.has(t.source) && selected.has(t.target));
  const connectedIds = new Set();
  for (const t of keptTriples) {
    connectedIds.add(t.source);
    connectedIds.add(t.target);
  }

  const finalIds = rankedIds.filter((id) => connectedIds.has(id));
  const nFinal = finalIds.length;

  // Assign tiers: top 15% Core, next 35% Main, remaining 50% Sub-Concept
  const coreCutoff = nFinal > 0 ? Math.max(1, Math.ceil(nFinal * 0.15)) : 0;
  const mainCutoff = nFinal > 0 ? Math.max(coreCutoff, Math.ceil(nFinal * 0.5)) : 0;

  const nodes = finalIds.map((id, idx) => {
    const concept = conceptById.get(id);
    const tier = idx < coreCutoff ? 'core' : idx < mainCutoff ? 'main' : 'sub';
    return {
      id: concept.id,
      label: concept.label,
      tier,
      importance: importanceScores.get(id) || 0,
      frequency: concept.frequency || 1,
      source_sentences: concept.source_sentences || [],
    };
  });

  const nodeLabelById = new Map(nodes.map((n) => [n.id, n.label]));

  // Compute pair multiplicity for parallel / bidirectional edge separation
  const pairSeen = new Map();
  const triples = keptTriples.map((t) => {
    const undirectedKey = [t.source, t.target].sort().join('::');
    const idx = pairSeen.get(undirectedKey) || 0;
    pairSeen.set(undirectedKey, idx + 1);
    return {
      id: t.id,
      source: t.source,
      target: t.target,
      sourceLabel: nodeLabelById.get(t.source) || t.source,
      targetLabel: nodeLabelById.get(t.target) || t.target,
      relation: t.relation,
      source_sentence: t.source_sentence || (t.source_sentences && t.source_sentences[0]) || '',
      source_sentences: t.source_sentences || (t.source_sentence ? [t.source_sentence] : []),
      parallelIndex: idx,
    };
  });

  // Compute total parallel count per undirected pair
  const pairTotals = new Map();
  for (const t of triples) {
    const key = [t.source, t.target].sort().join('::');
    pairTotals.set(key, (pairTotals.get(key) || 0) + 1);
  }
  for (const t of triples) {
    const key = [t.source, t.target].sort().join('::');
    t.parallelTotal = pairTotals.get(key) || 1;
  }

  const layouted = applyDagreLayout(nodes, triples, direction);

  return {
    nodes: layouted.nodes,
    edges: layouted.edges,
    triples,
    stats: {
      totalExtractedConcepts: rawConcepts.length,
      totalExtractedTriples: validTriples.length,
      displayedConcepts: layouted.nodes.length,
      displayedTriples: triples.length,
    },
  };
}

/**
 * Compute node dimensions dynamically based on tier + label length.
 */
export function getNodeDimensions(node) {
  const base = TIER_CONFIG[node.tier] || TIER_CONFIG.sub;
  const charWidth = node.tier === 'core' ? 8.2 : 7.5;
  const estimatedWidth = Math.max(base.width, Math.min(265, Math.ceil(node.label.length * charWidth + 46)));
  const estimatedHeight = node.label.length > 26 ? base.height + 14 : base.height;
  return { width: estimatedWidth, height: estimatedHeight };
}

/**
 * Apply automatic hierarchical layout via Dagre and produce React Flow nodes & edges.
 */
export function applyDagreLayout(nodes, triples, direction = 'TB') {
  if (!nodes || nodes.length === 0) {
    return { nodes: [], edges: [] };
  }

  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: direction,
    nodesep: direction === 'TB' ? 76 : 56,
    ranksep: direction === 'TB' ? 105 : 130,
    edgesep: 38,
    marginx: 32,
    marginy: 32,
  });

  const dimsById = new Map();
  for (const node of nodes) {
    const dims = getNodeDimensions(node);
    dimsById.set(node.id, dims);
    g.setNode(node.id, { width: dims.width, height: dims.height });
  }

  for (const edge of triples) {
    g.setEdge(edge.source, edge.target);
  }

  dagre.layout(g);

  const flowNodes = nodes.map((node) => {
    const pos = g.node(node.id);
    const dims = dimsById.get(node.id);
    return {
      id: node.id,
      type: 'conceptNode',
      position: {
        x: Math.round((pos?.x || 0) - dims.width / 2),
        y: Math.round((pos?.y || 0) - dims.height / 2),
      },
      data: {
        ...node,
        width: dims.width,
        height: dims.height,
        direction,
      },
    };
  });

  const flowEdges = triples.map((t) => ({
    id: t.id,
    source: t.source,
    target: t.target,
    type: 'conceptEdge',
    data: {
      ...t,
      direction,
    },
  }));

  return { nodes: flowNodes, edges: flowEdges };
}
