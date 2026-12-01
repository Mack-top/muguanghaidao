import { useState, type ComponentType } from 'react';
import { Anchor, Check, CircleHelp, Compass, Landmark, Package, Ship, Skull, Swords } from 'lucide-react';
import type { IslandDef, IslandKind, IslandStatus, SaveState } from '../../game/types';
import { ISLANDS, ISLAND_KIND_LABEL, RESOURCE_LABEL } from '../../game/catalog';
import type { Action } from '../../game/saveStore';
import type { FleetSummary } from '../../game/power';
import { Button, Card, RESOURCE_ICON } from '../ui';

type IconComp = ComponentType<{ className?: string }>;
const KIND_ICON: Record<IslandKind, IconComp> = { port: Anchor, wreck: Package, fleet: Ship, shrine: Landmark, boss: Skull };
const isBattle = (k: IslandKind) => k === 'fleet' || k === 'boss';

interface Props {
  save: SaveState;
  fleet: FleetSummary;
  dispatch: (a: Action) => void;
  onAttack: (islandId: string) => void;
}

export function SeaMapPanel({ save, fleet, dispatch, onAttack }: Props) {
  const status = (id: string): IslandStatus => save.islands[id] ?? 'locked';
  const byId = (id: string): IslandDef => ISLANDS.find((i) => i.id === id) ?? ISLANDS[0];
  const frontier = (id: string) => status(id) === 'locked' && ISLANDS.some((n) => n.links.includes(id) && status(n.id) !== 'locked');
  const visible = (id: string) => status(id) !== 'locked' || frontier(id);

  const [selected, setSelected] = useState<string>(() => {
    const first = ISLANDS.find((i) => status(i.id) === 'found' && isBattle(i.kind));
    return first?.id ?? 'patrol';
  });

  const lines = ISLANDS.flatMap((n) => n.links.map((to) => ({ from: n, to: byId(to) }))).filter((l) => status(l.from.id) !== 'locked' && visible(l.to.id));
  const sel = byId(selected);
  const selStatus = status(sel.id);
  const SelIcon = KIND_ICON[sel.kind];
  const enough = fleet.total >= sel.power;
  const explored = ISLANDS.filter((i) => status(i.id) !== 'locked').length;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <div className="relative w-full overflow-hidden rounded-xl border border-view-line bg-view" style={{ aspectRatio: '2 / 1', minHeight: 300 }}>
          <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 40%, #16384f 0%, #0b1a2a 70%)' }} />
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: 'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)',
              backgroundSize: '40px 40px',
            }}
          />
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {lines.map((l) => (
              <line
                key={l.from.id + l.to.id}
                x1={l.from.x}
                y1={l.from.y}
                x2={l.to.x}
                y2={l.to.y}
                stroke={status(l.to.id) === 'locked' ? '#5b7a95' : '#e0a63c'}
                strokeWidth={1.5}
                strokeDasharray={status(l.to.id) === 'locked' ? '3 3' : undefined}
                vectorEffect="non-scaling-stroke"
                opacity={0.7}
              />
            ))}
          </svg>
          {ISLANDS.filter((i) => visible(i.id)).map((i) => {
            const st = status(i.id);
            const front = st === 'locked';
            const Icon = KIND_ICON[i.kind];
            const isSel = i.id === selected;
            const style = front
              ? 'border-dashed border-[#5b7a95] bg-[#13273a] text-[#8fb2cc]'
              : st === 'cleared'
                ? 'border-[#5fbf85] bg-[#15302a] text-[#8fe0b0]'
                : 'border-[#e0a63c] bg-[#3a2f18] text-[#f1c361]';
            return (
              <button
                key={i.id}
                type="button"
                onClick={() => setSelected(i.id)}
                aria-pressed={isSel}
                aria-label={front ? '未知海域' : i.name}
                className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1"
                style={{ left: `${i.x}%`, top: `${i.y}%` }}
              >
                <span className={`relative flex h-11 w-11 items-center justify-center rounded-full border-2 transition-transform ${style} ${isSel ? 'scale-110 ring-2 ring-[#f1c361]/70' : 'hover:scale-105'}`}>
                  {front ? <CircleHelp className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                  {st === 'cleared' && (
                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#5fbf85] text-[#0b1a2a]">
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className={`whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-semibold ${front ? 'bg-[#0b1a2a]/80 text-[#8fb2cc]' : 'bg-[#0b1a2a]/80 text-view-ink'}`}>{front ? '未知海域' : i.name}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-accent" />
            可出击 / 已发现
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-ok" />
            已占领
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full border border-dashed border-ink-3" />
            未知海域（点击探索）
          </span>
          <span className="tnum ml-auto">
            已探索 {explored}/{ISLANDS.length}
          </span>
        </div>
      </div>

      <Card>
        <div className="flex items-center gap-3">
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${selStatus === 'locked' ? 'bg-sunken text-ink-3' : 'bg-accent-soft text-accent-text'}`}>
            <SelIcon className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-ink">{sel.name}</h3>
            <p className="text-xs text-ink-3">
              {ISLAND_KIND_LABEL[sel.kind]} · {selStatus === 'locked' ? '未知海域' : selStatus === 'found' ? '已发现' : '已完成'}
            </p>
          </div>
        </div>
        <p className="mt-3 text-sm text-ink-2">{sel.flavor}</p>

        {isBattle(sel.kind) && selStatus !== 'locked' && (
          <div className="mt-3 space-y-1 rounded-lg bg-sunken/70 p-3 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-3">推荐战力</span>
              <span className="tnum font-semibold text-ink">{sel.power.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-3">我方战力</span>
              <span className={`tnum font-semibold ${enough ? 'text-ok-text' : 'text-danger-text'}`}>{fleet.total.toLocaleString()}</span>
            </div>
            {!enough && <p className="mt-1 text-xs text-danger-text">战力不足，建议先升级船员、灯塔或调整阵型。</p>}
            {sel.fleetName && <p className="mt-1 text-xs text-ink-3">敌方：{sel.fleetName}</p>}
          </div>
        )}

        {Object.keys(sel.reward).length > 0 && (
          <div className="mt-3">
            <div className="text-xs font-semibold text-ink-2">{sel.kind === 'wreck' ? '打捞所得' : '首通奖励'}</div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {Object.entries(sel.reward).map(([k, v]) => {
                const Icon = RESOURCE_ICON[k as keyof typeof RESOURCE_ICON];
                return (
                  <span key={k} className="inline-flex items-center gap-1 rounded-lg border border-line bg-sunken/60 px-2 py-1 text-xs text-ink">
                    <Icon className="h-3.5 w-3.5 text-accent-text" />
                    {RESOURCE_LABEL[k as keyof typeof RESOURCE_LABEL]} +{(v ?? 0).toLocaleString()}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {selStatus === 'locked' ? (
            <Button onClick={() => dispatch({ type: 'EXPLORE', islandId: sel.id })} disabled={!frontier(sel.id)}>
              <Compass className="h-4 w-4" />
              探索海域
            </Button>
          ) : isBattle(sel.kind) ? (
            <Button onClick={() => onAttack(sel.id)}>
              <Swords className="h-4 w-4" />
              {selStatus === 'cleared' ? '再次讨伐（扫荡，50% 奖励）' : '出击'}
            </Button>
          ) : (
            <span className="text-sm font-semibold text-ok-text">已完成</span>
          )}
        </div>
        {selStatus === 'locked' && !frontier(sel.id) && <p className="mt-2 text-xs text-ink-3">需要先发现与它相邻的海域。</p>}
        {selStatus === 'locked' && frontier(sel.id) && <p className="mt-2 text-xs text-ink-3">探索会驱散迷雾：沉船与遗迹立即结算，敌舰队与巢穴则需要出击。</p>}
      </Card>
    </div>
  );
}
