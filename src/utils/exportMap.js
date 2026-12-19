import { getBezierPath, Position } from '@xyflow/react';

const TIER_PALETTE = {
  core: {
    fill: '#4f46e5',
    stroke: '#4338ca',
    title: '#ffffff',
  },
  main: {
    fill: '#ffffff',
    stroke: '#14b8a6',
    title: '#1e293b',
  },
  sub: {
    fill: '#fffbeb',
    stroke: '#fbbf24',
    title: '#334155',
  },
};

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Export current concept map state as structured JSON.
 */
export function exportMapAsJson(flowNodes, triples, stats, title = 'mapitup-concept-map') {
  const nodes = flowNodes.map((n) => ({
    id: n.id,
    label: n.data.label,
    tier: n.data.tier,
    importance: n.data.importance,
    source_sentences: n.data.source_sentences || [],
  }));

  const edges = triples.map((t) => ({
    id: t.id,
    source: t.source,
    target: t.target,
    relation: t.relation,
    source_sentence: t.source_sentence || '',
  }));

  const payload = {
    app: 'MapItUp',
    exported_at: new Date().toISOString(),
    stats,
    nodes,
    edges,
    triples: edges,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `${title}.json`);
}

/**
 * Build a crisp standalone SVG document string from the current React Flow nodes & edges.
 */
export function buildConceptMapSvg(flowNodes, flowEdges, direction = 'TB') {
  if (!flowNodes || flowNodes.length === 0) return '';

  const nodeMap = new Map();
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of flowNodes) {
    const w = n.measured?.width || n.data?.width || 180;
    const h = n.measured?.height || n.data?.height || 54;
    const x = n.position.x;
    const y = n.position.y;
    nodeMap.set(n.id, { ...n, x, y, w, h });
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h);
  }

  const padding = 64;
  const vbX = minX - padding;
  const vbY = minY - padding;
  const vbW = Math.max(400, maxX - minX + padding * 2);
  const vbH = Math.max(300, maxY - minY + padding * 2);

  const isHorizontal = direction === 'LR';
  const sourcePos = isHorizontal ? Position.Right : Position.Bottom;
  const targetPos = isHorizontal ? Position.Left : Position.Top;

  const edgeSvgParts = [];
  for (const edge of flowEdges) {
    const src = nodeMap.get(edge.source);
    const tgt = nodeMap.get(edge.target);
    if (!src || !tgt) continue;

    const sx = isHorizontal ? src.x + src.w : src.x + src.w / 2;
    const sy = isHorizontal ? src.y + src.h / 2 : src.y + src.h;
    const tx = isHorizontal ? tgt.x : tgt.x + tgt.w / 2;
    const ty = isHorizontal ? tgt.y + tgt.h / 2 : tgt.y;

    const parallelIdx = edge.data?.parallelIndex || 0;
    const parallelTotal = edge.data?.parallelTotal || 1;
    const offsetStep = parallelTotal > 1 ? (parallelIdx - (parallelTotal - 1) / 2) * 26 : 0;

    const [path, labelX, labelY] = getBezierPath({
      sourceX: sx + (isHorizontal ? 0 : offsetStep * 0.4),
      sourceY: sy + (isHorizontal ? offsetStep * 0.4 : 0),
      sourcePosition: sourcePos,
      targetX: tx + (isHorizontal ? 0 : offsetStep * 0.4),
      targetY: ty + (isHorizontal ? offsetStep * 0.4 : 0),
      targetPosition: targetPos,
    });

    const relText = edge.data?.relation || '';
    const pillW = Math.max(44, relText.length * 6.5 + 18);
    const pillH = 22;
    const adjustedLabelY = labelY + (isHorizontal ? offsetStep * 0.55 : 0);
    const adjustedLabelX = labelX + (isHorizontal ? 0 : offsetStep * 0.55);

    edgeSvgParts.push(`
      <g>
        <path d="${path}" fill="none" stroke="#64748b" stroke-width="1.8" marker-end="url(#mapitup-arrow)" />
        <rect x="${adjustedLabelX - pillW / 2}" y="${adjustedLabelY - pillH / 2}" width="${pillW}" height="${pillH}" rx="11" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2" />
        <text x="${adjustedLabelX}" y="${adjustedLabelY + 4}" text-anchor="middle" font-family="Inter, Segoe UI, sans-serif" font-size="11" font-weight="500" fill="#334155">${escapeXml(relText)}</text>
      </g>
    `);
  }

  const nodeSvgParts = [];
  for (const n of nodeMap.values()) {
    const style = TIER_PALETTE[n.data?.tier] || TIER_PALETTE.sub;
    const label = n.data?.label || n.id;

    nodeSvgParts.push(`
      <g transform="translate(${n.x}, ${n.y})">
        <rect x="0" y="2" width="${n.w}" height="${n.h}" rx="12" fill="#0f172a" fill-opacity="0.06" />
        <rect x="0" y="0" width="${n.w}" height="${n.h}" rx="12" fill="${style.fill}" stroke="${style.stroke}" stroke-width="2" />
        <text x="${n.w / 2}" y="${n.h / 2 + 4.5}" text-anchor="middle" font-family="Inter, Segoe UI, sans-serif" font-size="13" font-weight="600" fill="${style.title}">${escapeXml(label)}</text>
      </g>
    `);
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(vbW)}" height="${Math.ceil(vbH)}" viewBox="${vbX} ${vbY} ${vbW} ${vbH}">
  <defs>
    <marker id="mapitup-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#64748b" />
    </marker>
  </defs>
  <rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="#f8fafc" />
  ${edgeSvgParts.join('\n')}
  ${nodeSvgParts.join('\n')}
</svg>`;
}

/**
 * Download concept map as crisp SVG.
 */
export function exportMapAsSvg(flowNodes, flowEdges, direction = 'TB', title = 'mapitup-concept-map') {
  const svgStr = buildConceptMapSvg(flowNodes, flowEdges, direction);
  if (!svgStr) return;
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  triggerDownload(blob, `${title}.svg`);
}

/**
 * Render concept map SVG onto a high-DPI Canvas and download as PNG.
 */
export async function exportMapAsPng(flowNodes, flowEdges, direction = 'TB', title = 'mapitup-concept-map') {
  const svgStr = buildConceptMapSvg(flowNodes, flowEdges, direction);
  if (!svgStr) return;

  const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = (err) => reject(err);
      image.src = url;
    });

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = img.width * scale;
    canvas.height = img.height * scale;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0);

    const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (pngBlob) {
      triggerDownload(pngBlob, `${title}.png`);
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}
