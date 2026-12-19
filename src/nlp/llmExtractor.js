import { canonicalizeConceptKey, formatConceptLabel } from './offlineExtractor.js';

const MAX_SENTENCES_FOR_LLM = 140;

function buildPrompt(numberedSentences) {
  return `You are an expert educational knowledge-graph extractor.
Given numbered sentences from a textbook chapter, extract clear, accurate domain concepts and directional (Subject, Relation, Object) triples.

Rules:
1. Extract only factual concepts and relationships explicitly stated in the provided sentences.
2. Keep concept names concise (1-4 words, noun phrases, singular form where natural, preserving acronyms like CPU, FCFS, DC).
3. Keep relation phrases short and directional (1-4 words, e.g., "measures", "is proportional to", "prevents", "allocates", "depends on", "consists of").
4. Every triple MUST include "sentence_index" matching the exact [index] of the sentence it came from.
5. Do not invent facts or create self-loops (subject == object).
6. Return ONLY valid JSON matching this schema:
{
  "triples": [
    {
      "subject": "Concept A",
      "relation": "directional relation",
      "object": "Concept B",
      "sentence_index": 0
    }
  ]
}

Textbook sentences:
${numberedSentences.join('\n')}`;
}

function parseJsonResponse(rawText) {
  if (!rawText) {
    throw new Error('LLM returned an empty response.');
  }
  const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const jsonCandidate = (fenced ? fenced[1] : rawText).trim();
  const parsed = JSON.parse(jsonCandidate);
  if (!parsed || !Array.isArray(parsed.triples)) {
    throw new Error('LLM JSON response did not contain a "triples" array.');
  }
  return parsed.triples;
}

/**
 * Extract concepts and triples using a user-supplied LLM API key (Gemini or OpenAI-compatible).
 * Maps every triple back to exact original chapter sentences via sentence_index.
 *
 * @param {string[]} sentences
 * @param {{ provider: 'gemini' | 'openai', apiKey: string, model?: string, baseUrl?: string }} config
 * @returns {Promise<{ concepts: Array, triples: Array }>}
 */
export async function extractWithLlm(sentences, config) {
  const { provider = 'gemini', apiKey, model, baseUrl } = config || {};

  if (!apiKey || !apiKey.trim()) {
    throw new Error('Please enter an API key to use LLM Extraction mode, or switch to Offline NLP.');
  }

  const slicedSentences = sentences.slice(0, MAX_SENTENCES_FOR_LLM);
  const numbered = slicedSentences.map((s, idx) => `[${idx}] ${s}`);
  const prompt = buildPrompt(numbered);

  let rawResponseText = '';

  if (provider === 'gemini') {
    const geminiModel = (model || 'gemini-2.5-flash').trim();
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      geminiModel
    )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`Gemini API error (${res.status}): ${errBody.slice(0, 220) || res.statusText}`);
    }

    const data = await res.json();
    rawResponseText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  } else {
    const cleanBase = (baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const openaiModel = (model || 'gpt-4o-mini').trim();

    const res = await fetch(`${cleanBase}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: openaiModel,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: 'You extract structured educational concept-map triples strictly as JSON.',
          },
          { role: 'user', content: prompt },
        ],
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new Error(`LLM API error (${res.status}): ${errBody.slice(0, 220) || res.statusText}`);
    }

    const data = await res.json();
    rawResponseText = data?.choices?.[0]?.message?.content || '';
  }

  const rawTriples = parseJsonResponse(rawResponseText);

  const conceptMap = new Map();
  const tripleMap = new Map();

  const ensureConcept = (rawName, sentence) => {
    const canonical = canonicalizeConceptKey(String(rawName || ''));
    if (!canonical || canonical.length < 2) return null;

    let entry = conceptMap.get(canonical);
    if (!entry) {
      entry = {
        id: canonical.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `c_${conceptMap.size}`,
        canonical,
        label: formatConceptLabel(String(rawName).trim()),
        frequency: 0,
        sentences: new Set(),
      };
      conceptMap.set(canonical, entry);
    }
    entry.frequency += 1;
    if (sentence) entry.sentences.add(sentence);
    return entry;
  };

  for (const item of rawTriples) {
    if (!item || !item.subject || !item.object || !item.relation) continue;

    const idx = Number.isInteger(item.sentence_index)
      ? item.sentence_index
      : parseInt(item.sentence_index, 10);
    const exactSentence =
      Number.isFinite(idx) && idx >= 0 && idx < slicedSentences.length
        ? slicedSentences[idx]
        : slicedSentences[0] || '';

    const subjConcept = ensureConcept(item.subject, exactSentence);
    const objConcept = ensureConcept(item.object, exactSentence);
    if (!subjConcept || !objConcept || subjConcept.id === objConcept.id) continue;

    const normRel = String(item.relation).toLowerCase().replace(/\s+/g, ' ').trim();
    if (!normRel) continue;

    const key = `${subjConcept.id}__${objConcept.id}__${normRel}`;
    const existing = tripleMap.get(key);
    if (existing) {
      if (exactSentence && !existing.source_sentences.includes(exactSentence)) {
        existing.source_sentences.push(exactSentence);
      }
    } else {
      tripleMap.set(key, {
        id: `edge_${tripleMap.size + 1}_${subjConcept.id}_${objConcept.id}`,
        source: subjConcept.id,
        target: objConcept.id,
        relation: normRel,
        source_sentence: exactSentence,
        source_sentences: exactSentence ? [exactSentence] : [],
      });
    }
  }

  const concepts = Array.from(conceptMap.values()).map((c) => ({
    id: c.id,
    label: c.label,
    canonical: c.canonical,
    frequency: c.frequency,
    source_sentences: Array.from(c.sentences),
  }));

  const triples = Array.from(tripleMap.values());
  return { concepts, triples };
}
