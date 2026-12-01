import { useEffect, useReducer, useRef } from 'react';
import type { Formation, IslandStatus, Notice, PirateState, ResourceKey, SaveState } from './types';
import {
  BUILDINGS,
  DEPLOY_LIMIT,
  FORMATIONS,
  ISLANDS,
  MAX_BUILDING,
  MAX_LEVEL,
  MAX_STARS,
  OFFLINE_CAP_HOURS,
  PIRATES,
  RESOURCE_LABEL,
  levelUpCost,
  starUpCost,
  upgradeCost,
} from './catalog';
import type { Winner } from './battleEngine';

export const SAVE_KEY = 'muguanghaidao-viewer:sample-save:v1';
export const RESOURCE_KEYS: ResourceKey[] = ['gold', 'crystal', 'rum', 'timber'];
export type Reward = Partial<Record<ResourceKey, number>>;

const STATUSES: IslandStatus[] = ['locked', 'found', 'cleared'];

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* 存储不可用时静默降级为仅内存 */
  }
}

const clampInt = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : fallback;

export function createInitialSave(now = Date.now()): SaveState {
  return {
    v: 1,
    resources: { gold: 2400, crystal: 180, rum: 160, timber: 900 },
    pirates: [
      { code: 'drake', level: 4, stars: 2, deployed: true },
      { code: 'sylas', level: 3, stars: 1, deployed: true },
      { code: 'lyra', level: 3, stars: 1, deployed: true },
      { code: 'morgana', level: 3, stars: 2, deployed: true },
      { code: 'valen', level: 3, stars: 1, deployed: true },
      { code: 'barnaby', level: 2, stars: 1, deployed: false },
    ],
    buildings: { dock: 2, lighthouse: 2, tavern: 2, sawmill: 2 },
    islands: Object.fromEntries(ISLANDS.map((i) => [i.id, i.kind === 'port' ? 'cleared' : 'locked'])) as Record<string, IslandStatus>,
    formation: 'line',
    target: null,
    lastCollect: now - 4 * 3_600_000,
    stats: { battles: 0, wins: 0 },
    log: [{ id: 1, action: 'INIT', detail: '创建初始存档', version: 1, at: now }],
    updatedAt: now,
  };
}

export function parseSave(raw: string | null, now = Date.now()): SaveState {
  const base = createInitialSave(now);
  if (!raw) return base;
  try {
    const p = JSON.parse(raw) as Partial<SaveState> | null;
    if (!p || typeof p.v !== 'number' || !Number.isFinite(p.v)) return base;

    const resources = { ...base.resources };
    for (const k of RESOURCE_KEYS) {
      const v = p.resources?.[k];
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) resources[k] = Math.floor(v);
    }
    const pirates: PirateState[] = base.pirates.map((b) => {
      const s = p.pirates?.find((x) => x.code === b.code);
      return s
        ? { code: b.code, level: clampInt(s.level, 1, MAX_LEVEL, b.level), stars: clampInt(s.stars, 1, MAX_STARS, b.stars), deployed: typeof s.deployed === 'boolean' ? s.deployed : b.deployed }
        : b;
    });
    const buildings = { ...base.buildings };
    for (const b of BUILDINGS) {
      const v = p.buildings?.[b.code];
      if (typeof v === 'number') buildings[b.code] = clampInt(v, 1, MAX_BUILDING, 1);
    }
    const islands = { ...base.islands };
    for (const i of ISLANDS) {
      const s = p.islands?.[i.id];
      if (STATUSES.includes(s as IslandStatus)) islands[i.id] = s as IslandStatus;
    }
    const formation: Formation = p.formation && p.formation in FORMATIONS ? p.formation : 'line';
    const log = Array.isArray(p.log)
      ? p.log.filter((e) => e && typeof e.detail === 'string' && typeof e.version === 'number').slice(0, 30)
      : base.log;
    return {
      v: Math.floor(p.v),
      resources,
      pirates,
      buildings,
      islands,
      formation,
      target: typeof p.target === 'string' ? p.target : null,
      lastCollect: typeof p.lastCollect === 'number' && Number.isFinite(p.lastCollect) && p.lastCollect > 0 ? p.lastCollect : now,
      stats: { battles: clampInt(p.stats?.battles, 0, 1e9, 0), wins: clampInt(p.stats?.wins, 0, 1e9, 0) },
      log,
      updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : now,
    };
  } catch {
    return base;
  }
}

