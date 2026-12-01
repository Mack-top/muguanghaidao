import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Anchor, Code2, Compass, Save, Ship, Swords, Users } from 'lucide-react';
import { useSampleGame } from '../../game/saveStore';
import { BOSS_TEMPLATES, DRILL_REWARD, ENEMY_POWER_RATIO, FLEET_TEMPLATES, ISLANDS, PIRATES, RESOURCE_LABEL } from '../../game/catalog';
import { SHRINE_BONUS, summarizeFleet, unitStats } from '../../game/power';
import { buildEnemyFleet, buildPlayerFleet, computeRewards, simulateBattle, type BattleResult, type Combatant, type RewardPlan } from '../../game/battleEngine';
import type { SceneShip } from '../../game/battleCanvas';
import { RESOURCE_KEYS } from '../../game/saveStore';
import { Button, ErrorBoundary, ResourceChip, Toast } from '../ui';
import { HarborPanel } from './HarborPanel';
import { RosterPanel } from './RosterPanel';
import { BattlePanel } from './BattlePanel';
import { SeaMapPanel } from './SeaMapPanel';
import { SavePanel } from './SavePanel';

export type Tab = 'battle' | 'map' | 'roster' | 'harbor' | 'save';

export interface BattleRun {
  id: number;
  targetId: string | null;
  targetName: string;
  recommended: number;
  seed: number;
  result: BattleResult;
  rewardPlan: RewardPlan;
  firstClear: boolean;
  player: SceneShip[];
  enemy: SceneShip[];
  applied: number;
}

const TABS: { id: Tab; label: string; source: string; Icon: typeof Swords }[] = [
  { id: 'battle', label: '海战', source: 'game/battleEngine.ts', Icon: Swords },
  { id: 'map', label: '海图', source: 'game/saveStore.ts', Icon: Compass },
  { id: 'roster', label: '船员', source: 'game/power.ts', Icon: Users },
  { id: 'harbor', label: '主港', source: 'game/power.ts', Icon: Anchor },
  { id: 'save', label: '存档', source: 'server/save-document.ts', Icon: Save },
];

const toShip = (c: Combatant): SceneShip => ({ id: c.id, name: c.name, side: c.side, hp: c.maxHp, maxHp: c.maxHp });

