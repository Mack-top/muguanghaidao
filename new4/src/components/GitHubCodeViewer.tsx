import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderGit2,
  FileCode2,
  Search,
  Copy,
  Check,
  RefreshCw,
  KeyRound,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  Download,
  Terminal,
  Database,
  Server,
  Smartphone,
  Layout,
  Sparkles,
  ChevronRight,
  GitBranch,
  Lock,
  Globe,
  WifiOff,
  Gauge,
  X
} from 'lucide-react';
import {
  MUGUANG_CODE_FILES,
  MACK_TOP_REPOS,
  CODE_AUDIT_CHECKS,
  type CodeFileItem
} from '../data/muguangCodebase';

interface RemoteTreeItem {
  path: string;
  mode: string;
  type: 'blob' | 'tree';
  sha: string;
  size?: number;
  url: string;
}

interface RateLimitInfo {
  remaining: number;
  limit: number;
}

interface ProbeCacheEntry {
  status: 'connected' | 'private_or_404';
  message: string;
  branch: string;
  tree: RemoteTreeItem[];
  rateLimit: RateLimitInfo | null;
  cachedAt: number;
}

interface GitHubCodeViewerProps {
  initialFilePath?: string;
  /** 每次外部请求打开文件时递增，用于重复打开同一文件 */
  fileOpenNonce?: number;
  onSwitchToPlayableDemo: () => void;
}

const PROBE_CACHE_TTL = 3 * 60 * 1000;
const PROBE_CACHE = new Map<string, ProbeCacheEntry>();
const FILE_CACHE = new Map<string, string>();
const TOKEN_STORAGE_KEY = 'mack_gh_pat';

function readStoredToken(): string {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

function writeStoredToken(token: string): void {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // 隐私模式下 localStorage 可能不可用，Token 仅在当前会话内存中生效
  }
}

function parseRateLimit(response: Response): RateLimitInfo | null {
  // 部分浏览器不会暴露 GitHub 的速率响应头，需区分「缺失」与数值 0
  const rawRemaining = response.headers.get('x-ratelimit-remaining');
  const rawLimit = response.headers.get('x-ratelimit-limit');
  if (rawRemaining === null || rawLimit === null) return null;
  const remaining = Number(rawRemaining);
  const limit = Number(rawLimit);
  if (!Number.isFinite(remaining) || !Number.isFinite(limit) || limit <= 0) return null;
  return { remaining: Math.max(0, remaining), limit };
}

