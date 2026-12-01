import { useState } from 'react';
import { Anchor, Code2, Gamepad2 } from 'lucide-react';
import { CodeViewer } from './components/codeViewer/CodeViewer';
import { SampleGame } from './components/sample/SampleGame';
import { ErrorBoundary } from './components/ui';

type Mode = 'code' | 'sample';

export default function App() {
  const [mode, setMode] = useState<Mode>('code');
  const [samplePath, setSamplePath] = useState<string | undefined>(undefined);
  const [viewerKey, setViewerKey] = useState(0);

  return (
    <ErrorBoundary label="页面">
      <div className="min-h-screen">
        <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink text-[#f1c361]">
                <Anchor className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate font-mono text-base font-bold leading-tight text-ink sm:text-xl">Mack-top/--muguanghaidao</h1>
                <p className="truncate text-xs text-ink-3">代码查看器：直连 GitHub 读取仓库源码，附带一个可运行的内置示例</p>
              </div>
            </div>
            <div className="inline-flex rounded-xl border border-line bg-surface p-1" role="tablist" aria-label="模式">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'code'}
                onClick={() => setMode('code')}
                className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors ${mode === 'code' ? 'bg-accent text-accent-ink shadow-sm' : 'text-ink-2 hover:text-ink'}`}
              >
                <Code2 className="h-4 w-4" />
                查看代码
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'sample'}
                onClick={() => setMode('sample')}
                className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors ${mode === 'sample' ? 'bg-accent text-accent-ink shadow-sm' : 'text-ink-2 hover:text-ink'}`}
              >
                <Gamepad2 className="h-4 w-4" />
                运行内置示例
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1600px] px-4 py-4 sm:px-6 sm:py-5">
          <ErrorBoundary key={mode} label={mode === 'code' ? '代码查看器' : '示例游戏'}>
            {mode === 'code' ? (
              <CodeViewer
                key={viewerKey}
                initialSamplePath={samplePath}
                onRunSample={() => setMode('sample')}
              />
            ) : (
              <SampleGame
                onOpenSource={(path) => {
                  setSamplePath(path);
                  setViewerKey((k) => k + 1);
                  setMode('code');
                }}
              />
            )}
          </ErrorBoundary>
        </main>

        <footer className="mx-auto max-w-[1600px] px-4 pb-6 pt-2 text-xs text-ink-3 sm:px-6">
          仓库内容通过 GitHub REST API 实时读取；内置示例源码为本工具自带，不代表目标仓库内容。
        </footer>
      </div>
    </ErrorBoundary>
  );
}
