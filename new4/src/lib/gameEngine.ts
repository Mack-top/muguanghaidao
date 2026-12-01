/**
 * 暮光海盗 · 客户端演示引擎
 * ------------------------------------------------------------------
 * 与 backend/src/domain/power.ts 及 services/battle.service.ts 保持同构。
 * 所有计算均为纯函数：相同种子 + 相同舰队 ⇒ 完全一致的战斗帧序列。
 */

export type PirateRarity = 'R' | 'SR' | 'SSR' | 'UR';
export type PirateRole = 'captain' | 'gunner' | 'navigator' | 'warlock' | 'duelist' | 'surgeon';

export interface PirateUnit {
  id: string;
  pirateCode: string;
  name: string;
  title: string;
  rarity: PirateRarity;
  role: PirateRole;
  roleLabel: string;
  level: number;
  stars: number;
  awakenedTier: number;
  baseAtk: number;
  baseHp: number;
  baseArmor: number;
  baseSpeed: number;
  skillName: string;
  skillDesc: string;
  skillMultiplier: number;
  avatarEmoji: string;
  accentColor: string;
  deployed: boolean;
}

export interface PirateStats {
  atk: number;
  hp: number;
  armor: number;
  speed: number;
  critRate: number;
  power: number;
}

export interface IslandBuilding {
  code: string;
  name: string;
  desc: string;
  level: number;
  outputResource: 'gold' | 'seaCrystal' | 'rum' | 'timber';
  outputLabel: string;
  baseRatePerMin: number;
  upgradeCostGold: number;
  upgradeCostTimber: number;
}

export interface IslandNode {
  id: string;
  row: number;
  col: number;
  name: string;
  type: 'harbor' | 'treasure' | 'enemy_fleet' | 'kraken_boss' | 'lighthouse' | 'whirlpool';
  explored: boolean;
  cleared: boolean;
  powerReq: number;
  rewardText: string;
}

export interface BattleFrame {
  round: number;
  actorName: string;
  actorSide: 'player' | 'enemy';
  targetName: string;
  skillName: string;
  damage: number;
  isCrit: boolean;
  isUltimate: boolean;
  text: string;
  playerHpAfter: number;
  enemyHpAfter: number;
}

export interface BattleRewards {
  gold: number;
  seaCrystal: number;
  rum: number;
  captainExp: number;
  drop: string;
}

export interface BattleSimulation {
  id: string;
  stageName: string;
  seed: number;
  frames: BattleFrame[];
  winner: 'player' | 'enemy';
  rewards: BattleRewards;
  mvp: { name: string; totalDamage: number; crits: number };
  totalDamage: number;
  /** 开战时的阵容与灯塔快照，避免中途换人导致战报与舰队展示不一致 */
  roster: PirateUnit[];
  lighthouseLevel: number;
}

export interface FleetSynergy {
  label: string;
  bonus: number;
}

export interface FleetSummary {
  totalPower: number;
  basePower: number;
  bonusRatio: number;
  synergies: FleetSynergy[];
}

export const RARITY_MULTIPLIER: Record<PirateRarity, number> = {
  R: 1.0,
  SR: 1.28,
  SSR: 1.65,
  UR: 2.15
};

export const STAR_MULTIPLIER: Record<number, number> = {
  1: 1.0,
  2: 1.18,
  3: 1.42,
  4: 1.75,
  5: 2.15,
  6: 2.68
};

const MIN_ATTACK_DAMAGE = 15;

/** 单个船员的权威战斗属性（含灯塔科技乘数） */
export function computePirateStats(unit: PirateUnit, lighthouseLevel: number): PirateStats {
  const safeLevel = Math.max(1, Math.min(120, Math.floor(unit.level) || 1));
  const safeStars = Math.max(1, Math.min(6, Math.floor(unit.stars) || 1));
  const safeAwaken = Math.max(0, Math.min(6, Math.floor(unit.awakenedTier) || 0));
  const techMultiplier = 1 + Math.max(1, lighthouseLevel) * 0.02;

  const scalar =
    RARITY_MULTIPLIER[unit.rarity] *
    STAR_MULTIPLIER[safeStars] *
    (1 + (safeLevel - 1) * 0.085) *
    (1 + safeAwaken * 0.12) *
    techMultiplier;

  const atk = Math.round(unit.baseAtk * scalar);
  const hp = Math.round(unit.baseHp * scalar);
  const armor = Math.round(unit.baseArmor * (1 + (safeLevel - 1) * 0.055) * STAR_MULTIPLIER[safeStars]);
  const speed = Math.round(unit.baseSpeed + safeStars * 4 + safeAwaken * 6);
  const critRate = Number(Math.min(0.65, 0.12 + safeStars * 0.03).toFixed(2));
  const power = Math.round((atk * 4.2 + hp * 0.45 + armor * 6.5 + speed * 8.0) * (1 + critRate * 0.5));

  return { atk, hp, armor, speed, critRate, power };
}

