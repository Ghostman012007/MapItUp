# MapItUp — Concept Map Generation System from Textbook Chapters

MapItUp is a 100% client-side, responsive React web application that extracts domain concepts and directional `(Subject, Relation, Object)` triples live from textbook chapters (digital PDFs or pasted raw text) and renders an interactive hierarchical concept map alongside a verifiable triples list.

## Features

- **In-Browser PDF & Text Pipeline:** Extracts text locally via `pdfjs-dist`, strips repeated headers/footers, standalone page numbers, figure/table captions, and end-of-chapter exercise sections, and detects scanned image PDFs with no selectable text.
- **Dual Extraction Modes:**
  - **Offline NLP (Default):** Uses `compromise` for noun-phrase extraction, singular/plural normalization, textbook stopword filtering, and clause-level directional triple extraction.
  - **LLM Mode (Optional):** Connects directly from your browser to Google Gemini or an OpenAI-compatible API using your own API key, mapping extracted triples strictly back to exact source sentences.
- **Graph Ranking & Noise Control:** Scores nodes via PageRank + degree centrality into **Core Concept** (top 15%), **Main Topic** (next 35%), and **Sub-Concept** (remaining 50%) tiers, prunes to **5–40** concepts in real time while preserving connectivity, and auto-lays out with `dagre` and `@xyflow/react`.
- **Source Provenance Inspector:** Hovering, clicking, or tapping any node or edge highlights it and displays the exact verbatim sentence(s) from the chapter.
- **Triples Verification Table:** Searchable `(Subject | Relation | Object)` list synchronized with the graph; clicking any row pans to and highlights that edge.
- **Interactive Polish:**
  - **Highlight Search Bar:** Pans to a concept and highlights its 1-hop neighborhood while dimming the rest.
  - **Quiz Mode:** Hides ~35% of edge labels behind `???` badges with answer checking, reveal, and a live score counter.
  - **Quick Edit Controls:** Inline rename or delete any node or edge across both graph and table.
  - **Exports:** Download the concept map as **PNG**, **SVG**, or **JSON**.
- **Responsive Across Devices:** Side-by-side workspace on desktop (`lg`/`xl`) and clean `Input` / `Concept Map` / `Triples` tabs on mobile and tablet screens with touch pan and pinch-zoom.

## Tech Stack

- React 18 + Vite + Tailwind CSS v4
- `@xyflow/react` + `@dagrejs/dagre`
- `pdfjs-dist` + `compromise` + `lucide-react`

## Run Locally

```bash
npm install
npm run dev
```

Build for production (deployable directly to Vercel or GitHub Pages):

```bash
npm run build
npm run preview
```
