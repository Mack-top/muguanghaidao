import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ExternalLink, Search } from 'lucide-react';
import { describeError, fetchBlob, fetchBranches, fetchCommits, fetchRepo, fetchTree, isProbeError, type CommitInfo, type ProbeError, type RepoInfo, type TreeEntry } from './githubApi';
import { allDirs, ancestors, buildTree } from './fileTree';
import { FileTree } from './FileTree';
import { CodePane, symbolsOf, type FileState } from './CodePane';
import { InfoPanel, type InfoTab } from './InfoPanel';
import { SourcePanel } from './SourcePanel';
import { SAMPLE_ENTRIES, SAMPLE_FILES, TARGET_REPO } from './sources';
import { Button, Spinner } from '../ui';

export type Source =
  | { kind: 'remote'; fullName: string; isTarget: boolean }
  | { kind: 'sample'; fallback?: { fullName: string; isTarget: boolean; error: ProbeError } };

export type Conn = { status: 'idle' } | { status: 'loading' } | { status: 'ok' } | { status: 'error'; error: ProbeError };

const TOKEN_KEY = 'mack_gh_pat';
const readToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? '';
  } catch {
    return '';
  }
};
const writeToken = (t: string) => {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
};

function pickDefaultPath(entries: TreeEntry[]): string | null {
  if (!entries.length) return null;
  const root = entries.find((e) => e.path === 'README.md');
  if (root) return root.path;
  const readme = entries.find((e) => /(^|\/)readme(\.[a-z]+)?$/i.test(e.path));
  return (readme ?? entries[0]).path;
}

interface Props {
  initialSamplePath?: string;
  onRunSample: () => void;
}

