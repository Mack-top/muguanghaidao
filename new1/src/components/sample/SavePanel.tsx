import { useMemo, useState } from 'react';
import { Copy, Download, RotateCcw, Save } from 'lucide-react';
import type { SaveState } from '../../game/types';
import { Button, Card, ConfirmDialog, copyText, downloadText } from '../ui';

interface Props {
  save: SaveState;
  conflict: { remoteVersion: number } | null;
  onReload: () => void;
  onReset: () => void;
}

const time = (t: number) => new Date(t).toLocaleString();

export function SavePanel({ save, conflict, onReload, onReset }: Props) {
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);
  const json = useMemo(() => JSON.stringify(save, null, 2), [save]);

  const onCopy = async () => {
    if (await copyText(json)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-3">
          <Save className="h-4 w-4" />
          存档状态
        </div>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-lg bg-sunken/70 px-3 py-2">
            <dt className="text-xs text-ink-3">版本号</dt>
            <dd className="tnum text-base font-bold text-ink">v{save.v}</dd>
          </div>
          <div className="rounded-lg bg-sunken/70 px-3 py-2">
            <dt className="text-xs text-ink-3">最近写入</dt>
            <dd className="tnum text-sm font-semibold text-ink">{time(save.updatedAt)}</dd>
          </div>
          <div className="rounded-lg bg-sunken/70 px-3 py-2">
            <dt className="text-xs text-ink-3">海战次数</dt>
            <dd className="tnum text-base font-bold text-ink">
              {save.stats.battles} <span className="text-xs font-normal text-ink-3">胜 {save.stats.wins}</span>
            </dd>
          </div>
          <div className="rounded-lg bg-sunken/70 px-3 py-2">
            <dt className="text-xs text-ink-3">存储位置</dt>
            <dd className="text-sm font-semibold text-ink">浏览器 localStorage</dd>
          </div>
        </dl>

        <div className="rounded-lg border border-line bg-sunken/40 p-3 text-sm text-ink-2">
          <p className="font-semibold text-ink">写入规则（乐观锁）</p>
          <p className="mt-1 text-xs leading-relaxed">
            每次操作都会让版本号 +1 并写回本地存储。写入前会比对存储中的版本：如果另一个标签页已经写入更高的版本，本页的修改会被拒绝，不会覆盖新存档。可以在两个标签页里同时打开本页面来验证。
          </p>
        </div>

        {conflict && (
          <div className="rounded-lg border border-danger/40 bg-danger-soft p-3 text-sm text-danger-text">
            <p className="font-semibold">版本冲突：存储中为 v{conflict.remoteVersion}，本页为 v{save.v}</p>
            <p className="mt-1 text-xs">本页后续修改都不会被保存，直到载入最新存档。</p>
            <Button size="sm" variant="secondary" className="mt-2" onClick={onReload}>
              载入最新存档
            </Button>
          </div>
        )}

        <div>
          <div className="text-sm font-bold text-ink">操作记录</div>
          <ul className="view-scroll mt-2 max-h-80 space-y-1.5 overflow-y-auto pr-1">
            {save.log.map((e) => (
              <li key={e.id} className="rounded-lg border border-line px-3 py-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-sea-text">{e.action}</span>
                  <span className="tnum text-xs text-ink-3">
                    v{e.version} · {time(e.at)}
                  </span>
                </div>
                <p className="mt-0.5 text-ink-2">{e.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      </Card>

      <Card className="flex flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-ink">实时存档 JSON</h3>
            <p className="text-xs text-ink-3">右侧游戏中的每次操作都会立即反映在这里。</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={onCopy}>
              <Copy className="h-3.5 w-3.5" />
              {copied ? '已复制' : '复制'}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => downloadText(`muguang-sample-save-v${save.v}.json`, json)}>
              <Download className="h-3.5 w-3.5" />
              导出
            </Button>
            <Button size="sm" variant="danger" onClick={() => setConfirm(true)}>
              <RotateCcw className="h-3.5 w-3.5" />
              重置存档
            </Button>
          </div>
        </div>
        <pre className="view-scroll mt-3 max-h-[520px] flex-1 overflow-auto rounded-lg bg-view p-3 font-mono text-xs leading-relaxed text-view-ink">{json}</pre>
      </Card>

      {confirm && (
        <ConfirmDialog
          title="重置存档？"
          body="将清空当前进度（船员、建筑、海域与资源），并生成一份新的初始存档。此操作不可撤销。"
          confirmLabel="重置"
          danger
          onConfirm={() => {
            onReset();
            setConfirm(false);
          }}
          onCancel={() => setConfirm(false)}
        />
      )}
    </div>
  );
}
