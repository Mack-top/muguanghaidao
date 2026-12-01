/**
 * 参考片段（未在本工具中运行）：服务端存档同步校验示意
 *
 * 设计要点：
 * - 乐观锁：客户端提交 expectedVersion，必须等于服务端当前 version，否则返回 409 与服务端最新存档
 * - 签名由服务端用密钥计算并存储，客户端不持有密钥、也不上传签名
 *   （客户端自己算的签名无法证明数据未被篡改，没有意义）
 * - 服务端只接受自己能复算的增量，例如离线产出按 lastCollectedAt 重新计算并限制上限
 */
import crypto from 'node:crypto';

export const MAX_OFFLINE_HOURS = 12;

export interface SavePayload {
  resources: { gold: number; crystal: number; rum: number; timber: number };
  buildings: Record<string, number>;
  lastCollectedAt: number;
  deployedCodes: string[];
}

export interface StoredSave {
  accountId: string;
  version: number;
  payload: SavePayload;
  signature: string;
}

export type SyncResult =
  | { ok: true; next: StoredSave }
  | { ok: false; status: 409 | 422; reason: string; server: StoredSave };

export function computeSignature(accountId: string, version: number, payload: SavePayload, secret: string): string {
  const canonical = JSON.stringify({ accountId, version, payload });
  return crypto.createHmac('sha256', secret).update(canonical).digest('hex');
}

const RATE_PER_HOUR: Record<string, number> = { dock: 600, lighthouse: 25, tavern: 90, sawmill: 300 };
const RESOURCE_OF: Record<string, keyof SavePayload['resources']> = {
  dock: 'gold',
  lighthouse: 'crystal',
  tavern: 'rum',
  sawmill: 'timber',
};

/** 服务端复算离线产出，超过上限的时间不计入 */
export function offlineProduction(payload: SavePayload, now: number): SavePayload['resources'] {
  const hours = Math.min(MAX_OFFLINE_HOURS, Math.max(0, (now - payload.lastCollectedAt) / 3_600_000));
  const out = { gold: 0, crystal: 0, rum: 0, timber: 0 };
  for (const [code, rate] of Object.entries(RATE_PER_HOUR)) {
    const level = payload.buildings[code] ?? 1;
    out[RESOURCE_OF[code]] += Math.floor(rate * level * hours);
  }
  return out;
}

export function validateSync(server: StoredSave, expectedVersion: number, incoming: SavePayload, now: number, secret: string): SyncResult {
  if (expectedVersion !== server.version) {
    return { ok: false, status: 409, reason: `版本冲突：客户端 v${expectedVersion}，服务端 v${server.version}`, server };
  }
  const res = incoming.resources;
  if (![res.gold, res.crystal, res.rum, res.timber].every((n) => Number.isInteger(n) && n >= 0)) {
    return { ok: false, status: 422, reason: '资源必须为非负整数', server };
  }
  const allowed = offlineProduction(server.payload, now);
  for (const key of Object.keys(allowed) as (keyof typeof allowed)[]) {
    const gain = res[key] - server.payload.resources[key];
    if (gain > allowed[key]) {
      return { ok: false, status: 422, reason: `${key} 增量 ${gain} 超过服务端复算上限 ${allowed[key]}`, server };
    }
  }
  const version = server.version + 1;
  const payload: SavePayload = { ...incoming, lastCollectedAt: Math.min(incoming.lastCollectedAt || now, now) };
  return { ok: true, next: { accountId: server.accountId, version, payload, signature: computeSignature(server.accountId, version, payload, secret) } };
}
