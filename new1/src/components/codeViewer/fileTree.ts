export interface TreeNode {
  name: string;
  path: string;
  size: number;
  sha?: string;
  children: TreeNode[];
  fileCount: number;
}

const makeDir = (name: string, path: string): TreeNode => ({ name, path, size: 0, children: [], fileCount: 0 });

/** 将扁平路径列表组装为目录树：目录在前、文件在后，按名称自然排序 */
export function buildTree(entries: { path: string; size: number; sha?: string }[]): TreeNode[] {
  const root = makeDir('', '');
  const dirs = new Map<string, TreeNode>([['', root]]);

  for (const e of entries) {
    const parts = e.path.split('/');
    let cur = root;
    let acc = '';
    for (let i = 0; i < parts.length - 1; i++) {
      acc = acc ? `${acc}/${parts[i]}` : parts[i];
      let d = dirs.get(acc);
      if (!d) {
        d = makeDir(parts[i], acc);
        dirs.set(acc, d);
        cur.children.push(d);
      }
      d.fileCount += 1;
      cur = d;
    }
    cur.children.push({ name: parts[parts.length - 1], path: e.path, size: e.size, sha: e.sha, children: [], fileCount: 1 });
  }

  const sortNodes = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => {
      const da = a.children.length > 0 ? 0 : 1;
      const db = b.children.length > 0 ? 0 : 1;
      return da - db || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) || (a.path < b.path ? -1 : 1);
    });
    nodes.forEach((n) => sortNodes(n.children));
  };
  sortNodes(root.children);
  return root.children;
}

export function ancestors(path: string): string[] {
  const parts = path.split('/');
  const out: string[] = [];
  let acc = '';
  for (let i = 0; i < parts.length - 1; i++) {
    acc = acc ? `${acc}/${parts[i]}` : parts[i];
    out.push(acc);
  }
  return out;
}

export function allDirs(nodes: TreeNode[]): string[] {
  const out: string[] = [];
  const walk = (list: TreeNode[]) =>
    list.forEach((n) => {
      if (n.children.length) {
        out.push(n.path);
        walk(n.children);
      }
    });
  walk(nodes);
  return out;
}