export const GitHubCodeViewer: React.FC<GitHubCodeViewerProps> = ({
  initialFilePath,
  fileOpenNonce,
  onSwitchToPlayableDemo
}) => {
  const [selectedRepo, setSelectedRepo] = useState<string>('Mack-top/--muguanghaidao');
  // githubToken = 已应用的 Token；tokenDraft = 输入框草稿，逐字输入不会触发请求
  const [githubToken, setGithubToken] = useState<string>(readStoredToken);
  const [tokenDraft, setTokenDraft] = useState<string>(readStoredToken);
  const [authEpoch, setAuthEpoch] = useState<number>(0);
  const [showTokenInput, setShowTokenInput] = useState<boolean>(false);

  // 远端探测状态
  const [probeStatus, setProbeStatus] = useState<'idle' | 'loading' | 'private_or_404' | 'connected' | 'error'>('idle');
  const [probeMessage, setProbeMessage] = useState<string>('');
  const [remoteBranch, setRemoteBranch] = useState<string>('main');
  const [remoteTree, setRemoteTree] = useState<RemoteTreeItem[]>([]);
  const [remoteFileContent, setRemoteFileContent] = useState<string | null>(null);
  const [remoteFileLoading, setRemoteFileLoading] = useState<boolean>(false);
  const [selectedRemotePath, setSelectedRemotePath] = useState<string | null>(null);
  const [rateLimit, setRateLimit] = useState<RateLimitInfo | null>(null);

  // 内置《暮光海盗》工程源码状态
  const [selectedLocalPath, setSelectedLocalPath] = useState<string>(initialFilePath || 'README.md');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [copied, setCopied] = useState<boolean>(false);
  const [activeSubView, setActiveSubView] = useState<'code' | 'audit'>('code');

  const probeAbortRef = useRef<AbortController | null>(null);
  const fileRequestIdRef = useRef(0);
  const copyTimerRef = useRef<number | null>(null);

  const headers = useMemo(() => {
    const result: Record<string, string> = { Accept: 'application/vnd.github.v3+json' };
    const token = githubToken.trim();
    if (token) result.Authorization = `Bearer ${token}`;
    return result;
  }, [githubToken]);

  // 直接定位到某个内置源码文件：重置筛选，避免文件被过滤后回退成第一篇
  const openLocalFile = useCallback((filePath: string) => {
    setSelectedRepo('Mack-top/--muguanghaidao');
    setSelectedLocalPath(filePath);
    setCategoryFilter('all');
    setSearchQuery('');
    setActiveSubView('code');
  }, []);

  useEffect(() => {
    if (initialFilePath) openLocalFile(initialFilePath);
  }, [initialFilePath, fileOpenNonce, openLocalFile]);

  useEffect(() => {
    return () => {
      probeAbortRef.current?.abort();
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const fetchRemoteFile = useCallback(
    async (repoFullName: string, branch: string, filePath: string) => {
      const requestId = ++fileRequestIdRef.current;
      const cacheKey = `${repoFullName}@${branch}:${filePath}:${githubToken ? 'auth' : 'anon'}`;
      const cached = FILE_CACHE.get(cacheKey);
      setSelectedRemotePath(filePath);
      if (cached !== undefined) {
        setRemoteFileContent(cached);
        setRemoteFileLoading(false);
        return;
      }

      setRemoteFileLoading(true);
      try {
        const res = await fetch(
          `https://api.github.com/repos/${repoFullName}/contents/${encodeURI(filePath)}?ref=${encodeURIComponent(branch)}`,
          { headers }
        );
        // 用户在请求期间切换了文件或仓库：丢弃过期响应
        if (requestId !== fileRequestIdRef.current) return;
        setRateLimit((current) => parseRateLimit(res) ?? current);
        if (!res.ok) {
          setRemoteFileContent(
            `// 无法加载文件内容 (HTTP ${res.status})${
              res.status === 403 || res.status === 429 ? '：GitHub API 速率受限，请稍后重试或配置 Token。' : ''
            }`
          );
          return;
        }

        const data = await res.json();
        if (requestId !== fileRequestIdRef.current) return;
        if (typeof data.content === 'string' && data.encoding === 'base64') {
          const binary = atob(data.content.replace(/\n/g, ''));
          const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
          const decoded = new TextDecoder('utf-8').decode(bytes);
          if (FILE_CACHE.size >= 80) {
            const oldestKey = FILE_CACHE.keys().next().value;
            if (oldestKey) FILE_CACHE.delete(oldestKey);
          }
          FILE_CACHE.set(cacheKey, decoded);
          setRemoteFileContent(decoded);
        } else {
          setRemoteFileContent('// 文件过大或非文本格式，请点击右上角在 GitHub 中查看原文件。');
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        if (requestId !== fileRequestIdRef.current) return;
        setRemoteFileContent(`// 读取远端文件失败: ${error instanceof Error ? error.message : String(error)}`);
      } finally {
        if (requestId === fileRequestIdRef.current) setRemoteFileLoading(false);
      }
    },
    [githubToken, headers]
  );

  // 检索远端仓库：带 3 分钟缓存 + 请求中止，避免连点与 StrictMode 造成的竞态/限流
  const probeRepository = useCallback(
    async (repoFullName: string, force = false) => {
      const cacheKey = `${repoFullName}:${githubToken.trim() ? 'auth' : 'anon'}`;
      const cached = PROBE_CACHE.get(cacheKey);
      if (!force && cached && Date.now() - cached.cachedAt < PROBE_CACHE_TTL) {
        // 缓存命中也要终止上一次未完成的请求，保证「最后一次选择」生效
        probeAbortRef.current?.abort();
        fileRequestIdRef.current += 1;
        setRemoteFileLoading(false);
        setProbeStatus(cached.status);
        setProbeMessage(`${cached.message}（缓存于 ${new Date(cached.cachedAt).toLocaleTimeString()}）`);
        setRemoteBranch(cached.branch);
        setRemoteTree(cached.tree);
        setRateLimit(cached.rateLimit);
        if (cached.tree.length > 0) {
          const readme = cached.tree.find((item) => item.path.toLowerCase() === 'readme.md') ?? cached.tree[0];
          void fetchRemoteFile(repoFullName, cached.branch, readme.path);
        }
        return;
      }

      probeAbortRef.current?.abort();
      const controller = new AbortController();
      probeAbortRef.current = controller;
      // 使上一仓库尚未完成的文件请求失效
      fileRequestIdRef.current += 1;

      setProbeStatus('loading');
      setProbeMessage('正在请求 GitHub REST API...');
      setRemoteTree([]);
      setRemoteFileContent(null);
      setRemoteFileLoading(false);
      setSelectedRemotePath(null);

      try {
        const repoRes = await fetch(`https://api.github.com/repos/${repoFullName}`, {
          headers,
          signal: controller.signal
        });
        const nextRateLimit = parseRateLimit(repoRes);
        if (nextRateLimit) setRateLimit(nextRateLimit);

        if (repoRes.status === 404) {
          const message =
            repoFullName === 'Mack-top/--muguanghaidao'
              ? 'GitHub API 返回 404：该仓库当前为 Private（私有仓库）或尚未公开推送。下方展示的是按 Mack-top 公开工程规范重构的《暮光海盗》参考实现源码；输入有权限的 GitHub Token 后点击“重新检测”可切换为远端真实文件，或选择 Mack-top 其它公开仓库。'
              : `仓库 ${repoFullName} 返回 404 Not Found（可能已删除或设为私有）`;
          setProbeStatus('private_or_404');
          setProbeMessage(message);
          setRemoteTree([]);
          PROBE_CACHE.set(cacheKey, {
            status: 'private_or_404',
            message,
            branch: 'main',
            tree: [],
            rateLimit: nextRateLimit,
            cachedAt: Date.now()
          });
          return;
        }

        if (!repoRes.ok) {
          setProbeStatus('error');
          setProbeMessage(
            repoRes.status === 401
              ? 'GitHub Token 无效或已过期（HTTP 401）。请重新配置具有 repo 只读权限的 Token。'
              : repoRes.status === 403 || repoRes.status === 429
              ? `GitHub API 速率受限（HTTP ${repoRes.status}）。请稍后重试，或配置个人 Token 将额度提升至 5,000 次/小时。`
              : `GitHub API 响应状态码: ${repoRes.status}`
          );
          return;
        }

        const repoData = await repoRes.json();
        const defaultBranch = typeof repoData.default_branch === 'string' ? repoData.default_branch : 'main';
        setRemoteBranch(defaultBranch);

        const treeRes = await fetch(
          `https://api.github.com/repos/${repoFullName}/git/trees/${encodeURIComponent(defaultBranch)}?recursive=1`,
          { headers, signal: controller.signal }
        );
        setRateLimit((current) => parseRateLimit(treeRes) ?? current);

        if (!treeRes.ok) {
          setProbeStatus('error');
          setProbeMessage(`已连接仓库，但目录树读取失败 (HTTP ${treeRes.status})。`);
          return;
        }

        const treeData = await treeRes.json();
        const blobs: RemoteTreeItem[] = (Array.isArray(treeData.tree) ? treeData.tree : [])
          .filter(
            (item: RemoteTreeItem) =>
              item.type === 'blob' &&
              !item.path.match(/\.(png|jpe?g|webp|gif|ico|mp3|wav|ogg|ttf|woff2?|zip|pdf)$/i)
          )
          .slice(0, 300);

        const message = `已实时连接 ${repoFullName}（${defaultBranch} 分支，共检出 ${blobs.length} 个源码文件）`;
        setRemoteTree(blobs);
        setProbeStatus('connected');
        setProbeMessage(message);
        PROBE_CACHE.set(cacheKey, {
          status: 'connected',
          message,
          branch: defaultBranch,
          tree: blobs,
          rateLimit: nextRateLimit,
          cachedAt: Date.now()
        });

        if (blobs.length > 0) {
          const readme = blobs.find((item) => item.path.toLowerCase() === 'readme.md') ?? blobs[0];
          void fetchRemoteFile(repoFullName, defaultBranch, readme.path);
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setProbeStatus('error');
        setProbeMessage(`网络连接异常: ${error instanceof Error ? error.message : String(error)}`);
      }
    },
    [fetchRemoteFile, githubToken, headers]
  );

  // 切换仓库或显式应用/清除 Token 时才探测；逐字输入不会触发请求
  useEffect(() => {
    // 普通切换仓库允许命中 3 分钟缓存；Token 变化时缓存已清空，仍会发出新请求
    void probeRepository(selectedRepo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRepo, authEpoch]);

  const handleSaveToken = () => {
    const token = tokenDraft.trim();
    writeStoredToken(token);
    setGithubToken(token);
    setTokenDraft(token);
    setShowTokenInput(false);
    PROBE_CACHE.clear();
    FILE_CACHE.clear();
    // 触发探测 effect，确保使用最新 headers 而不是旧闭包
    setAuthEpoch((epoch) => epoch + 1);
  };

  const handleClearToken = () => {
    writeStoredToken('');
    setGithubToken('');
    setTokenDraft('');
    setShowTokenInput(false);
    PROBE_CACHE.clear();
    FILE_CACHE.clear();
    setAuthEpoch((epoch) => epoch + 1);
  };

  // 是否正在浏览远端实时源码
  const isShowingRemoteLive = probeStatus === 'connected' && remoteTree.length > 0;
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredLocalFiles = useMemo(() => {
    return MUGUANG_CODE_FILES.filter((file) => {
      const matchesCategory =
        categoryFilter === 'all' ||
        (categoryFilter === 'backend' && file.category.startsWith('backend')) ||
        file.category === categoryFilter;
      const matchesSearch =
        !normalizedQuery ||
        file.path.toLowerCase().includes(normalizedQuery) ||
        file.summary.toLowerCase().includes(normalizedQuery) ||
        file.content.toLowerCase().includes(normalizedQuery);
      return matchesCategory && matchesSearch;
    });
  }, [categoryFilter, normalizedQuery]);

  const filteredRemoteFiles = useMemo(
    () =>
      remoteTree.filter((item) => !normalizedQuery || item.path.toLowerCase().includes(normalizedQuery)),
    [remoteTree, normalizedQuery]
  );

  const currentLocalFile: CodeFileItem = useMemo(
    () => MUGUANG_CODE_FILES.find((file) => file.path === selectedLocalPath) ?? MUGUANG_CODE_FILES[0],
    [selectedLocalPath]
  );

  const activeCodeText = isShowingRemoteLive
    ? remoteFileContent || '// 请从左侧选择文件查看源码'
    : currentLocalFile.content;

  const activeFilePath = isShowingRemoteLive ? selectedRemotePath || 'README.md' : currentLocalFile.path;
  const codeLines = useMemo(() => activeCodeText.split('\n'), [activeCodeText]);

  const extractedSymbols = useMemo(() => {
    const symbols: { label: string; kind: string; line: number }[] = [];
    codeLines.forEach((line, idx) => {
      const fnMatch = line.match(/export\s+(?:async\s+)?function\s+([A-Za-z0-9_]+)/);
      if (fnMatch) symbols.push({ label: `${fnMatch[1]}()`, kind: 'func', line: idx + 1 });

      const ifaceMatch = line.match(/export\s+(?:interface|type|class)\s+([A-Za-z0-9_]+)/);
      if (ifaceMatch) symbols.push({ label: ifaceMatch[1], kind: 'type', line: idx + 1 });

      const sqlMatch = line.match(/CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+([A-Za-z0-9_]+)/i);
      if (sqlMatch) symbols.push({ label: `TABLE ${sqlMatch[1]}`, kind: 'table', line: idx + 1 });

      const routeMatch = line.match(/router\.(get|post|put|delete)\(['"]([^'"]+)['"]/);
      if (routeMatch) symbols.push({ label: `${routeMatch[1].toUpperCase()} ${routeMatch[2]}`, kind: 'route', line: idx + 1 });
    });
    return symbols;
  }, [codeLines]);

  const handleCopyCode = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(activeCodeText);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = activeCodeText;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadFile = () => {
    const blob = new Blob([activeCodeText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = activeFilePath.split('/').pop() || 'code.txt';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  return (
    <div className="space-y-4">
      {/* Top Repository Connection & Diagnostic Bar */}
      <div className="rounded-2xl border border-amber-500/25 bg-slate-900/90 p-4 shadow-xl backdrop-blur-md">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-xl bg-amber-500/15 px-3 py-1.5 text-amber-300 border border-amber-500/30">
              <FolderGit2 className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-wider">GitHub 仓库源</span>
            </div>

            {/* Repo Selector */}
            <select
              value={selectedRepo}
              onChange={(e) => setSelectedRepo(e.target.value)}
              aria-label="选择要查看的 GitHub 仓库"
              className="max-w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-slate-100 focus:border-amber-400 focus:outline-none sm:px-3.5 sm:text-sm"
            >
              {MACK_TOP_REPOS.map((r) => (
                <option key={r.fullName} value={r.fullName}>
                  {r.fullName} {r.isPublic ? '（公开可直连）' : '（目标库 · 暮光海盗）'}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => probeRepository(selectedRepo, true)}
              disabled={probeStatus === 'loading'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-200 hover:border-amber-400/50 hover:text-amber-300 transition disabled:cursor-wait disabled:opacity-60"
              title="强制重新检测 GitHub 远端仓库状态（忽略缓存）"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${probeStatus === 'loading' ? 'animate-spin text-amber-400' : ''}`} />
              {probeStatus === 'loading' ? '检测中...' : '重新检测远端'}
            </button>

            <button
              type="button"
              onClick={() => {
                setTokenDraft(githubToken);
                setShowTokenInput((value) => !value);
              }}
              aria-expanded={showTokenInput}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-amber-400/50 hover:text-amber-300"
            >
              <KeyRound className="h-3.5 w-3.5 text-amber-400" />
              {githubToken ? '已配置 Token (点击修改)' : '配置私有库 Token'}
            </button>

            <a
              href={`https://github.com/${selectedRepo}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-xs text-slate-300 hover:text-white transition"
            >
              打开 GitHub 原链
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Sub-view Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950 p-1">
              <button
                onClick={() => setActiveSubView('code')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeSubView === 'code'
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <FileCode2 className="h-3.5 w-3.5" />
                源码浏览器 ({isShowingRemoteLive ? filteredRemoteFiles.length : filteredLocalFiles.length})
              </button>
              <button
                onClick={() => setActiveSubView('audit')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  activeSubView === 'audit'
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                架构与安全走查 ({CODE_AUDIT_CHECKS.length})
              </button>
            </div>

            <button
              onClick={onSwitchToPlayableDemo}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:brightness-110 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              运行游戏演练台
            </button>
          </div>
        </div>

        {/* Optional GitHub PAT Input Box */}
        {showTokenInput && (
          <div className="mt-3 flex flex-col gap-2 rounded-xl border border-amber-500/30 bg-slate-950/90 p-3 sm:flex-row sm:items-center">
            <div className="flex-1 text-xs text-slate-300">
              <span className="font-semibold text-amber-300">私有仓库直连：</span>
              若 <code className="text-amber-200">Mack-top/--muguanghaidao</code> 当前为 Private 状态，粘贴您的
              GitHub Personal Access Token 即可直连真实分支与代码。Token 仅写入本机 localStorage，不会上传到任何服务器；建议使用仅含
              <code className="mx-1 text-amber-200">repo</code>只读权限的细粒度 Token：
            </div>
            <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
              <input
                type="password"
                value={tokenDraft}
                onChange={(e) => setTokenDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveToken();
                }}
                placeholder="ghp_... 或 github_pat_..."
                autoComplete="off"
                spellCheck={false}
                aria-label="GitHub Personal Access Token"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-xs text-slate-100 focus:border-amber-400 focus:outline-none sm:w-60"
              />
              <button
                type="button"
                onClick={handleSaveToken}
                className="shrink-0 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
              >
                保存并拉取
              </button>
              {githubToken && (
                <button
                  type="button"
                  onClick={handleClearToken}
                  className="shrink-0 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
                >
                  清除 Token
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowTokenInput(false)}
                aria-label="关闭 Token 输入面板"
                className="shrink-0 self-end rounded-lg border border-slate-700 p-1.5 text-slate-400 transition hover:text-white sm:self-auto"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Probe Status Alert */}
        <div
          className={`mt-3 flex flex-col gap-2 rounded-xl border px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between ${
            probeStatus === 'connected'
              ? 'border-emerald-500/30 bg-emerald-950/30 text-emerald-200'
              : probeStatus === 'private_or_404'
              ? 'border-amber-500/30 bg-amber-950/30 text-amber-200'
              : probeStatus === 'error'
              ? 'border-rose-500/30 bg-rose-950/30 text-rose-200'
              : 'border-slate-700 bg-slate-950/60 text-slate-300'
          }`}
        >
          <div className="flex items-start gap-2 sm:items-center">
            {probeStatus === 'connected' ? (
              <Globe className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : probeStatus === 'private_or_404' ? (
              <Lock className="h-4 w-4 shrink-0 text-amber-400" />
            ) : probeStatus === 'error' ? (
              <WifiOff className="h-4 w-4 shrink-0 text-rose-400" />
            ) : probeStatus === 'loading' ? (
              <RefreshCw className="h-4 w-4 shrink-0 animate-spin text-amber-400" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-slate-400" />
            )}
            <span>{probeMessage || '正在检测 GitHub 仓库状态...'}</span>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {rateLimit && (
              <span
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/80 px-2 py-1 font-mono text-[10px] text-slate-400"
                title="GitHub REST API 当前小时的剩余额度；未配置 Token 时匿名额度为 60 次/小时"
              >
                <Gauge className="h-3 w-3 text-sky-400" />
                API {rateLimit.remaining}/{rateLimit.limit}
              </span>
            )}
            {probeStatus === 'private_or_404' && (
              <button
                type="button"
                onClick={() => {
                  setSelectedRepo('Mack-top/daluandou');
                  setActiveSubView('code');
                }}
                className="rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300 transition hover:bg-amber-500/20"
              >
                切换查看公开库 Mack-top/daluandou
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Subview 1: Architecture & Security Audit Report */}
      {activeSubView === 'audit' ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-amber-400" />
                《暮光海盗 · 暮光海岛 (Mack-top/--muguanghaidao)》代码架构与安全走查清单
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                对齐 Mack-top 全栈游戏工程标准（React 19 + Express 5 + node:sqlite + 确定性战斗 + 乐观锁存档），点击任意条目可直接定位对应源码文件。
              </p>

              <div className="mt-4 space-y-3">
                {CODE_AUDIT_CHECKS.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-800 bg-slate-950/80 p-4 hover:border-amber-500/40 transition"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold uppercase ${
                            item.status === 'hardened'
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : item.status === 'passed'
                              ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                              : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          }`}
                        >
                          {item.status === 'hardened' ? '已加固 HARDENED' : item.status === 'passed' ? '通过 PASSED' : '提示 NOTICE'}
                        </span>
                        <span className="text-xs font-semibold text-amber-400">[{item.module}]</span>
                        <h4 className="text-sm font-bold text-slate-100">{item.title}</h4>
                      </div>

                      <button
                        type="button"
                        onClick={() => openLocalFile(item.fileRef)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-amber-300 transition hover:bg-slate-700"
                      >
                        查看 {item.fileRef}
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-300">{item.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right column: Mack-top Account Repo Overview */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Terminal className="h-4 w-4 text-amber-400" />
              Mack-top 账号关联游戏仓库一览
            </h3>
            <p className="text-xs text-slate-400">
              通过 GitHub API 实测扫描到的关联仓库状态，点击即可切换实时读取代码树：
            </p>
            <div className="space-y-2.5">
              {MACK_TOP_REPOS.map((repo) => (
                <div
                  key={repo.fullName}
                  onClick={() => {
                    setSelectedRepo(repo.fullName);
                    setActiveSubView('code');
                  }}
                  className={`cursor-pointer rounded-xl border p-3 transition ${
                    selectedRepo === repo.fullName
                      ? 'border-amber-500/60 bg-amber-500/10'
                      : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-100">{repo.fullName}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        repo.isPublic
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {repo.isPublic ? 'PUBLIC 公开' : 'PRIVATE / 内置镜像'}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400 line-clamp-2">{repo.description}</p>
                  <div className="mt-2 flex items-center justify-between text-[10px] text-slate-500">
                    <span>主语言: {repo.language}</span>
                    <span>更新: {repo.pushedAt}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* Subview 2: Main IDE Code Browser */
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left File Tree Sidebar */}
          <div className="lg:col-span-3 flex flex-col rounded-2xl border border-slate-800 bg-slate-900/90 overflow-hidden">
            <div className="border-b border-slate-800 p-3 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                <span className="flex items-center gap-1.5">
                  <GitBranch className="h-3.5 w-3.5 text-amber-400" />
                  {isShowingRemoteLive ? `${selectedRepo} (${remoteBranch})` : '暮光海盗参考实现 (local)'}
                </span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                  {isShowingRemoteLive ? `${filteredRemoteFiles.length} 文件` : `${filteredLocalFiles.length} 核心文件`}
                </span>
              </div>

              {/* Search box */}
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
                <label htmlFor="code-file-search" className="sr-only">
                  搜索文件名或代码关键字
                </label>
                <input
                  id="code-file-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setSearchQuery('');
                  }}
                  placeholder="搜索文件名或代码关键字..."
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 py-1.5 pl-8 pr-8 text-xs text-slate-200 placeholder-slate-500 transition focus:border-amber-400 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="清空搜索"
                    className="absolute right-2 top-1.5 rounded p-0.5 text-slate-500 transition hover:text-amber-300"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Module Category Pills (when browsing built-in Muguang Haidao project) */}
              {!isShowingRemoteLive && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {[
                    { id: 'all', label: '全部' },
                    { id: 'backend', label: '后端/SQLite' },
                    { id: 'frontend', label: '前端 React' },
                    { id: 'android', label: 'Android' },
                    { id: 'scripts', label: '测试脚本' },
                    { id: 'docs', label: '文档/配置' }
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setCategoryFilter(tab.id)}
                      className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                        categoryFilter === tab.id
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : 'bg-slate-950 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* File list */}
            <div className="max-h-[320px] overflow-y-auto divide-y divide-slate-800/50 p-2 space-y-1 lg:max-h-[560px]">
              {((isShowingRemoteLive && filteredRemoteFiles.length === 0) ||
                (!isShowingRemoteLive && filteredLocalFiles.length === 0)) && (
                <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-6 text-center">
                  <Search className="mx-auto mb-2 h-6 w-6 text-slate-600" />
                  <p className="text-xs text-slate-400">未找到匹配「{searchQuery}」的文件</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setCategoryFilter('all');
                    }}
                    className="mt-3 rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300 transition hover:bg-amber-500/20"
                  >
                    清除筛选条件
                  </button>
                </div>
              )}
              {isShowingRemoteLive
                ? filteredRemoteFiles.map((item) => {
                    const isSelected = selectedRemotePath === item.path;
                    return (
                      <button
                        key={item.path}
                        type="button"
                        onClick={() => void fetchRemoteFile(selectedRepo, remoteBranch, item.path)}
                        className={`w-full text-left rounded-xl px-3 py-2 transition flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                            : 'text-slate-300 hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-medium">{item.path}</div>
                        </div>
                        {item.size !== undefined && (
                          <span className="shrink-0 text-[10px] text-slate-500">
                            {(item.size / 1024).toFixed(1)} KB
                          </span>
                        )}
                      </button>
                    );
                  })
                : filteredLocalFiles.map((file) => {
                    const isSelected = currentLocalFile.path === file.path;
                    return (
                      <button
                        key={file.path}
                        onClick={() => setSelectedLocalPath(file.path)}
                        className={`w-full text-left rounded-xl p-2.5 transition flex flex-col gap-1 ${
                          isSelected
                            ? 'bg-amber-500/15 border border-amber-500/35 text-amber-200'
                            : 'hover:bg-slate-800/60 text-slate-300 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-xs font-bold truncate">
                            {file.category.startsWith('backend-db') ? (
                              <Database className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                            ) : file.category.startsWith('backend') ? (
                              <Server className="h-3.5 w-3.5 text-purple-400 shrink-0" />
                            ) : file.category === 'frontend' ? (
                              <Layout className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                            ) : file.category === 'android' ? (
                              <Smartphone className="h-3.5 w-3.5 text-lime-400 shrink-0" />
                            ) : (
                              <FileCode2 className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                            )}
                            <span className="truncate">{file.path}</span>
                          </span>
                          <span className="shrink-0 rounded bg-slate-950 px-1.5 py-0.5 text-[10px] text-slate-400">
                            {(file.size / 1024).toFixed(1)} KB
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 line-clamp-1 pl-5">{file.summary}</p>
                      </button>
                    );
                  })}
            </div>
          </div>

          {/* Center & Right: Code Viewer + File Architecture Digest */}
          <div className="lg:col-span-9 flex flex-col gap-4">
            {/* File Metadata & Highlights Card (when viewing built-in Muguang Haidao files) */}
            {!isShowingRemoteLive && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md border border-amber-500/30 bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                        {currentLocalFile.language.toUpperCase()}
                      </span>
                      <h2 className="font-mono text-sm font-bold text-white">{currentLocalFile.path}</h2>
                      <span
                        className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] text-slate-400"
                        title="私有仓库无法匿名读取时展示的本地参考实现，不代表远端真实文件内容"
                      >
                        参考实现
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-300">{currentLocalFile.summary}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-amber-400 hover:text-amber-300 transition"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? '已复制源码' : '复制源码'}
                    </button>
                    <button
                      onClick={handleDownloadFile}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-amber-400 hover:text-amber-300 transition"
                    >
                      <Download className="h-3.5 w-3.5" />
                      下载文件
                    </button>
                  </div>
                </div>

                {/* Key technical points */}
                <div className="mt-3 flex flex-wrap gap-2">
                  {currentLocalFile.highlights.map((hl, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950/90 border border-slate-800 px-2.5 py-1 text-[11px] text-slate-300"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                      {hl}
                    </span>
                  ))}
                </div>

                {/* Extracted Symbols Bar */}
                {extractedSymbols.length > 0 && (
                  <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-slate-800/80">
                    <span className="text-[11px] font-semibold text-slate-400 shrink-0">符号大纲:</span>
                    {extractedSymbols.map((sym, i) => (
                      <span
                        key={i}
                        className="shrink-0 rounded-md bg-slate-950 px-2 py-0.5 text-[11px] font-mono text-amber-300 border border-slate-800"
                      >
                        {sym.label} <span className="text-slate-500">:{sym.line}</span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Main Code Window */}
            <div className="rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-4 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <div className="hidden shrink-0 gap-1.5 sm:flex">
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
                  </div>
                  <span className="ml-2 truncate font-mono text-xs text-slate-300">{activeFilePath}</span>
                  <span className="shrink-0 rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400">
                    {codeLines.length} 行
                  </span>
                  {isShowingRemoteLive && (
                    <span className="hidden shrink-0 items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 sm:inline-flex">
                      <Globe className="h-3 w-3" />
                      GitHub 实时
                    </span>
                  )}
                </div>

                {isShowingRemoteLive && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-200 transition hover:text-amber-300"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? '已复制' : '复制'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadFile}
                      aria-label="下载当前远端文件"
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-xs text-slate-200 transition hover:text-amber-300"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {remoteFileLoading ? (
                <div className="flex items-center justify-center py-24 text-sm text-slate-400 gap-2">
                  <RefreshCw className="h-4 w-4 animate-spin text-amber-400" />
                  正在从 GitHub 实时拉取文件内容...
                </div>
              ) : (
                <div className="max-h-[540px] overflow-auto p-4 font-mono text-xs leading-6">
                  {codeLines.map((line, idx) => {
                    const isComment =
                      line.trim().startsWith('//') ||
                      line.trim().startsWith('--') ||
                      line.trim().startsWith('/*') ||
                      line.trim().startsWith('*');
                    const isHeading = line.trim().startsWith('#');
                    const isKeyword =
                      /\b(export|function|interface|type|const|let|return|async|await|CREATE|TABLE|PRIMARY|KEY|FOREIGN|SELECT|INSERT|class|public|private)\b/.test(
                        line
                      );

                    return (
                      <div
                        key={idx}
                        className="flex hover:bg-slate-900/80 rounded px-1 transition-colors"
                      >
                        <span className="w-11 shrink-0 select-none pr-4 text-right text-slate-600">
                          {idx + 1}
                        </span>
                        <span
                          className={`whitespace-pre overflow-x-auto ${
                            isComment
                              ? 'text-emerald-400/80 italic'
                              : isHeading
                              ? 'text-amber-300 font-bold'
                              : isKeyword
                              ? 'text-sky-200'
                              : 'text-slate-200'
                          }`}
                        >
                          {line || ' '}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
