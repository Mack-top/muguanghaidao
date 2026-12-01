import { useState } from 'react';
import {
  Code2,
  Gamepad2,
  GitBranch,
  Layers,
  Database,
  ShieldCheck,
  Compass
} from 'lucide-react';
import { GitHubCodeViewer } from './components/GitHubCodeViewer';
import { GamePlayPreview } from './components/GamePlayPreview';

type AppMode = 'code_inspector' | 'game_preview';

function readStoredMode(): AppMode {
  try {
    const stored = localStorage.getItem('muguang_workspace_mode');
    return stored === 'game_preview' ? 'game_preview' : 'code_inspector';
  } catch {
    return 'code_inspector';
  }
}

export function App() {
  const [activeMode, setActiveMode] = useState<AppMode>(readStoredMode);
  const [targetFilePath, setTargetFilePath] = useState<string>('README.md');
  // 每次从演练台跳源码都递增 nonce，保证「重复打开同一文件」也能定位
  const [fileOpenNonce, setFileOpenNonce] = useState<number>(0);

  const switchMode = (mode: AppMode) => {
    setActiveMode(mode);
    try {
      localStorage.setItem('muguang_workspace_mode', mode);
    } catch {
      // 隐私模式下忽略持久化失败
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-amber-500 selection:text-slate-950">
      {/* Subtle Nautical Twilight Background Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="absolute top-1/3 right-10 h-96 w-96 rounded-full bg-indigo-500/10 blur-3xl" />
      </div>

      {/* Top Navigation Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 text-xl shadow-lg shadow-amber-500/20">
              🏴‍☠️
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                  Mack-top / --muguanghaidao
                </h1>
                <span className="rounded-md bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                  暮光海盗 · 暮光海岛
                </span>
              </div>
              <p className="text-xs text-slate-400">
                前后端分离全栈工程代码查看器 · 远端 GitHub 仓库探针 · 5v5 海战与 GM 交互演练台
              </p>
            </div>
          </div>

          {/* Primary Mode Switcher */}
          <div className="flex items-center gap-2">
            <div className="inline-flex w-full rounded-xl border border-slate-800 bg-slate-900 p-1 sm:w-auto">
              <button
                type="button"
                onClick={() => switchMode('code_inspector')}
                aria-pressed={activeMode === 'code_inspector'}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-[11px] font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 sm:flex-none sm:px-3.5 sm:text-xs ${
                  activeMode === 'code_inspector'
                    ? 'bg-amber-500 text-slate-950 shadow-md'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Code2 className="h-4 w-4 shrink-0" />
                <span className="sm:hidden">查看代码</span>
                <span className="hidden sm:inline">查看代码 &amp; 仓库走查</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode('game_preview')}
                aria-pressed={activeMode === 'game_preview'}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-[11px] font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 sm:flex-none sm:px-3.5 sm:text-xs ${
                  activeMode === 'game_preview'
                    ? 'bg-amber-500 text-slate-950 shadow-md'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Gamepad2 className="h-4 w-4 shrink-0" />
                <span className="sm:hidden">游戏演练台</span>
                <span className="hidden sm:inline">运行《暮光海盗》演练台</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Architecture Summary Strip */}
      <div className="border-b border-slate-900 bg-slate-900/50">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-2 px-4 py-2.5 sm:grid-cols-4 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <GitBranch className="h-4 w-4 text-amber-400 shrink-0" />
            <span className="truncate">
              目标仓库: <strong className="text-white">Mack-top/--muguanghaidao</strong>
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <Layers className="h-4 w-4 text-sky-400 shrink-0" />
            <span className="truncate">
              架构: <strong className="text-white">React 19 + Express 5 四层分层</strong>
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <Database className="h-4 w-4 text-emerald-400 shrink-0" />
            <span className="truncate">
              存储: <strong className="text-white">node:sqlite + 乐观锁 SaveDocument</strong>
            </span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <ShieldCheck className="h-4 w-4 text-purple-400 shrink-0" />
            <span className="truncate">
              战斗/安全: <strong className="text-white">Mulberry32 权威海战 + GM 审计</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      {/*
        两个工作区都保持挂载，仅切换可见性：
        - 代码阅读器的文件/筛选/远端缓存不会因切换而丢失
        - 演练台的海战回放位置与资源状态也会保留
      */}
      <main className="relative z-10 mx-auto max-w-7xl px-4 py-5">
        <section className={activeMode === 'code_inspector' ? 'block' : 'hidden'} aria-label="代码查看器工作区">
          <GitHubCodeViewer
            initialFilePath={targetFilePath}
            fileOpenNonce={fileOpenNonce}
            onSwitchToPlayableDemo={() => switchMode('game_preview')}
          />
        </section>

        <section className={activeMode === 'game_preview' ? 'block' : 'hidden'} aria-label="暮光海盗游戏演练台">
          <GamePlayPreview
            onJumpToCodeFile={(filePath) => {
              setTargetFilePath(filePath);
              setFileOpenNonce((nonce) => nonce + 1);
              switchMode('code_inspector');
            }}
          />
        </section>
      </main>

      {/* Footer */}
      <footer className="mt-10 border-t border-slate-900 bg-slate-950/80 py-5 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row">
          <span className="flex items-center gap-1.5">
            <Compass className="h-3.5 w-3.5 text-amber-400" />
            Mack-top/--muguanghaidao · 暮光海盗全栈代码检视与演练环境
          </span>
          <span>
            v1.2 · GitHub REST 探针（缓存 / 限流提示 / 竞态保护） · 纯函数海战引擎 · 战报唯一结算 · 存档乐观锁
          </span>
        </div>

        <details className="mx-auto mt-3 max-w-4xl px-4 text-left">
          <summary className="cursor-pointer text-center text-[11px] font-semibold text-slate-400 transition hover:text-amber-300">
            查看本轮修复与优化说明（v1.2）
          </summary>
          <ul className="mt-2 grid gap-x-5 gap-y-1.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-[11px] leading-relaxed text-slate-400 sm:grid-cols-2">
            <li>• 修复海战计时器未随暂停 / 卸载清理，改为可取消的单步回放。</li>
            <li>• 修复同一战报可重复领奖：结算唯一键 = 种子 + 关卡 + 阵容 + 灯塔。</li>
            <li>• 修复海岛未战斗即标记占领，改为胜利结算后写入 cleared。</li>
            <li>• 修复羁绊与战力硬编码，抽离为共享纯函数引擎并实时计算。</li>
            <li>• 修复源码跳转被筛选条件遮挡，跳转时重置筛选与搜索。</li>
            <li>• 修复 GitHub 请求竞态：缓存、中止、过期响应丢弃与 401 / 限流文案。</li>
            <li>• 新增出战编队管理（最多 5 人）、种子复现与开战阵容快照。</li>
            <li>• 两个工作区保持挂载，切换时保留文件、筛选与战斗回放状态。</li>
          </ul>
        </details>
      </footer>
    </div>
  );
}

export default App;
