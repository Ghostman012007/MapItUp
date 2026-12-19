import nlp from 'compromise';

const GENERIC_SINGLE_WORDS = new Set([
  'chapter', 'chapters', 'figure', 'figures', 'fig', 'example', 'examples',
  'section', 'sections', 'page', 'pages', 'table', 'tables', 'diagram', 'diagrams',
  'question', 'questions', 'exercise', 'exercises', 'note', 'notes', 'summary',
  'problem', 'problems', 'definition', 'definitions', 'topic', 'topics',
  'thing', 'things', 'way', 'ways', 'kind', 'kinds', 'type', 'types',
  'form', 'forms', 'part', 'parts', 'case', 'cases', 'order', 'orders',
  'set', 'sets', 'number', 'numbers', 'end', 'ends', 'rate', 'rates',
  'sum', 'sums', 'product', 'products', 'amount', 'amounts', 'value', 'values',
  'result', 'results', 'condition', 'conditions', 'location', 'locations',
  'time', 'times', 'length', 'area', 'period', 'point', 'points', 'step', 'steps',
  'item', 'items', 'group', 'groups', 'list', 'lists', 'line', 'lines',
  'hand', 'side', 'fact', 'reason', 'manner', 'means', 'lot', 'rest',
  'one', 'two', 'three', 'first', 'second', 'third', 'other', 'others',
  'something', 'anything', 'nothing', 'everything', 'someone', 'anyone',
  'it', 'they', 'them', 'this', 'that', 'these', 'those', 'which', 'who', 'what',
  'its', 'their', 'our', 'your', 'his', 'her', 'there', 'here', 'such',
  'opposition', 'flow', 'transfer', 'tail', 'execution', 'mechanism',
]);

const LEADING_STOP_WORDS = new Set([
  'a', 'an', 'the', 'this', 'that', 'these', 'those', 'its', 'their', 'our',
  'your', 'his', 'her', 'my', 'each', 'every', 'any', 'some', 'such', 'no',
  'most', 'many', 'few', 'several', 'various', 'certain', 'other', 'another',
  'same', 'given', 'specific', 'new', 'old', 'high', 'low', 'large', 'small',
  'long', 'short', 'very', 'more', 'less', 'own', 'individual', 'excessive',
  'fundamental', 'basic', 'proper', 'circular', 'uniform', 'remaining', 'next',
  'fixed', 'selected', 'increasing', 'adding', 'decreasing', 'causes', 'making',
]);

const FORBIDDEN_INSIDE_CONCEPT = new Set([
  'and', 'or', 'but', 'until', 'unless', 'while', 'whereas', 'when', 'where',
  'which', 'who', 'whom', 'that', 'what', 'it', 'its', 'they', 'them', 'their',
  'to', 'from', 'into', 'onto', 'upon', 'with', 'without', 'by', 'for', 'in',
  'on', 'at', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'has', 'have', 'had', 'do', 'does', 'did', 'can', 'may', 'will', 'would',
  'should', 'could', 'must', 'behave', 'behaves', 'makes', 'causes', 'allows',
  'increases', 'reduces', 'decreases', 'prevents', 'requires', 'equals', 'shares',
  'consists', 'consist', 'damage', 'damages', 'waiting', 'passes', 'pass',
]);

const QUANTIFIER_OF_PREFIX_RE = /^(?:rate|flow|sum|product|set|number|amount|group|list|series|pair|type|kind|form|part|order|drift|location)\s+of\s+/i;

const SINGULAR_EXCEPTIONS = new Set([
  'process', 'series', 'physics', 'ethics', 'mathematics', 'electronics',
  'mechanics', 'optics', 'thermodynamics', 'dynamics', 'kinetics', 'statistics',
  'analysis', 'basis', 'axis', 'thesis', 'hypothesis', 'synthesis', 'crisis',
  'diagnosis', 'status', 'apparatus', 'corpus', 'genus', 'radius', 'focus',
  'bus', 'gas', 'bias', 'lens', 'class', 'mass', 'loss', 'pass', 'cross',
  'stress', 'progress', 'access', 'address', 'express', 'excess', 'success',
  'volt', 'ampere', 'ohms', 'amperes', 'volts', 'watts', 'hertz',
]);

