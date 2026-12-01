-- ============================================================================
-- 参考片段（未在本工具中运行）：服务端 SQLite 表结构示意
-- 驱动: Node.js 内置 node:sqlite
-- 注意：PRAGMA foreign_keys 是连接级设置，必须在每个连接建立时执行，
--      写在 schema 文件里只对执行本脚本的连接生效。
-- ============================================================================

PRAGMA journal_mode = WAL;

-- 1. 玩家账号
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'player' CHECK (role IN ('player', 'gm')),
  created_at INTEGER NOT NULL
);

-- 2. 玩家资源（服务端权威，CHECK 约束防止负数）
CREATE TABLE IF NOT EXISTS players (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  nickname TEXT NOT NULL,
  gold INTEGER NOT NULL CHECK (gold >= 0),
  crystal INTEGER NOT NULL CHECK (crystal >= 0),
  rum INTEGER NOT NULL CHECK (rum >= 0),
  timber INTEGER NOT NULL CHECK (timber >= 0),
  updated_at INTEGER NOT NULL
);

-- 3. 权威存档快照：version 为乐观锁，signature 由服务端密钥计算
CREATE TABLE IF NOT EXISTS save_documents (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1,
  payload_json TEXT NOT NULL,
  signature TEXT NOT NULL,
  device_id TEXT NOT NULL DEFAULT 'web',
  synced_at INTEGER NOT NULL
);

-- 4. 海战记录：保存 random_seed 与回放帧，便于复现与反作弊审计
CREATE TABLE IF NOT EXISTS naval_battle_logs (
  battle_id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  island_id TEXT NOT NULL,
  random_seed INTEGER NOT NULL,
  winner TEXT NOT NULL CHECK (winner IN ('player', 'enemy', 'draw')),
  rounds INTEGER NOT NULL,
  rewards_json TEXT NOT NULL,
  replay_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_battle_account_time ON naval_battle_logs(account_id, created_at DESC);

-- 5. 运营审计：所有 GM 操作落库
CREATE TABLE IF NOT EXISTS gm_audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gm_account_id TEXT NOT NULL REFERENCES accounts(id),
  action TEXT NOT NULL,
  target_account_id TEXT REFERENCES accounts(id),
  detail_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_time ON gm_audit_logs(created_at DESC);