export function CodeViewer({ initialSamplePath, onRunSample }: Props) {
  const [token, setToken] = useState(readToken);
  const [tokenOpen, setTokenOpen] = useState(false);
  const [source, setSource] = useState<Source>(() => (initialSamplePath ? { kind: 'sample' } : { kind: 'remote', fullName: TARGET_REPO, isTarget: true }));
  const [conn, setConn] = useState<Conn>({ status: 'idle' });
  const [repo, setRepo] = useState<RepoInfo | null>(null);
  const [branches, setBranches] = useState<string[]>([]);
  const [commits, setCommits] = useState<CommitInfo[]>([]);
  const [branch, setBranch] = useState<string | null>(null);
  const [entries, setEntries] = useState<TreeEntry[]>([]);
  const [treeTruncated, setTreeTruncated] = useState(false);
  const [treeLoaded, setTreeLoaded] = useState(false);
  const [treeError, setTreeError] = useState<ProbeError | null>(null);
  const [openPath, setOpenPath] = useState<string | null>(initialSamplePath ?? null);
  const [file, setFile] = useState<FileState>({ status: 'idle' });
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [filter, setFilter] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [infoTab, setInfoTab] = useState<InfoTab>('info');
  const [jump, setJump] = useState<{ line: number; nonce: number } | null>(null);

  const sourceKey = source.kind === 'sample' ? 'sample' : source.fullName;

  // 1. 仓库信息、分支、提交
  useEffect(() => {
    if (source.kind === 'sample') {
      setConn({ status: 'idle' });
      setRepo(null);
      setBranches([]);
      setCommits([]);
      setBranch(null);
      setEntries([]);
      setTreeLoaded(false);
      setTreeError(null);
      return;
    }
    const { fullName } = source;
    const ctrl = new AbortController();
    setConn({ status: 'loading' });
    setRepo(null);
    setBranches([]);
    setCommits([]);
    setBranch(null);
    setEntries([]);
    setTreeLoaded(false);
    setTreeError(null);
    (async () => {
      try {
        const info = await fetchRepo(fullName, token, ctrl.signal);
        if (ctrl.signal.aborted) return;
        setRepo(info);
        setConn({ status: 'ok' });
        const [b, c] = await Promise.all([
          fetchBranches(fullName, token, ctrl.signal).catch(() => [] as string[]),
          fetchCommits(fullName, info.defaultBranch, token, ctrl.signal).catch(() => [] as CommitInfo[]),
        ]);
        if (ctrl.signal.aborted) return;
        setBranches(b);
        setCommits(c);
      } catch (e) {
        if (ctrl.signal.aborted) return;
        const error: ProbeError = isProbeError(e) ? e : { kind: 'network' };
        setConn({ status: 'error', error });
        setSource({ kind: 'sample', fallback: { fullName, isTarget: source.isTarget, error } });
      }
    })();
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceKey, token, reloadTick]);

  // 2. 目录树
  useEffect(() => {
    if (source.kind === 'sample' || !repo) return;
    const { fullName } = source;
    const br = branch ?? repo.defaultBranch;
    const ctrl = new AbortController();
    setEntries([]);
    setTreeError(null);
    setTreeLoaded(false);
    (async () => {
      try {
        const t = await fetchTree(fullName, br, token, ctrl.signal);
        if (ctrl.signal.aborted) return;
        setEntries(t.entries);
        setTreeTruncated(t.truncated);
        setTreeLoaded(true);
        const preferred = pickDefaultPath(t.entries);
        if (preferred) {
          setOpenPath(preferred);
          setExpanded(new Set(ancestors(preferred)));
        }
      } catch (e) {
        if (ctrl.signal.aborted) return;
        setTreeError(isProbeError(e) ? e : { kind: 'network' });
        setTreeLoaded(true);
      }
    })();
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceKey, repo, branch, token]);

  // 3. 文件内容
  useEffect(() => {
    if (source.kind === 'sample') {
      const f = SAMPLE_FILES.find((x) => x.path === openPath) ?? SAMPLE_FILES[0];
      setFile({ status: 'ready', view: { path: f.path, text: f.text, title: f.title, summary: f.summary, runs: f.runs } });
      return;
    }
    if (!openPath) {
      setFile({ status: 'idle' });
      return;
    }
    const entry = entries.find((e) => e.path === openPath);
    if (!entry?.sha) return;
    const ctrl = new AbortController();
    const br = branch ?? repo?.defaultBranch ?? 'main';
    setFile({ status: 'loading', path: openPath });
    (async () => {
      try {
        const text = await fetchBlob(source.fullName, entry.sha as string, entry.size, token, ctrl.signal);
        if (ctrl.signal.aborted) return;
        const htmlUrl = `${repo?.htmlUrl ?? `https://github.com/${source.fullName}`}/blob/${encodeURIComponent(br)}/${openPath}`;
        setFile({ status: 'ready', view: { path: openPath, text, htmlUrl } });
      } catch (e) {
        if (ctrl.signal.aborted) return;
        setFile({ status: 'error', path: openPath, message: describeError(isProbeError(e) ? e : { kind: 'network' }) });
      }
    })();
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceKey, openPath, entries, token]);

  const isSampleView = source.kind === 'sample';
  const treeEntries = isSampleView ? SAMPLE_ENTRIES : entries;
  const tree = useMemo(
    () => buildTree(treeEntries.filter((e) => !filter.trim() || e.path.toLowerCase().includes(filter.trim().toLowerCase()))),
    [treeEntries, filter],
  );
  const effectiveExpanded = useMemo(() => (filter.trim() ? new Set(allDirs(tree)) : expanded), [filter, tree, expanded]);
  const symbols = useMemo(() => symbolsOf(file.status === 'ready' ? file.view : null), [file]);

  const pick = useCallback((s: Source) => {
    setSource(s);
    setOpenPath(null);
    setFile({ status: 'idle' });
    setFilter('');
    setExpanded(new Set());
    setInfoTab('info');
  }, []);

  const retry = useCallback(() => {
    if (source.kind === 'sample' && source.fallback) {
      pick({ kind: 'remote', fullName: source.fallback.fullName, isTarget: source.fallback.isTarget });
    } else if (source.kind === 'remote') {
      setReloadTick((t) => t + 1);
    } else {
      pick({ kind: 'remote', fullName: TARGET_REPO, isTarget: true });
    }
  }, [source, pick]);

  const saveToken = useCallback(
    (t: string) => {
      writeToken(t);
      setToken(t);
      setTokenOpen(false);
      if (source.kind === 'sample') {
        pick({ kind: 'remote', fullName: source.fallback?.fullName ?? TARGET_REPO, isTarget: true });
      }
    },
    [source, pick],
  );

  const clearToken = useCallback(() => {
    writeToken('');
    setToken('');
    setTokenOpen(false);
  }, []);

  const openFile = useCallback((path: string) => {
    setOpenPath(path);
    setExpanded((prev) => {
      const next = new Set(prev);
      ancestors(path).forEach((d) => next.add(d));
      return next;
    });
  }, []);

  const onJump = useCallback((line: number) => setJump({ line, nonce: Date.now() }), []);

  const banner = (() => {
    if (source.kind === 'remote') {
      if (conn.status === 'loading') {
        return (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-line bg-surface py-6 text-sm text-ink-2">
            <Spinner className="text-accent-text" />
            正在连接 GitHub 读取 {source.fullName}…
          </div>
        );
      }
      if (conn.status === 'ok' && repo) {
        return (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-ink-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-ok-text">
              <span className="h-2 w-2 rounded-full bg-ok" />
              已连接
            </span>
            <span className="font-mono text-ink">{repo.fullName}</span>
            <span>
              分支 <span className="font-mono text-ink">{branch ?? repo.defaultBranch}</span>
            </span>
            <span className="tnum">{entries.length} 个文本文件</span>
            {treeTruncated && <span className="text-accent-text">（目录过大，仅显示前 4000 个）</span>}
          </div>
        );
      }
      return null;
    }
    if (source.fallback) {
      return (
        <div className="flex gap-3 rounded-xl border border-accent/50 bg-accent-soft p-4 text-sm text-ink">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-accent-text" />
          <div className="space-y-1.5">
            <p className="font-semibold">
              未能读取 <span className="font-mono">{source.fallback.fullName}</span>：{describeError(source.fallback.error)}
            </p>
            <p className="text-ink-2">
              下方显示的是本工具内置示例的源码，<strong>不是该仓库的内容</strong>。配置 Token 后可读取私有仓库；若仓库已公开，点击“重新检测”。
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button size="sm" onClick={retry}>
                重新检测
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setTokenOpen(true)}>
                配置 Token
              </Button>
              <a href={`https://github.com/${source.fallback.fullName}`} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-sea-text hover:underline">
                在 GitHub 打开
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      );
    }
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-ink-2">
        <span>当前显示的是内置示例源码（非 GitHub 仓库内容）。</span>
        <Button size="sm" variant="secondary" onClick={retry}>
          读取目标仓库 {TARGET_REPO}
        </Button>
      </div>
    );
  })();

  return (
    <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_320px]">
      <aside className="space-y-3 xl:sticky xl:top-[76px] xl:max-h-[calc(100vh-92px)] xl:self-start xl:overflow-y-auto xl:pr-1">
        <SourcePanel
          source={source}
          conn={conn}
          repo={repo}
          token={token}
          tokenOpen={tokenOpen}
          onToggleToken={() => setTokenOpen((o) => !o)}
          onSaveToken={saveToken}
          onClearToken={clearToken}
          onRetry={retry}
          onPick={pick}
        />
        <div className="rounded-xl border border-line bg-surface p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-ink-3" />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="筛选文件路径…"
              aria-label="筛选文件路径"
              className="h-9 w-full rounded-lg border border-line bg-sunken/60 pl-8 pr-3 text-sm text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none"
            />
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-xs text-ink-3">
            <span className="truncate font-mono">{isSampleView ? '内置示例' : `${source.fullName} · ${branch ?? repo?.defaultBranch ?? ''}`}</span>
            <span className="flex shrink-0 items-center gap-2">
              <span className="tnum">{treeEntries.length} 文件</span>
              <button type="button" className="hover:text-ink" onClick={() => setExpanded(new Set(allDirs(tree)))}>
                展开
              </button>
              <button type="button" className="hover:text-ink" onClick={() => setExpanded(new Set())}>
                收起
              </button>
            </span>
          </div>
          <div className="view-scroll mt-2 max-h-[420px] overflow-y-auto pr-1">
            {!isSampleView && !treeLoaded ? (
              <div className="flex items-center gap-2 py-4 text-sm text-ink-3">
                <Spinner />
                正在读取目录…
              </div>
            ) : treeError ? (
              <p className="py-3 text-sm text-danger-text">{describeError(treeError)}</p>
            ) : tree.length === 0 ? (
              <p className="py-4 text-center text-sm text-ink-3">{filter ? '没有匹配的文件' : '没有可预览的文本文件'}</p>
            ) : (
              <FileTree nodes={tree} expanded={effectiveExpanded} selected={openPath} onToggle={(p) => setExpanded((prev) => {
                const next = new Set(prev);
                if (next.has(p)) next.delete(p);
                else next.add(p);
                return next;
              })} onOpen={openFile} />
            )}
          </div>
        </div>
      </aside>

      <section className="min-w-0 space-y-3">
        {banner}
        <CodePane file={file} jump={jump} />
      </section>

      <div className="lg:col-span-2 xl:col-span-1 xl:sticky xl:top-[76px] xl:self-start">
        <InfoPanel
          tab={infoTab}
          onTab={setInfoTab}
          source={source}
          conn={conn}
          repo={repo}
          branches={branches}
          branch={branch ?? repo?.defaultBranch ?? null}
          onBranch={(b) => setBranch(b)}
          commits={commits}
          symbols={symbols}
          onJump={onJump}
          onOpenSample={openFile}
          onRunSample={onRunSample}
        />
      </div>
    </div>
  );
}