/** 出战 5 人舰队总战力与真实羁绊（不再硬编码） */
export function computeFleetSummary(units: PirateUnit[], lighthouseLevel: number): FleetSummary {
  const deployed = units.filter((unit) => unit.deployed);
  const stats = deployed.map((unit) => computePirateStats(unit, lighthouseLevel));
  const basePower = stats.reduce((sum, stat) => sum + stat.power, 0);
  const roles = new Set(deployed.map((unit) => unit.role));
  const synergies: FleetSynergy[] = [];

  if (roles.has('captain') && roles.has('navigator')) {
    synergies.push({ label: '暮光领航（船长 + 领航员）', bonus: 0.08 });
  }
  if (roles.has('gunner') && roles.has('warlock')) {
    synergies.push({ label: '咒火齐射（火炮手 + 咒术师）', bonus: 0.12 });
  }
  if (deployed.filter((unit) => unit.rarity === 'UR' || unit.rarity === 'SSR').length >= 4) {
    synergies.push({ label: '黑帆霸主（4 名以上 SSR / UR）', bonus: 0.1 });
  }

  const bonusRatio = synergies.reduce((sum, synergy) => sum + synergy.bonus, 0);
  return {
    totalPower: deployed.length === 0 ? 0 : Math.round(basePower * (1 + bonusRatio)),
    basePower,
    bonusRatio,
    synergies
  };
}

/** Mulberry32 确定性随机数生成器 */
export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateBattleSeed(): number {
  const cryptoObject = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoObject?.getRandomValues) {
    const buffer = new Uint32Array(1);
    cryptoObject.getRandomValues(buffer);
    return 10000000 + (buffer[0] % 89999999);
  }
  return Math.floor(10000000 + Math.random() * 89999999);
}

/** 稳定 FNV-1a 指纹，用于生成战报结算唯一键（防止同种子重复领奖） */
function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

const ENEMY_NAMES = [
  '皇家铁甲旗舰·君权号',
  '深渊海盗重炮舰',
  '迷雾幽灵护卫舰',
  '黑潮炼金火船',
  '克拉肯祭司战船'
];

/**
 * 客户端确定性海战推演（与服务端 SQL 中随机种子、回放帧协议一致）
 * 以玩家总攻击/总生命为基准派生敌舰规模，保证升级后强度体现。
 */
