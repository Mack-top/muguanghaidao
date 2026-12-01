import { ChevronDown, ChevronRight, File } from 'lucide-react';
import type { TreeNode } from './fileTree';

interface Props {
  nodes: TreeNode[];
  expanded: Set<string>;
  selected: string | null;
  onToggle: (path: string) => void;
  onOpen: (path: string) => void;
  depth?: number;
}

export function FileTree({ nodes, expanded, selected, onToggle, onOpen, depth = 0 }: Props) {
  return (
    <ul className="select-none">
      {nodes.map((node) =>
        node.children.length > 0 ? (
          <li key={node.path}>
            <button
              type="button"
              aria-expanded={expanded.has(node.path)}
              onClick={() => onToggle(node.path)}
              className="flex w-full items-center gap-1.5 rounded-md py-1 pr-2 text-left text-sm text-ink-2 hover:bg-sunken"
              style={{ paddingLeft: 6 + depth * 14 }}
            >
              {expanded.has(node.path) ? <ChevronDown className="h-3.5 w-3.5 shrink-0" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0" />}
              <span className="truncate font-medium">{node.name}</span>
              <span className="tnum ml-auto text-xs text-ink-3">{node.fileCount}</span>
            </button>
            {expanded.has(node.path) && (
              <FileTree nodes={node.children} expanded={expanded} selected={selected} onToggle={onToggle} onOpen={onOpen} depth={depth + 1} />
            )}
          </li>
        ) : (
          <li key={node.path}>
            <button
              type="button"
              aria-current={selected === node.path}
              onClick={() => onOpen(node.path)}
              className={`flex w-full items-center gap-1.5 rounded-md py-1 pr-2 text-left text-sm transition-colors ${
                selected === node.path ? 'bg-accent-soft font-semibold text-accent-text' : 'text-ink hover:bg-sunken'
              }`}
              style={{ paddingLeft: 24 + depth * 14 }}
            >
              <File className="h-3.5 w-3.5 shrink-0 opacity-70" />
              <span className="truncate font-mono text-sm">{node.name}</span>
            </button>
          </li>
        ),
      )}
    </ul>
  );
}
