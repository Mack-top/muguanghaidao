import { useState } from 'react';
import { ArrowUpCircle, Star } from 'lucide-react';
import type { Formation, SaveState } from '../../game/types';
import { DEPLOY_LIMIT, FORMATIONS, MAX_LEVEL, MAX_STARS, PIRATES, ROLE_LABEL, levelUpCost, starUpCost } from '../../game/catalog';
import { LEVEL_STEP, STAR_STEP, TECH_STEP, growthScalar, unitStats, type FleetSummary } from '../../game/power';
import type { Action } from '../../game/saveStore';
import { Button, Card, PirateBadge, RarityTag } from '../ui';

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(Math.max(0, MAX_STARS - n));

export function RosterPanel({ save, fleet, dispatch }: { save: SaveState; fleet: FleetSummary; dispatch: (a: Action) => void }) {
  const [selected, setSelected] = useState('drake');
  const lighthouse = save.buildings.lighthouse ?? 1;
  const def = PIRATES.find((p) => p.code === selected) ?? PIRATES[0];
  const st = save.pirates.find((p) => p.code === def.code) ?? save.pirates[0];
  const stats = unitStats(def, st, lighthouse);
  const next = st.level < MAX_LEVEL ? unitStats(def, { ...st, level: st.level + 1 }, lighthouse) : null;
  const lvCost = levelUpCost(st.level);
  const starCost = starUpCost(st.stars);
  const deployedCount = save.pirates.filter((p) => p.deployed).length;
  const canLevel = st.level < MAX_LEVEL && save.resources.gold >= lvCost.gold && save.resources.rum >= lvCost.rum;
  const canStar = st.stars < MAX_STARS && save.resources.crystal >= starCost.crystal;
  const scalar = growthScalar(st.level, st.stars, lighthouse);

  const statRows: { label: string; now: number; next: number | null | undefined }[] = [
    { label: '攻击', now: stats.atk, next: next?.atk },
    { label: '耐久', now: stats.hp, next: next?.hp },
    { label: '护甲', now: stats.armor, next: next?.armor },
    { label: '速度', now: stats.speed, next: next?.speed },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <div className="space-y-2 lg:col-span-5">
        <div className="flex items-center justify-between px-1 text-sm">
          <span className="font-semibold text-ink">船员名册</span>
          <span className="text-xs text-ink-3">
            出战 {deployedCount}/{DEPLOY_LIMIT} · 点击卡片查看详情
          </span>
        </div>
        {PIRATES.map((p) => {
          const s = save.pirates.find((x) => x.code === p.code);
          if (!s) return null;
          const active = p.code === def.code;
          return (
            <div key={p.code} className={`flex items-stretch gap-2 rounded-xl border p-2 transition-colors ${active ? 'border-accent bg-accent-soft/60' : 'border-line bg-surface hover:border-line-strong'}`}>
              <button type="button" onClick={() => setSelected(p.code)} aria-pressed={active} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <PirateBadge role={p.role} rarity={p.rarity} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-bold text-ink">{p.name}</span>
                    <RarityTag rarity={p.rarity} />
                  </div>
                  <div className="truncate text-xs text-ink-3">
                    {ROLE_LABEL[p.role]} · Lv.{s.level} · <span className="tracking-tighter text-accent-text">{stars(s.stars)}</span>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="tnum text-sm font-bold text-ink">{unitStats(p, s, lighthouse).power.toLocaleString()}</div>
                  <div className="text-xs text-ink-3">战力</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'TOGGLE_DEPLOY', code: p.code })}
                aria-pressed={s.deployed}
                className={`w-16 shrink-0 rounded-lg text-xs font-semibold transition-colors ${s.deployed ? 'bg-ok-soft text-ok-text hover:bg-ok/20' : 'bg-sunken text-ink-2 hover:bg-line'}`}
                title={s.deployed ? '点击转入替补' : '点击加入出战'}
              >
                {s.deployed ? '出战中' : '替补'}
              </button>
            </div>
          );
        })}
      </div>

      <div className="space-y-4 lg:col-span-7">
        <Card>
          <div className="flex items-center gap-3">
            <PirateBadge role={def.role} rarity={def.rarity} size="lg" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xl font-bold text-ink">{def.name}</h3>
                <RarityTag rarity={def.rarity} />
              </div>
              <p className="text-sm text-ink-2">
                {def.title} · {ROLE_LABEL[def.role]} · Lv.{st.level} · <span className="text-accent-text">{stars(st.stars)}</span>
              </p>
            </div>
            <div className="text-right">
              <div className="tnum text-2xl font-extrabold text-accent-text">{stats.power.toLocaleString()}</div>
              <div className="text-xs text-ink-3">战力评分</div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {statRows.map((r) => (
              <div key={r.label} className="rounded-lg bg-sunken/70 px-3 py-2">
                <div className="text-xs text-ink-3">{r.label}</div>
                <div className="tnum text-base font-bold text-ink">{r.now}</div>
                {r.next !== null && r.next !== undefined && r.next > r.now && <div className="tnum text-xs text-ok-text">升级后 +{r.next - r.now}</div>}
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-3">暴击率 {Math.round(stats.crit * 100)}%</p>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-accent/40 bg-accent-soft/60 p-3">
              <div className="flex items-center justify-between text-sm font-bold text-accent-text">
                <span>奥义 · {def.skill.name}</span>
                <span className="tnum">×{def.skill.multiplier}</span>
              </div>
              <p className="mt-1 text-sm text-ink-2">{def.skill.desc}</p>
            </div>
            <div className="rounded-lg border border-line bg-sunken/60 p-3">
              <div className="text-sm font-bold text-ink">职业被动 · {ROLE_LABEL[def.role]}</div>
              <p className="mt-1 text-sm text-ink-2">{def.passive}</p>
            </div>
          </div>

          <div className="mt-3 rounded-lg bg-sunken/50 px-3 py-2 font-mono text-xs text-ink-2">
            成长系数 = (1 + {STAR_STEP}×{st.stars - 1}) × (1 + {LEVEL_STEP}×{st.level - 1}) × (1 + {TECH_STEP}×{lighthouse - 1}) = <span className="font-semibold text-ink">{scalar.toFixed(3)}</span>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Button disabled={!canLevel} onClick={() => dispatch({ type: 'LEVEL_UP', code: def.code })}>
              <ArrowUpCircle className="h-4 w-4" />
              {st.level >= MAX_LEVEL ? '已满级' : `升级（${lvCost.gold} 金币 / ${lvCost.rum} 朗姆酒）`}
            </Button>
            <Button variant="secondary" disabled={!canStar} onClick={() => dispatch({ type: 'STAR_UP', code: def.code })}>
              <Star className="h-4 w-4" />
              {st.stars >= MAX_STARS ? '已满星' : `升星（${starCost.crystal} 海晶石）`}
            </Button>
          </div>
          {(!canLevel || !canStar) && (
            <p className="mt-2 text-xs text-danger-text">
              {!canLevel && st.level < MAX_LEVEL && '金币或朗姆酒不足以升级；'}
              {!canStar && st.stars < MAX_STARS && '海晶石不足以升星。'}
              {'可在主港征收或海战获胜后获得。'}
            </p>
          )}
        </Card>

        <Card>
          <h4 className="text-sm font-bold text-ink">舰队羁绊</h4>
          <ul className="mt-2 space-y-1.5">
            {fleet.synergies.map((s) => (
              <li key={s.id} className="flex items-center gap-2 text-sm">
                <span className={`h-2 w-2 shrink-0 rounded-full ${s.active ? 'bg-ok' : 'bg-line-strong'}`} />
                <span className={s.active ? 'font-semibold text-ink' : 'text-ink-3'}>{s.name}</span>
                <span className="min-w-0 flex-1 truncate text-xs text-ink-3">{s.desc}</span>
                <span className={`tnum text-xs font-semibold ${s.active ? 'text-ok-text' : 'text-ink-3'}`}>+{Math.round(s.ratio * 100)}%</span>
              </li>
            ))}
          </ul>
          {fleet.shrine && <p className="mt-2 text-xs font-semibold text-ok-text">灯塔遗迹已修复：全舰队攻击 +6%</p>}

          <h4 className="mt-4 text-sm font-bold text-ink">阵型</h4>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(Object.keys(FORMATIONS) as Formation[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => dispatch({ type: 'SET_FORMATION', formation: f })}
                aria-pressed={save.formation === f}
                className={`rounded-lg border p-2.5 text-left transition-colors ${save.formation === f ? 'border-accent bg-accent-soft' : 'border-line hover:border-line-strong'}`}
              >
                <div className="text-sm font-bold text-ink">{FORMATIONS[f].name}</div>
                <div className="text-xs text-ink-2">{FORMATIONS[f].desc}</div>
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-3">阵型只影响战斗中的属性，不改变战力评分；切换后下一次海战生效。</p>
        </Card>
      </div>
    </div>
  );
}
