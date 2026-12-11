import { useState } from 'react';
import { Download } from 'lucide-react';
import { LiveDemoTab } from './components/LiveDemoTab';
import { RepoExplorerTab } from './components/RepoExplorerTab';
import { EvaluationTab } from './components/EvaluationTab';
import { downloadRepoZipClientSide } from './lib/repoExport';

type ActiveView = 'demo' | 'repo' | 'eval';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('demo');

  const navItems: Array<{ id: ActiveView; label: string }> = [
    { id: 'demo', label: 'Live Q&A' },
    { id: 'repo', label: 'Python Repo' },
    { id: 'eval', label: 'Evaluation' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-3.5">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveView('demo');
            }}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Policy Q and A
          </a>

          <nav aria-label="Primary navigation" className="flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-slate-900 text-slate-900'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => void downloadRepoZipClientSide()}
              className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download Repo
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-6xl px-6 py-8">
        {activeView === 'demo' && <LiveDemoTab />}
        {activeView === 'repo' && <RepoExplorerTab />}
        {activeView === 'eval' && <EvaluationTab />}
      </main>
    </div>
  );
}
