const API = 'https://api.github.com';
const REQUEST_TIMEOUT_MS = 12000;
export const MAX_PREVIEW_BYTES = 2 * 1024 * 1024;
const MAX_ENTRIES = 4000;

export interface RepoInfo {
  fullName: string;
  description: string | null;
  defaultBranch: string;
  language: string | null;
  stars: number;
  forks: number;
  pushedAt: string;
  sizeKb: number;
  isPrivate: boolean;
  htmlUrl: string;
}

export interface TreeEntry {
  path: string;
  size: number;
  sha?: string;
}

export interface CommitInfo {
  sha: string;
  message: string;
  author: string;
  date: string;
  htmlUrl: string;
}

export type ProbeError =
  | { kind: 'not_found' }
  | { kind: 'rate_limited'; resetAt: number | null }
  | { kind: 'bad_token'; status: number }
  | { kind: 'network' }
  | { kind: 'http'; status: number }
  | { kind: 'too_large'; size: number }
  | { kind: 'binary' };

export function isProbeError(e: unknown): e is ProbeError {
  return typeof e === 'object' && e !== null && 'kind' in e;
}

export function describeError(e: ProbeError): string {
  switch (e.kind) {
    case 'not_found':
      return 'GitHub 返回 404。常见原因：仓库是私有的、地址有误，或仓库已改名 / 删除。';
    case 'rate_limited':
      return e.resetAt
        ? `GitHub 匿名访问额度已用完（每小时 60 次），将于 ${new Date(e.resetAt).toLocaleTimeString()} 重置；配置 Token 后可提高到每小时 5,000 次。`
        : 'GitHub 访问额度已用完，请稍后再试或配置 Token。';
    case 'bad_token':
      return `Token 无效或没有访问该仓库的权限（HTTP ${e.status}）。请确认令牌未过期，并已勾选 repo 权限。`;
    case 'network':
      return '无法连接 GitHub：网络异常或请求超时。';
    case 'http':
      return `GitHub 接口返回了异常状态码 ${e.status}。`;
    case 'too_large':
      return `文件过大（${Math.round(e.size / 1024)} KB），超过 2 MB 的预览上限，请在 GitHub 中查看。`;
    case 'binary':
      return '这是二进制文件，无法以文本方式预览。';
  }
}