export function simulateNavalBattle(params: {
  seed: number;
  stageName: string;
  units: PirateUnit[];
  lighthouseLevel: number;
}): BattleSimulation {
  const deployed = params.units.filter((unit) => unit.deployed);
  const seed = Number.isFinite(params.seed) ? Math.abs(Math.trunc(params.seed)) : 20261118;
  const rng = createSeededRandom(seed);

  const teamStats = deployed.map((unit) => ({
    unit,
    stats: computePirateStats(unit, params.lighthouseLevel)
  }));
  const totalAtk = teamStats.reduce((sum, item) => sum + item.stats.atk, 0);
  const totalHp = teamStats.reduce((sum, item) => sum + item.stats.hp, 0);

  // 敌方规模：围绕玩家火力派生，种子决定 ±15% 的扰动
  const enemyScale = 3.55 + rng() * 0.3;
  const enemyMaxHp = Math.max(9000, Math.round(totalAtk * enemyScale));
  const enemyVolley = Math.max(420, Math.round((totalAtk * 0.16 + seed % 97) * (0.95 + rng() * 0.12)));
  const playerMaxHp = Math.max(8000, totalHp);

  let enemyHp = enemyMaxHp;
  let playerHp = playerMaxHp;
  let totalDamage = 0;
  const frames: BattleFrame[] = [];
  const damageByActor = new Map<string, { name: string; totalDamage: number; crits: number }>();

  const MAX_ROUNDS = 7;

  for (let round = 1; round <= MAX_ROUNDS; round++) {
    if (teamStats.length === 0 || enemyHp <= 0 || playerHp <= 0) break;

    for (const { unit, stats } of teamStats) {
      if (enemyHp <= 0) break;

      const isUltimate = round % 2 === 0 || rng() > 0.72;
      const isCrit = rng() < stats.critRate;
      const variance = 0.92 + rng() * 0.16;
      const damage = Math.max(
        MIN_ATTACK_DAMAGE,
        Math.round(stats.atk * (isUltimate ? unit.skillMultiplier : 1.05) * (isCrit ? 1.6 : 1) * variance)
      );
      const enemyTarget = ENEMY_NAMES[Math.floor(rng() * ENEMY_NAMES.length)];

      enemyHp = Math.max(0, enemyHp - damage);
      totalDamage += damage;

      const actorRecord = damageByActor.get(unit.pirateCode) ?? {
        name: unit.name,
        totalDamage: 0,
        crits: 0
      };
      actorRecord.totalDamage += damage;
      if (isCrit) actorRecord.crits += 1;
      damageByActor.set(unit.pirateCode, actorRecord);

      frames.push({
        round,
        actorName: unit.name,
        actorSide: 'player',
        targetName: enemyTarget,
        skillName: isUltimate ? unit.skillName : '舷侧重炮齐射',
        damage,
        isCrit,
        isUltimate,
        playerHpAfter: Math.max(0, Math.round((playerHp / playerMaxHp) * 100)),
        enemyHpAfter: Math.max(0, Math.round((enemyHp / enemyMaxHp) * 100)),
        text: `[第${round}回合] ${unit.avatarEmoji} ${unit.name} 对【${enemyTarget}】${
          isUltimate ? `释放奥义「${unit.skillName}」` : '发动舷侧重炮齐射'
        }，造成 ${damage.toLocaleString()} 点${isCrit ? '暴击' : ''}伤害！`
      });
    }

    if (enemyHp <= 0) break;

    // 敌方反击：从存活船员中挑选承受者，保证至少留下 1 点展示血量
    const survivor = teamStats[Math.floor(rng() * teamStats.length)].unit;
    const incoming = Math.max(
      MIN_ATTACK_DAMAGE,
      Math.round(enemyVolley * (0.9 + rng() * 0.2))
    );
    playerHp = Math.max(1, playerHp - incoming);
    const enemyActor = ENEMY_NAMES[(round - 1) % ENEMY_NAMES.length];

    frames.push({
      round,
      actorName: enemyActor,
      actorSide: 'enemy',
      targetName: survivor.name,
      skillName: '链弹齐射',
      damage: incoming,
      isCrit: false,
      isUltimate: false,
      playerHpAfter: Math.max(0, Math.round((playerHp / playerMaxHp) * 100)),
      enemyHpAfter: Math.max(0, Math.round((enemyHp / enemyMaxHp) * 100)),
      text: `[第${round}回合] ☠️ ${enemyActor} 发动【链弹齐射】轰击 ${survivor.name}，造成 ${incoming.toLocaleString()} 点伤害！`
    });
  }

  const winner: 'player' | 'enemy' = enemyHp <= 0 ? 'player' : 'enemy';
  const mvpEntry = Array.from(damageByActor.values()).sort((a, b) => b.totalDamage - a.totalDamage)[0] ?? {
    name: '无',
    totalDamage: 0,
    crits: 0
  };

  const rewards: BattleRewards =
    winner === 'player'
      ? {
          gold: 2800 + (seed % 601),
          seaCrystal: 85 + (seed % 21),
          rum: 120 + (seed % 41),
          captainExp: 350,
          drop: seed % 3 === 0 ? '暮光皇家罗盘' : '深渊海怪图腾碎片'
        }
      : { gold: 450, seaCrystal: 10, rum: 25, captainExp: 80, drop: '破损的船帆' };

  // 结算唯一键 = 种子 + 关卡 + 出战阵容 + 灯塔等级：同配置复现不会重复发奖
  const rosterSignature = teamStats
    .map(({ unit }) => `${unit.pirateCode}:${unit.level}:${unit.stars}:${unit.awakenedTier}`)
    .join('|');
  const settlementFingerprint = hashString(
    `${seed}|${params.stageName}|${rosterSignature}|${params.lighthouseLevel}`
  ).toString(36);

  return {
    id: `btl_${seed}_${settlementFingerprint}`,
    stageName: params.stageName,
    seed,
    frames,
    winner,
    rewards,
    mvp: mvpEntry,
    totalDamage,
    roster: deployed,
    lighthouseLevel: params.lighthouseLevel
  };
}

/** 建筑升级费用随等级递增 */
export function getUpgradeCost(building: IslandBuilding): { gold: number; timber: number } {
  return {
    gold: Math.round(building.upgradeCostGold * (1 + building.level * 0.08)),
    timber: Math.round(building.upgradeCostTimber * (1 + building.level * 0.06))
  };
}
