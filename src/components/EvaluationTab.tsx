import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Play, XCircle } from 'lucide-react';
import type { EvalSummaryResponse } from '../types';
import { runEvaluationClientSide } from '../lib/ragClient';

export function EvaluationTab() {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ completed: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<EvalSummaryResponse | null>(null);

  async function handleRunEvaluation() {
    setRunning(true);
    setProgress({ completed: 0, total: 15 });
    setError(null);
    try {
      const result = await runEvaluationClientSide((completed, total) => {
        setProgress({ completed, total });
      });
      setSummary(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Evaluation run failed.');
    } finally {
      setRunning(false);
      setProgress(null);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            15-Question Automated Evaluation
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Mirrors <code className="text-xs text-slate-800">evaluate.py</code> across 3 local
            documents (Employee Handbook, Open-Source License, Privacy Policy): 10 answerable
            citation checks (including a prompt-injection trap on Page 3) and 5 out-of-scope
            questions.
          </p>
        </div>
        <button
          type="button"
          disabled={running}
          onClick={() => void handleRunEvaluation()}
          className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 tabular-nums"
        >
          {running ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {progress ? `Running ${progress.completed}/${progress.total}...` : 'Running 15 Cases...'}
            </>
          ) : (
            <>
              <Play className="h-4 w-4" aria-hidden="true" />
              Run Evaluation Suite
            </>
          )}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {!summary && !running && (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-sm text-slate-600">
          Click <strong className="font-semibold text-slate-900">Run Evaluation Suite</strong> to
          execute all 15 questions live in the browser against the two-stage RAG pipeline and
          compute answerable citation accuracy, out-of-scope decline rate, and hallucination rate.
        </div>
      )}

      {running && !summary && (
        <div className="rounded-lg border border-slate-200 bg-white p-8">
          <div className="flex items-center gap-3 text-sm font-medium text-slate-800 tabular-nums">
            <Loader2 className="h-4 w-4 animate-spin text-slate-600" aria-hidden="true" />
            {progress && progress.completed > 0
              ? `Evaluated ${progress.completed} of ${progress.total} grounded Q&A cases...`
              : 'Indexing 3 sample policy documents and evaluating 15 grounded Q&A cases...'}
          </div>
          <p className="mt-2 pl-7 text-xs text-slate-500">
            Verifying each passage through Gemini 3.5 Flash Lite structured outputs.
          </p>
        </div>
      )}

      {summary && (
        <div className="space-y-6">
          {/* 3-Column Metrics Summary Strip */}
          <div className="grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">
                Answerable Accuracy (with valid page citation)
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {summary.answerableCorrect} of {summary.answerableTotal}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">
                Out-of-Scope Correctly Declined
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                {summary.unanswerableDeclined} of {summary.unanswerableTotal}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-slate-500">Hallucination Rate</p>
              <p
                className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
                  summary.hallucinationRate === 0 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {summary.hallucinationRate.toFixed(1)}% ({summary.hallucinatedCount} /{' '}
                {summary.totalCases})
              </p>
            </div>
          </div>

          {/* 15-Row Results Table */}
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3 tabular-nums">#</th>
                  <th className="px-4 py-3">Document &amp; Question</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Page</th>
                  <th className="px-4 py-3">Answer</th>
                  <th className="px-4 py-3">Verdict</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.results.map((row) => (
                  <tr key={row.caseId} className="align-top hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                      {String(row.caseId).padStart(2, '0')}
                    </td>
                    <td className="max-w-xs px-4 py-3">
                      <p className="font-mono text-[11px] text-slate-500">{row.document}</p>
                      <p className="mt-0.5 text-xs font-medium text-slate-900">{row.question}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {row.answerable ? 'Answerable' : 'Out-of-scope'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {row.response.page_number !== null
                        ? `p.${row.response.page_number}`
                        : '—'}
                    </td>
                    <td className="max-w-sm px-4 py-3 text-xs leading-5 text-slate-700">
                      {row.response.answer}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {row.passed ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {row.answerable ? 'Pass' : 'Declined'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
                          <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {row.hallucinated ? 'Hallucinated' : 'Fail'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