export function SampleGame({ onOpenSource }: { onOpenSource: (path: string) => void }) {
  const game = useSampleGame();
  const { save, dispatch } = game;
  const [tab, setTab] = useState<Tab>('battle');
  const [run, setRun] = useState<BattleRun | null>(null);
  const [speed, setSpeed] = useState<1 | 2>(1);

  const deployedDefs = useMemo(() => PIRATES.filter((p) => save.pirates.some((s) => s.code === p.code && s.deployed)), [save.pirates]);
  const lighthouse = save.buildings.lighthouse ?? 1;
  const shrine = save.islands.shrine === 'cleared';
  const fleet = useMemo(() => summarizeFleet(deployedDefs, save.pirates, lighthouse, shrine), [deployedDefs, save.pirates, lighthouse, shrine]);

  const startBattle = useCallback(
    (targetId: string | null, seed?: number) => {
      const def = targetId ? ISLANDS.find((i) => i.id === targetId) : undefined;
      const inputs = deployedDefs.map((def, i) => {
        const state = save.pirates.find((s) => s.code === def.code);
        if (!state) throw new Error(`缺少船员状态：${def.code}`);
        return { id: `p${i}`, name: def.name, role: def.role, stats: unitStats(def, state, lighthouse), skill: def.skill };
      });
      if (!inputs.length) return;
      const playerFleet = buildPlayerFleet(inputs, save.formation, shrine ? SHRINE_BONUS : 0);
      const templates = def ? (def.kind === 'boss' ? BOSS_TEMPLATES : FLEET_TEMPLATES) : FLEET_TEMPLATES;
      const enemyPower = def ? def.power * ENEMY_POWER_RATIO[def.kind === 'boss' ? 'boss' : 'fleet'] : fleet.total * 0.7;
      const enemyFleet = buildEnemyFleet(templates, enemyPower);
      const usedSeed = seed ?? Math.floor(Math.random() * 2_000_000_000) + 1;
      const result = simulateBattle(playerFleet, enemyFleet, usedSeed);
      const firstClear = def ? save.islands[def.id] === 'found' : false;
      const rewardPlan = computeRewards(result.winner, def?.reward ?? DRILL_REWARD, !def || firstClear);
      dispatch({
        type: 'COMMIT_BATTLE',
        islandId: def?.id ?? null,
        name: def?.name ?? '舰队演习',
        winner: result.winner,
        reward: rewardPlan.reward,
        seed: usedSeed,
        label: rewardPlan.label,
      });
      setRun({
        id: Date.now(),
        targetId: def?.id ?? null,
        targetName: def ? `${def.name}${def.fleetName ? ` · ${def.fleetName}` : ''}` : '舰队演习 · 模拟敌舰队',
        recommended: def?.power ?? 0,
        seed: usedSeed,
        result,
        rewardPlan,
        firstClear,
        player: playerFleet.map(toShip),
        enemy: enemyFleet.map(toShip),
        applied: 0,
      });
    },
    [deployedDefs, save, fleet.total, lighthouse, shrine, dispatch],
  );

  const booted = useRef(false);
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    const t = save.target;
    startBattle(t && save.islands[t] !== 'locked' && t !== 'port' ? t : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onApplied = useCallback((n: number) => setRun((r) => (r ? { ...r, applied: n } : r)), []);
  const onRestart = useCallback((seed?: number) => startBattle(run?.targetId ?? null, seed), [startBattle, run?.targetId]);

  const attack = useCallback(
    (islandId: string) => {
      dispatch({ type: 'SET_TARGET', islandId });
      startBattle(islandId);
      setTab('battle');
    },
    [dispatch, startBattle],
  );

  const targets = useMemo(
    () =>
      [
        { value: 'drill', label: '舰队演习（敌方为我方 70% 战力）' },
        ...ISLANDS.filter((i) => (i.kind === 'fleet' || i.kind === 'boss') && save.islands[i.id] && save.islands[i.id] !== 'locked').map((i) => ({
          value: i.id,
          label: `${i.name} · 推荐 ${i.power.toLocaleString()}${save.islands[i.id] === 'cleared' ? ' · 已占领' : ''}`,
        })),
      ],
    [save.islands],
  );

  const currentTab = TABS.find((t) => t.id === tab) ?? TABS[0];

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-surface p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-ink">
              <Anchor className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold leading-tight text-ink">
                暮光海盗 <span className="text-sm font-medium text-ink-3">内置示例</span>
              </h2>
              <p className="text-xs text-ink-3">本工具自带的小示例，与目标仓库内容无关；进度保存在当前浏览器。</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-sunken/60 px-2.5 text-sm">
              <Ship className="h-4 w-4 text-accent-text" />
              <span className="text-ink-3">总战力</span>
              <span className="tnum font-bold text-ink">{fleet.total.toLocaleString()}</span>
              <span className="tnum text-xs font-semibold text-ok-text">+{Math.round(fleet.bonusRatio * 100)}%</span>
            </div>
            {RESOURCE_KEYS.map((k) => (
              <ResourceChip key={k} k={k} label={RESOURCE_LABEL[k]} value={save.resources[k]} />
            ))}
            <div className="inline-flex h-8 items-center rounded-lg border border-line bg-sunken/60 px-2.5 text-xs text-ink-2">
              存档 v<span className="tnum font-semibold text-ink">{save.v}</span>
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <nav className="flex flex-wrap gap-1.5" aria-label="示例功能">
            {TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                aria-current={tab === id}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold transition-colors ${tab === id ? 'bg-accent text-accent-ink shadow-sm' : 'text-ink-2 hover:bg-sunken hover:text-ink'}`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </nav>
          <button type="button" onClick={() => onOpenSource(currentTab.source)} className="inline-flex items-center gap-1.5 text-sm text-sea-text hover:underline">
            <Code2 className="h-4 w-4" />
            查看本模块源码
          </button>
        </div>
      </div>

      {game.conflict && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/40 bg-danger-soft p-3 text-sm text-danger-text">
          <span>
            检测到另一个标签页更新了存档（v{game.conflict.remoteVersion} 高于当前 v{save.v}），本页的修改不会覆盖它。
          </span>
          <Button size="sm" variant="secondary" onClick={game.reload}>
            载入最新存档
          </Button>
        </div>
      )}

      <ErrorBoundary label="示例游戏">
        {tab === 'harbor' && <HarborPanel save={save} fleet={fleet} dispatch={dispatch} />}
        {tab === 'roster' && <RosterPanel save={save} fleet={fleet} dispatch={dispatch} />}
        {tab === 'battle' && (
          <BattlePanel
            run={run}
            speed={speed}
            onSpeed={() => setSpeed((s) => (s === 1 ? 2 : 1))}
            onApplied={onApplied}
            onRestart={onRestart}
            targets={targets}
            targetId={run?.targetId ?? null}
            onPickTarget={(id) => (id === 'drill' ? startBattle(null) : attack(id))}
            onOpenMap={() => setTab('map')}
            onOpenRoster={() => setTab('roster')}
            fleetPower={fleet.total}
          />
        )}
        {tab === 'map' && <SeaMapPanel save={save} fleet={fleet} dispatch={dispatch} onAttack={attack} />}
        {tab === 'save' && <SavePanel save={save} conflict={game.conflict} onReload={game.reload} onReset={() => dispatch({ type: 'RESET' })} />}
      </ErrorBoundary>

      <Toast notice={game.notice} />
    </div>
  );
}
