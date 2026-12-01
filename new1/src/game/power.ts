import type { Formation, PirateDef, PirateState, Role } from './types';
import { FORMATIONS } from './catalog';

export interface UnitStats {
  atk: number;
  hp: number;
  armor: number;
  speed: number;
  crit: number;
  power: number;
}

export const STAR_STEP = 0.18;
export const LEVEL_STEP = 0.07;
export const TECH_STEP = 0.02;
export const SHRINE_BONUS = 0.06;

export const ROLE_ORDER: Role[] = ['captain', 'gunner', 'navigator', 'warlock', 'duelist', 'surgeon'];

/** 等级、星级、灯塔科技三者的乘法成长系数 */
export function growthScalar(level: number, stars: number, lighthouse: number): number {
  return (1 + STAR_STEP * (stars - 1)) * (1 + LEVEL_STEP * (level - 1)) * (1 + TECH_STEP * Math.max(0, lighthouse - 1));
}

export function unitPower(atk: number, hp: number, armor: number, speed: number, crit: number): number {
  return Math.round((atk * 4 + hp * 0.5 + armor * 5 + speed * 6) * (1 + crit * 0.5));
}

export function unitStats(def: PirateDef, state: PirateState, lighthouse: number): UnitStats {
  const s = growthScalar(state.level, state.stars, lighthouse);
  const atk = Math.round(def.atk * s);
  const hp = Math.round(def.hp * s);
  const armor = Math.round(def.armor * s);
  const speed = Math.round(def.speed * (1 + STAR_STEP * (state.stars - 1)));
  const crit = def.crit;
  return { atk, hp, armor, speed, crit, power: unitPower(atk, hp, armor, speed, crit) };
}

export interface Synergy {
  id: string;
  name: string;
  desc: string;
  ratio: number;
  active: boolean;
}

export function fleetSynergies(defs: PirateDef[]): Synergy[] {
  const roles = new Set(defs.map((d) => d.role));
  const elite = defs.filter((d) => d.rarity !== 'SR').length;
  return [
    { id: 'nav', name: '暮光领航', desc: '船长 + 领航员同时出战', ratio: 0.08, active: roles.has('captain') && roles.has('navigator') },
    { id: 'barrage', name: '咒火齐射', desc: '火炮手 + 咒术师同时出战', ratio: 0.12, active: roles.has('gunner') && roles.has('warlock') },
    { id: 'elite', name: '黑帆精英', desc: '3 名以上 SSR/UR 出战', ratio: 0.08, active: elite >= 3 },
    { id: 'boarding', name: '接舷救援', desc: '剑士 + 船医同时出战', ratio: 0.05, active: roles.has('duelist') && roles.has('surgeon') },
  ];
}

export interface FleetSummary {
  total: number;
  base: number;
  bonusRatio: number;
  synergies: Synergy[];
  shrine: boolean;
}

export function summarizeFleet(deployed: PirateDef[], states: PirateState[], lighthouse: number, shrine: boolean): FleetSummary {
  const base = deployed.reduce((acc, d) => {
    const st = states.find((s) => s.code === d.code);
    return acc + (st ? unitStats(d, st, lighthouse).power : 0);
  }, 0);
  const synergies = fleetSynergies(deployed);
  const ratio = synergies.filter((s) => s.active).reduce((a, s) => a + s.ratio, 0) + (shrine ? SHRINE_BONUS : 0);
  return { total: Math.round(base * (1 + ratio)), base, bonusRatio: ratio, synergies, shrine };
}

/** 阵型只影响战斗属性，不改变展示用的战力评分 */
export function applyFormation(st: UnitStats, f: Formation, atkBuff: number): UnitStats {
  const F = FORMATIONS[f];
  return {
    ...st,
    atk: Math.round(st.atk * F.atkMul * (1 + atkBuff)),
    armor: Math.round(st.armor * F.armorMul),
    speed: Math.round(st.speed * F.speedMul),
  };
}
