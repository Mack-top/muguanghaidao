export type Lang = 'clike' | 'sql' | 'md' | 'py' | 'css' | 'markup' | 'plain';
export type Tk = '' | 'c' | 's' | 'k' | 'n' | 't' | 'h' | 'f' | 'p';

export interface Token {
  c: Tk;
  v: string;
}

const EXT_LANG: Record<string, Lang> = {
  ts: 'clike', tsx: 'clike', js: 'clike', jsx: 'clike', mjs: 'clike', cjs: 'clike', json: 'clike', java: 'clike', kt: 'clike', go: 'clike',
  rs: 'clike', c: 'clike', h: 'clike', cpp: 'clike', cs: 'clike', swift: 'clike', dart: 'clike', sql: 'sql', md: 'md', mdx: 'md',
  py: 'py', sh: 'py', bash: 'py', yml: 'py', yaml: 'py', toml: 'py', ini: 'py', rb: 'py', css: 'css', scss: 'css', less: 'css',
  html: 'markup', htm: 'markup', xml: 'markup', svg: 'markup', vue: 'markup', txt: 'plain',
};

export const LANG_LABEL: Record<Lang, string> = {
  clike: 'TS / JS',
  sql: 'SQL',
  md: 'Markdown',
  py: 'Python / 配置',
  css: 'CSS',
  markup: 'HTML / XML',
  plain: '文本',
};

export function langOf(path: string): Lang {
  const name = path.split('/').pop() ?? '';
  const dot = name.lastIndexOf('.');
  if (dot < 0) return EXT_LANG[name.toLowerCase()] ?? 'plain';
  return EXT_LANG[name.slice(dot + 1).toLowerCase()] ?? 'plain';
}

interface State {
  mode: 'none' | 'block' | 'template' | 'triple' | 'fence';
  quote: string;
}

const WORDS = (s: string) => new Set(s.split(/\s+/).filter(Boolean));
const C_KW = WORDS(`
  abstract as async await break by case catch class const continue debugger declare default delete do else enum export extends finally for from function get if
  implements import in instanceof interface keyof let module namespace new of out override package private protected public readonly return satisfies set static
  super switch this throw try type typeof var void while with yield true false null undefined never any unknown object string number boolean symbol bigint
`);
const PY_KW = WORDS(`
  and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise
  return try while with yield None True False
`);
const SQL_KW = WORDS(`
  select from where insert into values update set delete create table if not exists primary key foreign references default check unique index on and or
  as order by group having join left right inner outer limit pragma journal_mode wal desc asc autoincrement cascade constraint drop alter add column
  begin commit transaction with returning is distinct case when then else end count sum max min avg integer text real blob null
`);
const SQL_TYPES = new Set(['integer', 'text', 'real', 'blob', 'varchar', 'int', 'boolean', 'numeric', 'timestamp', 'bigint']);