export function loadSave(): SaveState {
  return parseSave(safeGet(SAVE_KEY));
}

/** 乐观锁写入：若存储中的版本已高于本页版本，拒绝覆盖并返回 false */
export function writeSave(state: SaveState): boolean {
  const stored = parseSave(safeGet(SAVE_KEY));
  if (stored.v > state.v) return false;
  safeSet(SAVE_KEY, JSON.stringify(state));
  return true;
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
}

export function pendingProduction(state: SaveState, now: number): Record<ResourceKey, number> {
  const hours = Math.min(OFFLINE_CAP_HOURS, Math.max(0, (now - state.lastCollect) / 3_600_000));
  const out: Record<ResourceKey, number> = { gold: 0, crystal: 0, rum: 0, timber: 0 };
  for (const b of BUILDINGS) {
    const level = state.buildings[b.code] ?? 1;
    out[b.resource] += Math.floor(b.ratePerHour * level * hours);
  }
  return out;
}

export function hourlyRates(state: SaveState): Record<ResourceKey, number> {
  const out: Record<ResourceKey, number> = { gold: 0, crystal: 0, rum: 0, timber: 0 };
  for (const b of BUILDINGS) out[b.resource] += b.ratePerHour * (state.buildings[b.code] ?? 1);
  return out;
}

export function describeReward(r: Reward): string {
  const parts = RESOURCE_KEYS.filter((k) => (r[k] ?? 0) > 0).map((k) => `${RESOURCE_LABEL[k]} +${r[k]}`);
  return parts.length ? parts.join('、') : '无';
}

export type Action =
  | { type: 'COLLECT' }
  | { type: 'UPGRADE_BUILDING'; code: string }
  | { type: 'LEVEL_UP'; code: string }
  | { type: 'STAR_UP'; code: string }
  | { type: 'TOGGLE_DEPLOY'; code: string }
  | { type: 'SET_FORMATION'; formation: Formation }
  | { type: 'EXPLORE'; islandId: string }
  | { type: 'SET_TARGET'; islandId: string | null }
  | { type: 'COMMIT_BATTLE'; islandId: string | null; name: string; winner: Winner; reward: Reward; seed: number; label: string }
  | { type: 'RELOAD'; state: SaveState }
  | { type: 'RESET' }
  | { type: 'CONFLICT'; remoteVersion: number }
  | { type: 'CLEAR_NOTICE'; id: number };

export interface GameState {
  save: SaveState;
  notice: Notice | null;
  conflict: { remoteVersion: number } | null;
  seq: number;
}

function init(): GameState {
  return { save: loadSave(), notice: null, conflict: null, seq: 1 };
}

function withLog(s: SaveState, action: string, detail: string): SaveState {
  const at = Date.now();
  const entry = { id: s.v + 1, action, detail, version: s.v + 1, at };
  return { ...s, v: s.v + 1, log: [entry, ...s.log].slice(0, 30), updatedAt: at };
}

function notify(state: GameState, text: string, tone: Notice['tone'] = 'info'): GameState {
  return { ...state, notice: { id: state.seq, text, tone }, seq: state.seq + 1 };
}

const fail = (state: GameState, text: string) => notify(state, text, 'warn');
const addResources = (res: Record<ResourceKey, number>, delta: Reward): Record<ResourceKey, number> => {
  const next = { ...res };
  for (const k of RESOURCE_KEYS) next[k] = Math.max(0, next[k] + (delta[k] ?? 0));
  return next;
};

const WIN_TEXT: Record<Winner, string> = { player: '胜利', enemy: '失利', draw: '僵持' };

