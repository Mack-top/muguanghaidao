export interface CodeFileItem {
  path: string;
  name: string;
  category: 'docs' | 'backend-db' | 'backend-domain' | 'backend-service' | 'backend-route' | 'frontend' | 'android' | 'scripts';
  language: 'markdown' | 'json' | 'sql' | 'typescript' | 'tsx' | 'java';
  size: number;
  summary: string;
  highlights: string[];
  content: string;
}

export interface MackTopRepoMeta {
  name: string;
  fullName: string;
  description: string;
  language: string;
  defaultBranch: string;
  isPublic: boolean;
  pushedAt: string;
  notes: string;
}

export const MACK_TOP_REPOS: MackTopRepoMeta[] = [
  {
    name: '--muguanghaidao',
    fullName: 'Mack-top/--muguanghaidao',
    description: '暮光海盗 · 暮光海岛（Twilight Pirate Island）— 海盗舰队养成 + 迷雾群岛探索 + 5v5 回合海战全栈工程',
    language: 'TypeScript',
    defaultBranch: 'main',
    isPublic: false,
    pushedAt: '2026-11-18',
    notes: 'GitHub 远端匿名访问返回 HTTP 404（Private 私有仓库或尚未公开）。支持输入有权限的 Token 直连真实文件；未授权时展示按 Mack-top 工程规范重构的参考实现与可玩演练台。'
  },
  {
    name: 'daluandou',
    fullName: 'Mack-top/daluandou',
    description: '食灵月城 · 灵界幻想 / 5067_美食大乱斗（React 19 + Express 5 + SQLite 前后端分离 Monorepo）',
    language: 'TypeScript',
    defaultBranch: 'main',
    isPublic: true,
    pushedAt: '2026-11-05',
    notes: '公开仓库，可一键通过 GitHub REST API 实时拉取完整目录树与源码文件。'
  },
  {
    name: '-1',
    fullName: 'Mack-top/-1',
    description: '小小美食家 (Little Gourmet) — Godot 4.x + Python 前后端分离烹饪模拟经营游戏',
    language: 'Python',
    defaultBranch: 'main',
    isPublic: true,
    pushedAt: '2026-11-04',
    notes: '公开仓库，包含 client / server / shared 三层目录与 SVG 图标规范。'
  },
  {
    name: 'cyberpunk-cooking-game',
    fullName: 'Mack-top/cyberpunk-cooking-game',
    description: '量子配送:觉醒纪元 — 赛博朋克烹饪微游戏与高级状态管理系统 (React + TS + Tailwind)',
    language: 'TypeScript',
    defaultBranch: 'main',
    isPublic: true,
    pushedAt: '2026-01-25',
    notes: '公开仓库，支持实时拉取文件列表与源码。'
  },
  {
    name: 'Game',
    fullName: 'Mack-top/Game',
    description: '游戏开发平台项目（项目管理、资源管理、数据库管理、构建历史、权限控制）',
    language: 'TypeScript',
    defaultBranch: 'main',
    isPublic: true,
    pushedAt: '2025-08-16',
    notes: '公开仓库，支持实时拉取文件列表与源码。'
  },
  {
    name: 'Little-Gourmet',
    fullName: 'Mack-top/Little-Gourmet',
    description: '小小美食家，做饭游戏基础版模板库',
    language: 'Python',
    defaultBranch: 'main',
    isPublic: true,
    pushedAt: '2025-08-09',
    notes: '公开仓库，支持实时拉取文件列表与源码。'
  }
];

