export type ResourceKey = 'gold' | 'crystal' | 'rum' | 'timber';
export type Rarity = 'SR' | 'SSR' | 'UR';
export type Role = 'captain' | 'gunner' | 'navigator' | 'warlock' | 'duelist' | 'surgeon';
export type Formation = 'line' | 'wall' | 'wedge';

export interface PirateDef {
  code: string;
  name: string;
  title: string;
  rarity: Rarity;
  role: Role;
  atk: number;
  hp: number;
  armor: number;
  speed: number;
  crit: number;
  skill: { name: string; desc: string; multiplier: number };
  passive: string;
}

export interface PirateState {
  code: string;
  level: number;
  stars: number;
  deployed: boolean;
}

export interface BuildingDef {
  code: string;
  name: string;
  desc: string;
  resource: ResourceKey;
  ratePerHour: number;
}

export type IslandKind = 'port' | 'wreck' | 'fleet' | 'shrine' | 'boss';

export interface IslandDef {
  id: string;
  name: string;
  kind: IslandKind;
  power: number;
  /** 海图坐标（百分比） */
  x: number;
  y: number;
  links: string[];
  reward: Partial<Record<ResourceKey, number>>;
  fleetName?: string;
  flavor: string;
}

export type IslandStatus = 'locked' | 'found' | 'cleared';

export interface AuditEntry {
  id: number;
  action: string;
  detail: string;
  version: number;
  at: number;
}

export interface SaveState {
  v: number;
  resources: Record<ResourceKey, number>;
  pirates: PirateState[];
  buildings: Record<string, number>;
  islands: Record<string, IslandStatus>;
  formation: Formation;
  target: string | null;
  lastCollect: number;
  stats: { battles: number; wins: number };
  log: AuditEntry[];
  updatedAt: number;
}

export interface Notice {
  id: number;
  text: string;
  tone: 'info' | 'ok' | 'warn';
}