async function gh<T>(path: string, token: string, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const headers: Record<string, string> = { Accept: 'application/vnd.github+json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(API + path, { headers, signal: controller.signal });

    if (res.status === 404) throw { kind: 'not_found' } satisfies ProbeError;
    if (res.status === 401) throw { kind: 'bad_token', status: 401 } satisfies ProbeError;
    if (res.status === 403) {
      if (res.headers.get('X-RateLimit-Remaining') === '0') {
        const reset = res.headers.get('X-RateLimit-Reset');
        throw { kind: 'rate_limited', resetAt: reset ? Number(reset) * 1000 : null } satisfies ProbeError;
      }
      throw { kind: 'bad_token', status: 403 } satisfies ProbeError;
    }
    if (!res.ok) throw { kind: 'http', status: res.status } satisfies ProbeError;
    return (await res.json()) as T;
  } catch (e) {
    if (isProbeError(e)) throw e;
    if (signal?.aborted) throw { kind: 'network' } satisfies ProbeError;
    throw { kind: 'network' } satisfies ProbeError;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

export async function fetchRepo(fullName: string, token: string, signal?: AbortSignal): Promise<RepoInfo> {
  const d = await gh<Json>(`/repos/${fullName}`, token, signal);
  return {
    fullName: d.full_name ?? fullName,
    description: typeof d.description === 'string' ? d.description : null,
    defaultBranch: d.default_branch || 'main',
    language: d.language ?? null,
    stars: d.stargazers_count ?? 0,
    forks: d.forks_count ?? 0,
    pushedAt: d.pushed_at ?? '',
    sizeKb: d.size ?? 0,
    isPrivate: Boolean(d.private),
    htmlUrl: d.html_url ?? `https://github.com/${fullName}`,
  };
}

export async function fetchBranches(fullName: string, token: string, signal?: AbortSignal): Promise<string[]> {
  const d = await gh<Json[]>(`/repos/${fullName}/branches?per_page=100`, token, signal);
  return Array.isArray(d) ? d.map((b) => String(b.name)).filter(Boolean) : [];
}

export async function fetchCommits(fullName: string, branch: string, token: string, signal?: AbortSignal): Promise<CommitInfo[]> {
  const d = await gh<Json[]>(`/repos/${fullName}/commits?sha=${encodeURIComponent(branch)}&per_page=8`, token, signal);
  if (!Array.isArray(d)) return [];
  return d.map((c) => ({
    sha: String(c.sha ?? '').slice(0, 7),
    message: String(c.commit?.message ?? '').split('\n')[0] || '（无说明）',
    author: String(c.commit?.author?.name ?? c.author?.login ?? 'unknown'),
    date: String(c.commit?.author?.date ?? ''),
    htmlUrl: String(c.html_url ?? ''),
  }));
}

const TEXT_EXT = new Set([
  'ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'json', 'map', 'md', 'mdx', 'txt', 'css', 'scss', 'less', 'html', 'htm', 'xml', 'svg', 'vue', 'svelte',
  'sql', 'py', 'java', 'kt', 'kts', 'go', 'rs', 'c', 'h', 'cpp', 'hpp', 'cs', 'rb', 'php', 'swift', 'm', 'dart', 'lua', 'sh', 'bash', 'ps1',
  'yml', 'yaml', 'toml', 'ini', 'cfg', 'conf', 'env', 'gradle', 'properties', 'csv', 'lock', 'dockerfile', 'godot', 'tscn', 'tres',
]);
const TEXT_NAMES = new Set(['license', 'makefile', 'dockerfile', 'readme', '.gitignore', '.env.example', '.editorconfig', '.npmrc', '.nvmrc', '.gitattributes', 'copying']);

export function isTextPath(path: string, size: number): boolean {
  if (size > MAX_PREVIEW_BYTES) return false;
  const name = path.split('/').pop()?.toLowerCase() ?? '';
  if (TEXT_NAMES.has(name)) return true;
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return false;
  return TEXT_EXT.has(name.slice(dot + 1));
}

export async function fetchTree(fullName: string, branch: string, token: string, signal?: AbortSignal): Promise<{ entries: TreeEntry[]; truncated: boolean }> {
  const d = await gh<Json>(`/repos/${fullName}/git/trees/${encodeURIComponent(branch)}?recursive=1`, token, signal);
  const raw: Json[] = Array.isArray(d?.tree) ? d.tree : [];
  const entries: TreeEntry[] = [];
  for (const item of raw) {
    if (item.type !== 'blob') continue;
    const path = String(item.path ?? '');
    const size = Number(item.size ?? 0);
    if (!path || path.includes('node_modules/')) continue;
    if (!isTextPath(path, size)) continue;
    entries.push({ path, size, sha: item.sha ? String(item.sha) : undefined });
    if (entries.length >= MAX_ENTRIES) break;
  }
  return { entries, truncated: Boolean(d?.truncated) || entries.length >= MAX_ENTRIES };
}

function decodeBase64(b64: string): string {
  const bin = atob(b64.replace(/\s+/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

/** 通过 Git Blobs 接口读取文件内容（支持最大 100 MB，不受 Contents 接口 1 MB 限制） */
export async function fetchBlob(fullName: string, sha: string, size: number, token: string, signal?: AbortSignal): Promise<string> {
  if (size > MAX_PREVIEW_BYTES) throw { kind: 'too_large', size } satisfies ProbeError;
  const d = await gh<Json>(`/repos/${fullName}/git/blobs/${encodeURIComponent(sha)}`, token, signal);
  if (!d || typeof d.content !== 'string') throw { kind: 'http', status: 500 } satisfies ProbeError;
  const text = decodeBase64(d.content);
  if (text.includes('\u0000') || (text.match(/\uFFFD/g)?.length ?? 0) > 20) throw { kind: 'binary' } satisfies ProbeError;
  return text;
}

export function timeAgo(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '未知';
  const minutes = Math.round((Date.now() - t) / 60000);
  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.round(hours / 24);
  return days < 30 ? `${days} 天前` : new Date(t).toLocaleDateString();
}