const KNOWN_ACRONYMS = new Set([
  'CPU', 'GPU', 'RAM', 'ROM', 'ALU', 'OS', 'I/O', 'IO', 'FCFS', 'SJF', 'SRTF',
  'RR', 'FIFO', 'LIFO', 'LRU', 'DC', 'AC', 'LED', 'EMF', 'PCB', 'API', 'HTTP',
  'TCP', 'UDP', 'IP', 'DNS', 'SQL', 'HTML', 'CSS', 'DNA', 'RNA', 'ATP', 'ADP',
  'PH', 'UV', 'IR', 'RF', 'AM', 'FM', 'MOSFET', 'BJT', 'CMOS', 'VLSI', 'PID',
]);

const AUX_OR_ADVERB_FILLERS = new Set([
  'also', 'often', 'usually', 'generally', 'typically', 'always', 'sometimes',
  'gradually', 'directly', 'significantly', 'simply', 'actually', 'only',
  'just', 'even', 'still', 'already', 'then', 'thus', 'therefore', 'however',
  'can', 'may', 'might', 'could', 'would', 'should', 'must', 'will', 'shall',
]);

function singularizeWord(word) {
  const lower = word.toLowerCase();
  if (lower.length <= 3 || SINGULAR_EXCEPTIONS.has(lower)) {
    return lower;
  }
  if (lower.endsWith("'s") || lower.endsWith('’s')) {
    return lower;
  }
  if (lower.endsWith('sses') || lower.endsWith('xes') || lower.endsWith('ches') || lower.endsWith('shes')) {
    return lower.slice(0, -2);
  }
  if (lower.endsWith('ies') && lower.length > 4) {
    return lower.slice(0, -3) + 'y';
  }
  if (lower.endsWith('ves') && lower.length > 4) {
    return lower.slice(0, -3) + 'f';
  }
  if (lower.endsWith('ses') && !lower.endsWith('ss')) {
    if (lower === 'processes' || lower === 'buses' || lower === 'gases' || lower === 'lenses') {
      return lower.slice(0, -2);
    }
    return lower.slice(0, -1);
  }
  if (lower.endsWith('s') && !lower.endsWith('ss') && !lower.endsWith('us') && !lower.endsWith('is')) {
    return lower.slice(0, -1);
  }
  return lower;
}

