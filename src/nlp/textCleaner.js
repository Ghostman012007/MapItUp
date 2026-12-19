/**
 * Text cleaning and sentence segmentation for textbook chapters.
 * Preserves exact original sentence strings for provenance inspection.
 */

const END_SECTION_HEADING_RE =
  /^\s*(?:\d+(?:\.\d+)*\s+)?(?:exercises|review\s+questions|practice\s+problems|problems|study\s+questions|self[- ]test|questions\s+and\s+answers|references|bibliography|further\s+reading|suggested\s+reading|chapter\s+summary|key\s+terms|glossary)\s*:?\s*$/i;

const CAPTION_LINE_RE =
  /^\s*(?:fig(?:ure)?\.?|table|diagram|chart|plate|listing|box|scheme)\s+\d+(?:[.\-]\d+)*[a-z]?\s*(?:[:.\-–—]|$)/i;

const INLINE_REF_RE = /\(\s*(?:see\s+)?(?:fig(?:ure)?\.?|table|eq(?:uation)?\.?|section|sec\.?|chapter|ch\.?)\s*\d+(?:[.\-]\d+)*[a-z]?\s*\)/gi;

const PAGE_NUMBER_LINE_RE =
  /^\s*(?:page\s+\d+(?:\s+of\s+\d+)?|[-–—]?\s*\d{1,4}\s*[-–—]?|\[\s*\d{1,4}\s*\])\s*$/i;

const CHAPTER_BANNER_RE =
  /^\s*(?:chapter|unit|module|lesson)\s+\d+\s*[:.\-–—]?\s*[^\n.]{0,80}$/i;

/**
 * Normalize a header/footer candidate line so page numbers don't prevent matching.
 */
function normalizeHeaderFooter(line) {
  return line
    .trim()
    .replace(/\d+/g, '#')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Detect and remove repeated headers/footers across multi-page PDF text.
 */
function stripRepeatedPageHeadersFooters(pages) {
  if (!Array.isArray(pages) || pages.length < 2) {
    return { pages: pages || [], strippedCount: 0 };
  }

  const edgeCounts = new Map();
  const pageLinesList = pages.map((p) =>
    p
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0)
  );

  for (const lines of pageLinesList) {
    const candidates = new Set();
    const topLines = lines.slice(0, 2);
    const bottomLines = lines.slice(-2);
    for (const line of [...topLines, ...bottomLines]) {
      if (line.length <= 100) {
        candidates.add(normalizeHeaderFooter(line));
      }
    }
    for (const norm of candidates) {
      if (norm) {
        edgeCounts.set(norm, (edgeCounts.get(norm) || 0) + 1);
      }
    }
  }

  const threshold = Math.max(2, Math.ceil(pages.length * 0.4));
  const repeated = new Set();
  for (const [norm, count] of edgeCounts.entries()) {
    if (count >= threshold) {
      repeated.add(norm);
    }
  }

  let strippedCount = 0;
  const cleanedPages = pageLinesList.map((lines) => {
    const kept = lines.filter((line, idx) => {
      const isEdge = idx < 2 || idx >= lines.length - 2;
      if (isEdge && line.length <= 100 && repeated.has(normalizeHeaderFooter(line))) {
        strippedCount += 1;
        return false;
      }
      return true;
    });
    return kept.join('\n');
  });

  return { pages: cleanedPages, strippedCount };
}

/**
 * Clean raw textbook text or multi-page PDF text.
 * @param {string|string[]} input - Raw text or array of per-page strings.
 * @returns {{ cleanedText: string, stats: { rawCharCount: number, cleanedCharCount: number, strippedLinesCount: number, truncatedExercises: boolean } }}
 */
