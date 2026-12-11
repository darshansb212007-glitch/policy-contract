import { useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import type { RepoFile } from '../types';
import { downloadRepoZipClientSide, getPythonRepoFiles } from '../lib/repoExport';

const REPO_FILES = getPythonRepoFiles();

export function RepoExplorerTab() {
  const [selectedPath, setSelectedPath] = useState<string>(REPO_FILES[0]?.path ?? 'app.py');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const files = REPO_FILES;
  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0] ?? null;

  async function handleCopy(file: RepoFile) {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedPath(file.path);
      window.setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  }

  function handleDownloadSingle(file: RepoFile) {
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.path.includes('/') ? file.path.split('/').pop()! : file.path;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  const totalLines = files.reduce((acc, f) => acc + f.lineCount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Python Repository
          </h1>
          <p className="mt-2 text-sm text-slate-600 tabular-nums">
            8 complete, runnable files · {totalLines.toLocaleString()} lines total · Ready for local
            venv or Docker deployment
          </p>
        </div>
        <button
          type="button"
          onClick={() => void downloadRepoZipClientSide()}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download All 8 Files (.zip)
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* File list */}
        <aside className="rounded-lg border border-slate-200 bg-white lg:col-span-4">
          <div className="border-b border-slate-200 px-4 py-3 text-xs font-semibold text-slate-700">
            Repository Files ({files.length})
          </div>
          <nav aria-label="Repository files" className="divide-y divide-slate-100">
            {files.map((file) => {
              const selected = activeFile?.path === file.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`flex w-full flex-col gap-1 px-4 py-3 text-left transition-colors ${
                    selected ? 'bg-slate-900 text-white' : 'bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2 font-mono text-xs font-medium">
                      <FileCode2
                        className={`h-3.5 w-3.5 shrink-0 ${
                          selected ? 'text-slate-300' : 'text-slate-400'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{file.path}</span>
                    </span>
                    <span
                      className={`font-mono text-[11px] tabular-nums shrink-0 ${
                        selected ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {file.lineCount}L
                    </span>
                  </div>
                  <p
                    className={`line-clamp-2 pl-5 text-xs ${
                      selected ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {file.description}
                  </p>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Source viewer */}
        {activeFile && (
          <section className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate font-mono text-sm font-semibold text-slate-900">
                  {activeFile.path}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                  {activeFile.lineCount} lines · {(activeFile.sizeBytes / 1024).toFixed(1)} KB ·{' '}
                  {activeFile.language}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopy(activeFile)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  {copiedPath === activeFile.path ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadSingle(activeFile)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Save File
                </button>
              </div>
            </div>

            <div className="max-h-[680px] overflow-auto bg-slate-950 p-4 text-slate-100">
              <pre className="text-xs leading-6">
                <code>
                  {activeFile.content.split('\n').map((line, idx) => (
                    <div key={idx} className="table-row">
                      <span className="table-cell select-none pr-4 text-right text-slate-500 tabular-nums">
                        {idx + 1}
                      </span>
                      <span className="table-cell whitespace-pre">{line}</span>
                    </div>
                  ))}
                </code>
              </pre>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
