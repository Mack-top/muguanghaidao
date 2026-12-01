import { useEffect, useState } from 'react';
import { ArrowUpCircle, Hourglass, Landmark, Ship, Trees, Wine } from 'lucide-react';
import type { SaveState } from '../../game/types';
import { BUILDINGS, MAX_BUILDING, OFFLINE_CAP_HOURS, RESOURCE_LABEL, upgradeCost } from '../../game/catalog';
import { hourlyRates, pendingProduction, type Action } from '../../game/saveStore';
import { TECH_STEP, type FleetSummary } from '../../game/power';
import { Button, Card } from '../ui';

const BUILDING_ICON: Record<string, typeof Ship> = { dock: Ship, lighthouse: Landmark, tavern: Wine, sawmill: Trees };

export function HarborPanel({ save, fleet, dispatch }: { save: SaveState; fleet: FleetSummary; dispatch: (a: Action) => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const pending = pendingProduction(save, now);
  const rates = hourlyRates(save);
  const hours = Math.min(OFFLINE_CAP_HOURS, Math.max(0, (now - save.lastCollect) / 3_600_000));
  const lighthouse = save.buildings.lighthouse ?? 1;
  const total = pending.gold + pending.crystal + pending.rum + pending.timber;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
        {BUILDINGS.map((b) => {
          const Icon = BUILDING_ICON[b.code] ?? Ship;
          const level = save.buildings[b.code] ?? 1;
          const cost = upgradeCost(level);
          const maxed = level >= MAX_BUILDING;
          const short = save.resources.gold < cost.gold || save.resources.timber < cost.timber;
          return (
            <Card key={b.code} className="flex flex-col justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sunken text-accent-text">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-ink">{b.name}</h3>
                  <p className="tnum text-xs text-ink-3">
                    Lv.{level} · 每小时 {(rates[b.resource] * 1).toLocaleString()} {RESOURCE_LABEL[b.resource]}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-sm text-ink-2">{b.desc}</p>
              <div className="mt-3 flex items-center justify-between rounded-lg bg-sunken/70 px-3 py-2 text-sm">
                <span className="text-ink-3">待征收</span>
                <span className="tnum font-semibold text-ink">{pending[b.resource].toLocaleString()}</span>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-xs text-ink-2">
                  升级：<span className="tnum">{cost.gold}</span> 金币 + <span className="tnum">{cost.timber}</span> 铁木
                </span>
                <Button size="sm" disabled={maxed || short} onClick={() => dispatch({ type: 'UPGRADE_BUILDING', code: b.code })}>
                  <ArrowUpCircle className="h-4 w-4" />
                  {maxed ? '已满级' : '升级'}
                </Button>
              </div>
              {!maxed && short && <p className="mt-1 text-xs text-danger-text">资源不足，无法升级</p>}
            </Card>
          );
        })}
      </div>

      <Card className="flex flex-col justify-between gap-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-3">
            <Hourglass className="h-4 w-4" />
            主港总督府
          </div>
          <h3 className="text-xl font-bold text-ink">征收与科技</h3>
          <dl className="space-y-2 text-sm">
            {BUILDINGS.map((b) => (
              <div key={b.code} className="flex items-center justify-between">
                <dt className="text-ink-2">{b.name}</dt>
                <dd className="tnum font-semibold text-ink">
                  +{pending[b.resource].toLocaleString()} <span className="text-xs font-normal text-ink-3">{RESOURCE_LABEL[b.resource]}</span>
                </dd>
              </div>
            ))}
          </dl>
          <div className="rounded-lg bg-sunken/70 p-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-ink-3">已累计离线时间</span>
              <span className="tnum font-semibold text-ink">
                {hours.toFixed(1)} 小时 <span className="text-xs font-normal text-ink-3">/ 上限 {OFFLINE_CAP_HOURS}</span>
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
              <div className="h-full rounded-full bg-accent transition-[width] duration-1000" style={{ width: `${Math.min(100, (hours / OFFLINE_CAP_HOURS) * 100)}%` }} />
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-ink-3">灯塔科技（Lv.{lighthouse}）</span>
              <span className="tnum font-semibold text-ok-text">全舰属性 +{Math.round(TECH_STEP * (lighthouse - 1) * 100)}%</span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-ink-3">舰队战力</span>
              <span className="tnum font-semibold text-ink">
                {fleet.base.toLocaleString()} → {fleet.total.toLocaleString()}
              </span>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-ink-3">产出按真实时间累计，离线也有效，最多累计 {OFFLINE_CAP_HOURS} 小时。升级建筑会同步提高产量。</p>
        </div>
        <Button disabled={total <= 0} onClick={() => dispatch({ type: 'COLLECT' })}>
          一键征收全部产出
        </Button>
      </Card>
    </div>
  );
}