export function cleanTextbookText(input) {
  const isPages = Array.isArray(input);
  const rawText = isPages ? input.join('\n\n') : String(input || '');
  const rawCharCount = rawText.length;

  let strippedLinesCount = 0;
  let workingText = rawText;

  if (isPages) {
    const { pages, strippedCount } = stripRepeatedPageHeadersFooters(input);
    strippedLinesCount += strippedCount;
    workingText = pages.join('\n\n');
  }

  // Rejoin hyphenated line breaks common in PDF extraction
  workingText = workingText.replace(/([a-zA-Z]{2,})-\r?\n([a-z]{2,})/g, '$1$2');

  const rawLines = workingText.split(/\r?\n/);
  const totalLines = rawLines.length;
  const keptLines = [];
  let truncatedExercises = false;

  for (let i = 0; i < totalLines; i++) {
    const line = rawLines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      keptLines.push('');
      continue;
    }

    // Truncate end-of-chapter exercise/review/reference sections if in latter portion of text
    if (i >= Math.floor(totalLines * 0.45) && END_SECTION_HEADING_RE.test(trimmed)) {
      truncatedExercises = true;
      strippedLinesCount += totalLines - i;
      break;
    }

    // Strip standalone page numbers
    if (PAGE_NUMBER_LINE_RE.test(trimmed)) {
      strippedLinesCount += 1;
      continue;
    }

    // Strip figure/table captions (and any immediate continuation line without sentence-ending verb structure)
    if (CAPTION_LINE_RE.test(trimmed)) {
      strippedLinesCount += 1;
      continue;
    }

    // Strip standalone "Chapter 3: Title" banners
    if (CHAPTER_BANNER_RE.test(trimmed) && !trimmed.endsWith('.')) {
      strippedLinesCount += 1;
      continue;
    }

    // Remove inline parenthetical figure/table citations
    const withoutInlineRefs = trimmed.replace(INLINE_REF_RE, '').replace(/\s{2,}/g, ' ').trim();
    if (withoutInlineRefs) {
      keptLines.push(withoutInlineRefs);
    }
  }

  // Merge soft-wrapped lines inside paragraphs while keeping paragraph breaks
  const paragraphs = keptLines
    .join('\n')
    .split(/\n{2,}/)
    .map((para) =>
      para
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .join(' ')
        .replace(/\s{2,}/g, ' ')
        .trim()
    )
    .filter((p) => p.length > 0);

  const cleanedText = paragraphs.join('\n\n');

  return {
    cleanedText,
    stats: {
      rawCharCount,
      cleanedCharCount: cleanedText.length,
      strippedLinesCount,
      truncatedExercises,
    },
  };
}

/**
 * Split cleaned text into sentences while retaining exact original sentence strings.
 * Protects common abbreviations and decimal numbers from false splits.
 * @param {string} text
 * @returns {string[]}
 */
export function splitIntoSentences(text) {
  if (!text || !text.trim()) return [];

  const PLACEHOLDER = '\uE000';
  const protectedAbbrevs = [
    /\b(e\.g|i\.e|etc|vs|dr|prof|mr|mrs|ms|fig|eq|sec|ch|vol|no|al|approx|inc|ltd)\./gi,
    /\b([A-Z])\./g,
    /(\d)\.(\d)/g,
  ];

  // Work paragraph by paragraph so headings/short lines don't bleed into next paragraph
  const paragraphs = text.split(/\n{2,}/);
  const sentences = [];

  for (const para of paragraphs) {
    const trimmedPara = para.trim();
    if (!trimmedPara) continue;

    // Mask periods inside abbreviations and decimals without changing string length
    let masked = trimmedPara;
    masked = masked.replace(protectedAbbrevs[0], (m) => m.slice(0, -1) + PLACEHOLDER);
    masked = masked.replace(protectedAbbrevs[1], (m) => m.slice(0, -1) + PLACEHOLDER);
    masked = masked.replace(protectedAbbrevs[2], `$1${PLACEHOLDER}$2`);

    // Split on sentence-ending punctuation followed by whitespace + uppercase/quote/digit
    const splitRe = /([.!?]+["')\]]*)\s+(?=[A-Z0-9"'(\[])/g;
    let lastIdx = 0;
    let match;

    while ((match = splitRe.exec(masked)) !== null) {
      const endIdx = match.index + match[1].length;
      const originalSlice = trimmedPara.slice(lastIdx, endIdx).trim();
      if (isValidSentence(originalSlice)) {
        sentences.push(originalSlice);
      }
      lastIdx = endIdx;
    }

    const tail = trimmedPara.slice(lastIdx).trim();
    if (isValidSentence(tail)) {
      sentences.push(tail);
    }
  }

  return sentences;
}

function isValidSentence(sentence) {
  if (!sentence || sentence.length < 12) return false;
  // Ignore numbered exercise lines or pure bullet headers
  if (/^\d+\.\s+[A-Z]/.test(sentence) && sentence.endsWith('?')) return false;
  const wordCount = sentence.split(/\s+/).filter(Boolean).length;
  return wordCount >= 4;
}
