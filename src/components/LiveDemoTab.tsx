import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileText,
  Loader2,
  Search,
  Upload,
} from 'lucide-react';
import type {
  IndexedDocMeta,
  QAResponsePayload,
} from '../types';
import {
  askQuestionClientSide,
  getSampleDocumentList,
  indexSampleClientSide,
  indexUploadedPdfClientSide,
} from '../lib/ragClient';

const SAMPLE_LIST = getSampleDocumentList();

export function LiveDemoTab() {
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);
  const [indexedDoc, setIndexedDoc] = useState<IndexedDocMeta | null>(null);
  const [indexing, setIndexing] = useState(false);
  const [indexError, setIndexError] = useState<string | null>(null);

  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [askedQuestion, setAskedQuestion] = useState('');
  const [qaResult, setQaResult] = useState<QAResponsePayload | null>(null);
  const [sourceOpen, setSourceOpen] = useState(true);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function handleFileUpload(file: File) {
    setIndexing(true);
    setIndexError(null);
    setAskError(null);
    setQaResult(null);
    setAskedQuestion('');
    setActiveSampleId(null);

    try {
      const meta = await indexUploadedPdfClientSide(file);
      setIndexedDoc(meta);
    } catch (err) {
      setIndexedDoc(null);
      setIndexError(err instanceof Error ? err.message : 'Failed to parse and index PDF.');
    } finally {
      setIndexing(false);
    }
  }

  async function handleLoadSample(sampleId: string) {
    setIndexing(true);
    setIndexError(null);
    setAskError(null);
    setQaResult(null);
    setAskedQuestion('');
    setActiveSampleId(sampleId);

    try {
      const meta = await indexSampleClientSide(sampleId);
      setIndexedDoc(meta);
    } catch (err) {
      setIndexedDoc(null);
      setActiveSampleId(null);
      setIndexError(err instanceof Error ? err.message : 'Failed to index sample document.');
    } finally {
      setIndexing(false);
    }
  }

  async function submitQuestion(overrideQuestion?: string) {
    const query = (overrideQuestion ?? question).trim();
    if (overrideQuestion !== undefined) {
      setQuestion(overrideQuestion);
    }
    if (!indexedDoc) {
      setAskError('Please upload or select a PDF document first.');
      return;
    }
    if (!query) {
      setAskError('Please enter a question before clicking Ask.');
      return;
    }

    setAsking(true);
    setAskError(null);

    try {
      const payload = await askQuestionClientSide(indexedDoc.docId, query);
      setAskedQuestion(query);
      setQaResult(payload);
      setSourceOpen(payload.found);
    } catch (err) {
      setAskError(err instanceof Error ? err.message : 'Failed to query Gemini API.');
    } finally {
      setAsking(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitQuestion();
  }

  const samples = SAMPLE_LIST;
  const activeSample = samples.find((s) => s.id === activeSampleId);

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
          Policy Q and A
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Upload a policy or contract PDF to index pages into overlapping chunks and query it through
          the two-stage anti-hallucination guard (0.35 cosine similarity gate followed by strict
          structured JSON grounding on Gemini 3.5 Flash Lite).
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left Column: Document */}
        <section className="space-y-5 rounded-lg border border-slate-200 bg-white p-6 lg:col-span-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Document</h2>
            <p className="mt-1 text-xs text-slate-500">
              Pages are split into chunks and indexed locally.
            </p>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) void handleFileUpload(dropped);
            }}
            className="flex flex-col items-center justify-center rounded-md border border-dashed border-slate-300 bg-slate-50/70 px-5 py-7 text-center transition-colors hover:border-slate-400"
          >
            <Upload className="h-5 w-5 text-slate-500" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-slate-800">Upload PDF</p>
            <p className="mt-1 text-xs text-slate-500">
              Drag and drop a .pdf policy or contract, or browse from disk
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const picked = e.target.files?.[0];
                if (picked) void handleFileUpload(picked);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={indexing}
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {indexing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Indexing PDF...
                </>
              ) : (
                'Choose PDF File'
              )}
            </button>
          </div>

          {indexError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>{indexError}</span>
            </div>
          )}

          {indexedDoc && (
            <div className="space-y-1.5 rounded-md border border-emerald-200 bg-emerald-50/80 p-3.5">
              <div className="flex items-start gap-2 text-sm font-medium text-emerald-900">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <span className="break-all">{indexedDoc.filename} — Indexed and ready</span>
              </div>
              <div className="pl-6 text-xs text-emerald-800 tabular-nums">
                {indexedDoc.kind === 'pdf' && indexedDoc.sizeBytes !== undefined
                  ? `${(indexedDoc.sizeBytes / 1024).toFixed(1)} KB PDF loaded`
                  : `${indexedDoc.totalPages ?? 0} ${
                      indexedDoc.totalPages === 1 ? 'page' : 'pages'
                    } ready`}
              </div>
            </div>
          )}

          {samples.length > 0 && (
            <div className="border-t border-slate-100 pt-5">
              <p className="text-xs font-medium text-slate-700">
                Or load an exam sample document
              </p>
              <div className="mt-2.5 divide-y divide-slate-100 rounded-md border border-slate-200">
                {samples.map((sample) => {
                  const isActive = indexedDoc?.filename === sample.filename;
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      disabled={indexing}
                      onClick={() => void handleLoadSample(sample.id)}
                      className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors disabled:opacity-50 ${
                        isActive ? 'bg-slate-100/80' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <FileText
                            className="h-3.5 w-3.5 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                          <span className="truncate text-sm font-medium text-slate-900">
                            {sample.filename}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate pl-5 text-xs text-slate-500">
                          {sample.title} · {sample.pagesCount} pages
                        </p>
                      </div>
                      <span className="text-xs font-medium text-slate-600 whitespace-nowrap shrink-0">
                        {isActive ? 'Active' : 'Index'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Right Column: Ask a question */}
        <section className="space-y-6 rounded-lg border border-slate-200 bg-white p-6 lg:col-span-7">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Ask a question</h2>
            <p className="mt-1 text-xs text-slate-500">
              Every answer must cite a verified page number and verbatim quote from the indexed PDF.
            </p>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-3">
            <label
              htmlFor="policy-question-input"
              className="block text-sm font-medium text-slate-700"
            >
              Ask about this document
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                id="policy-question-input"
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="How many days of paid leave do new hires get?"
                className="w-full flex-1 rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
              <button
                type="submit"
                disabled={asking || indexing}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {asking ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Checking...
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" aria-hidden="true" />
                    Ask
                  </>
                )}
              </button>
            </div>
          </form>

          {activeSample && (
            <div className="space-y-1.5 border-t border-slate-100 pt-4">
              <p className="text-xs font-medium text-slate-500">Try a test prompt</p>
              <div className="space-y-1">
                {activeSample.sampleQuestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={asking}
                    onClick={() => void submitQuestion(q)}
                    className="block w-full truncate text-left text-xs text-slate-700 underline decoration-slate-300 underline-offset-4 transition-colors hover:text-slate-950 hover:decoration-slate-900 disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {askError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-md border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>{askError}</span>
            </div>
          )}

          {qaResult ? (
            <div className="space-y-4 border-t border-slate-200 pt-5">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">Q: {askedQuestion}</p>
                <div className="text-xs text-slate-500">
                  Gemini 3.5 Flash Lite · Grounded structured verification
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">Answer</h3>

                {qaResult.found ? (
                  <>
                    <p className="text-sm leading-6 text-slate-800">{qaResult.answer}</p>

                    <div className="rounded-md border border-slate-200 bg-slate-50/70">
                      <button
                        type="button"
                        onClick={() => setSourceOpen((prev) => !prev)}
                        className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-medium text-slate-800 hover:bg-slate-100/70"
                      >
                        <span className="tabular-nums">
                          {qaResult.page_number !== null
                            ? `Source • page ${qaResult.page_number}`
                            : 'Source passage'}
                        </span>
                        {sourceOpen ? (
                          <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
                        )}
                      </button>
                      {sourceOpen && (
                        <div className="border-t border-slate-200 bg-white px-4 py-3 text-sm leading-6 text-slate-700">
                          “{qaResult.source_quote}”
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-start gap-2.5 rounded-md border border-amber-300 bg-amber-50 p-3.5 text-sm font-medium text-amber-900">
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                        aria-hidden="true"
                      />
                      <span>Not found in document</span>
                    </div>
                    <p className="text-xs text-slate-500">
                      No passage matched closely enough, so the app declines instead of guessing.
                    </p>

                    <div className="rounded-md border border-slate-200 bg-slate-50/70">
                      <button
                        type="button"
                        onClick={() => setSourceOpen((prev) => !prev)}
                        className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-medium text-slate-700 hover:bg-slate-100/70"
                      >
                        <span>Source • none</span>
                        {sourceOpen ? (
                          <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
                        )}
                      </button>
                      {sourceOpen && (
                        <div className="border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
                          No source passage retrieved
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="border-t border-slate-100 pt-5 text-sm text-slate-500">
              {indexedDoc
                ? `Ready to answer questions grounded in ${indexedDoc.filename}.`
                : 'Upload a PDF or select one of the sample policy documents on the left to begin.'}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
