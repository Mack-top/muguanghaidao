import type { BuildingDef, Formation, IslandDef, PirateDef, Rarity, ResourceKey, Role } from './types';

export const MAX_STARS = 6;
export const MAX_LEVEL = 40;
export const MAX_BUILDING = 20;
export const OFFLINE_CAP_HOURS = 12;
export const DEPLOY_LIMIT = 5;
/** 敌方舰队实际战力 = 推荐战力 × 该系数（由离线模拟校准：达到推荐战力时胜率 ≥ 90%，0.8 倍时 ≤ 15%） */
export const ENEMY_POWER_RATIO: Record<'fleet' | 'boss', number> = { fleet: 0.62, boss: 0.52 };
export const DRILL_REWARD: Partial<Record<ResourceKey, number>> = { gold: 600, rum: 40 };

export const RESOURCE_LABEL: Record<ResourceKey, string> = {
  gold: '金币',
  crystal: '海晶石',
  rum: '朗姆酒',
  timber: '铁木',
};

export const ROLE_LABEL: Record<Role, string> = {
  captain: '船长',
  gunner: '火炮手',
  navigator: '领航员',
  warlock: '咒术师',
  duelist: '剑士',
  surgeon: '船医',
};

export const ROLE_PASSIVE: Record<Role, string> = {
  captain: '怒气获取 45/次，奥义更频繁',
  gunner: '暴击 +6%，奥义无视一半护甲',
  navigator: '基础速度最高，率先出手',
  warlock: '奥义溅射 50% 伤害给另一名敌人',
  duelist: '暴击 +6%，暴击倍率 1.9',
  surgeon: '每次攻击后为最残血的友舰恢复 60% 伤害量',
};

export const RARITY_LABEL: Record<Rarity, string> = { SR: 'SR', SSR: 'SSR', UR: 'UR' };

export const PIRATES: PirateDef[] = [
  {
    code: 'drake', name: '德雷克', title: '黑帆旗舰船长', rarity: 'UR', role: 'captain',
    atk: 96, hp: 620, armor: 34, speed: 62, crit: 0.1,
    skill: { name: '暮光齐射', desc: '号令全舰重炮轰击目标，造成 200% 伤害。', multiplier: 2.0 },
    passive: ROLE_PASSIVE.captain,
  },
  {
    code: 'sylas', name: '塞拉斯', title: '炼金臼炮专家', rarity: 'SSR', role: 'gunner',
    atk: 118, hp: 470, armor: 24, speed: 55, crit: 0.14,
    skill: { name: '龙息爆破', desc: '发射龙息燃烧弹，造成 230% 穿甲伤害。', multiplier: 2.3 },
    passive: ROLE_PASSIVE.gunner,
  },
  {
    code: 'lyra', name: '莱拉', title: '星盘领航员', rarity: 'SSR', role: 'navigator',
    atk: 78, hp: 520, armor: 30, speed: 84, crit: 0.08,
    skill: { name: '星轨结界', desc: '借暮光潮汐扰乱敌阵，造成 170% 伤害。', multiplier: 1.7 },
    passive: ROLE_PASSIVE.navigator,
  },
  {
    code: 'morgana', name: '莫甘娜', title: '深海咒术师', rarity: 'UR', role: 'warlock',
    atk: 104, hp: 540, armor: 26, speed: 60, crit: 0.1,
    skill: { name: '深渊触手', desc: '召唤海怪触手，造成 210% 伤害并溅射。', multiplier: 2.1 },
    passive: ROLE_PASSIVE.warlock,
  },
  {
    code: 'valen', name: '瓦伦', title: '银月决斗剑士', rarity: 'SSR', role: 'duelist',
    atk: 112, hp: 480, armor: 28, speed: 70, crit: 0.16,
    skill: { name: '荡索斩', desc: '荡索突袭，造成 190% 高暴击伤害。', multiplier: 1.9 },
    passive: ROLE_PASSIVE.duelist,
  },
  {
    code: 'barnaby', name: '巴纳比', title: '橡木桶船医', rarity: 'SR', role: 'surgeon',
    atk: 70, hp: 600, armor: 32, speed: 50, crit: 0.06,
    skill: { name: '朗姆振奋剂', desc: '投掷烈酒药剂，造成 150% 伤害并治疗。', multiplier: 1.5 },
    passive: ROLE_PASSIVE.surgeon,
  },
];

export const BUILDINGS: BuildingDef[] = [
  { code: 'dock', name: '旗舰船坞', desc: '建造黑帆战舰，持续产出金币。', resource: 'gold', ratePerHour: 600 },
  { code: 'lighthouse', name: '引航灯塔', desc: '每级为全舰队提供 +2% 属性，并提炼海晶石。', resource: 'crystal', ratePerHour: 25 },
  { code: 'tavern', name: '黑帆酒馆', desc: '酿造朗姆酒，用于船员训练。', resource: 'rum', ratePerHour: 90 },
  { code: 'sawmill', name: '铁木工坊', desc: '采伐铁木，用于建筑升级。', resource: 'timber', ratePerHour: 300 },
];