const RE_ID = /^[A-Za-z_$][\w$]*/;
const RE_NUM = /^(?:0[xX][\da-fA-F_]+|\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?)(?:[fFlLuU]+)?/;
const RE_WS = /^\s+/;
const RE_PUNCT = /^[{}()[\];,.:<>=+\-*/%!&|?~^&]+/;
const RE_CSS_NUM = /^(?:#[0-9a-fA-F]{3,8}(?![\w])|\d[\d.]*(?:px|em|rem|%|s|ms|vh|vw|deg|fr)?(?![\w-]))/;

export function tokenize(text: string, lang: Lang): Token[][] {
  if (lang === 'plain') return text.split('\n').map((l) => [{ c: '', v: l } as Token]);
  const st: State = { mode: 'none', quote: '' };
  return text.split('\n').map((line) => (lang === 'md' ? mdLine(line, st) : lang === 'markup' ? markupLine(line, st) : codeLine(line, lang, st)));
}

function findEnd(line: string, from: number, term: string, escapes: boolean): number {
  for (let j = from; j < line.length; j++) {
    if (escapes && line[j] === '\\') {
      j++;
      continue;
    }
    if (line.startsWith(term, j)) return j;
  }
  return -1;
}

function codeLine(line: string, lang: Lang, st: State): Token[] {
  const out: Token[] = [];
  const push = (c: Tk, v: string) => {
    if (v) out.push({ c, v });
  };
  let i = 0;

  while (i < line.length) {
    if (st.mode === 'block') {
      const e = line.indexOf('*/', i);
      if (e < 0) {
        push('c', line.slice(i));
        break;
      }
      push('c', line.slice(i, e + 2));
      i = e + 2;
      st.mode = 'none';
      continue;
    }
    if (st.mode === 'template' || st.mode === 'triple') {
      const term = st.mode === 'template' ? '`' : st.quote;
      const e = findEnd(line, i, term, st.mode === 'template');
      if (e < 0) {
        push('s', line.slice(i));
        break;
      }
      push('s', line.slice(i, e + term.length));
      i = e + term.length;
      st.mode = 'none';
      continue;
    }

    const rest = line.slice(i);
    const ch = rest[0];

    if (lang === 'clike') {
      if (rest.startsWith('/*')) {
        st.mode = 'block';
        push('c', '/*');
        i += 2;
        continue;
      }
      if (rest.startsWith('//')) {
        push('c', rest);
        break;
      }
      if (ch === '`') {
        st.mode = 'template';
        push('s', '`');
        i += 1;
        continue;
      }
    } else if (lang === 'css') {
      if (rest.startsWith('/*')) {
        st.mode = 'block';
        push('c', '/*');
        i += 2;
        continue;
      }
    } else if (lang === 'sql') {
      if (rest.startsWith('--')) {
        push('c', rest);
        break;
      }
      if (rest.startsWith('/*')) {
        st.mode = 'block';
        push('c', '/*');
        i += 2;
        continue;
      }
    } else if (lang === 'py') {
      if (ch === '#') {
        push('c', rest);
        break;
      }
      if (rest.startsWith('"""') || rest.startsWith("'''")) {
        st.mode = 'triple';
        st.quote = rest.slice(0, 3);
        push('s', st.quote);
        i += 3;
        continue;
      }
    }

    if ((ch === '"' || ch === "'") && lang !== 'markup') {
      const e = findEnd(line, i + 1, ch, lang !== 'sql');
      if (e < 0) {
        push('s', rest);
        break;
      }
      push('s', line.slice(i, e + 1));
      i = e + 1;
      continue;
    }

    let m: RegExpExecArray | null;
    if ((m = RE_WS.exec(rest))) {
      push('', m[0]);
      i += m[0].length;
      continue;
    }
    if (lang === 'css' && (m = RE_CSS_NUM.exec(rest))) {
      push('n', m[0]);
      i += m[0].length;
      continue;
    }
    if ((m = RE_NUM.exec(rest)) && !/[A-Za-z_$]/.test(rest[m[0].length] ?? '')) {
      push('n', m[0]);
      i += m[0].length;
      continue;
    }
    if ((m = RE_ID.exec(rest))) {
      const word = m[0];
      const tail = rest.slice(word.length);
      let c: Tk = '';
      if (lang === 'clike') c = C_KW.has(word) ? 'k' : /^[A-Z]/.test(word) ? 't' : '';
      else if (lang === 'py') c = PY_KW.has(word) ? 'k' : /^[A-Z]/.test(word) ? 't' : '';
      else if (lang === 'sql') {
        const lw = word.toLowerCase();
        c = SQL_KW.has(lw) ? 'k' : SQL_TYPES.has(lw) ? 't' : '';
      } else if (lang === 'css') c = /^\s*:/.test(tail) ? 't' : '';
      if (c === '' && lang === 'clike' && /^\s*[<\[]/.test(tail) && /^[A-Z]/.test(word)) c = 't';
      if (c === '' && /^\s*\(/.test(tail)) c = 'f';
      push(c, word);
      i += word.length;
      continue;
    }
    if (lang === 'css' && ch === '@' && (m = /^@[\w-]+/.exec(rest))) {
      push('k', m[0]);
      i += m[0].length;
      continue;
    }
    if ((m = RE_PUNCT.exec(rest))) {
      push('p', m[0]);
      i += m[0].length;
      continue;
    }
    push('', ch);
    i += 1;
  }
  return out;
}

const RE_MD_INLINE = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\[[^\]]+\]\([^)]+\))/g;
const RE_MD_FENCE = /^\s*```/;
const RE_MD_RULE = /^\s*([-*_]\s*){3,}$|^\s*\|?\s*:?-{3,}/;

function mdLine(line: string, st: State): Token[] {
  const out: Token[] = [];
  const push = (c: Tk, v: string) => {
    if (v) out.push({ c, v });
  };
  if (st.mode === 'fence') {
    if (RE_MD_FENCE.test(line)) {
      st.mode = 'none';
      push('p', line);
    } else {
      push('p', line);
    }
    return out;
  }
  if (RE_MD_FENCE.test(line)) {
    st.mode = 'fence';
    push('p', line);
    return out;
  }
  if (/^#{1,6}\s/.test(line)) {
    push('h', line);
    return out;
  }
  if (RE_MD_RULE.test(line)) {
    push('p', line);
    return out;
  }
  let last = 0;
  RE_MD_INLINE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = RE_MD_INLINE.exec(line))) {
    if (m.index > last) push('', line.slice(last, m.index));
    push(m[1] ? 's' : 't', m[0]);
    last = m.index + m[0].length;
  }
  if (last < line.length) push('', line.slice(last));
  return out;
}

const RE_MARKUP = /(<!--.*?-->)|(<\/?[A-Za-z][\w:.-]*|\/?>)|([A-Za-z-:@.]+(?=\s*=))|("[^"]*"|'[^']*')|(\{\{.*?\}\})/g;

function markupLine(source: string, st: State): Token[] {
  const out: Token[] = [];
  const push = (c: Tk, v: string) => {
    if (v) out.push({ c, v });
  };
  let line = source;
  if (st.mode === 'block') {
    const e = line.indexOf('-->');
    if (e < 0) {
      push('c', line);
      return out;
    }
    push('c', line.slice(0, e + 3));
    line = line.slice(e + 3);
    st.mode = 'none';
  }
  const open = line.indexOf('<!--');
  if (open >= 0 && !line.includes('-->')) {
    if (open > 0) push('', line.slice(0, open));
    push('c', line.slice(open));
    st.mode = 'block';
    return out;
  }
  let last = 0;
  RE_MARKUP.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = RE_MARKUP.exec(line))) {
    if (m.index > last) push('', line.slice(last, m.index));
    push(m[1] ? 'c' : m[2] ? 'k' : m[3] ? 't' : m[4] ? 's' : 'n', m[0]);
    last = m.index + m[0].length;
  }
  if (last < line.length) push('', line.slice(last));
  return out;
}

export interface SymbolInfo {
  label: string;
  kind: '函数' | '类型' | '常量' | '表' | '标题';
  line: number;
}

export function extractSymbols(text: string, lang: Lang): SymbolInfo[] {
  const out: SymbolInfo[] = [];
  let m: RegExpExecArray | null;
  text.split('\n').forEach((line, idx) => {
    if (/^\s*(\/\/|#|--|\*)/.test(line)) return;
    if (lang === 'md') {
      if ((m = /^#{1,6}\s+(.*)$/.exec(line))) out.push({ label: m[1].trim(), kind: '标题', line: idx + 1 });
      return;
    }
    if (lang === 'sql') {
      if ((m = /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+(\w+)/i.exec(line))) out.push({ label: m[1], kind: '表', line: idx + 1 });
      return;
    }
    if ((m = /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/.exec(line))) {
      out.push({ label: `${m[1]}()`, kind: '函数', line: idx + 1 });
      return;
    }
    if ((m = /^\s*(?:export\s+)?(?:abstract\s+)?(?:class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/.exec(line))) {
      out.push({ label: m[1], kind: '类型', line: idx + 1 });
      return;
    }
    if ((m = /^\s*(?:export\s+)?const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*(?::[^=]*)?=>/.exec(line))) {
      out.push({ label: `${m[1]}()`, kind: '函数', line: idx + 1 });
      return;
    }
    if ((m = /^\s*export\s+const\s+([A-Z][A-Z0-9_$]*)\b/.exec(line))) {
      out.push({ label: m[1], kind: '常量', line: idx + 1 });
      return;
    }
    if (lang === 'py' && (m = /^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)/.exec(line))) {
      out.push({ label: `${m[1]}()`, kind: '函数', line: idx + 1 });
    }
  });
  return out.slice(0, 400);
}
