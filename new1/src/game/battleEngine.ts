import type { Formation, ResourceKey, Role } from './types';
import { ENEMY_PROFILES, type EnemyTemplate } from './catalog';
import { applyFormation, type UnitStats } from './power';

export interface Combatant {
  id: string;
  name: string;
  side: 'player' | 'enemy';
  role: Role;
  atk: number;
  hp: number;
  maxHp: number;
  armor: number;
  speed: number;
  crit: number;
  critMul: number;
  rage: number;
  rageGain: number;
  skill: { name: string; multiplier: number };
}

export interface Frame {
  index: number;
  round: number;
  actorId: string;
  actorName: string;
  side: 'player' | 'enemy';
  targetId: string;
  targetName: string;
  ultimate: boolean;
  crit: boolean;
  damage: number;
  targetHp: number;
  targetMaxHp: number;
  sunk: boolean;
  splash?: { targetId: string; targetName: string; damage: number; targetHp: number; sunk: boolean };
  heal?: { targetId: string; targetName: string; amount: number; hpAfter: number };
  text: string;
}

export type Winner = 'player' | 'enemy' | 'draw';

export interface SideSummary {
  hp: number;
  maxHp: number;
  alive: number;
}

export interface BattleResult {
  seed: number;
  winner: Winner;
  rounds: number;
  frames: Frame[];
  player: SideSummary;
  enemy: SideSummary;
}

/** Mulberry32：相同种子必然产生相同序列 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface PlayerUnitInput {
  id: string;
  name: string;
  role: Role;
  stats: UnitStats;
  skill: { name: string; multiplier: number };
}

export function buildPlayerFleet(units: PlayerUnitInput[], formation: Formation, atkBuff: number): Combatant[] {
  return units.map((u) => {
    const s = applyFormation(u.stats, formation, atkBuff);
    return {
      id: u.id,
      name: u.name,
      side: 'player' as const,
      role: u.role,
      atk: s.atk,
      hp: s.hp,
      maxHp: s.hp,
      armor: s.armor,
      speed: s.speed,
      crit: s.crit,
      critMul: u.role === 'duelist' ? 1.9 : 1.6,
      rage: 0,
      rageGain: u.role === 'captain' ? 45 : 34,
      skill: u.skill,
    };
  });
}

export function buildEnemyFleet(templates: EnemyTemplate[], totalPower: number): Combatant[] {
  return templates.map((t, i) => {
    const p = ENEMY_PROFILES[t.profile];
    const power = totalPower * t.share;
    const crit = t.role === 'duelist' ? 0.16 : 0.1;
    const k = 1 + crit * 0.5;
    const atk = Math.max(1, Math.round((power * p.atk) / 4 / k));
    const hp = Math.max(1, Math.round((power * p.hp) / 0.5 / k));
    const armor = Math.max(0, Math.round((power * p.armor) / 5 / k));
    const speed = Math.max(10, Math.min(140, Math.round((power * p.speed) / 6 / k)));
    return {
      id: `e${i}`,
      name: t.name,
      side: 'enemy' as const,
      role: t.role,
      atk,
      hp,
      maxHp: hp,
      armor,
      speed,
      crit,
      critMul: t.role === 'duelist' ? 1.9 : 1.6,
      rage: 0,
      rageGain: t.role === 'captain' ? 45 : 34,
      skill: { name: t.skillName, multiplier: t.multiplier },
    };
  });
}

const MAX_RAGE = 100;
/** 护甲按该系数直接抵扣攻击力；保底伤害为攻击力的 MIN_DAMAGE_RATIO */
export const ARMOR_FACTOR = 0.8;
export const MIN_DAMAGE_RATIO = 0.25;