export const ISLANDS: IslandDef[] = [
  { id: 'port', name: '暮光主港', kind: 'port', power: 0, x: 9, y: 70, links: ['wreck1', 'patrol'], reward: {}, flavor: '黑帆舰队的母港，所有远征从这里启航。' },
  { id: 'wreck1', name: '浅滩沉船', kind: 'wreck', power: 0, x: 25, y: 32, links: ['shrine'], reward: { gold: 1500, timber: 600 }, flavor: '一艘搁浅的商船，货舱尚且完整。' },
  { id: 'patrol', name: '皇家巡逻队', kind: 'fleet', power: 8000, x: 40, y: 74, links: ['smuggler'], reward: { gold: 2000, crystal: 160, rum: 120, timber: 700 }, fleetName: '皇家巡逻舰队', flavor: '皇室在暮光海域的常规巡逻分舰队。' },
  { id: 'shrine', name: '迷雾灯塔遗迹', kind: 'shrine', power: 0, x: 45, y: 20, links: ['redbeard'], reward: {}, flavor: '古老的灯塔遗迹，修复后全舰队攻击 +6%。' },
  { id: 'smuggler', name: '走私者货舱', kind: 'wreck', power: 0, x: 58, y: 52, links: ['redbeard'], reward: { crystal: 300, rum: 240 }, flavor: '走私者藏匿的货舱，海晶石与朗姆酒堆积如山。' },
  { id: 'redbeard', name: '红胡子残党', kind: 'fleet', power: 11500, x: 66, y: 20, links: ['whirlpool'], reward: { gold: 3200, crystal: 300, rum: 260, timber: 1200 }, fleetName: '红胡子残党舰队', flavor: '红胡子败退后收拢的残部，士气凶悍。' },
  { id: 'whirlpool', name: '漩涡海怪', kind: 'boss', power: 15000, x: 80, y: 48, links: ['kraken'], reward: { gold: 4500, crystal: 420, rum: 320, timber: 1600 }, fleetName: '漩涡海怪群', flavor: '盘踞在漩涡中的幼年海怪与它的眷属。' },
  { id: 'kraken', name: '克拉肯巢穴', kind: 'boss', power: 21000, x: 91, y: 18, links: [], reward: { gold: 8000, crystal: 900, rum: 500, timber: 3000 }, fleetName: '克拉肯本体', flavor: '深海巨兽克拉肯的巢穴，暮光海皇的宝藏沉眠于此。' },
];

export const ISLAND_KIND_LABEL: Record<IslandDef['kind'], string> = {
  port: '主港',
  wreck: '沉船',
  fleet: '敌舰队',
  shrine: '遗迹',
  boss: '巢穴',
};

export const FORMATIONS: Record<Formation, { name: string; desc: string; atkMul: number; armorMul: number; speedMul: number }> = {
  line: { name: '纵队', desc: '均衡阵型，无加成', atkMul: 1, armorMul: 1, speedMul: 1 },
  wall: { name: '横队', desc: '护甲 +40%，速度 -10%', atkMul: 1, armorMul: 1.4, speedMul: 0.9 },
  wedge: { name: '楔形', desc: '攻击 +18%，护甲 -15%', atkMul: 1.18, armorMul: 0.85, speedMul: 1 },
};

export interface EnemyProfile {
  atk: number;
  hp: number;
  armor: number;
  speed: number;
}

export const ENEMY_PROFILES: Record<'bruiser' | 'tank' | 'fast' | 'boss', EnemyProfile> = {
  bruiser: { atk: 0.3, hp: 0.42, armor: 0.12, speed: 0.16 },
  tank: { atk: 0.22, hp: 0.56, armor: 0.16, speed: 0.06 },
  fast: { atk: 0.3, hp: 0.3, armor: 0.08, speed: 0.32 },
  boss: { atk: 0.36, hp: 0.46, armor: 0.12, speed: 0.06 },
};

export interface EnemyTemplate {
  name: string;
  role: Role;
  share: number;
  profile: keyof typeof ENEMY_PROFILES;
  skillName: string;
  multiplier: number;
}

export const FLEET_TEMPLATES: EnemyTemplate[] = [
  { name: '君权号', role: 'captain', share: 0.26, profile: 'bruiser', skillName: '皇室齐射', multiplier: 2.0 },
  { name: '铁甲舰', role: 'gunner', share: 0.19, profile: 'tank', skillName: '穿甲弹', multiplier: 2.2 },
  { name: '护卫舰', role: 'navigator', share: 0.17, profile: 'fast', skillName: '包抄', multiplier: 1.7 },
  { name: '黑潮火船', role: 'duelist', share: 0.2, profile: 'fast', skillName: '接舷冲锋', multiplier: 1.9 },
  { name: '祭司战船', role: 'surgeon', share: 0.18, profile: 'tank', skillName: '潮汐祝福', multiplier: 1.5 },
];

export const BOSS_TEMPLATES: EnemyTemplate[] = [
  { name: '克拉肯', role: 'warlock', share: 0.46, profile: 'boss', skillName: '深渊吞噬', multiplier: 2.3 },
  { name: '触手·壹', role: 'gunner', share: 0.14, profile: 'bruiser', skillName: '抽击', multiplier: 1.8 },
  { name: '触手·贰', role: 'gunner', share: 0.14, profile: 'bruiser', skillName: '抽击', multiplier: 1.8 },
  { name: '触手·叁', role: 'duelist', share: 0.13, profile: 'fast', skillName: '缠绕', multiplier: 1.9 },
  { name: '幼怪', role: 'surgeon', share: 0.13, profile: 'tank', skillName: '再生', multiplier: 1.5 },
];

const round10 = (n: number) => Math.max(10, Math.round(n / 10) * 10);

export const levelUpCost = (level: number) => ({ gold: 200 + 60 * level, rum: 20 + 5 * level });
export const starUpCost = (stars: number) => ({ crystal: 90 * stars });
export const upgradeCost = (level: number) => ({
  gold: round10(350 * 1.35 ** (level - 1)),
  timber: round10(300 * 1.3 ** (level - 1)),
});
