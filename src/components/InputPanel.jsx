import React, { useState, useRef } from 'react';
import {
  FileUp,
  Sparkles,
  AlertCircle,
  Loader2,
  X,
  CheckCircle2,
  Cpu,
  ChevronDown,
} from 'lucide-react';
import { SAMPLE_CHAPTERS } from '../data/sampleChapters.js';

export default function InputPanel({
  rawText,
  onRawTextChange,
  extractionMode,
  onExtractionModeChange,
  llmConfig,
  onLlmConfigChange,
  maxConcepts,
  onMaxConceptsChange,
  onGenerateFromText,
  onPdfFileSelected,
  onLoadSample,
  onClearAll,
  isProcessing,
  pdfProgress,
  pdfMeta,
  errorMsg,
  stats,
}) {
  const [isDragging, setIsDragging] = useState(false);
  const [showAiSettings, setShowAiSettings] = useState(false);
  const fileInputRef = useRef(null);

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      onPdfFileSelected(file);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onPdfFileSelected(file);
    }
    e.target.value = '';
  };

  return (
    <div className="flex h-full flex-col gap-3.5 overflow-y-auto bg-white p-4">
      {/* Sample Quick-Start Chips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-medium text-slate-400 mr-0.5">Samples:</span>
        {SAMPLE_CHAPTERS.map((sample) => (
          <button
            key={sample.id}
            type="button"
            disabled={isProcessing}
            onClick={() => onLoadSample(sample)}
            className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50"
          >
            {sample.title}
          </button>
        ))}
      </div>

      {/* Compact PDF Dropzone */}
      <div>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => !isProcessing && fileInputRef.current?.click()}
          className={`flex cursor-pointer items-center gap-3 rounded-xl border border-dashed px-3.5 py-3 transition-colors ${
            isDragging
              ? 'border-indigo-500 bg-indigo-50/70'
              : 'border-slate-300 bg-slate-50/60 hover:border-indigo-400 hover:bg-slate-50'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            onChange={handleFileChange}
            className="hidden"
          />

          {pdfProgress ? (
            <div className="flex items-center gap-2.5 text-xs font-medium text-indigo-700">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Reading page {pdfProgress.current} of {pdfProgress.total}...</span>
            </div>
          ) : (
            <>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <FileUp className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-700">
                  Upload PDF chapter
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  Drop a file here or click to browse
                </p>
              </div>
            </>
          )}
        </div>

        {pdfMeta && (
          <div className="mt-2 flex items-center justify-between rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] text-emerald-800">
            <span className="flex items-center gap-1.5 truncate font-medium">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span className="truncate">{pdfMeta.name}</span>
            </span>
            <span className="shrink-0 font-mono text-[10.5px] text-emerald-700">
              {pdfMeta.numPages}p
            </span>
          </div>
        )}
      </div>

      {/* Error Message */}
      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
          <p className="leading-relaxed">{errorMsg}</p>
        </div>
      )}

      {/* Chapter Text Box */}
      <div className="flex flex-1 flex-col min-h-[160px]">
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-medium text-slate-600">Chapter Text</label>
          {rawText && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-0.5 text-[11px] text-slate-400 hover:text-rose-600"
            >
              <X className="h-3 w-3" />
              Clear
            </button>
          )}
        </div>

        <textarea
          value={rawText}
          onChange={(e) => onRawTextChange(e.target.value)}
          placeholder="Paste textbook text here, upload a PDF, or pick a sample above..."
          className="flex-1 min-h-[140px] w-full resize-none rounded-xl border border-slate-200 bg-slate-50/40 p-3 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 outline-none focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-100"
        />

        <button
          type="button"
          disabled={isProcessing || !rawText.trim()}
          onClick={() => onGenerateFromText(rawText)}
          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
        >
          {isProcessing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Generate Concept Map
            </>
          )}
        </button>
      </div>

      {/* Simple Concept Limit Slider */}
      <div className="border-t border-slate-100 pt-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs font-medium text-slate-600">Concepts Shown</span>
          <span className="font-mono text-xs font-semibold text-indigo-700">
            {maxConcepts}
          </span>
        </div>

        <input
          type="range"
          min={5}
          max={40}
          step={1}
          value={maxConcepts}
          onChange={(e) => onMaxConceptsChange(Number(e.target.value))}
          className="w-full accent-indigo-600 cursor-pointer"
        />

        {stats && stats.totalExtractedConcepts > 0 && (
          <p className="mt-1 text-[11px] text-slate-400">
            Showing {stats.displayedConcepts} concepts &amp; {stats.displayedTriples} links
          </p>
        )}
      </div>

      {/* Collapsible Extraction Method (Offline NLP vs LLM Mode) */}
      <div className="border-t border-slate-100 pt-2.5">
        <button
          type="button"
          onClick={() => setShowAiSettings((p) => !p)}
          className="flex w-full items-center justify-between text-[11.5px] font-medium text-slate-500 hover:text-slate-800"
        >
          <span className="flex items-center gap-1.5">
            {extractionMode === 'llm' ? (
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            ) : (
              <Cpu className="h-3.5 w-3.5 text-slate-400" />
            )}
            Engine: <strong className="text-slate-700">{extractionMode === 'llm' ? 'LLM (API Key)' : 'Offline NLP'}</strong>
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${showAiSettings ? 'rotate-180' : ''}`}
          />
        </button>

        {showAiSettings && (
          <div className="mt-2.5 space-y-2.5 rounded-xl bg-slate-50 p-2.5">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-0.5">
              <button
                type="button"
                onClick={() => onExtractionModeChange('offline')}
                className={`rounded-md py-1 text-[11px] font-semibold transition-all ${
                  extractionMode === 'offline'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Offline NLP
              </button>
              <button
                type="button"
                onClick={() => onExtractionModeChange('llm')}
                className={`rounded-md py-1 text-[11px] font-semibold transition-all ${
                  extractionMode === 'llm'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                LLM Mode
              </button>
            </div>

            {extractionMode === 'llm' && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={llmConfig.provider}
                    onChange={(e) => {
                      const provider = e.target.value;
                      onLlmConfigChange({
                        ...llmConfig,
                        provider,
                        model: provider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini',
                      });
                    }}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-800 outline-none focus:border-indigo-400"
                  >
                    <option value="gemini">Gemini</option>
                    <option value="openai">OpenAI-Compat</option>
                  </select>
                  <input
                    type="text"
                    value={llmConfig.model}
                    onChange={(e) => onLlmConfigChange({ ...llmConfig, model: e.target.value })}
                    placeholder="Model"
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-800 outline-none focus:border-indigo-400"
                  />
                </div>
                {llmConfig.provider === 'openai' && (
                  <input
                    type="url"
                    value={llmConfig.baseUrl}
                    onChange={(e) => onLlmConfigChange({ ...llmConfig, baseUrl: e.target.value })}
                    placeholder="https://api.openai.com/v1"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-800 outline-none focus:border-indigo-400"
                  />
                )}
                <input
                  type="password"
                  value={llmConfig.apiKey}
                  onChange={(e) => onLlmConfigChange({ ...llmConfig, apiKey: e.target.value })}
                  placeholder={llmConfig.provider === 'gemini' ? 'Gemini API key' : 'API key'}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-800 outline-none focus:border-indigo-400"
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
