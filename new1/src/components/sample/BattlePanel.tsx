import { useEffect, useMemo, useRef, useState } from 'react';
import { FastForward, MapPin, Pause, Play, Repeat, RotateCcw, Trophy, Users, Skull } from 'lucide-react';
import { BattleScene } from '../../game/battleCanvas';
import type { Frame } from '../../game/battleEngine';
import { Button, Dropdown, Spinner, type DropdownItem } from '../ui';
import type { BattleRun } from './SampleGame';

interface Props {
  run: BattleRun | null;
  speed: 1 | 2;
  onSpeed: () => void;
  onApplied: (n: number) => void;
  onRestart: (seed?: number) => void;
  targets: DropdownItem[];
  targetId: string | null;
  onPickTarget: (id: string) => void;
  onOpenMap: () => void;
  onOpenRoster: () => void;
  fleetPower: number;
}

const HP_BAR = { player: 'bg-[#5cc0d0]', enemy: 'bg-[#e8796a]' } as const;

function FleetList({ title, ships, hp, icon }: { title: string; ships: BattleRun['player']; hp: Map<string, number>; icon: typeof Trophy }) {
  const Icon = icon;
  return (
    <div className="rounded-xl border border-view-line bg-view p-3">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-view-ink-2">
        <Icon className="h-3.5 w-3.5" />
        {title}
      </div>
      <ul className="mt-2 space-y-1.5">
        {ships.map((s) => {
          const cur = hp.get(s.id) ?? s.maxHp;
          const ratio = Math.max(0, cur / s.maxHp);
          return (
            <li key={s.id} className="text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className={`truncate ${cur <= 0 ? 'text-view-ink-2 line-through' : 'text-view-ink'}`}>{s.name}</span>
                <span className="tnum shrink-0 text-xs text-view-ink-2">
                  {cur.toLocaleString()} / {s.maxHp.toLocaleString()}
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#1a2a3d]">
                <div className={`h-full rounded-full transition-[width] duration-300 ${HP_BAR[s.side]}`} style={{ width: `${ratio * 100}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function BattlePanel({ run, speed, onSpeed, onApplied, onRestart, targets, targetId, onPickTarget, onOpenMap, onOpenRoster, fleetPower }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<BattleScene | null>(null);
  const [paused, setPaused] = useState(false);
  const [canvasError, setCanvasError] = useState<string | null>(null);

  const result = run?.result ?? null;
  const player = run?.player ?? null;
  const enemy = run?.enemy ?? null;
  const runId = run?.id ?? 0;
  const applied = run?.applied ?? 0;
  const frames = useMemo(() => result?.frames ?? [], [result]);
  const done = !!run && applied >= frames.length;
  const currentRound = applied > 0 ? (frames[Math.min(applied, frames.length) - 1]?.round ?? 0) : 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    let scene: BattleScene;
    try {
      scene = new BattleScene(canvas);
    } catch (e) {
      setCanvasError(e instanceof Error ? e.message : '无法创建战场画布');
      return;
    }
    sceneRef.current = scene;
    const fit = () => {
      const w = wrap.clientWidth;
      scene.resize(w, w < 560 ? 300 : 340);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);
    const onVis = () => {
      if (document.hidden) scene.stop();
      else scene.start();
    };
    document.addEventListener('visibilitychange', onVis);
    scene.start();
    return () => {
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      scene.stop();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!player || !enemy) return;
    sceneRef.current?.setShips([...player, ...enemy]);
    setPaused(false);
  }, [runId, player, enemy]);

  useEffect(() => {
    if (!run || !result || paused || done) return;
    const frame: Frame | undefined = result.frames[applied];
    if (!frame) return;
    const t = setTimeout(
      () => {
        sceneRef.current?.applyFrame(frame);
        onApplied(applied + 1);
      },
      (applied === 0 ? 600 : 720) / speed,
    );
    return () => clearTimeout(t);
  }, [runId, result, applied, paused, done, speed, onApplied, run]);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [applied]);

  const hp = useMemo(() => {
    const m = new Map<string, number>();
    if (!player || !enemy || !result) return m;
    [...player, ...enemy].forEach((s) => m.set(s.id, s.maxHp));
    result.frames.slice(0, applied).forEach((f) => {
      m.set(f.targetId, f.targetHp);
      if (f.splash) m.set(f.splash.targetId, f.splash.targetHp);
      if (f.heal) m.set(f.heal.targetId, f.heal.hpAfter);
    });
    return m;
  }, [player, enemy, result, applied]);

  const shown = frames.slice(Math.max(0, applied - 60), applied);

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <div className="space-y-3 lg:col-span-7">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-3">
              <MapPin className="h-3.5 w-3.5" />
              当前目标
            </div>
            <h3 className="text-xl font-bold text-ink">{run?.targetName ?? '等待出击'}</h3>
          </div>
          <div className="w-full sm:w-80">
            <Dropdown value={targetId ?? 'drill'} items={targets} onSelect={onPickTarget} ariaLabel="选择海战目标" />
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-view-line bg-view">
          <div ref={wrapRef} className="relative w-full">
            <canvas ref={canvasRef} className="block" aria-label="海战战场" />
            {canvasError && <div className="absolute inset-0 flex items-center justify-center bg-view text-sm text-[#f0a37a]">{canvasError}</div>}
            {!run && (
              <div className="absolute inset-0 flex items-center justify-center gap-2 bg-view/70 text-sm text-view-ink">
                <Spinner className="text-[#f1c361]" />
                正在筹备舰队…
              </div>
            )}
            {run && paused && !done && <div className="absolute left-3 top-3 rounded bg-[#0b1522]/80 px-2 py-1 text-xs font-semibold text-[#f1c361]">已暂停</div>}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-view-line bg-view-bar px-3 py-2">
            <Button variant="dark" size="sm" onClick={() => setPaused((p) => !p)} disabled={!run || done}>
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {paused ? '继续' : '暂停'}
            </Button>
            <Button size="sm" onClick={() => onRestart()} disabled={!run}>
              <RotateCcw className="h-3.5 w-3.5" />
              再战（新种子）
            </Button>
            <Button variant="dark" size="sm" onClick={() => run && onRestart(run.seed)} disabled={!run} title="用同一个随机种子重新推演，结果会完全一致">
              <Repeat className="h-3.5 w-3.5" />
              回放同一种子
            </Button>
            <Button variant="dark" size="sm" onClick={onSpeed} aria-pressed={speed === 2} disabled={!run || done}>
              <FastForward className="h-3.5 w-3.5" />
              {speed}x
            </Button>
            <span className="tnum ml-auto font-mono text-xs text-view-ink-2">
              seed {run?.seed ?? '—'} · 第 {currentRound} 回合 · {applied}/{frames.length} 帧
            </span>
          </div>
        </div>

        {run && done && result && (
          <div className={`anim-rise rounded-xl border p-4 ${result.winner === 'player' ? 'border-ok/40 bg-ok-soft' : result.winner === 'draw' ? 'border-line bg-surface' : 'border-danger/40 bg-danger-soft'}`}>
            <div className="flex items-center gap-2">
              {result.winner === 'player' ? <Trophy className="h-5 w-5 text-ok-text" /> : <Skull className="h-5 w-5 text-danger-text" />}
              <h4 className={`text-xl font-bold ${result.winner === 'player' ? 'text-ok-text' : result.winner === 'draw' ? 'text-ink' : 'text-danger-text'}`}>
                {result.winner === 'player' ? '海战大捷' : result.winner === 'draw' ? '不分胜负' : '舰队撤退'}
              </h4>
              <span className="text-sm text-ink-2">
                {run.rewardPlan.label}：{Object.entries(run.rewardPlan.reward).map(([k, v]) => `${k} +${v}`).join('，') || '无'}
              </span>
            </div>
            {result.winner !== 'player' && (
              <p className="mt-2 text-sm text-ink-2">
                我方战力 {fleetPower.toLocaleString()}，推荐战力 {run.recommended.toLocaleString()}。可以升级船员与灯塔、更换阵型，或调整出战阵容后再战。
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => onRestart()}>
                再战一次
              </Button>
              <Button size="sm" variant="secondary" onClick={onOpenMap}>
                返回海图
              </Button>
              <Button size="sm" variant="secondary" onClick={onOpenRoster}>
                升级船员 / 更换阵型
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3 lg:col-span-5">
        <div className="grid grid-cols-2 gap-3">
          {player && <FleetList title="我方黑帆舰队" ships={player} hp={hp} icon={Trophy} />}
          {enemy && <FleetList title="敌方舰队" ships={enemy} hp={hp} icon={Skull} />}
        </div>
        <div className="flex flex-col rounded-xl border border-view-line bg-view">
          <div className="flex items-center justify-between border-b border-view-line bg-view-bar px-3 py-2 text-xs font-semibold text-view-ink-2">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" />
              战报
            </span>
            <span className="tnum">{applied} 条</span>
          </div>
          <div ref={logRef} className="view-scroll max-h-[320px] min-h-[200px] flex-1 space-y-1 overflow-y-auto p-2 font-mono text-xs leading-relaxed">
            {shown.length === 0 && <p className="p-2 text-view-ink-2">{run ? '战斗即将开始…' : '尚未开始战斗。'}</p>}
            {shown.map((f) => (
              <div
                key={f.index}
                className={`rounded-lg border px-2.5 py-1.5 ${
                  f.side === 'player' ? (f.ultimate ? 'border-[#6b5420] bg-[#2a2412] text-[#f1c361]' : 'border-[#1f3a4d] bg-[#122a3a] text-view-ink') : 'border-[#4d2622] bg-[#2e1716] text-[#f0b3a8]'
                }`}
              >
                <span className="text-view-ink-2">R{f.round}</span> {f.text}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