export function canonicalizeConceptKey(phrase) {
  const cleaned = phrase
    .replace(/[“”"`]/g, '')
    .replace(/’/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';

  const words = cleaned.split(' ').filter(Boolean);
  while (words.length > 1 && LEADING_STOP_WORDS.has(words[0].toLowerCase())) {
    words.shift();
  }
  if (words.length === 0) return '';

  const lastIdx = words.length - 1;
  const lastWord = words[lastIdx];
  const isAcronym = /^[A-Z0-9/&-]{2,}$/.test(lastWord);
  if (!isAcronym) {
    words[lastIdx] = singularizeWord(lastWord);
  }

  return words.map((w) => w.toLowerCase()).join(' ');
}

export function formatConceptLabel(rawOrCanonical) {
  const words = rawOrCanonical.trim().split(/\s+/).filter(Boolean);
  const lowercaseJoiners = new Set(['of', 'in', 'on', 'to', 'for', 'and', 'or', 'the', 'a', 'an', 'with', 'by']);

  return words
    .map((word, idx) => {
      if (word.includes('-')) {
        return word
          .split('-')
          .map((sub) => formatSingleToken(sub, idx === 0))
          .join('-');
      }
      return formatSingleToken(word, idx === 0, lowercaseJoiners);
    })
    .join(' ');
}

function formatSingleToken(token, isFirst, lowercaseJoiners = new Set()) {
  const upper = token.toUpperCase();
  if (KNOWN_ACRONYMS.has(upper) || /^[A-Z]{2,5}$/.test(token)) {
    return upper;
  }
  const possMatch = token.match(/^([a-zA-Z]+)(['’]s)$/i);
  if (possMatch) {
    const base = possMatch[1];
    return base.charAt(0).toUpperCase() + base.slice(1).toLowerCase() + "'s";
  }
  const lower = token.toLowerCase();
  if (!isFirst && lowercaseJoiners.has(lower)) {
    return lower;
  }
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/**
 * Strip noise, verbs, pronouns, and prepositions from candidate noun phrases.
 */
function cleanCandidatePhrase(raw) {
  if (!raw) return null;
  let text = raw
    .replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9)]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  // Remove trailing parenthetical if incomplete, or extract "(ACRO)" cleanly elsewhere
  text = text.replace(/\s*\([^)]{0,20}\)\s*$/g, '').trim();
  text = text.replace(QUANTIFIER_OF_PREFIX_RE, '').trim();

  const words = text.split(' ').filter(Boolean);

  while (words.length > 0 && (LEADING_STOP_WORDS.has(words[0].toLowerCase()) || FORBIDDEN_INSIDE_CONCEPT.has(words[0].toLowerCase()))) {
    words.shift();
  }
  while (words.length > 0 && (LEADING_STOP_WORDS.has(words[words.length - 1].toLowerCase()) || FORBIDDEN_INSIDE_CONCEPT.has(words[words.length - 1].toLowerCase()))) {
    words.pop();
  }

  if (words.length === 0 || words.length > 4) return null;
  if (words.some((w) => FORBIDDEN_INSIDE_CONCEPT.has(w.toLowerCase()))) return null;
  if (words.every((w) => /^\d+(\.\d+)?$/.test(w))) return null;

  const joined = words.join(' ');
  if (joined.length < 2) return null;

  const canonical = canonicalizeConceptKey(joined);
  if (!canonical || canonical.length < 2) return null;

  const canonicalWords = canonical.split(' ');
  if (canonicalWords.length === 1 && GENERIC_SINGLE_WORDS.has(canonicalWords[0])) {
    return null;
  }
  if (canonicalWords.every((w) => GENERIC_SINGLE_WORDS.has(w) || LEADING_STOP_WORDS.has(w))) {
    return null;
  }

  return { surface: joined, canonical };
}

/**
 * Extract normalized concepts using compromise POS chunks and technical-term patterns.
 */
function extractConcepts(sentences) {
  const conceptMap = new Map();

  const registerCandidate = (rawText, sentence) => {
    const cleaned = cleanCandidatePhrase(rawText);
    if (!cleaned) return;

    const { surface, canonical } = cleaned;
    let entry = conceptMap.get(canonical);
    if (!entry) {
      entry = {
        id: canonical.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `c_${conceptMap.size}`,
        canonical,
        label: formatConceptLabel(surface),
        count: 0,
        sentences: new Set(),
        surfaceCounts: new Map(),
      };
      conceptMap.set(canonical, entry);
    }

    entry.count += 1;
    entry.sentences.add(sentence);
    const formatted = formatConceptLabel(surface);
    entry.surfaceCounts.set(formatted, (entry.surfaceCounts.get(formatted) || 0) + 1);
  };

  for (const sentence of sentences) {
    const doc = nlp(sentence);

    // 1. Compromise noun phrases
    for (const np of doc.nouns().out('array')) {
      registerCandidate(np, sentence);
    }

    // 2. Compound noun phrases (Adjectives/Nouns/Acronyms ending in Noun/Acronym)
    for (const m of doc.match('(#Adjective|#Noun|#Acronym)* (#Noun|#Acronym)').out('array')) {
      registerCandidate(m, sentence);
    }

    // 3. Domain-specific technical patterns (possessives, slash acronyms like I/O, hyphenated compounds)
    const techPatterns = [
      /\b[A-Z][a-zA-Z]+['’]s\s+[A-Z][a-zA-Z]+\b/g, // Ohm's Law
      /\b(?:[A-Z]{2,}(?:\/[A-Z]{1,})?)\s+(?:scheduling|burst|operation|queue|device|circuit|energy)\b/gi, // I/O operation, FCFS scheduling
      /\b(?:[a-zA-Z]+-[a-zA-Z]+)(?:\s+[a-zA-Z]+-[a-zA-Z]+|\s+(?:scheduler|scheduling|area|process|circuit|wire|effect|quantum))?\b/gi, // Round-Robin scheduling, short-term scheduler
      /\b(?:context\s+switching\s+overhead|waiting\s+time|time\s+quantum|convoy\s+effect|ready\s+queue|waiting\s+queue|power\s+dissipation)\b/gi,
    ];
    for (const re of techPatterns) {
      let match;
      while ((match = re.exec(sentence)) !== null) {
        registerCandidate(match[0], sentence);
      }
    }
  }

  for (const entry of conceptMap.values()) {
    let bestLabel = formatConceptLabel(entry.canonical);
    let bestScore = -1;
    for (const [lbl, cnt] of entry.surfaceCounts.entries()) {
      const canonForm = canonicalizeConceptKey(lbl);
      const exactBonus = canonForm === lbl.toLowerCase() ? 0.5 : 0;
      const score = cnt + exactBonus;
      if (score > bestScore) {
        bestScore = score;
        bestLabel = lbl;
      }
    }
    entry.label = bestLabel;
  }

  return conceptMap;
}

/**
 * Split a sentence into clean clauses while expanding shared subjects and resolving simple pronouns ("it").
 */
function splitSentenceIntoClauses(sentence) {
  const majorParts = sentence
    .split(
      /\s*(?:;|,\s+(?:while|whereas|although|though|because|since|so|and)\s+|,\s+provided\s+that\s+|\s+(?:while|whereas|although)\s+)\s*/i
    )
    .map((p) => p.trim())
    .filter((p) => p.length > 8);

  const clauses = [];

  for (const part of majorParts) {
    // Strip introductory setting phrases like "In a series circuit, ..." or "When a process requests X, it ..."
    const whenMatch = part.match(/^(?:When|Whenever|If)\s+(.+?),\s+(.+)$/i);
    if (whenMatch) {
      const condClause = whenMatch[1].trim();
      let mainClause = whenMatch[2].trim();
      clauses.push(condClause);

      // Resolve leading pronoun "it" in mainClause to subject of condClause
      if (/^it\s+/i.test(mainClause)) {
        const condSubj = nlp(condClause).nouns().first().out('text');
        if (condSubj && condSubj.length > 2) {
          mainClause = mainClause.replace(/^it\s+/i, `${condSubj} `);
        }
      }
      clauses.push(mainClause);
      continue;
    }

    const introPrepMatch = part.match(/^(?:In|During|Under|For)\s+(?:a|an|the|each)?\s*([^,]{3,45}),\s+(.+)$/i);
    if (introPrepMatch) {
      const contextPhrase = introPrepMatch[1].trim();
      const mainBody = introPrepMatch[2].trim();
      clauses.push(mainBody);
      // Link context phrase to the main subject cleanly if helpful
      const mainSubj = nlp(mainBody).nouns().first().out('text');
      if (mainSubj && mainSubj.length > 2) {
        clauses.push(`${contextPhrase} includes ${mainSubj}`);
      }
      continue;
    }

    // Handle ", which <verb> ..." relative clause
    const whichMatch = part.match(/^(.+?),\s+which\s+(.+)$/i);
    if (whichMatch) {
      const before = whichMatch[1].trim();
      const after = whichMatch[2].trim();
      clauses.push(before);
      const lastNoun = nlp(before).nouns().last().out('text');
      if (lastNoun) {
        clauses.push(`${lastNoun} ${after}`);
      }
      continue;
    }

    clauses.push(part);
  }

  // Expand shared-subject "NP Verb1 ... and Verb2 ..."
  const expanded = [];
  for (const clause of clauses) {
    const tokens = clause.split(/\s+/);
    const andIdx = tokens.findIndex((t, idx) => idx >= 3 && idx <= tokens.length - 3 && t.toLowerCase() === 'and');
    if (andIdx !== -1) {
      const rightSide = tokens.slice(andIdx + 1).join(' ');
      const rightDoc = nlp(rightSide);
      if (rightDoc.match('^#Adverb? #Verb').found) {
        const leftSide = tokens.slice(0, andIdx).join(' ');
        const firstVerb = nlp(leftSide).verbs().first().out('text');
        if (firstVerb) {
          const verbPos = leftSide.toLowerCase().indexOf(firstVerb.toLowerCase());
          if (verbPos > 2) {
            const subjectPrefix = leftSide.slice(0, verbPos).trim();
            expanded.push(leftSide);
            expanded.push(`${subjectPrefix} ${rightSide}`);
            continue;
          }
        }
      }
    }

    // Expand "by <V-ing> <Obj>" clauses (e.g. "Aging prevents starvation by gradually increasing the priority")
    const byGerundMatch = clause.match(/^(.+?)\s+by\s+(?:[a-z]+ly\s+)?([a-z]+ing\s+.+)$/i);
    if (byGerundMatch) {
      const mainPart = byGerundMatch[1].trim();
      const methodPart = byGerundMatch[2].trim();
      expanded.push(mainPart);
      const subj = nlp(mainPart).nouns().first().out('text');
      if (subj) {
        expanded.push(`${subj} ${methodPart}`);
      }
      continue;
    }

    expanded.push(clause);
  }

  return expanded;
}

function findConceptSpansInClause(clause, conceptMap) {
  const rawTokens = clause.split(/\s+/).filter(Boolean);
  const cleanTokens = rawTokens.map((t) => t.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, ''));

  const spans = [];
  const usedIndices = new Set();

  for (let n = 4; n >= 1; n--) {
    for (let i = 0; i <= cleanTokens.length - n; i++) {
      let overlap = false;
      for (let k = i; k < i + n; k++) {
        if (usedIndices.has(k) || !cleanTokens[k]) {
          overlap = true;
          break;
        }
      }
      if (overlap) continue;

      const sliceText = cleanTokens.slice(i, i + n).join(' ');
      const canon = canonicalizeConceptKey(sliceText);
      if (!canon) continue;

      const concept = conceptMap.get(canon);
      if (concept) {
        spans.push({
          start: i,
          end: i + n - 1,
          concept,
          matchedText: sliceText,
        });
        for (let k = i; k < i + n; k++) {
          usedIndices.add(k);
        }
      }
    }
  }

  spans.sort((a, b) => a.start - b.start);
  return { rawTokens, cleanTokens, spans };
}

function extractRelationPhrase(betweenTokens) {
  if (!betweenTokens || betweenTokens.length === 0) return null;

  const rawJoined = betweenTokens.join(' ');
  if (/[();]/.test(rawJoined)) return null;
  if (rawJoined.includes(',') && !/^,\s*(?:such as|including|like)\b/i.test(rawJoined)) {
    return null;
  }

  const cleanedWords = betweenTokens
    .map((t) => t.replace(/^[^a-zA-Z0-9'-]+|[^a-zA-Z0-9'-]+$/g, ''))
    .filter(Boolean);

  if (cleanedWords.length === 0 || cleanedWords.length > 8) return null;

  const phrase = cleanedWords.join(' ');
  const doc = nlp(phrase);

  const hasVerb = doc.verbs().found;
  const lowerPhrase = phrase.toLowerCase();

  const explicitLinkRe =
    /^(?:is|are|was|were|equals|includes|triggers|prevents|reduces|increases|decreases|allocates|assigns|chooses|selects|passes|measures|causes|requires|depends on|consists of|flows through|enters|returns to|behaves like|suffers from|connects to|converts|driven by|caused by|proportional to|directly proportional to|such as|including|performs|interrupts|allows)\b/i;

  if (!hasVerb && !explicitLinkRe.test(lowerPhrase)) {
    if (/^(?:proportional to|directly proportional to|inversely proportional to|such as|including)$/i.test(lowerPhrase)) {
      return lowerPhrase;
    }
    return null;
  }

  const filtered = cleanedWords.filter((w, idx) => {
    const lw = w.toLowerCase();
    if (
      idx === 0 &&
      (lw === 'that' ||
        lw === 'which' ||
        lw === 'who' ||
        lw === 'to' ||
        lw === 'and' ||
        lw === 'or' ||
        AUX_OR_ADVERB_FILLERS.has(lw))
    ) {
      return false;
    }
    return !AUX_OR_ADVERB_FILLERS.has(lw);
  });

  const finalWords = (filtered.length > 0 ? filtered : cleanedWords).slice(0, 5);
  let relation = finalWords.join(' ').toLowerCase().trim();
  relation = relation.replace(/^(?:and|or|which|that)\s+/i, '').trim();
  relation = relation.replace(/\s+(?:a|an|the|its|their|each|every)$/i, '').trim();

  if (!relation || relation.length < 2) return null;
  if (relation === 'be' || relation === 'being' || relation === 'been') return null;

  return relation;
}

export function extractWithOfflineNlp(sentences) {
  const conceptMap = extractConcepts(sentences);
  const tripleMap = new Map();

  for (const sentence of sentences) {
    const clauses = splitSentenceIntoClauses(sentence);

    for (const clause of clauses) {
      const { rawTokens, spans } = findConceptSpansInClause(clause, conceptMap);
      if (spans.length < 2) continue;

      for (let i = 0; i < spans.length - 1; i++) {
        const left = spans[i];
        const right = spans[i + 1];
        if (left.concept.id === right.concept.id) continue;

        const between = rawTokens.slice(left.end + 1, right.start);
        const relation = extractRelationPhrase(between);

        if (relation) {
          addTriple(tripleMap, left.concept, relation, right.concept, sentence);
        } else if (i === 0 && spans.length >= 3) {
          const nextRight = spans[i + 2];
          if (left.concept.id !== nextRight.concept.id) {
            const bridgeTokens = rawTokens.slice(left.end + 1, nextRight.start);
            if (bridgeTokens.length <= 7) {
              const bridgeRel = extractRelationPhrase(bridgeTokens);
              if (bridgeRel) {
                addTriple(tripleMap, left.concept, bridgeRel, nextRight.concept, sentence);
              }
            }
          }
        }
      }
    }
  }

  const concepts = Array.from(conceptMap.values()).map((c) => ({
    id: c.id,
    label: c.label,
    canonical: c.canonical,
    frequency: c.count,
    source_sentences: Array.from(c.sentences),
  }));

  const pairCounter = new Map();
  const triples = [];
  for (const t of tripleMap.values()) {
    const pairKey = `${t.source}__${t.target}`;
    const count = pairCounter.get(pairKey) || 0;
    if (count >= 2) continue;
    pairCounter.set(pairKey, count + 1);
    triples.push({
      id: t.id,
      source: t.source,
      target: t.target,
      relation: t.relation,
      source_sentence: t.source_sentences[0],
      source_sentences: t.source_sentences,
    });
  }

  return { concepts, triples };
}

function addTriple(tripleMap, sourceConcept, relation, targetConcept, sentence) {
  const normRel = relation.toLowerCase().replace(/\s+/g, ' ').trim();
  const key = `${sourceConcept.id}__${targetConcept.id}__${normRel}`;
  const existing = tripleMap.get(key);
  if (existing) {
    if (!existing.source_sentences.includes(sentence)) {
      existing.source_sentences.push(sentence);
    }
    return;
  }

  tripleMap.set(key, {
    id: `edge_${tripleMap.size + 1}_${sourceConcept.id}_${targetConcept.id}`,
    source: sourceConcept.id,
    target: targetConcept.id,
    relation: normRel,
    source_sentences: [sentence],
  });
}