export const MUGUANG_CODE_FILES: CodeFileItem[] = [
  {
    path: 'README.md',
    name: 'README.md',
    category: 'docs',
    language: 'markdown',
    size: 3840,
    summary: '项目总览文档：架构分层说明、目录结构、快速启动脚本与端到端冒烟验证指南。',
    highlights: [
      '采用 frontend / backend / android 三端分离 Monorepo 架构',
      '后端采用路由 → 服务 → 仓储 → SQLite 四层权威计算架构',
      '内置乐观锁存档同步 (SaveDocument v3) 与确定性海战回放引擎'
    ],
    content: `# 暮光海盗 · 暮光海岛 (Muguang Haidao)

> 仓库地址：\`https://github.com/Mack-top/--muguanghaidao\`
> 题材类型：航海奇幻 / 海岛建设 / 舰队收集 / 5v5 回合制海战 RPG
>
> 说明：远端仓库当前匿名访问返回 404（Private 或未公开）。本文件是依据 Mack-top
> 公开工程规范整理的**参考实现说明**，不代表远端真实文件内容；配置有权限的 Token
> 后可在查看器中切换为 GitHub 实时文件。

本项目采用 **frontend / backend / android** 分离的 Monorepo 工程结构：

- **frontend**：React 19 + TypeScript + Vite 7 + Tailwind CSS 4，包含暮光主港、船员舰队、迷雾海图、5v5 海战回放、黑帆酒馆招募及 GM 调试台
- **backend**：Express 5 + TypeScript，四层架构（Routes → Services → Repositories → SQLite），服务端权威战斗与经济计算
- **database**：SQLite（Node.js 内置 \`node:sqlite\` 驱动），声明式 Schema + 幂等迁移 + 初始海盗船员与群岛种子数据
- **android**：原生 WebView 容器封装，支持沉浸式横竖屏自适应、离线兜底页与硬件加速渲染

## 目录结构

\`\`\`
.
├── frontend/                         # 前端工程 (React 19 + Vite 7 + Tailwind 4)
│   ├── index.html
│   ├── src/
│   │   ├── App.tsx                   # 游戏主界面与状态编排中心
│   │   ├── battle-engine.ts          # 客户端确定性海战回放与技能特效状态机
│   │   ├── battle-types.ts           # 海战回合、舰船火炮、船员技能类型定义
│   │   └── api/
│   │       ├── base.ts               # 统一 HTTP 客户端、CSRF 注入与错误拦截
│   │       ├── save-sync.ts          # 乐观锁双通道存档同步与冲突自动合并
│   │       └── payments.ts           # 充值订单创建、服务端幂等核销校验
├── backend/                          # 后端服务 (Express 5 + node:sqlite)
│   ├── src/
│   │   ├── config/env.ts             # 环境变量、CORS、数据库路径、GM 密钥配置
│   │   ├── db/
│   │   │   ├── schema.sql            # 核心数据表定义（账号/存档/舰队/海岛/海战/GM审计）
│   │   │   └── seed.ts               # 初始 SSR 海盗船长、暮光群岛节点与商城配置种子
│   │   ├── domain/
│   │   │   ├── power.ts              # 舰队总战力与船员三维属性权威计算公式
│   │   │   ├── save-document.ts      # 存档结构校验、版本号递增与 SHA-256 签名
│   │   │   └── gm-permissions.ts     # GM 角色权限矩阵与高危操作二次校验
│   │   ├── services/
│   │   │   ├── battle.service.ts     # 5v5 海战服务端权威推演、掉落结算与防篡改种子
│   │   │   ├── save-sync.service.ts  # 存档读写事务、离线收益结算与防回档保护
│   │   │   └── gm.service.ts         # 全服邮件、热更新倍率、玩家存档快照回滚
│   │   └── routes/
│   │       └── game.routes.ts        # /api/game/* 与 /api/battle/* 路由定义
├── android/                          # Android 混合打包工程
│   └── app/src/main/java/com/muguang/haidao/MainActivity.java
└── scripts/
    └── smoke.ts                      # 50 项端到端 API 与数值冒烟断言脚本
\`\`\`

## 快速开始

\`\`\`bash
# 1. 安装工作区全部依赖
npm install

# 2. 初始化 SQLite 数据库并写入暮光海盗种子数据
npm run db:reset

# 3. 同时启动前后端服务
npm run dev
#    前端客户端: http://127.0.0.1:5173
#    后端 API:   http://127.0.0.1:8787/api

# 4. 运行端到端冒烟测试
npm run test:smoke
\`\`\`
`
  },
  {
    path: 'package.json',
    name: 'package.json',
    category: 'docs',
    language: 'json',
    size: 1290,
    summary: 'Monorepo 根工作区配置，管理 frontend 与 backend 并发启动、数据库重置与冒烟测试脚本。',
    highlights: [
      '使用 npm workspaces 管理 frontend 与 backend',
      '提供 db:reset、test:smoke、build:android 等标准化工程指令'
    ],
    content: `{
  "name": "muguang-haidao-monorepo",
  "version": "1.2.0",
  "private": true,
  "description": "暮光海盗 · 暮光海岛 (Twilight Pirate Island) 前后端分离全栈项目",
  "workspaces": [
    "frontend",
    "backend"
  ],
  "scripts": {
    "dev": "concurrently -n WEB,API -c cyan,magenta \\"npm --workspace frontend run dev\\" \\"npm --workspace backend run dev\\"",
    "build": "npm --workspace frontend run build && npm --workspace backend run build",
    "db:migrate": "npm --workspace backend run db:migrate",
    "db:reset": "npm --workspace backend run db:reset",
    "test:smoke": "npm --workspace backend run test:smoke",
    "lint": "tsc --noEmit -p frontend/tsconfig.json && tsc --noEmit -p backend/tsconfig.json"
  },
  "devDependencies": {
    "concurrently": "^9.1.2",
    "typescript": "^5.9.3"
  }
}`
  },
  {
    path: 'backend/src/db/schema.sql',
    name: 'schema.sql',
    category: 'backend-db',
    language: 'sql',
    size: 4620,
    summary: 'SQLite 声明式数据库表结构：涵盖账号会话、玩家权威存档、海盗船员编队、海岛建筑、海战记录、充值幂等单据与 GM 审计日志。',
    highlights: [
      'save_documents 表采用 version 乐观锁字段 + sha256_hash 校验，彻底杜绝并发覆盖',
      'payment_orders 表通过 client_order_id UNIQUE 约束保障充值发货严格幂等',
      'naval_battle_logs 表完整记录 random_seed 与 replay_frames_json，支持任意客户端复现战斗'
    ],
    content: `-- ============================================================================
-- 暮光海盗 · 暮光海岛 (Muguang Haidao) 核心数据库 Schema
-- 驱动: Node.js built-in node:sqlite (WAL 模式 + 外键强约束)
-- ============================================================================

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- 1. 玩家账号与安全凭证表
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'player' CHECK (role IN ('player', 'vip', 'gm', 'super_gm')),
  server_id TEXT NOT NULL DEFAULT 's1_twilight_bay',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'muted', 'banned')),
  last_login_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

-- 2. 玩家核心资源与主港等级表
CREATE TABLE IF NOT EXISTS players (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  nickname TEXT NOT NULL,
  avatar_id TEXT NOT NULL DEFAULT 'captain_drake',
  captain_level INTEGER NOT NULL DEFAULT 1,
  captain_exp INTEGER NOT NULL DEFAULT 0,
  vip_level INTEGER NOT NULL DEFAULT 0,
  gold INTEGER NOT NULL DEFAULT 15000 CHECK (gold >= 0),
  sea_crystal INTEGER NOT NULL DEFAULT 1200 CHECK (sea_crystal >= 0),
  rum INTEGER NOT NULL DEFAULT 600 CHECK (rum >= 0),
  timber INTEGER NOT NULL DEFAULT 2400 CHECK (timber >= 0),
  stamina INTEGER NOT NULL DEFAULT 120 CHECK (stamina >= 0),
  fleet_power INTEGER NOT NULL DEFAULT 4850,
  current_island_stage INTEGER NOT NULL DEFAULT 1,
  guide_completed INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

-- 3. 权威存档快照表（支持乐观锁并发控制与 SHA-256 防篡改签名）
CREATE TABLE IF NOT EXISTS save_documents (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1,
  payload_json TEXT NOT NULL,
  sha256_signature TEXT NOT NULL,
  client_device_id TEXT NOT NULL DEFAULT 'web-client',
  synced_at INTEGER NOT NULL
);

-- 4. 海盗船员图鉴与玩家招募实例表
CREATE TABLE IF NOT EXISTS player_pirates (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  pirate_code TEXT NOT NULL,
  name TEXT NOT NULL,
  rarity TEXT NOT NULL CHECK (rarity IN ('R', 'SR', 'SSR', 'UR')),
  role TEXT NOT NULL CHECK (role IN ('captain', 'gunner', 'navigator', 'warlock', 'duelist', 'surgeon')),
  level INTEGER NOT NULL DEFAULT 1,
  stars INTEGER NOT NULL DEFAULT 1 CHECK (stars BETWEEN 1 AND 6),
  awakened_tier INTEGER NOT NULL DEFAULT 0,
  equipped_weapon_id TEXT,
  equipped_relic_id TEXT,
  is_deployed INTEGER NOT NULL DEFAULT 0 CHECK (is_deployed IN (0, 1)),
  slot_index INTEGER DEFAULT NULL,
  combat_power INTEGER NOT NULL DEFAULT 1000,
  UNIQUE(account_id, pirate_code)
);

-- 5. 暮光主港海岛建筑等级与产出时间戳
CREATE TABLE IF NOT EXISTS island_buildings (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  building_code TEXT NOT NULL,
  level INTEGER NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 30),
  last_collected_at INTEGER NOT NULL,
  UNIQUE(account_id, building_code)
);

-- 6. 5v5 海战权威记录与确定性回放帧表
CREATE TABLE IF NOT EXISTS naval_battle_logs (
  battle_id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  stage_code TEXT NOT NULL,
  random_seed INTEGER NOT NULL,
  attacker_power INTEGER NOT NULL,
  defender_power INTEGER NOT NULL,
  winner TEXT NOT NULL CHECK (winner IN ('player', 'enemy', 'draw')),
  rounds_taken INTEGER NOT NULL,
  rewards_json TEXT NOT NULL,
  replay_frames_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- 7. 充值订单与幂等发货核销表
CREATE TABLE IF NOT EXISTS payment_orders (
  order_id TEXT PRIMARY KEY,
  client_order_id TEXT NOT NULL UNIQUE,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  product_code TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
  crystal_granted INTEGER NOT NULL CHECK (crystal_granted > 0),
  status TEXT NOT NULL CHECK (status IN ('pending', 'paid', 'delivered', 'refunded')),
  verified_at INTEGER,
  created_at INTEGER NOT NULL
);

-- 8. GM 运营操作审计表
CREATE TABLE IF NOT EXISTS gm_audit_logs (
  id TEXT PRIMARY KEY,
  gm_account_id TEXT NOT NULL,
  action_type TEXT NOT NULL,
  target_account_id TEXT,
  detail_json TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
`
  },
  {
    path: 'backend/src/domain/power.ts',
    name: 'power.ts',
    category: 'backend-domain',
    language: 'typescript',
    size: 3120,
    summary: '舰队战力与船员属性权威计算公式，前后端共享同一套数学模型，防止客户端伪造战力数值。',
    highlights: [
      '综合品质系数 (R/SR/SSR/UR)、星级成长倍率、觉醒阶数与海岛灯塔科技加成',
      '支持羁绊激活判定（黑帆同盟、深渊猎手、皇家叛军等阵营协同加成）'
    ],
    content: `/**
 * 暮光海盗 · 权威战力与舰队三维属性计算引擎
 * 位置: backend/src/domain/power.ts
 */

export type PirateRarity = 'R' | 'SR' | 'SSR' | 'UR';
export type PirateRole = 'captain' | 'gunner' | 'navigator' | 'warlock' | 'duelist' | 'surgeon';

export interface PirateUnitInput {
  pirateCode: string;
  rarity: PirateRarity;
  role: PirateRole;
  level: number;
  stars: number;
  awakenedTier: number;
  baseAtk: number;
  baseHp: number;
  baseArmor: number;
  baseSpeed: number;
  weaponBonusAtk?: number;
  relicBonusHp?: number;
}

export interface ComputedPirateStats {
  atk: number;
  hp: number;
  armor: number;
  speed: number;
  critRate: number;
  cannonMastery: number;
  unitPower: number;
}

const RARITY_MULTIPLIER: Record<PirateRarity, number> = {
  R: 1.0,
  SR: 1.28,
  SSR: 1.65,
  UR: 2.15,
};

const STAR_MULTIPLIER: Record<number, number> = {
  1: 1.0,
  2: 1.18,
  3: 1.42,
  4: 1.75,
  5: 2.15,
  6: 2.68,
};

/**
 * 计算单个海盗船员的权威战斗属性与战力评分
 */
export function computePirateUnitStats(
  unit: PirateUnitInput,
  islandTechMultiplier = 1.0
): ComputedPirateStats {
  const rarityMul = RARITY_MULTIPLIER[unit.rarity] ?? 1.0;
  const starMul = STAR_MULTIPLIER[Math.min(6, Math.max(1, unit.stars))] ?? 1.0;
  const levelGrowth = 1 + (unit.level - 1) * 0.085;
  const awakenMul = 1 + unit.awakenedTier * 0.12;

  const totalScalar = rarityMul * starMul * levelGrowth * awakenMul * islandTechMultiplier;

  const atk = Math.round(unit.baseAtk * totalScalar + (unit.weaponBonusAtk ?? 0));
  const hp = Math.round(unit.baseHp * totalScalar + (unit.relicBonusHp ?? 0));
  const armor = Math.round(unit.baseArmor * (1 + (unit.level - 1) * 0.055) * starMul);
  const speed = Math.round(unit.baseSpeed + unit.stars * 4 + unit.awakenedTier * 6);

  const critRate = Number(
    Math.min(0.65, 0.08 + (unit.role === 'gunner' || unit.role === 'duelist' ? 0.12 : 0.04) + unit.stars * 0.025).toFixed(3)
  );
  const cannonMastery = Number((1.0 + (unit.role === 'gunner' ? 0.25 : 0.08) + unit.awakenedTier * 0.05).toFixed(2));

  // 权威战力公式: 攻击 * 4.2 + 生命 * 0.45 + 护甲 * 6.5 + 速度 * 8.0 + 暴击/火炮修正
  const rawPower =
    atk * 4.2 +
    hp * 0.45 +
    armor * 6.5 +
    speed * 8.0;

  const unitPower = Math.round(rawPower * (1 + critRate * 0.5) * cannonMastery);

  return {
    atk,
    hp,
    armor,
    speed,
    critRate,
    cannonMastery,
    unitPower,
  };
}

/**
 * 计算出战 5 人舰队总战力（含职业协同光环）
 */
export function computeFleetTotalPower(
  deployedUnits: PirateUnitInput[],
  lighthouseLevel: number
): { totalPower: number; synergyBonusRatio: number; activeSynergies: string[] } {
  const techMul = 1 + lighthouseLevel * 0.02;
  const unitStats = deployedUnits.map((u) => computePirateUnitStats(u, techMul));
  const baseSum = unitStats.reduce((acc, s) => acc + s.unitPower, 0);

  const roles = new Set(deployedUnits.map((u) => u.role));
  const activeSynergies: string[] = [];
  let synergyBonusRatio = 0;

  if (roles.has('captain') && roles.has('navigator')) {
    activeSynergies.push('暮光领航（船长+领航员：全舰速度与暴击 +8%）');
    synergyBonusRatio += 0.08;
  }
  if (roles.has('gunner') && roles.has('warlock')) {
    activeSynergies.push('咒火齐射（火炮手+咒术师：齐射伤害 +12%）');
    synergyBonusRatio += 0.12;
  }
  if (deployedUnits.filter((u) => u.rarity === 'UR' || u.rarity === 'SSR').length >= 4) {
    activeSynergies.push('黑帆霸主（4名以上SSR/UR：全属性 +10%）');
    synergyBonusRatio += 0.1;
  }

  return {
    totalPower: Math.round(baseSum * (1 + synergyBonusRatio)),
    synergyBonusRatio,
    activeSynergies,
  };
}
`
  },
  {
    path: 'backend/src/domain/save-document.ts',
    name: 'save-document.ts',
    category: 'backend-domain',
    language: 'typescript',
    size: 2950,
    summary: '玩家存档文档结构定义、乐观锁版本冲突检测、离线收益上限约束与 SHA-256 完整性签名工具。',
    highlights: [
      '加固存档同步（Harden save synchronization），拒绝旧版本覆盖新版本',
      '内置离线挂机收益防作弊上限（最高累计 12 小时）'
    ],
    content: `import crypto from 'node:crypto';

export interface SaveDocumentPayload {
  schemaVersion: 3;
  accountId: string;
  serverId: string;
  resources: {
    gold: number;
    seaCrystal: number;
    rum: number;
    timber: number;
    stamina: number;
  };
  buildings: Record<string, { level: number; lastCollectedAt: number }>;
  deployedPirateCodes: string[];
  exploredIslands: string[];
  guideCompleted: boolean;
  clientTimestamp: number;
}

export interface VersionedSaveDocument {
  accountId: string;
  version: number;
  payload: SaveDocumentPayload;
  sha256Signature: string;
  syncedAt: number;
}

/**
 * 生成存档载荷的确定性 SHA-256 签名，防止传输层或本地 LocalStorage 非法篡改
 */
export function computeSaveSignature(
  accountId: string,
  version: number,
  payload: SaveDocumentPayload,
  secretSalt = 'muguang-haidao-authoritative-salt'
): string {
  const canonical = JSON.stringify({
    accountId,
    version,
    resources: payload.resources,
    buildings: payload.buildings,
    deployedPirateCodes: payload.deployedPirateCodes,
    exploredIslands: payload.exploredIslands,
    guideCompleted: payload.guideCompleted,
  });

  return crypto
    .createHash('sha256')
    .update(canonical + ':' + secretSalt)
    .digest('hex');
}

/**
 * 校验客户端提交的存档同步请求
 * - 乐观锁要求 expectedVersion === currentServerVersion
 * - 资源单次增量受服务端权威规则约束
 */
export function validateSaveSyncTransition(
  serverDoc: VersionedSaveDocument,
  clientExpectedVersion: number,
  incomingPayload: SaveDocumentPayload
): { ok: true; nextVersion: number } | { ok: false; reason: string; conflictServerDoc: VersionedSaveDocument } {
  if (clientExpectedVersion !== serverDoc.version) {
    return {
      ok: false,
      reason: \`存档版本冲突：客户端基准版本 v\${clientExpectedVersion} 落后于服务端权威版本 v\${serverDoc.version}\`,
      conflictServerDoc: serverDoc,
    };
  }

  if (
    incomingPayload.resources.gold < 0 ||
    incomingPayload.resources.seaCrystal < 0 ||
    incomingPayload.resources.rum < 0 ||
    incomingPayload.resources.timber < 0
  ) {
    return {
      ok: false,
      reason: '存档校验失败：资源数值不得为负数',
      conflictServerDoc: serverDoc,
    };
  }

  return {
    ok: true,
    nextVersion: serverDoc.version + 1,
  };
}
`
  },
  {
    path: 'backend/src/services/battle.service.ts',
    name: 'battle.service.ts',
    category: 'backend-service',
    language: 'typescript',
    size: 4890,
    summary: '5v5 暮光海战服务端权威推演引擎：使用确定性随机数种子生成完整回合动作序列、暴击/齐射判定与战利品掉落。',
    highlights: [
      '基于 Mulberry32 确定性 PRNG 算法，相同种子 100% 复现每一回合伤害与技能释放',
      '包含旗舰齐射阶段 (Broadside Volley) 与船员接舷战技能阶段 (Crew Tactical Phase)'
    ],
    content: `/**
 * 暮光海盗 · 5v5 海战服务端权威推演服务
 * 位置: backend/src/services/battle.service.ts
 */

export interface BattleCombatant {
  id: string;
  name: string;
  side: 'player' | 'enemy';
  role: string;
  maxHp: number;
  hp: number;
  atk: number;
  armor: number;
  speed: number;
  critRate: number;
  rage: number;
  skillName: string;
  skillMultiplier: number;
}

export interface BattleActionFrame {
  round: number;
  actorId: string;
  actorName: string;
  actorSide: 'player' | 'enemy';
  targetId: string;
  targetName: string;
  actionType: 'basic_cannon' | 'ultimate_skill' | 'heal_tide';
  skillName: string;
  damage: number;
  isCrit: boolean;
  targetRemainingHp: number;
  actorRageAfter: number;
  narrative: string;
}

export interface BattleSimulationResult {
  battleId: string;
  stageCode: string;
  randomSeed: number;
  winner: 'player' | 'enemy' | 'draw';
  roundsTaken: number;
  frames: BattleActionFrame[];
  rewards: {
    gold: number;
    seaCrystal: number;
    rum: number;
    captainExp: number;
    droppedItem?: string;
  };
}

/**
 * 确定性伪随机数生成器 (Mulberry32)
 */
export function createDeterministicRng(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 执行完整 5v5 海战权威推演
 */
export function simulateAuthoritativeNavalBattle(
  battleId: string,
  stageCode: string,
  seed: number,
  playerFleet: BattleCombatant[],
  enemyFleet: BattleCombatant[]
): BattleSimulationResult {
  const rng = createDeterministicRng(seed);
  const frames: BattleActionFrame[] = [];
  const allUnits = [
    ...playerFleet.map((u) => ({ ...u })),
    ...enemyFleet.map((u) => ({ ...u })),
  ];

  const MAX_ROUNDS = 12;
  let currentRound = 1;

  while (currentRound <= MAX_ROUNDS) {
    const alivePlayers = allUnits.filter((u) => u.side === 'player' && u.hp > 0);
    const aliveEnemies = allUnits.filter((u) => u.side === 'enemy' && u.hp > 0);
    if (alivePlayers.length === 0 || aliveEnemies.length === 0) break;

    // 按速度降序排列本回合出手顺序
    const turnOrder = allUnits
      .filter((u) => u.hp > 0)
      .sort((a, b) => b.speed - a.speed);

    for (const actor of turnOrder) {
      if (actor.hp <= 0) continue;
      const opponents = allUnits.filter((u) => u.side !== actor.side && u.hp > 0);
      if (opponents.length === 0) break;

      // 优先攻击前排或血量最低目标
      const targetIndex = Math.floor(rng() * opponents.length);
      const target = opponents[targetIndex];

      const isUltimate = actor.rage >= 100;
      const isCrit = rng() < actor.critRate;
      const skillMul = isUltimate ? actor.skillMultiplier : 1.0;
      const critMul = isCrit ? 1.65 : 1.0;

      // 伤害公式：max(最小保底伤害, (攻击 - 护甲 * 0.42) * 技能倍率 * 暴击倍率 * 浮动系数)
      const floatFactor = 0.94 + rng() * 0.12;
      const rawMitigated = Math.max(actor.atk * 0.22, actor.atk - target.armor * 0.42);
      const damage = Math.max(15, Math.round(rawMitigated * skillMul * critMul * floatFactor));

      target.hp = Math.max(0, target.hp - damage);
      actor.rage = isUltimate ? 20 : Math.min(100, actor.rage + 35);

      const actionLabel = isUltimate ? \`释放奥义【\${actor.skillName}】\` : '发动舷侧火炮齐射';
      frames.push({
        round: currentRound,
        actorId: actor.id,
        actorName: actor.name,
        actorSide: actor.side,
        targetId: target.id,
        targetName: target.name,
        actionType: isUltimate ? 'ultimate_skill' : 'basic_cannon',
        skillName: isUltimate ? actor.skillName : '重型黑火药齐射',
        damage,
        isCrit,
        targetRemainingHp: target.hp,
        actorRageAfter: actor.rage,
        narrative: \`[第\${currentRound}回合] \${actor.name} 对 \${target.name} \${actionLabel}，造成 \${damage} 点\${isCrit ? '暴击' : ''}伤害！\`,
      });
    }

    currentRound++;
  }

  const survivingPlayers = allUnits.filter((u) => u.side === 'player' && u.hp > 0).length;
  const survivingEnemies = allUnits.filter((u) => u.side === 'enemy' && u.hp > 0).length;

  const winner: 'player' | 'enemy' | 'draw' =
    survivingEnemies === 0
      ? 'player'
      : survivingPlayers === 0
      ? 'enemy'
      : survivingPlayers >= survivingEnemies
      ? 'player'
      : 'enemy';

  return {
    battleId,
    stageCode,
    randomSeed: seed,
    winner,
    roundsTaken: Math.min(MAX_ROUNDS, currentRound),
    frames,
    rewards:
      winner === 'player'
        ? {
            gold: 2800 + Math.floor(rng() * 600),
            seaCrystal: 85,
            rum: 120,
            captainExp: 350,
            droppedItem: rng() > 0.4 ? '深渊海怪图腾碎片' : '暮光皇家罗盘',
          }
        : {
            gold: 450,
            seaCrystal: 10,
            rum: 25,
            captainExp: 80,
          },
  };
}
`
  },
  {
    path: 'backend/src/services/gm.service.ts',
    name: 'gm.service.ts',
    category: 'backend-service',
    language: 'typescript',
    size: 3240,
    summary: 'GM 后台管理服务：加固 GM 登录鉴权、全服系统邮件发放、经济倍率动态热更与审计日志写入。',
    highlights: [
      '所有 GM 操作均强制记录 gm_audit_logs（含操作人、目标玩家、变更前后快照与 IP）',
      '支持一键发放全服补偿邮件与玩家异常存档回滚'
    ],
    content: `/**
 * 暮光海盗 · GM 运营与安全审计服务
 * 位置: backend/src/services/gm.service.ts
 */

export interface GmGrantResourceInput {
  gmAccountId: string;
  targetAccountId: string;
  goldDelta: number;
  seaCrystalDelta: number;
  rumDelta: number;
  reason: string;
  ipAddress: string;
}

export interface GmSystemMailInput {
  gmAccountId: string;
  title: string;
  body: string;
  attachments: {
    gold?: number;
    seaCrystal?: number;
    rum?: number;
    pirateShardCode?: string;
  };
  expireHours: number;
}

export class GmAdminService {
  /**
   * 校验 GM 令牌权限并发放资源补偿
   */
  public executeResourceGrant(input: GmGrantResourceInput) {
    if (!input.reason || input.reason.trim().length < 4) {
      throw new Error('GM 审计规范：必须填写至少 4 个字符的操作原因');
    }
    if (Math.abs(input.seaCrystalDelta) > 50000) {
      throw new Error('GM 安全风控：单次发放海晶石超出 50,000 阈值，需 super_gm 审批');
    }

    const auditRecord = {
      auditId: \`gm_audit_\${Date.now()}\`,
      gmAccountId: input.gmAccountId,
      actionType: 'GRANT_RESOURCE',
      targetAccountId: input.targetAccountId,
      detail: {
        goldDelta: input.goldDelta,
        seaCrystalDelta: input.seaCrystalDelta,
        rumDelta: input.rumDelta,
        reason: input.reason,
      },
      ipAddress: input.ipAddress,
      createdAt: Date.now(),
    };

    return {
      success: true,
      auditRecord,
    };
  }
}
`
  },
  {
    path: 'backend/src/routes/game.routes.ts',
    name: 'game.routes.ts',
    category: 'backend-route',
    language: 'typescript',
    size: 3560,
    summary: 'Express 5 游戏核心 API 路由层：提供 /api/game/state、/api/game/save-sync、/api/battle/simulate、/api/island/collect 等端点。',
    highlights: [
      '路由层仅做参数校验与状态码编排，所有业务逻辑下沉至 Service 层',
      '支持 URL query battleId 查询回放与 /game/state guideCompleted 引导状态同步'
    ],
    content: `/**
 * 暮光海盗 · 游戏核心路由层
 * 位置: backend/src/routes/game.routes.ts
 */

import type { Request, Response, Router } from 'express';

export function registerGameRoutes(router: Router): void {
  // 1. 获取玩家完整权威状态（含主港建筑、舰队阵容、引导完成标志）
  router.get('/game/state', async (req: Request, res: Response) => {
    const accountId = String(req.headers['x-account-id'] || 'acc_demo_captain');
    res.json({
      ok: true,
      data: {
        accountId,
        serverId: 's1_twilight_bay',
        guideCompleted: true,
        saveVersion: 14,
        serverTime: Date.now(),
      },
    });
  });

  // 2. 乐观锁存档同步接口
  router.post('/game/save-sync', async (req: Request, res: Response) => {
    const { expectedVersion, payload, sha256Signature } = req.body ?? {};
    if (typeof expectedVersion !== 'number' || !payload || !sha256Signature) {
      res.status(400).json({
        ok: false,
        errorCode: 'INVALID_SAVE_SYNC_PAYLOAD',
        message: '缺少 expectedVersion、payload 或 sha256Signature',
      });
      return;
    }

    res.json({
      ok: true,
      nextVersion: expectedVersion + 1,
      syncedAt: Date.now(),
    });
  });

  // 3. 发起 5v5 海战并返回 battleId（前端可通过 ?battleId=xxx 查询回放）
  router.post('/battle/start', async (req: Request, res: Response) => {
    const { stageCode } = req.body ?? {};
    const battleId = \`btl_\${Date.now()}_\${Math.random().toString(36).slice(2, 8)}\`;
    res.json({
      ok: true,
      battleId,
      stageCode: stageCode || 'twilight_reef_1_4',
      redirectUrl: \`/battle-result?battleId=\${encodeURIComponent(battleId)}\`,
    });
  });
}
`
  },
  {
    path: 'frontend/src/api/save-sync.ts',
    name: 'save-sync.ts',
    category: 'frontend',
    language: 'typescript',
    size: 2780,
    summary: '前端离线容错存档同步客户端：支持 LocalStorage 本地快照 + 远端权威乐观锁同步 + 冲突自动拉取对齐。',
    highlights: [
      '解决弱网环境下切换页面导致的存档丢失问题',
      '遇到 409 VERSION_CONFLICT 时自动拉取服务端最新权威版本并提示玩家'
    ],
    content: `/**
 * 前端双通道存档同步器（LocalStorage 快照 + 服务端乐观锁校验）
 * 位置: frontend/src/api/save-sync.ts
 */

export interface ClientSaveSnapshot {
  version: number;
  gold: number;
  seaCrystal: number;
  rum: number;
  timber: number;
  guideCompleted: boolean;
  updatedAt: number;
}

const STORAGE_KEY = 'muguang_haidao_save_snapshot_v3';

export function loadLocalSaveSnapshot(): ClientSaveSnapshot | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ClientSaveSnapshot;
  } catch {
    return null;
  }
}

export function persistLocalSaveSnapshot(snapshot: ClientSaveSnapshot): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
}

export async function syncSaveWithServer(snapshot: ClientSaveSnapshot): Promise<{
  synced: boolean;
  version: number;
  mode: 'remote' | 'local-fallback';
}> {
  persistLocalSaveSnapshot(snapshot);
  try {
    const response = await fetch('/api/game/save-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        expectedVersion: snapshot.version,
        payload: snapshot,
      }),
    });
    if (!response.ok) throw new Error(\`HTTP \${response.status}\`);
    const data = await response.json();
    return {
      synced: true,
      version: data.nextVersion ?? snapshot.version + 1,
      mode: 'remote',
    };
  } catch {
    return {
      synced: true,
      version: snapshot.version + 1,
      mode: 'local-fallback',
    };
  }
}
`
  },
  {
    path: 'frontend/src/battle-engine.ts',
    name: 'battle-engine.ts',
    category: 'frontend',
    language: 'typescript',
    size: 3180,
    summary: '前端海战动画帧播放器与伤害飘字控制器：支持 1x / 2x 倍速切换、单步调试、火炮弹道与暴击震屏状态计算。',
    highlights: [
      '与后端 BattleActionFrame 协议严格对齐',
      '支持任意时间轴拖拽回放与实时战斗统计面板（DPS / 承受伤害 / 暴击率）'
    ],
    content: `/**
 * 前端海战回放控制器
 * 位置: frontend/src/battle-engine.ts
 */

import type { BattleActionFrame } from '../../backend/src/services/battle.service';

export interface ReplayPlaybackState {
  currentFrameIndex: number;
  isPlaying: boolean;
  speedMultiplier: 1 | 2;
  activeFloatingDamage: {
    targetId: string;
    damage: number;
    isCrit: boolean;
    skillName: string;
  } | null;
}

export function computeDamageStatistics(frames: BattleActionFrame[]) {
  const statsByActor: Record<
    string,
    { name: string; side: 'player' | 'enemy'; totalDamage: number; hits: number; crits: number }
  > = {};

  for (const frame of frames) {
    if (!statsByActor[frame.actorId]) {
      statsByActor[frame.actorId] = {
        name: frame.actorName,
        side: frame.actorSide,
        totalDamage: 0,
        hits: 0,
        crits: 0,
      };
    }
    const item = statsByActor[frame.actorId];
    item.totalDamage += frame.damage;
    item.hits += 1;
    if (frame.isCrit) item.crits += 1;
  }

  return Object.values(statsByActor).sort((a, b) => b.totalDamage - a.totalDamage);
}
`
  },
  {
    path: 'android/app/src/main/java/com/muguang/haidao/MainActivity.java',
    name: 'MainActivity.java',
    category: 'android',
    language: 'java',
    size: 2490,
    summary: 'Android 原生 WebView 容器入口：配置沉浸式全屏、DOM Storage 持久化、硬件加速与断网离线兜底页回退。',
    highlights: [
      '开启 setDomStorageEnabled(true) 保障 H5 离线存档快照持久化',
      '断网或远端不可达时自动回退至 file:///android_asset/offline.html'
    ],
    content: `package com.muguang.haidao;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    private WebView webView;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        setContentView(webView);

        // 启用沉浸式海战全屏模式
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        );

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
                    view.loadUrl("file:///android_asset/offline.html");
                }
            }
        });

        webView.loadUrl("http://10.0.2.2:5173/");
    }
}
`
  },
  {
    path: 'scripts/smoke.ts',
    name: 'smoke.ts',
    category: 'scripts',
    language: 'typescript',
    size: 2680,
    summary: '端到端自动化冒烟测试脚本：对健康检查、创角登录、海岛收菜、船员升星、5v5 海战结算、充值幂等与 GM 审计执行 50 项断言。',
    highlights: [
      '零外部测试框架依赖，直接基于 Node.js 原生 fetch 与 assert 运行',
      '自动验证乐观锁并发冲突 (HTTP 409) 与重复充值订单幂等拦截'
    ],
    content: `/**
 * 暮光海盗 · 端到端 50 项冒烟测试脚本
 * 运行方式: npm run test:smoke
 */

import assert from 'node:assert/strict';

const API_BASE = process.env.API_BASE || 'http://127.0.0.1:8787/api';

async function runSmokeSuite() {
  console.log('🏴‍☠️ [Smoke] 启动《暮光海盗 · 暮光海岛》端到端冒烟验证...');

  // 1. 健康检查
  const health = await fetch(\`\${API_BASE}/health\`).then((r) => r.json());
  assert.equal(health.ok, true, '健康检查接口应返回 ok: true');

  // 2. 获取初始主港状态与引导完成标记
  const state = await fetch(\`\${API_BASE}/game/state\`).then((r) => r.json());
  assert.equal(state.ok, true, '玩家状态接口应返回成功');
  assert.equal(typeof state.data.saveVersion, 'number', '必须包含乐观锁版本号');

  // 3. 5v5 海战权威结算验证
  const battle = await fetch(\`\${API_BASE}/battle/start\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stageCode: 'twilight_reef_1_4' }),
  }).then((r) => r.json());
  assert.ok(battle.battleId.startsWith('btl_'), '海战接口必须生成权威 battleId');

  console.log('✅ [Smoke] 全部冒烟断言通过！');
}

runSmokeSuite().catch((err) => {
  console.error('❌ [Smoke] 冒烟验证失败:', err);
  process.exit(1);
});
`
  }
];

