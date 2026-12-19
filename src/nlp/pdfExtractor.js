import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/**
 * Reconstruct readable lines from PDF.js text content items using baseline Y coordinates.
 */
function reconstructPageText(items) {
  if (!items || items.length === 0) return '';

  const lines = [];
  let currentLine = [];
  let lastY = null;
  let lastRightX = null;

  for (const item of items) {
    if (!('str' in item)) continue;
    const text = item.str;
    const transform = item.transform || [1, 0, 0, 1, 0, 0];
    const x = transform[4];
    const y = transform[5];
    const width = item.width || 0;

    if (lastY !== null && Math.abs(y - lastY) > 4) {
      if (currentLine.length > 0) {
        lines.push(currentLine.join('').trim());
        currentLine = [];
      }
      lastRightX = null;
    }

    if (lastRightX !== null && x - lastRightX > 2 && text && !text.startsWith(' ')) {
      const prev = currentLine[currentLine.length - 1] || '';
      if (prev && !prev.endsWith(' ')) {
        currentLine.push(' ');
      }
    }

    currentLine.push(text);
    lastY = y;
    lastRightX = x + width;

    if (item.hasEOL) {
      lines.push(currentLine.join('').trim());
      currentLine = [];
      lastY = null;
      lastRightX = null;
    }
  }

  if (currentLine.length > 0) {
    lines.push(currentLine.join('').trim());
  }

  return lines.filter((l) => l.length > 0).join('\n');
}

/**
 * Extract per-page text from a digital PDF File in the browser.
 * Detects scanned image PDFs with no selectable text and throws a clear error.
 * @param {File} file
 * @param {(currentPage: number, totalPages: number) => void} [onProgress]
 * @returns {Promise<{ pages: string[], numPages: number }>}
 */
export async function extractTextFromPdf(file, onProgress) {
  if (!file) {
    throw new Error('No PDF file provided.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const numPages = pdf.numPages;

  if (numPages === 0) {
    throw new Error('The uploaded PDF contains zero pages.');
  }

  const pages = [];
  let totalAlphaNum = 0;

  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const pageText = reconstructPageText(textContent.items);
    pages.push(pageText);

    const alphaNumMatches = pageText.match(/[a-zA-Z0-9]/g);
    totalAlphaNum += alphaNumMatches ? alphaNumMatches.length : 0;

    if (typeof onProgress === 'function') {
      onProgress(pageNum, numPages);
    }
  }

  const avgAlphaNumPerPage = totalAlphaNum / numPages;
  if (totalAlphaNum < 60 || (numPages >= 2 && avgAlphaNumPerPage < 25)) {
    throw new Error(
      `This PDF appears to be a scanned image with no selectable text (${totalAlphaNum} readable characters across ${numPages} page${numPages > 1 ? 's' : ''}). Please use a digital text PDF, run OCR first, or paste the chapter text directly.`
    );
  }

  return { pages, numPages };
}
