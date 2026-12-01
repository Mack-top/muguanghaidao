import { useState, type FormEvent } from 'react';
import { ArrowRight, Code2, Eye, EyeOff, KeyRound, RefreshCw, Trash2 } from 'lucide-react';
import { describeError, type RepoInfo } from './githubApi';
import { PUBLIC_REPOS, TARGET_REPO } from './sources';
import { Button } from '../ui';
import type { Conn, Source } from './CodeViewer';

interface Props {
  source: Source;
  conn: Conn;
  repo: RepoInfo | null;
  token: string;
  tokenOpen: boolean;
  onToggleToken: () => void;
  onSaveToken: (token: string) => void;
  onClearToken: () => void;
  onRetry: () => void;
  onPick: (source: Source) => void;
}

function statusText(source: Source, conn: Conn, repo: RepoInfo | null): string {
  if (source.kind === 'sample' && source.fallback) return describeError(source.fallback.error);
  if (source.kind !== 'sample') {
    if (conn.status === 'loading') return '正在连接 GitHub…';
    if (conn.status === 'error') return conn.error ? describeError(conn.error) : '连接失败。';
    if (conn.status === 'ok' && repo) return `已连接，可读取 ${repo.defaultBranch} 等分支中的文本文件。`;
  }
  return '尚未检测。如果是私有仓库，需要先配置 Token。';
}

function Dot({ source, conn }: { source: Source; conn: Conn }) {
  const state =
    source.kind === 'sample'
      ? source.fallback
        ? 'error'
        : 'idle'
      : conn.status === 'loading'
        ? 'loading'
        : conn.status === 'ok'
          ? 'ok'
          : conn.status === 'error'
            ? 'error'
            : 'idle';
  const cls =
    state === 'ok' ? 'bg-ok' : state === 'error' ? 'bg-danger' : state === 'loading' ? 'animate-pulse bg-accent' : 'bg-ink-3';
  return <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${cls}`} aria-hidden="true" />;
}

const ROW = 'group flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors';

export function SourcePanel({ source, conn, repo, token, tokenOpen, onToggleToken, onSaveToken, onClearToken, onRetry, onPick }: Props) {
  const [draft, setDraft] = useState('');
  const [show, setShow] = useState(false);
  const [custom, setCustom] = useState('');
  const [customError, setCustomError] = useState('');

  const currentFullName = source.kind === 'remote' ? source.fullName : null;

  const submitCustom = (e: FormEvent) => {
    e.preventDefault();
    const value = custom.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/+$/, '');
    if (!/^[\w.-]+\/[\w.-]+$/.test(value)) {
      setCustomError('请输入 owner/repo 形式，例如 Mack-top/daluandou');
      return;
    }
    setCustomError('');
    setCustom('');
    onPick({ kind: 'remote', fullName: value, isTarget: false });
  };

  return (
    <div className="rounded-xl border border-line bg-surface p-3">
      <div className="px-1 text-xs font-semibold uppercase tracking-wider text-ink-3">仓库来源</div>

      <div className="mt-2 rounded-lg border border-line bg-sunken/60 p-3">
        <div className="flex items-start gap-2">
          <Dot source={source} conn={conn} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate font-mono text-sm font-semibold text-ink">{TARGET_REPO}</span>
              <span className="rounded bg-accent-soft px-1.5 py-0.5 text-xs font-semibold text-accent-text">目标仓库</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-ink-2">{statusText(source, conn, repo)}</p>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={onRetry} disabled={source.kind === 'remote' && conn.status === 'loading'}>
            <RefreshCw className="h-3.5 w-3.5" />
            重新检测
          </Button>
          <Button size="sm" variant="secondary" onClick={onToggleToken} aria-expanded={tokenOpen}>
            <KeyRound className="h-3.5 w-3.5" />
            {token ? '管理 Token' : '配置 Token'}
          </Button>
        </div>

        {tokenOpen && (
          <div className="anim-rise mt-3 space-y-2 rounded-lg border border-line bg-surface p-3">
            <p className="text-xs leading-relaxed text-ink-2">
              粘贴 GitHub 个人访问令牌（需 <code className="rounded bg-sunken px-1">repo</code> 权限）即可读取私有仓库。令牌只保存在当前浏览器的本地存储中，只用于请求 <code className="rounded bg-sunken px-1">api.github.com</code>。
            </p>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (draft.trim()) onSaveToken(draft.trim());
              }}
            >
              <div className="relative flex-1">
                <input
                  type={show ? 'text' : 'password'}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={token ? '输入新 Token 以替换' : 'ghp_… 或 github_pat_…'}
                  autoComplete="off"
                  spellCheck={false}
                  className="h-9 w-full rounded-lg border border-line bg-surface pl-3 pr-10 font-mono text-sm text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  aria-label={show ? '隐藏 Token' : '显示 Token'}
                  className="absolute right-1.5 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-3 hover:bg-sunken hover:text-ink"
                >
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <Button type="submit" disabled={!draft.trim()}>
                保存并读取
              </Button>
            </form>
            {token && (
              <button type="button" onClick={onClearToken} className="inline-flex items-center gap-1 text-xs text-danger-text hover:underline">
                <Trash2 className="h-3.5 w-3.5" />
                清除已保存的 Token
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mt-3 border-t border-line pt-3">
        <div className="px-1 text-xs font-semibold text-ink-2">同账号的公开仓库</div>
        <p className="mt-0.5 px-1 text-xs text-ink-3">Mack-top 账号下的其它公开仓库，并非目标仓库。</p>
        <ul className="mt-2 space-y-1">
          {PUBLIC_REPOS.map((r) => {
            const active = currentFullName === r.fullName;
            return (
              <li key={r.fullName}>
                <button type="button" onClick={() => onPick({ kind: 'remote', fullName: r.fullName, isTarget: false })} aria-pressed={active} className={`${ROW} ${active ? 'border-accent bg-accent-soft' : 'border-transparent hover:bg-sunken'}`}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-mono text-sm text-ink">{r.fullName}</span>
                    <span className="block truncate text-xs text-ink-3">{r.note}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-ink-3 group-hover:text-accent-text" />
                </button>
              </li>
            );
          })}
        </ul>
        <form className="mt-2 flex gap-2" onSubmit={submitCustom}>
          <input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="其它仓库 owner/repo"
            aria-label="其它仓库地址"
            spellCheck={false}
            className="h-8 min-w-0 flex-1 rounded-lg border border-line bg-sunken/60 px-2.5 font-mono text-sm text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none"
          />
          <Button type="submit" size="sm" variant="secondary">
            连接
          </Button>
        </form>
        {customError && <p className="mt-1 px-1 text-xs text-danger-text">{customError}</p>}
      </div>

      <div className="mt-3 border-t border-line pt-3">
        <button type="button" onClick={() => onPick({ kind: 'sample' })} aria-pressed={source.kind === 'sample'} className={`${ROW} ${source.kind === 'sample' ? 'border-accent bg-accent-soft' : 'border-transparent hover:bg-sunken'}`}>
          <Code2 className="h-4 w-4 shrink-0 text-ink-3" />
          <span className="flex-1 text-sm text-ink">内置示例源码</span>
          <span className="rounded bg-sunken px-1.5 py-0.5 text-xs text-ink-2">非仓库内容</span>
        </button>
      </div>
    </div>
  );
}