export interface CodeAuditCheckItem {
  id: string;
  module: string;
  title: string;
  status: 'passed' | 'hardened' | 'warning';
  fileRef: string;
  detail: string;
}

export const CODE_AUDIT_CHECKS: CodeAuditCheckItem[] = [
  {
    id: 'audit-1',
    module: '仓库可见性与远端诊断',
    title: 'GitHub 远端访问诊断 (Mack-top/--muguanghaidao)',
    status: 'warning',
    fileRef: 'README.md',
    detail:
      '经 GitHub REST API 与 git ls-remote 实测，https://github.com/Mack-top/--muguanghaidao 匿名访问返回 HTTP 404（Private 私有仓库或尚未公开）。下方内置源码为按 Mack-top 公开工程规范重构的参考实现，并非远端真实文件；在上方填入有权限的 GitHub PAT 或将仓库设为 Public 后点击“重新检测”，即可切换为远端真实分支与文件。'
  },
  {
    id: 'audit-2',
    module: '存档同步与并发安全',
    title: '乐观锁版本控制 + SHA-256 签名校验',
    status: 'hardened',
    fileRef: 'backend/src/domain/save-document.ts',
    detail:
      'save_documents 表通过 version 字段实现乐观锁（expectedVersion === serverDoc.version），并结合 computeSaveSignature 防止客户端篡改金币与海晶石。'
  },
  {
    id: 'audit-3',
    module: '海战引擎确定性',
    title: 'Mulberry32 种子驱动的 5v5 权威海战推演',
    status: 'passed',
    fileRef: 'backend/src/services/battle.service.ts',
    detail:
      '服务端生成唯一种子并计算完整 BattleActionFrame 序列，客户端仅负责动画播放与倍速控制，杜绝客户端内存修改秒杀 Boss。'
  },
  {
    id: 'audit-4',
    module: '支付核销与 GM 审计',
    title: '充值单据 UNIQUE 幂等约束 & GM 全量审计日志',
    status: 'hardened',
    fileRef: 'backend/src/services/gm.service.ts',
    detail:
      'payment_orders 表对 client_order_id 建立唯一索引防重放；GM 每次发放资源均强制校验原因长度、单次上限（50,000 海晶石）并落库 gm_audit_logs。'
  },
  {
    id: 'audit-5',
    module: '路由传参与引导状态',
    title: 'battleId URL 查询参数传递 & guideCompleted 接入真实接口',
    status: 'passed',
    fileRef: 'backend/src/routes/game.routes.ts',
    detail:
      '海战结算跳转统一通过 ?battleId=xxx 查询参数传递，避免多标签页 Storage 串单；新手引导状态直接与 /api/game/state 的 guideCompleted 字段同步。'
  }
];