export function simulateBattle(player: Combatant[], enemy: Combatant[], seed: number, maxRounds = 10): BattleResult {
  const rng = mulberry32(seed);
  const units = [...player, ...enemy].map((u) => ({ ...u }));
  const frames: Frame[] = [];
  const alive = (side: 'player' | 'enemy') => units.filter((u) => u.side === side && u.hp > 0);
  let round = 0;

  while (round < maxRounds) {
    round += 1;
    const order = units
      .filter((u) => u.hp > 0)
      .sort((a, b) => b.speed - a.speed || (a.side === 'player' ? -1 : 1) || a.id.localeCompare(b.id));

    for (const actor of order) {
      if (actor.hp <= 0) continue;
      const foes = alive(actor.side === 'player' ? 'enemy' : 'player');
      if (foes.length === 0) break;
      const target = foes[Math.floor(rng() * foes.length)];
      const ultimate = actor.rage >= MAX_RAGE;
      const crit = rng() < actor.crit;
      const variance = 0.92 + rng() * 0.16;

      let armor = target.armor;
      if (ultimate && actor.role === 'gunner') armor *= 0.5;
      const mitigated = Math.max(actor.atk * MIN_DAMAGE_RATIO, actor.atk - armor * ARMOR_FACTOR);
      const damage = Math.max(1, Math.round(mitigated * (ultimate ? actor.skill.multiplier : 1) * (crit ? actor.critMul : 1) * variance));
      target.hp = Math.max(0, target.hp - damage);
      actor.rage = ultimate ? 0 : Math.min(MAX_RAGE, actor.rage + actor.rageGain);

      const frame: Frame = {
        index: frames.length,
        round,
        actorId: actor.id,
        actorName: actor.name,
        side: actor.side,
        targetId: target.id,
        targetName: target.name,
        ultimate,
        crit,
        damage,
        targetHp: target.hp,
        targetMaxHp: target.maxHp,
        sunk: target.hp === 0,
        text: '',
      };

      if (ultimate && actor.role === 'warlock') {
        const others = foes.filter((f) => f.id !== target.id && f.hp > 0);
        if (others.length) {
          const t2 = others[Math.floor(rng() * others.length)];
          const d2 = Math.max(1, Math.round(damage * 0.5));
          t2.hp = Math.max(0, t2.hp - d2);
          frame.splash = { targetId: t2.id, targetName: t2.name, damage: d2, targetHp: t2.hp, sunk: t2.hp === 0 };
        }
      }

      if (actor.role === 'surgeon') {
        const hurt = alive(actor.side).filter((a) => a.hp < a.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
        if (hurt.length) {
          const low = hurt[0];
          const amount = Math.min(low.maxHp - low.hp, Math.round(damage * 0.6));
          if (amount > 0) {
            low.hp += amount;
            frame.heal = { targetId: low.id, targetName: low.name, amount, hpAfter: low.hp };
          }
        }
      }

      const verb = ultimate ? `释放「${actor.skill.name}」` : '舷侧齐射';
      const parts = [`第${round}回合`, `${actor.name} ${verb} → ${target.name}`, `${damage} 伤害${crit ? '（暴击）' : ''}`];
      if (frame.sunk) parts.push('击沉！');
      if (frame.splash) parts.push(`溅射 ${frame.splash.targetName} ${frame.splash.damage}`);
      if (frame.heal) parts.push(`治疗 ${frame.heal.targetName} +${frame.heal.amount}`);
      frame.text = parts.join('，');
      frames.push(frame);
    }

    if (alive('player').length === 0 || alive('enemy').length === 0) break;
  }

  const summarize = (side: 'player' | 'enemy'): SideSummary => {
    const list = units.filter((u) => u.side === side);
    return {
      hp: list.reduce((a, u) => a + u.hp, 0),
      maxHp: list.reduce((a, u) => a + u.maxHp, 0),
      alive: list.filter((u) => u.hp > 0).length,
    };
  };
  const p = summarize('player');
  const e = summarize('enemy');

  let winner: Winner;
  if (e.alive === 0 && p.alive === 0) winner = 'draw';
  else if (e.alive === 0) winner = 'player';
  else if (p.alive === 0) winner = 'enemy';
  else {
    const pr = p.hp / p.maxHp;
    const er = e.hp / e.maxHp;
    winner = Math.abs(pr - er) < 1e-9 ? 'draw' : pr > er ? 'player' : 'enemy';
  }

  return { seed, winner, rounds: round, frames, player: p, enemy: e };
}

export interface RewardPlan {
  reward: Partial<Record<ResourceKey, number>>;
  label: string;
}

const scaleReward = (r: Partial<Record<ResourceKey, number>>, k: number) =>
  Object.fromEntries(
    Object.entries(r).map(([key, v]) => [key, Math.max(1, Math.round((v ?? 0) * k))]),
  ) as Partial<Record<ResourceKey, number>>;

export function computeRewards(winner: Winner, islandReward: Partial<Record<ResourceKey, number>>, firstClear: boolean): RewardPlan {
  if (winner === 'player') {
    return firstClear ? { reward: { ...islandReward }, label: '首通战利品' } : { reward: scaleReward(islandReward, 0.5), label: '扫荡战利品（50%）' };
  }
  if (winner === 'draw') return { reward: scaleReward(islandReward, 0.3), label: '僵持补给（30%）' };
  const gold = Math.max(10, Math.round((islandReward.gold ?? 0) * 0.1));
  return { reward: { gold }, label: '撤退补给（10% 金币）' };
}