export function reducer(state: GameState, action: Action): GameState {
  const save = state.save;
  switch (action.type) {
    case 'COLLECT': {
      const pending = pendingProduction(save, Date.now());
      const total = RESOURCE_KEYS.reduce((a, k) => a + pending[k], 0);
      if (total <= 0) return fail(state, '产出还不足一单位，稍后再来征收。');
      const next = withLog({ ...save, resources: addResources(save.resources, pending), lastCollect: Date.now() }, 'COLLECT', `征收主港产出：${describeReward(pending)}`);
      return notify({ ...state, save: next }, `征收完成：${describeReward(pending)}`, 'ok');
    }
    case 'UPGRADE_BUILDING': {
      const def = BUILDINGS.find((b) => b.code === action.code);
      const level = save.buildings[action.code] ?? 1;
      if (!def) return state;
      if (level >= MAX_BUILDING) return fail(state, `${def.name} 已达上限 Lv.${MAX_BUILDING}`);
      const cost = upgradeCost(level);
      if (save.resources.gold < cost.gold || save.resources.timber < cost.timber) {
        return fail(state, `资源不足：升级${def.name}需要 ${cost.gold} 金币、${cost.timber} 铁木`);
      }
      const next = withLog(
        { ...save, resources: { ...save.resources, gold: save.resources.gold - cost.gold, timber: save.resources.timber - cost.timber }, buildings: { ...save.buildings, [def.code]: level + 1 } },
        'UPGRADE_BUILDING',
        `${def.name} Lv.${level} → Lv.${level + 1}`,
      );
      return notify({ ...state, save: next }, `${def.name} 升级至 Lv.${level + 1}`, 'ok');
    }
    case 'LEVEL_UP': {
      const def = PIRATES.find((p) => p.code === action.code);
      const ps = save.pirates.find((p) => p.code === action.code);
      if (!def || !ps) return state;
      if (ps.level >= MAX_LEVEL) return fail(state, `${def.name} 已达等级上限`);
      const cost = levelUpCost(ps.level);
      if (save.resources.gold < cost.gold || save.resources.rum < cost.rum) {
        return fail(state, `资源不足：训练${def.name}需要 ${cost.gold} 金币、${cost.rum} 朗姆酒`);
      }
      const next = withLog(
        { ...save, resources: { ...save.resources, gold: save.resources.gold - cost.gold, rum: save.resources.rum - cost.rum }, pirates: save.pirates.map((p) => (p.code === def.code ? { ...p, level: p.level + 1 } : p)) },
        'LEVEL_UP',
        `${def.name} Lv.${ps.level} → Lv.${ps.level + 1}`,
      );
      return notify({ ...state, save: next }, `${def.name} 升级至 Lv.${ps.level + 1}`, 'ok');
    }
    case 'STAR_UP': {
      const def = PIRATES.find((p) => p.code === action.code);
      const ps = save.pirates.find((p) => p.code === action.code);
      if (!def || !ps) return state;
      if (ps.stars >= MAX_STARS) return fail(state, `${def.name} 已达 ${MAX_STARS} 星上限`);
      const cost = starUpCost(ps.stars);
      if (save.resources.crystal < cost.crystal) return fail(state, `海晶石不足：突破需要 ${cost.crystal} 海晶石`);
      const next = withLog(
        { ...save, resources: { ...save.resources, crystal: save.resources.crystal - cost.crystal }, pirates: save.pirates.map((p) => (p.code === def.code ? { ...p, stars: p.stars + 1 } : p)) },
        'STAR_UP',
        `${def.name} ${ps.stars} 星 → ${ps.stars + 1} 星`,
      );
      return notify({ ...state, save: next }, `${def.name} 突破至 ${ps.stars + 1} 星`, 'ok');
    }
    case 'TOGGLE_DEPLOY': {
      const def = PIRATES.find((p) => p.code === action.code);
      const ps = save.pirates.find((p) => p.code === action.code);
      if (!def || !ps) return state;
      const deployedCount = save.pirates.filter((p) => p.deployed).length;
      if (ps.deployed && deployedCount <= 1) return fail(state, '至少需要 1 艘战舰出战');
      if (!ps.deployed && deployedCount >= DEPLOY_LIMIT) return fail(state, `最多 ${DEPLOY_LIMIT} 艘战舰出战，请先替换`);
      const next = withLog({ ...save, pirates: save.pirates.map((p) => (p.code === def.code ? { ...p, deployed: !p.deployed } : p)) }, 'DEPLOY', `${def.name} ${ps.deployed ? '转入替补' : '加入出战'}`);
      return { ...state, save: next };
    }
    case 'SET_FORMATION': {
      if (save.formation === action.formation) return state;
      const next = withLog({ ...save, formation: action.formation }, 'FORMATION', `阵型切换为${FORMATIONS[action.formation].name}`);
      return notify({ ...state, save: next }, `已切换为${FORMATIONS[action.formation].name}：${FORMATIONS[action.formation].desc}`, 'ok');
    }
    case 'EXPLORE': {
      const def = ISLANDS.find((i) => i.id === action.islandId);
      if (!def || (save.islands[def.id] ?? 'locked') !== 'locked') return state;
      const reachable = ISLANDS.some((n) => n.links.includes(def.id) && (save.islands[n.id] ?? 'locked') !== 'locked');
      if (!reachable) return fail(state, '该海域尚未与已发现海域连通');
      const instant = def.kind === 'wreck' || def.kind === 'shrine';
      const status: IslandStatus = instant ? 'cleared' : 'found';
      const islands = { ...save.islands, [def.id]: status };
      let next = withLog({ ...save, islands }, 'EXPLORE', `发现${def.name}${instant ? (def.kind === 'wreck' ? `，获得 ${describeReward(def.reward)}` : '，修复灯塔遗迹') : ''}`);
      if (def.kind === 'wreck') next = { ...next, resources: addResources(next.resources, def.reward) };
      const text = def.kind === 'wreck' ? `发现${def.name}，获得 ${describeReward(def.reward)}` : def.kind === 'shrine' ? `修复${def.name}：全舰队攻击 +6%` : `发现${def.name}，可以出击`;
      return notify({ ...state, save: next }, text, 'ok');
    }
    case 'SET_TARGET': {
      if (save.target === action.islandId) return state;
      return { ...state, save: withLog({ ...save, target: action.islandId }, 'TARGET', `出击目标：${action.islandId ? ISLANDS.find((i) => i.id === action.islandId)?.name ?? action.islandId : '演习'}`) };
    }
    case 'COMMIT_BATTLE': {
      const islands = { ...save.islands };
      if (action.islandId && action.winner === 'player' && islands[action.islandId] === 'found') islands[action.islandId] = 'cleared';
      const next = withLog(
        {
          ...save,
          islands,
          resources: addResources(save.resources, action.reward),
          stats: { battles: save.stats.battles + 1, wins: save.stats.wins + (action.winner === 'player' ? 1 : 0) },
        },
        'BATTLE',
        `${WIN_TEXT[action.winner]} · ${action.name} · ${action.label}：${describeReward(action.reward)} · seed ${action.seed}`,
      );
      return { ...state, save: next };
    }
    case 'RELOAD':
      return notify({ ...state, save: action.state, conflict: null }, '已载入最新存档', 'ok');
    case 'RESET': {
      const fresh = createInitialSave();
      fresh.v = save.v + 1;
      fresh.log = [{ id: fresh.v, action: 'RESET', detail: '重置存档', version: fresh.v, at: Date.now() }];
      return notify({ ...state, save: fresh, conflict: null }, '存档已重置', 'ok');
    }
    case 'CONFLICT':
      return { ...state, conflict: { remoteVersion: action.remoteVersion }, notice: { id: state.seq, text: `检测到更新的存档（v${action.remoteVersion} > 当前 v${save.v}），本页修改未保存`, tone: 'warn' }, seq: state.seq + 1 };
    case 'CLEAR_NOTICE':
      return state.notice && state.notice.id === action.id ? { ...state, notice: null } : state;
    default:
      return state;
  }
}

export function useSampleGame() {
  const [state, dispatch] = useReducer(reducer, undefined, init);
  const save = state.save;
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    if (!writeSave(save)) dispatch({ type: 'CONFLICT', remoteVersion: parseSave(safeGet(SAVE_KEY)).v });
  }, [save]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== SAVE_KEY || !e.newValue) return;
      const remote = parseSave(e.newValue);
      if (remote.v > saveRef.current.v) dispatch({ type: 'CONFLICT', remoteVersion: remote.v });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!state.notice) return;
    const id = state.notice.id;
    const t = setTimeout(() => dispatch({ type: 'CLEAR_NOTICE', id }), 3000);
    return () => clearTimeout(t);
  }, [state.notice]);

  const reload = () => dispatch({ type: 'RELOAD', state: loadSave() });

  return { save, notice: state.notice, conflict: state.conflict, dispatch, reload };
}
