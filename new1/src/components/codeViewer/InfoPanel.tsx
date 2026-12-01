import { ExternalLink, GitBranch, History } from 'lucide-react';
import { describeError, timeAgo, type CommitInfo, type RepoInfo } from './githubApi';
import { SAMPLE_FILES, SAMPLE_NOTE, TARGET_REPO } from './sources';
import { Button, Dropdown, Spinner } from '../ui';
import type { SymbolInfo } from './highlight';
import type { Conn, Source } from './CodeViewer';

export type InfoTab = 'outline' | 'info';

interface Props {
  tab: InfoTab;
  onTab: (t: InfoTab) => void;
  source: Source;
  conn: Conn;
  repo: RepoInfo | null;
  branches: string[];
  branch: string | null;
  onBranch: (b: string) => void;
  commits: CommitInfo[];
  symbols: SymbolInfo[];
  onJump: (line: number) => void;
  onOpenSample: (path: string) => void;
  onRunSample: () => void;
}

const KIND_BG: Record<SymbolInfo['kind'], string> = {
  函数: 'bg-sea-soft text-sea-text',
  类型: 'bg-accent-soft text-accent-text',
  常量: 'bg-sunken text-ink-2',
  表: 'bg-ok-soft text-ok-text',
  标题: 'bg-sunken text-ink-2',
};

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg bg-sunken/70 px-3 py-2">
      <dt className="text-xs text-ink-3">{label}</dt>
      <dd className="tnum truncate text-sm font-semibold text-ink">{value}</dd>
    </div>
  );
}

export function InfoPanel({ tab, onTab, source, conn, repo, branches, branch, onBranch, commits, symbols, onJump, onOpenSample, onRunSample }: Props) {
  return (
    <div className="rounded-xl border border-line bg-surface p-3">
      <div className="inline-flex w-full rounded-lg bg-sunken p-1" role="tablist">
        {(['outline', 'info'] as InfoTab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => onTab(t)}
            className={`h-8 flex-1 rounded-md text-sm font-semibold transition-colors ${tab === t ? 'bg-surface text-ink shadow-sm' : 'text-ink-3 hover:text-ink'}`}
          >
            {t === 'outline' ? `大纲${symbols.length ? ` (${symbols.length})` : ''}` : source.kind === 'sample' ? '示例说明' : '仓库信息'}
          </button>
        ))}
      </div>

      <div className="view-scroll mt-3 max-h-[calc(100vh-200px)] overflow-y-auto pr-1">
        {tab === 'outline' &&
          (symbols.length === 0 ? (
            <p className="px-1 py-6 text-center text-sm text-ink-3">当前文件中没有识别到函数、类型或标题。</p>
          ) : (
            <ul className="space-y-0.5">
              {symbols.map((s, i) => (
                <li key={i}>
                  <button type="button" onClick={() => onJump(s.line)} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-sunken">
                    <span className={`w-10 shrink-0 rounded px-1 text-center text-xs font-semibold ${KIND_BG[s.kind]}`}>{s.kind}</span>
                    <span className="min-w-0 flex-1 truncate font-mono text-ink">{s.label}</span>
                    <span className="tnum shrink-0 text-xs text-ink-3">第 {s.line} 行</span>
                  </button>
                </li>
              ))}
            </ul>
          ))}

        {tab === 'info' && source.kind === 'remote' && conn.status === 'loading' && (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-ink-3">
            <Spinner />
            正在读取仓库信息…
          </div>
        )}
        {tab === 'info' && source.kind === 'remote' && conn.status === 'error' && conn.error && (
          <div className="rounded-lg border border-danger/30 bg-danger-soft p-3 text-sm text-danger-text">{describeError(conn.error)}</div>
        )}
        {tab === 'info' && source.kind === 'remote' && conn.status === 'ok' && repo && (
          <div className="space-y-4">
            <div>
              <a href={repo.htmlUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-sm font-semibold text-ink hover:text-accent-text">
                {repo.fullName}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <p className="mt-1 text-sm text-ink-2">{repo.description || '（仓库没有填写描述）'}</p>
            </div>
            <dl className="grid grid-cols-2 gap-2">
              <Stat label="主语言" value={repo.language ?? '—'} />
              <Stat label="Star" value={repo.stars} />
              <Stat label="Fork" value={repo.forks} />
              <Stat label="最近推送" value={repo.pushedAt ? timeAgo(repo.pushedAt) : '—'} />
              <Stat label="大小" value={`${(repo.sizeKb / 1024).toFixed(1)} MB`} />
              <Stat label="可见性" value={repo.isPrivate ? '私有（已授权）' : '公开'} />
            </dl>
            {branches.length > 0 && (
              <div>
                <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-ink-2">
                  <GitBranch className="h-3.5 w-3.5" />
                  分支
                </div>
                <Dropdown value={branch ?? repo.defaultBranch} items={branches.map((b) => ({ value: b, label: b }))} onSelect={onBranch} ariaLabel="选择分支" />
              </div>
            )}
            <div>
              <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-ink-2">
                <History className="h-3.5 w-3.5" />
                {repo.defaultBranch} 分支最近提交
              </div>
              {commits.length === 0 ? (
                <p className="text-sm text-ink-3">暂时读不到提交记录。</p>
              ) : (
                <ul className="space-y-1">
                  {commits.map((c) => (
                    <li key={c.sha + c.date}>
                      <a href={c.htmlUrl || repo.htmlUrl} target="_blank" rel="noreferrer" className="block rounded-lg px-2 py-1.5 hover:bg-sunken">
                        <span className="block truncate text-sm text-ink">{c.message}</span>
                        <span className="block truncate text-xs text-ink-3">
                          <span className="font-mono">{c.sha}</span> · {c.author} · {timeAgo(c.date)}
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <p className="text-xs text-ink-3">以上信息均通过 GitHub REST API 实时读取；未配置 Token 时每小时限 60 次请求。</p>
          </div>
        )}

        {tab === 'info' && source.kind === 'sample' && (
          <div className="space-y-3">
            {source.fallback && (
              <div className="rounded-lg border border-accent/40 bg-accent-soft p-3 text-sm">
                <p className="font-semibold text-ink">目标仓库未能读取</p>
                <p className="mt-0.5 font-mono text-xs text-ink-2">{TARGET_REPO}</p>
                <p className="mt-1 text-ink-2">{describeError(source.fallback.error)}</p>
              </div>
            )}
            <p className="text-sm leading-relaxed text-ink-2">{SAMPLE_NOTE}</p>
            <ul className="space-y-1.5">
              {SAMPLE_FILES.map((f) => (
                <li key={f.path}>
                  <button type="button" onClick={() => onOpenSample(f.path)} className="w-full rounded-lg border border-line px-3 py-2 text-left transition-colors hover:border-line-strong hover:bg-sunken">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono text-sm text-ink">{f.path}</span>
                      <span className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold ${f.runs ? 'bg-ok-soft text-ok-text' : 'bg-sunken text-ink-2'}`}>{f.runs ? '示例中运行' : '参考片段'}</span>
                    </span>
                    <span className="mt-0.5 block text-xs text-ink-3">{f.summary}</span>
                  </button>
                </li>
              ))}
            </ul>
            <Button onClick={onRunSample}>运行内置示例游戏</Button>
          </div>
        )}
      </div>
    </div>
  );
}
