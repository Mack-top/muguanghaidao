import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Check, Copy, Download, ExternalLink, Search, WrapText, X } from 'lucide-react';
import { LANG_LABEL, extractSymbols, langOf, tokenize, type Lang } from './highlight';
import { Spinner, copyText, downloadText } from '../ui';

export interface FileView {
  path: string;
  text: string;
  htmlUrl?: string;
  title?: string;
  summary?: string;
  runs?: boolean;
}

export type FileState =
  | { status: 'idle' }
  | { status: 'loading'; path: string }
  | { status: 'ready'; view: FileView }
  | { status: 'error'; path: string; message: string };

const MAX_TOKEN_LINES = 3000;
const ICON_BTN =
  'inline-flex h-8 w-8 items-center justify-center rounded-lg text-view-ink-2 transition-colors hover:bg-view-line hover:text-view-ink';

function IconBtn({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={active} onClick={onClick} className={`${ICON_BTN} ${active ? 'bg-view-line text-[#f1c361]' : ''}`}>
      {children}
    </button>
  );
}

export function CodePane({ file, jump }: { file: FileState; jump: { line: number; nonce: number } | null }) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [wrap, setWrap] = useState(false);
  const [copied, setCopied] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [current, setCurrent] = useState(0);

  const view = file.status === 'ready' ? file.view : null;
  const path = view?.path ?? null;
  const lang: Lang = view ? langOf(view.path) : 'plain';
  const lines = useMemo(() => view?.text.split('\n') ?? [], [view]);
  const tokens = useMemo(() => {
    if (!view || lang === 'plain') return null;
    try {
      return tokenize(view.text, lang);
    } catch {
      return null;
    }
  }, [view, lang]);

  const matches = useMemo(() => {
    if (!query || !view) return [] as number[];
    const q = query.toLowerCase();
    const out: number[] = [];
    for (let i = 0; i < lines.length; i++) if (lines[i].toLowerCase().includes(q)) out.push(i + 1);
    return out;
  }, [query, view, lines]);
  const matchSet = useMemo(() => new Set(matches), [matches]);
  const currentLine = matches.length ? matches[Math.min(current, matches.length - 1)] : -1;

  const scrollToLine = (n: number) => {
    const body = bodyRef.current;
    const el = body?.querySelector<HTMLElement>(`[data-line="${n}"]`);
    if (!body || !el) return;
    body.scrollTop = Math.max(0, el.offsetTop - body.clientHeight / 3);
  };

  const lastJump = useRef(0);
  useEffect(() => {
    if (jump && jump.nonce !== lastJump.current) {
      lastJump.current = jump.nonce;
      scrollToLine(jump.line);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jump]);

  useEffect(() => {
    setQuery('');
    setCurrent(0);
    bodyRef.current?.scrollTo({ top: 0 });
  }, [path]);

  useEffect(() => {
    if (matches.length) scrollToLine(matches[Math.min(current, matches.length - 1)]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, matches]);

  const step = (dir: 1 | -1) => {
    if (!matches.length) return;
    setCurrent((c) => (c + dir + matches.length) % matches.length);
  };

  const onFindKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      step(e.shiftKey ? -1 : 1);
    } else if (e.key === 'Escape') {
      setFindOpen(false);
    }
  };

  const onRootKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      setFindOpen(true);
    }
  };

  const onCopy = async () => {
    if (!view) return;
    if (await copyText(view.text)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const parts = view ? view.path.split('/') : [];
  const name = parts.pop() ?? '';
  const tooLong = lines.length > MAX_TOKEN_LINES;

  return (
    <div className="flex min-h-[560px] flex-col overflow-hidden rounded-xl border border-view-line bg-view text-view-ink" tabIndex={-1} onKeyDown={onRootKey}>
      <div className="flex flex-wrap items-center gap-2 border-b border-view-line bg-view-bar px-3 py-2">
        <div className="flex min-w-0 flex-1 items-center gap-1 font-mono text-sm">
          <span className="truncate text-view-ink-2">{parts.join('/') ? `${parts.join('/')}/` : ''}</span>
          <span className="truncate font-semibold text-view-ink">{name}</span>
        </div>
        {view && <span className="rounded bg-view-line px-2 py-0.5 text-xs text-view-ink-2">{LANG_LABEL[lang]}</span>}
        {view && (
          <span className="tnum text-xs text-view-ink-2">
            {lines.length} 行 · {(view.text.length / 1024).toFixed(1)} KB
          </span>
        )}
        <div className="flex items-center gap-1">
          <IconBtn label="查找（Ctrl+F）" active={findOpen} onClick={() => setFindOpen((o) => !o)}>
            <Search className="h-4 w-4" />
          </IconBtn>
          <IconBtn label={wrap ? '关闭自动换行' : '自动换行'} active={wrap} onClick={() => setWrap((w) => !w)}>
            <WrapText className="h-4 w-4" />
          </IconBtn>
          <IconBtn label={copied ? '已复制' : '复制全部'} onClick={onCopy}>
            {copied ? <Check className="h-4 w-4 text-[#8fe0b0]" /> : <Copy className="h-4 w-4" />}
          </IconBtn>
          <IconBtn label="下载文件" onClick={() => view && downloadText(name || 'file.txt', view.text)}>
            <Download className="h-4 w-4" />
          </IconBtn>
          {view?.htmlUrl && (
            <a href={view.htmlUrl} target="_blank" rel="noreferrer" title="在 GitHub 中打开此文件" aria-label="在 GitHub 中打开此文件" className={ICON_BTN}>
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
      </div>

      {view?.summary && (
        <div className="border-b border-view-line bg-view-bar px-3 py-2 text-xs leading-relaxed text-view-ink-2">
          {view.runs !== undefined && (
            <span className={`mr-2 rounded px-1.5 py-0.5 font-semibold ${view.runs ? 'bg-[#1d4433] text-[#8fe0b0]' : 'bg-[#46381a] text-[#f1c361]'}`}>
              {view.runs ? '内置示例中实际运行' : '参考片段 · 未运行'}
            </span>
          )}
          {view.summary}
        </div>
      )}

      {findOpen && (
        <div className="flex items-center gap-2 border-b border-view-line bg-view-bar px-3 py-2">
          <Search className="h-4 w-4 shrink-0 text-view-ink-2" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCurrent(0);
            }}
            onKeyDown={onFindKey}
            placeholder="在当前文件中查找…"
            className="h-8 min-w-0 flex-1 bg-transparent text-sm text-view-ink placeholder:text-view-ink-2 focus:outline-none"
          />
          <span className="tnum shrink-0 text-xs text-view-ink-2">{query ? `${matches.length ? Math.min(current, matches.length - 1) + 1 : 0} / ${matches.length}` : ''}</span>
          <IconBtn label="上一处（Shift+Enter）" onClick={() => step(-1)}>
            <ArrowUp className="h-4 w-4" />
          </IconBtn>
          <IconBtn label="下一处（Enter）" onClick={() => step(1)}>
            <ArrowDown className="h-4 w-4" />
          </IconBtn>
          <IconBtn label="关闭查找（Esc）" onClick={() => setFindOpen(false)}>
            <X className="h-4 w-4" />
          </IconBtn>
        </div>
      )}

      {file.status === 'idle' && (
        <div className="flex flex-1 items-center justify-center px-6 py-24 text-center text-sm text-view-ink-2">从左侧的目录树选择一个文件开始阅读</div>
      )}
      {file.status === 'loading' && (
        <div className="flex flex-1 items-center justify-center gap-2 px-6 py-24 text-sm text-view-ink-2">
          <Spinner className="h-4 w-4 text-[#f1c361]" />
          正在从 GitHub 读取 {file.path.split('/').pop()}…
        </div>
      )}
      {file.status === 'error' && (
        <div className="flex flex-1 items-center justify-center px-6 py-24 text-center text-sm text-[#f0a37a]">
          {file.path}：{file.message}
        </div>
      )}

      {view && (
        <div ref={bodyRef} className={`view-scroll relative max-h-[72vh] min-h-[420px] flex-1 overflow-auto font-mono text-sm ${wrap ? 'code-wrap' : ''}`}>
          {tooLong ? (
            <>
              <div className="border-b border-view-line bg-view-bar px-4 py-2 font-sans text-xs text-view-ink-2">
                文件超过 {MAX_TOKEN_LINES} 行，已关闭行号与语法高亮以保证滚动流畅。
              </div>
              <pre className="p-4 text-sm">{view.text}</pre>
            </>
          ) : tokens ? (
            tokens.map((toks, i) => {
              const ln = i + 1;
              return (
                <div key={ln} data-line={ln} className={`code-line ${matchSet.has(ln) ? 'is-match' : ''} ${ln === currentLine ? 'is-current' : ''}`}>
                  <span className="code-gutter">{ln}</span>
                  <span className="code-body">
                    {toks.map((t, j) => (t.c ? <span key={j} className={`tk-${t.c}`}>{t.v}</span> : t.v))}
                  </span>
                </div>
              );
            })
          ) : (
            lines.map((text, i) => {
              const ln = i + 1;
              return (
                <div key={ln} data-line={ln} className={`code-line ${matchSet.has(ln) ? 'is-match' : ''} ${ln === currentLine ? 'is-current' : ''}`}>
                  <span className="code-gutter">{ln}</span>
                  <span className="code-body">{text || ' '}</span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

export function symbolsOf(view: FileView | null): ReturnType<typeof extractSymbols> {
  if (!view) return [];
  try {
    return extractSymbols(view.text, langOf(view.path));
  } catch {
    return [];
  }
}
