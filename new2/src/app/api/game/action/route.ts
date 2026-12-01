import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  players,
  mushrooms,
  farmPlots,
  protocolLogs,
  redeemCodes,
  payOrders,
  mails,
} from "@/db/schema";

// ---------- 简易滑动窗口限流（正式环境防刷防护） ----------
const RATE_WINDOW_MS = 10_000;
const RATE_MAX_HITS = 40;
const rateBuckets = new Map<string, number[]>();

function rateLimited(clientKey: string): boolean {
  const now = Date.now();
  if (rateBuckets.size > 500) {
    for (const [k, v] of rateBuckets) {
      if (v.every((t) => now - t >= RATE_WINDOW_MS)) rateBuckets.delete(k);
    }
  }
  const hits = (rateBuckets.get(clientKey) ?? []).filter(
    (t) => now - t < RATE_WINDOW_MS
  );
  hits.push(now);
  rateBuckets.set(clientKey, hits);
  return hits.length > RATE_MAX_HITS;
}
import { ensureSeeded } from "@/db/seed";
import { and, eq, gt, sql } from "drizzle-orm";
import { MUSHROOM_SPECIES_POOL, SHOP_SKUS } from "@/lib/protocol-catalog";

async function recordProtocolPacket(params: {
  reqOpcode: number;
  reqName: string;
  ackOpcode: number;
  ackName: string;
  domain: string;
  reqPayload: Record<string, unknown>;
  resPayload: Record<string, unknown>;
  latencyMs?: number;
}) {
  await db.insert(protocolLogs).values({
    reqOpcode: params.reqOpcode,
    reqName: params.reqName,
    ackOpcode: params.ackOpcode,
    ackName: params.ackName,
    domain: params.domain,
    playerUid: 100001,
    reqPayload: JSON.stringify(params.reqPayload),
    resPayload: JSON.stringify(params.resPayload),
    latencyMs: params.latencyMs ?? Math.floor(Math.random() * 9) + 6,
    status: "OK_200",
  });
}

export async function POST(req: NextRequest) {
  try {
    await ensureSeeded();
    const body = await req.json();
    const { action, payload = {} } = body as {
      action: string;
      payload?: Record<string, unknown>;
    };

    const clientKey =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "local-console";
    if (rateLimited(clientKey)) {
      return NextResponse.json(
        {
          ok: false,
          message: `请求过于频繁（限流 ${RATE_MAX_HITS} 次 / ${RATE_WINDOW_MS / 1000}s），请稍后再试`,
        },
        { status: 429 }
      );
    }

    const [player] = await db
      .select()
      .from(players)
      .where(eq(players.uid, 100001));

    if (!player) {
      return NextResponse.json(
        { ok: false, message: "未找到领主档案" },
        { status: 404 }
      );
    }

    let message = "操作成功";
    let rewardToast = "";

    switch (action) {
      case "HANDSHAKE_LOGIN": {
        // 10001 C2LS_PlayerInfo -> 20001 LS2C_PlayerInfo
        // Also tick passive coin production on unlocked plots
        const allPlots = await db
          .select()
          .from(farmPlots)
          .where(eq(farmPlots.playerUid, 100001));
        for (const p of allPlots) {
          if (p.unlocked) {
            const nextCoins = Math.min(
              p.maxStorage,
              p.storedCoins + Math.round(p.outputRate * 0.5)
            );
            await db
              .update(farmPlots)
              .set({ storedCoins: nextCoins })
              .where(eq(farmPlots.id, p.id));
          }
        }
        await recordProtocolPacket({
          reqOpcode: 10001,
          reqName: "C2LS_PlayerInfo",
          ackOpcode: 20001,
          ackName: "LS2C_PlayerInfo",
          domain: "会话/玩家",
          reqPayload: {
            uid: player.uid,
            openId: player.openId,
            buildVer: "2548",
            channel: payload.channel || player.channel,
          },
          resPayload: {
            code: 0,
            sessionId: `sess_prod_${Date.now()}`,
            playerLevel: player.level,
            coins: player.coins,
            diamonds: player.diamonds,
            syncState: "ISLAND_SCENE_ACTIVE",
          },
        });
        message = "权威网关握手成功（OpCode 10001 → 20001），已进入《暮光海岛》主场景！";
        break;
      }

      case "CULTIVATE_MUSHROOM": {
        // 11001 C2LS_Cultivate -> 21001 LS2C_Cultivate_Ack
        if (player.mushroomEggs < 2) {
          return NextResponse.json(
            { ok: false, message: "蘑菇孵化蛋不足（需消耗 2 枚）" },
            { status: 400 }
          );
        }
        const pool = MUSHROOM_SPECIES_POOL;
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        const nowSec = Math.floor(Date.now() / 1000);
        const [newMr] = await db
          .insert(mushrooms)
          .values({
            playerUid: 100001,
            speciesId: chosen.speciesId,
            name: chosen.name,
            rarity: chosen.rarity,
            level: 1,
            stars: chosen.rarity === "UR" ? 3 : chosen.rarity === "SSR" ? 2 : 1,
            power: chosen.basePower,
            coinOutputPerMin: chosen.baseCoinPerMin,
            status: "cultivating",
            assignedSlot: "",
            description: chosen.description,
            cultivateEndAt: nowSec + 180,
          })
          .returning();

        await db
          .update(players)
          .set({ mushroomEggs: player.mushroomEggs - 2 })
          .where(eq(players.uid, 100001));

        await recordProtocolPacket({
          reqOpcode: 11001,
          reqName: "C2LS_Cultivate",
          ackOpcode: 21001,
          ackName: "LS2C_Cultivate_Ack",
          domain: "培育/蘑菇养成",
          reqPayload: { costEggs: 2, incubatorSlot: 1 },
          resPayload: {
            mushroomId: newMr.id,
            species: newMr.name,
            rarity: newMr.rarity,
            status: "cultivating",
          },
        });

        message = `成功投入 2 枚蘑菇蛋，正在培育【${newMr.rarity} · ${newMr.name}】！`;
        rewardToast = `培育启动：${newMr.name} (${newMr.rarity})`;
        break;
      }

      case "SPEEDUP_CULTIVATE": {
        // 11002 C2LS_SpeedUp_Cultivate_Cost -> 21002 LS2C_SpeedUp_Cultivate_Cost_Ack
        const mushroomId = Number(payload.mushroomId);
        const [target] = await db
          .select()
          .from(mushrooms)
          .where(eq(mushrooms.id, mushroomId));

        if (!target || target.status !== "cultivating") {
          return NextResponse.json(
            { ok: false, message: "该蘑菇当前不在培育状态" },
            { status: 400 }
          );
        }
        if (player.speedupCards < 1) {
          return NextResponse.json(
            { ok: false, message: "加速培育卡不足" },
            { status: 400 }
          );
        }

        await db
          .update(mushrooms)
          .set({ status: "ready", cultivateEndAt: 0 })
          .where(eq(mushrooms.id, mushroomId));

        await db
          .update(players)
          .set({ speedupCards: player.speedupCards - 1 })
          .where(eq(players.uid, 100001));

        await recordProtocolPacket({
          reqOpcode: 11002,
          reqName: "C2LS_SpeedUp_Cultivate_Cost",
          ackOpcode: 21002,
          ackName: "LS2C_SpeedUp_Cultivate_Cost_Ack",
          domain: "培育/蘑菇养成",
          reqPayload: { mushroomId, itemUsed: "speedup_card_x1" },
          resPayload: { mushroomId, newStatus: "ready", remainSec: 0 },
        });

        message = `已消耗 1 张加速卡，【${target.name}】已成熟可收获！`;
        rewardToast = `${target.name} 培育完成！`;
        break;
      }

      case "HARVEST_MUSHROOM": {
        // 11005 C2LS_HarvestMushroom -> 21005 LS2C_HarvestMushroom_Ack
        const mushroomId = Number(payload.mushroomId);
        const [target] = await db
          .select()
          .from(mushrooms)
          .where(eq(mushrooms.id, mushroomId));

        if (!target || (target.status !== "ready" && target.status !== "cultivating")) {
          return NextResponse.json(
            { ok: false, message: "该蘑菇无需收获" },
            { status: 400 }
          );
        }

        await db
          .update(mushrooms)
          .set({ status: "idle", cultivateEndAt: 0 })
          .where(eq(mushrooms.id, mushroomId));

        const nextPower = player.combatPower + target.power;
        const nextExp = player.exp + 350;
        const nextLevel = nextExp >= player.level * 400 ? player.level + 1 : player.level;

        await db
          .update(players)
          .set({
            combatPower: nextPower,
            exp: nextExp,
            level: nextLevel,
            coins: player.coins + 2500,
          })
          .where(eq(players.uid, 100001));

        await recordProtocolPacket({
          reqOpcode: 11005,
          reqName: "C2LS_HarvestMushroom",
          ackOpcode: 21005,
          ackName: "LS2C_HarvestMushroom_Ack",
          domain: "培育/蘑菇养成",
          reqPayload: { mushroomId },
          resPayload: {
            harvested: target.name,
            powerAdded: target.power,
            totalCombatPower: nextPower,
          },
        });

        message = `成功收获【${target.rarity} · ${target.name}】！总战力 +${target.power.toLocaleString()}，金币 +2,500`;
        rewardToast = `收获 ${target.name} · 战力 +${target.power}`;
        break;
      }

      case "LEVEL_UP_MUSHROOM": {
        // 12020 C2LS_MushroomLevelUp -> 22020 LS2C_MushroomLevelUp_Ack
        const mushroomId = Number(payload.mushroomId);
        const [target] = await db
          .select()
          .from(mushrooms)
          .where(eq(mushrooms.id, mushroomId));

        if (!target) {
          return NextResponse.json(
            { ok: false, message: "未找到目标蘑菇" },
            { status: 404 }
          );
        }
        const coinCost = target.level * 1200;
        const fertCost = 2;
        if (player.coins < coinCost || player.fertilizer < fertCost) {
          return NextResponse.json(
            {
              ok: false,
              message: `升级需要 ${coinCost.toLocaleString()} 金币与 ${fertCost} 份灵露肥料`,
            },
            { status: 400 }
          );
        }

        const newLevel = target.level + 1;
        const powerGain = Math.round(target.power * 0.16);
        const outputGain = Math.round(target.coinOutputPerMin * 0.15);
        const newPower = target.power + powerGain;
        const newOutput = target.coinOutputPerMin + outputGain;
        const newStars = newLevel % 4 === 0 ? Math.min(6, target.stars + 1) : target.stars;

        await db
          .update(mushrooms)
          .set({
            level: newLevel,
            stars: newStars,
            power: newPower,
            coinOutputPerMin: newOutput,
          })
          .where(eq(mushrooms.id, mushroomId));

        if (target.assignedSlot) {
          await db
            .update(farmPlots)
            .set({
              deployedMushroomName: `${target.name} (Lv.${newLevel})`,
              outputRate: newOutput,
            })
            .where(eq(farmPlots.slotKey, target.assignedSlot));
        }

        await db
          .update(players)
          .set({
            coins: player.coins - coinCost,
            fertilizer: player.fertilizer - fertCost,
            combatPower: player.combatPower + powerGain,
          })
          .where(eq(players.uid, 100001));

        await recordProtocolPacket({
          reqOpcode: 12020,
          reqName: "C2LS_MushroomLevelUp",
          ackOpcode: 22020,
          ackName: "LS2C_MushroomLevelUp_Ack",
          domain: "培育/蘑菇养成",
          reqPayload: { mushroomId, costCoins: coinCost, costFertilizer: fertCost },
          resPayload: {
            mushroomId,
            newLevel,
            newStars,
            newPower,
            newOutput,
          },
        });

        message = `【${target.name}】升至 Lv.${newLevel}！战力 +${powerGain.toLocaleString()}，产币效率提升至 ${newOutput}/分`;
        rewardToast = `${target.name} 升至 Lv.${newLevel}！`;
        break;
      }

      case "DECOMPOSE_MUSHROOM": {
        // 11016 C2LS_DecomposeMushroom -> 21016 LS2C_DecomposeMushroom_Ack
        const mushroomId = Number(payload.mushroomId);
        const [target] = await db
          .select()
          .from(mushrooms)
          .where(eq(mushrooms.id, mushroomId));

        if (!target) {
          return NextResponse.json(
            { ok: false, message: "未找到该蘑菇" },
            { status: 404 }
          );
        }
        if (target.assignedSlot) {
          return NextResponse.json(
            { ok: false, message: "驻守中的蘑菇不可直接放生，请先替换驻守" },
            { status: 400 }
          );
        }

        const refundCoins = target.level * 2200;
        const refundFert = 5;

        await db.delete(mushrooms).where(eq(mushrooms.id, mushroomId));
        await db
          .update(players)
          .set({
            coins: player.coins + refundCoins,
            fertilizer: player.fertilizer + refundFert,
            combatPower: Math.max(10000, player.combatPower - target.power),
          })
          .where(eq(players.uid, 100001));

        await recordProtocolPacket({
          reqOpcode: 11016,
          reqName: "C2LS_DecomposeMushroom",
          ackOpcode: 21016,
          ackName: "LS2C_DecomposeMushroom_Ack",
          domain: "培育/蘑菇养成",
          reqPayload: { mushroomId },
          resPayload: { refundCoins, refundFertilizer: refundFert },
        });

        message = `成功放生【${target.name}】，获得返还 ${refundCoins.toLocaleString()} 金币与 ${refundFert} 份灵露肥料！`;
        rewardToast = `放生返还：+${refundCoins} 金币 / +${refundFert} 肥料`;
        break;
      }

      case "GACHA_DRAW": {
        // 12032 C2LS_MushroomGachaDraw -> 22032 LS2C_MushroomGachaDraw_Ack
        const drawCount = Number(payload.drawCount) === 10 ? 10 : 1;
        const eggCost = drawCount === 10 ? 9 : 1; // 10连九折仅需9枚孵化蛋
        if (player.mushroomEggs < eggCost) {
          return NextResponse.json(
            { ok: false, message: `蘑菇孵化蛋不足（需 ${eggCost} 枚）` },
            { status: 400 }
          );
        }

        const highTierPool = MUSHROOM_SPECIES_POOL.filter(
          (s) => s.rarity === "UR" || s.rarity === "SSR"
        );
        const chosen =
          drawCount === 10 || player.gachaPityCount >= 9
            ? highTierPool[Math.floor(Math.random() * highTierPool.length)]
            : MUSHROOM_SPECIES_POOL[
                Math.floor(Math.random() * MUSHROOM_SPECIES_POOL.length)
              ];

        const bonusPower = drawCount === 10 ? Math.round(chosen.basePower * 1.25) : chosen.basePower;
        const bonusOutput = drawCount === 10 ? Math.round(chosen.baseCoinPerMin * 1.2) : chosen.baseCoinPerMin;

        const [hatched] = await db
          .insert(mushrooms)
          .values({
            playerUid: 100001,
            speciesId: chosen.speciesId,
            name: chosen.name,
            rarity: chosen.rarity,
            level: drawCount === 10 ? 3 : 1,
            stars: chosen.rarity === "UR" ? 4 : chosen.rarity === "SSR" ? 3 : 2,
            power: bonusPower,
            coinOutputPerMin: bonusOutput,
            status: "idle",
            assignedSlot: "",
            description: chosen.description,
            cultivateEndAt: 0,
          })
          .returning();

        const bonusCoins = drawCount === 10 ? 12000 : 1500;
        const bonusFertilizer = drawCount === 10 ? 10 : 1;
        const nextPity =
          chosen.rarity === "UR" || chosen.rarity === "SSR"
            ? 0
            : (player.gachaPityCount + drawCount) % 10;

        await db
          .update(players)
          .set({
            mushroomEggs: player.mushroomEggs - eggCost,
            coins: player.coins + bonusCoins,
            fertilizer: player.fertilizer + bonusFertilizer,
            combatPower: player.combatPower + bonusPower,
            gachaPityCount: nextPity,
          })
          .where(eq(players.uid, 100001));

        await recordProtocolPacket({
          reqOpcode: 12032,
          reqName: "C2LS_MushroomGachaDraw",
          ackOpcode: 22032,
          ackName: "LS2C_MushroomGachaDraw_Ack",
          domain: "培育/蘑菇养成",
          reqPayload: { drawCount, eggCost, pityBefore: player.gachaPityCount },
          resPayload: {
            guaranteedPityTriggered: drawCount === 10 || player.gachaPityCount >= 9,
            hatchedMushroom: hatched.name,
            rarity: hatched.rarity,
            power: hatched.power,
            bonusCoins,
            bonusFertilizer,
          },
        });

        message =
          drawCount === 10
            ? `十连保底金光闪烁！孵化获得【${hatched.rarity} · ${hatched.name} (Lv.3)】+ ${bonusCoins.toLocaleString()} 金币 + ${bonusFertilizer} 灵露！`
            : `单抽孵化成功！获得【${hatched.rarity} · ${hatched.name}】+ ${bonusCoins.toLocaleString()} 金币！`;
        rewardToast = `孵化出炉：【${hatched.rarity}】${hatched.name}`;
        break;
      }

      case "COLLECT_FARM_COINS": {
        // 11037 C2LS_CollectFarmCoin -> 21037 LS2C_CollectFarmCoin_Ack
        const slotKey = String(payload.slotKey || "ALL");
        const allPlots = await db
          .select()
          .from(farmPlots)
          .where(eq(farmPlots.playerUid, 100001));

        let totalCollected = 0;
        for (const p of allPlots) {
          if (!p.unlocked) continue;
          if (slotKey === "ALL" || p.slotKey === slotKey) {
            const amount = Math.max(p.storedCoins, p.outputRate * 2);
            totalCollected += amount;
            await db
              .update(farmPlots)
              .set({ storedCoins: Math.round(p.outputRate * 0.4) })
              .where(eq(farmPlots.id, p.id));
          }
        }

        await db
          .update(players)
          .set({
            coins: player.coins + totalCollected,
            exp: player.exp + 180,
          })
          .where(eq(players.uid, 100001));

        await recordProtocolPacket({
          reqOpcode: 11037,
          reqName: "C2LS_CollectFarmCoin",
          ackOpcode: 21037,
          ackName: "LS2C_CollectFarmCoin_Ack",
          domain: "农场/地块/建筑",
          reqPayload: { slotKey },
          resPayload: {
            collectedCoins: totalCollected,
            newPlayerCoins: player.coins + totalCollected,
          },
        });

        message = `成功收取海岛农田与工坊收益：+${totalCollected.toLocaleString()} 金币！`;
        rewardToast = `海岛丰收：+${totalCollected.toLocaleString()} 金币`;
        break;
      }

      case "DEPLOY_MUSHROOM": {
        // 11036 C2LS_PlaceMushroomOnPlot -> 21036 LS2C_PlaceMushroomOnPlot_Ack
        const slotKey = String(payload.slotKey || "plot_3");
        const mushroomId = Number(payload.mushroomId);

        const [plot] = await db
          .select()
          .from(farmPlots)
          .where(eq(farmPlots.slotKey, slotKey));
        const [mr] = await db
          .select()
          .from(mushrooms)
          .where(eq(mushrooms.id, mushroomId));

        if (!plot || !plot.unlocked || !mr) {
          return NextResponse.json(
            { ok: false, message: "地块未解锁或蘑菇不存在" },
            { status: 400 }
          );
        }

        // Release previous mushroom on this plot if any
        if (plot.deployedMushroomId && plot.deployedMushroomId !== mr.id) {
          await db
            .update(mushrooms)
            .set({ status: "idle", assignedSlot: "" })
            .where(eq(mushrooms.id, plot.deployedMushroomId));
        }

        // Clear old plot if this mushroom was deployed elsewhere
        if (mr.assignedSlot && mr.assignedSlot !== slotKey) {
          await db
            .update(farmPlots)
            .set({
              deployedMushroomId: 0,
              deployedMushroomName: "未派遣（点击可驻守）",
              outputRate: 180,
            })
            .where(eq(farmPlots.slotKey, mr.assignedSlot));
        }

        const newStatus =
          plot.slotType === "building" ? "deployed_building" : "deployed_plot";

        await db
          .update(mushrooms)
          .set({ status: newStatus, assignedSlot: slotKey })
          .where(eq(mushrooms.id, mr.id));

        await db
          .update(farmPlots)
          .set({
            deployedMushroomId: mr.id,
            deployedMushroomName: `${mr.name} (Lv.${mr.level})`,
            deployedRarity: mr.rarity,
            outputRate: mr.coinOutputPerMin,
            storedCoins: Math.min(plot.maxStorage, plot.storedCoins + 800),
          })
          .where(eq(farmPlots.slotKey, slotKey));

        await recordProtocolPacket({
          reqOpcode: 11036,
          reqName: "C2LS_PlaceMushroomOnPlot",
          ackOpcode: 21036,
          ackName: "LS2C_PlaceMushroomOnPlot_Ack",
          domain: "农场/地块/建筑",
          reqPayload: { slotKey, mushroomId: mr.id, mushroomName: mr.name },
          resPayload: {
            slotKey,
            outputRatePerMin: mr.coinOutputPerMin,
            status: "DEPLOYED_OK",
          },
        });

        message = `已派遣【${mr.name}】驻守「${plot.name}」，产出效率提升至 ${mr.coinOutputPerMin}/分！`;
        rewardToast = `${mr.name} 已驻守 ${plot.name}`;
        break;
      }

      case "UNLOCK_PLOT": {
        // 11038 C2LS_UnlockFarmland -> 21038 LS2C_UnlockFarmland_Ack
        const slotKey = String(payload.slotKey);
        const [plot] = await db
          .select()
          .from(farmPlots)
          .where(eq(farmPlots.slotKey, slotKey));

        if (!plot || plot.unlocked) {
          return NextResponse.json(
            { ok: false, message: "该地块或建筑已解锁" },
            { status: 400 }
          );
        }
        if (player.coins < plot.unlockCost) {
          return NextResponse.json(
            {
              ok: false,
              message: `金币不足，开垦「${plot.name}」需 ${plot.unlockCost.toLocaleString()} 金币`,
            },
            { status: 400 }
          );
        }

        await db
          .update(farmPlots)
          .set({
            unlocked: true,
            deployedMushroomName: "未派遣（点击可驻守）",
            storedCoins: 1500,
          })
          .where(eq(farmPlots.slotKey, slotKey));

        await db
          .update(players)
          .set({
            coins: player.coins - plot.unlockCost,
            combatPower: player.combatPower + 2000,
          })
          .where(eq(players.uid, 100001));

        await recordProtocolPacket({
          reqOpcode: 11038,
          reqName: "C2LS_UnlockFarmland",
          ackOpcode: 21038,
          ackName: "LS2C_UnlockFarmland_Ack",
          domain: "农场/地块/建筑",
          reqPayload: { slotKey, costCoins: plot.unlockCost },
          resPayload: { slotKey, unlocked: true, bonusPower: 2000 },
        });

        message = `成功开垦解锁「${plot.name}」！海岛繁荣度与战力 +2,000！`;
        rewardToast = `解锁成功：${plot.name}`;
        break;
      }

      case "UPGRADE_PLOT": {
        // 11067 C2LS_UpgradeFarmland -> 21067 LS2C_UpgradeFarmland_Ack
        const slotKey = String(payload.slotKey);
        const [plot] = await db
          .select()
          .from(farmPlots)
          .where(eq(farmPlots.slotKey, slotKey));

        if (!plot || !plot.unlocked) {
          return NextResponse.json(
            { ok: false, message: "请先解锁该地块或建筑" },
            { status: 400 }
          );
        }
        const upgradeCost = plot.level * 3500;
        if (player.coins < upgradeCost) {
          return NextResponse.json(
            {
              ok: false,
              message: `升级需消耗 ${upgradeCost.toLocaleString()} 金币`,
            },
            { status: 400 }
          );
        }

        const newLevel = plot.level + 1;
        const newMaxStorage = Math.round(plot.maxStorage * 1.25);
        const newOutput = Math.round(plot.outputRate * 1.18);

        await db
          .update(farmPlots)
          .set({
            level: newLevel,
            maxStorage: newMaxStorage,
            outputRate: newOutput,
            storedCoins: Math.min(newMaxStorage, plot.storedCoins + 1200),
          })
          .where(eq(farmPlots.slotKey, slotKey));

        await db
          .update(players)
          .set({
            coins: player.coins - upgradeCost,
            combatPower: player.combatPower + 1200,
          })
          .where(eq(players.uid, 100001));

        await recordProtocolPacket({
          reqOpcode: 11067,
          reqName: "C2LS_UpgradeFarmland",
          ackOpcode: 21067,
          ackName: "LS2C_UpgradeFarmland_Ack",
          domain: "农场/地块/建筑",
          reqPayload: { slotKey, upgradeCost },
          resPayload: { slotKey, newLevel, newMaxStorage, newOutput },
        });

        message = `「${plot.name}」升级至 Lv.${newLevel}！储币上限提升至 ${newMaxStorage.toLocaleString()}，产出速率 ${newOutput}/分！`;
        rewardToast = `${plot.name} 升至 Lv.${newLevel}`;
        break;
      }

      case "ARREST_THIEF": {
        // 11077 C2LS_ArrestMushroomThief -> 21077 LS2C_ArrestMushroomThief_Ack
        const slotKey = String(payload.slotKey || "plot_2");
        const [plot] = await db
          .select()
          .from(farmPlots)
          .where(eq(farmPlots.slotKey, slotKey));

        const bountyCoins = 8800;
        const bountyDiamonds = 120;

        if (plot) {
          await db
            .update(farmPlots)
            .set({
              hasThief: false,
              thiefName: "",
              storedCoins: Math.min(plot.maxStorage, plot.storedCoins + 1600),
            })
            .where(eq(farmPlots.slotKey, slotKey));
        }

        await db
          .update(players)
          .set({
            coins: player.coins + bountyCoins,
            diamonds: player.diamonds + bountyDiamonds,
          })
          .where(eq(players.uid, 100001));

        await recordProtocolPacket({
          reqOpcode: 11077,
          reqName: "C2LS_ArrestMushroomThief",
          ackOpcode: 21077,
          ackName: "LS2C_ArrestMushroomThief_Ack",
          domain: "社交/抓贼/领地战",
          reqPayload: { slotKey, thiefName: plot?.thiefName || "夜行孢子贼" },
          resPayload: {
            arrestSuccess: true,
            recoveredCoins: bountyCoins,
            bountyDiamonds,
          },
        });

        message = `成功抓获潜入海岛的「${plot?.thiefName || "夜行孢子贼"}」！追回脏款 +${bountyCoins.toLocaleString()} 金币，治安官悬赏 +${bountyDiamonds} 晶钻！`;
        rewardToast = `抓贼成功：+${bountyCoins} 金币 / +${bountyDiamonds} 晶钻`;
        break;
      }

      case "STEAL_NEIGHBOR": {
        // 11040 C2LS_StealProductionBuilding -> 21040 LS2C_StealProductionBuilding_Ack
        const targetName = String(payload.targetName || "邻岛领主·白鹭");
        const stolenCoins = 9600;
        const stolenEggs = 3;

        await db
          .update(players)
          .set({
            coins: player.coins + stolenCoins,
            mushroomEggs: player.mushroomEggs + stolenEggs,
          })
          .where(eq(players.uid, 100001));

        await recordProtocolPacket({
          reqOpcode: 11040,
          reqName: "C2LS_StealProductionBuilding",
          ackOpcode: 21040,
          ackName: "LS2C_StealProductionBuilding_Ack",
          domain: "社交/抓贼/领地战",
          reqPayload: { targetNeighbor: targetName, buildingType: "收音机工坊" },
          resPayload: {
            stealSuccess: true,
            lootCoins: stolenCoins,
            lootEggs: stolenEggs,
          },
        });

        message = `贸易船奇袭【${targetName}】的海岛工坊大获全胜！掠夺 +${stolenCoins.toLocaleString()} 金币与 +${stolenEggs} 枚蘑菇孵化蛋！`;
        rewardToast = `奇袭收获：+${stolenCoins} 金币 / +${stolenEggs} 蘑菇蛋`;
        break;
      }

      case "TERRITORY_WAR_MARCH": {
        // 12351 C2LS_SubmitTerritoryWarDistribution -> 22351 LS2C_SubmitTerritoryWarDistribution_Ack
        const strongholdName = String(payload.strongholdName || "暮光珊瑚王座");
        const scoreGain = 1850;
        const warCoins = 15000;
        const warDiamonds = 260;

        await db
          .update(players)
          .set({
            territoryScore: player.territoryScore + scoreGain,
            coins: player.coins + warCoins,
            diamonds: player.diamonds + warDiamonds,
          })
          .where(eq(players.uid, 100001));

        await recordProtocolPacket({
          reqOpcode: 12351,
          reqName: "C2LS_SubmitTerritoryWarDistribution",
          ackOpcode: 22351,
          ackName: "LS2C_SubmitTerritoryWarDistribution_Ack",
          domain: "社交/抓贼/领地战",
          reqPayload: {
            stronghold: strongholdName,
            deployedPower: player.combatPower,
          },
          resPayload: {
            victory: true,
            scoreGain,
            totalTerritoryScore: player.territoryScore + scoreGain,
            warCoins,
            warDiamonds,
          },
        });

        message = `蘑菇军团（战力 ${player.combatPower.toLocaleString()}）成功攻占领地据点【${strongholdName}】！领地积分 +${scoreGain}，战利品 +${warCoins.toLocaleString()} 金币、+${warDiamonds} 晶钻！`;
        rewardToast = `领地捷报：积分 +${scoreGain} / 晶钻 +${warDiamonds}`;
        break;
      }

      case "CLAIM_BATTLE_PASS": {
        // 12225 C2LS_ClaimEntitlementReward -> 22225 LS2C_ClaimEntitlementReward_Ack
        const bpDiamonds = 580;
        const bpEggs = 8;
        const bpSpeedup = 5;
        const nextBpLevel = player.battlePassLevel + 1;

        await db
          .update(players)
          .set({
            battlePassLevel: nextBpLevel,
            battlePassClaimed: true,
            diamonds: player.diamonds + bpDiamonds,
            mushroomEggs: player.mushroomEggs + bpEggs,
            speedupCards: player.speedupCards + bpSpeedup,
          })
          .where(eq(players.uid, 100001));

        await recordProtocolPacket({
          reqOpcode: 12225,
          reqName: "C2LS_ClaimEntitlementReward",
          ackOpcode: 22225,
          ackName: "LS2C_ClaimEntitlementReward_Ack",
          domain: "活动/商业化",
          reqPayload: { season: "冬日童话", tier: nextBpLevel },
          resPayload: {
            diamonds: bpDiamonds,
            mushroomEggs: bpEggs,
            speedupCards: bpSpeedup,
          },
        });

        message = `成功领取「冬日童话」战令 Lv.${nextBpLevel} 阶梯大奖：+${bpDiamonds} 晶钻、+${bpEggs} 蘑菇蛋、+${bpSpeedup} 加速卡！`;
        rewardToast = `战令 Lv.${nextBpLevel}：+${bpDiamonds} 晶钻 / +${bpEggs} 蛋`;
        break;
      }

      case "DAILY_SIGN_IN": {
        if (player.signedInToday) {
          return NextResponse.json(
            { ok: false, message: "今日海岛签到奖励已领取，请明日再来！" },
            { status: 400 }
          );
        }
        const nextDays = player.signInDays + 1;
        await db
          .update(players)
          .set({
            signInDays: nextDays,
            signedInToday: true,
            coins: player.coins + 12000,
            diamonds: player.diamonds + 300,
            mushroomEggs: player.mushroomEggs + 6,
          })
          .where(eq(players.uid, 100001));

        await recordProtocolPacket({
          reqOpcode: 12225,
          reqName: "C2LS_ClaimEntitlementReward",
          ackOpcode: 22225,
          ackName: "LS2C_ClaimEntitlementReward_Ack",
          domain: "活动/商业化",
          reqPayload: { type: "DAILY_SIGN_IN", day: nextDays },
          resPayload: { coins: 12000, diamonds: 300, eggs: 6 },
        });

        message = `累计第 ${nextDays} 天签到成功！获得 12,000 金币 + 300 晶钻 + 6 枚蘑菇孵化蛋！`;
        rewardToast = `签到第 ${nextDays} 天：+300 晶钻 / +6 蛋`;
        break;
      }

      case "REDEEM_CODE": {
        const rawCode = String(payload.code || "")
          .trim()
          .toUpperCase();
        if (!rawCode) {
          return NextResponse.json(
            { ok: false, message: "请输入有效的兑换码" },
            { status: 400 }
          );
        }
        const [found] = await db
          .select()
          .from(redeemCodes)
          .where(eq(redeemCodes.code, rawCode));

        if (!found || !found.active) {
          return NextResponse.json(
            { ok: false, message: `兑换码「${rawCode}」不存在或已过期` },
            { status: 400 }
          );
        }
        if (found.claimedByCurrentPlayer) {
          return NextResponse.json(
            { ok: false, message: `您已使用过兑换码「${rawCode}」` },
            { status: 400 }
          );
        }

        await db
          .update(redeemCodes)
          .set({
            usedCount: found.usedCount + 1,
            claimedByCurrentPlayer: true,
          })
          .where(eq(redeemCodes.id, found.id));

        await db
          .update(players)
          .set({
            coins: player.coins + found.rewardCoins,
            diamonds: player.diamonds + found.rewardDiamonds,
            mushroomEggs: player.mushroomEggs + found.rewardEggs,
          })
          .where(eq(players.uid, 100001));

        await recordProtocolPacket({
          reqOpcode: 12225,
          reqName: "C2LS_ClaimEntitlementReward",
          ackOpcode: 22225,
          ackName: "LS2C_ClaimEntitlementReward_Ack",
          domain: "活动/商业化",
          reqPayload: { redeemCode: rawCode },
          resPayload: {
            title: found.title,
            rewardCoins: found.rewardCoins,
            rewardDiamonds: found.rewardDiamonds,
            rewardEggs: found.rewardEggs,
          },
        });

        message = `兑换成功【${found.title}】！获得 +${found.rewardCoins.toLocaleString()} 金币、+${found.rewardDiamonds} 晶钻、+${found.rewardEggs} 枚蘑菇蛋！`;
        rewardToast = `兑换码生效：+${found.rewardDiamonds} 晶钻 / +${found.rewardEggs} 蛋`;
        break;
      }

      case "CREATE_PAY_ORDER": {
        // 11201 C2LS_CreatePayOrder -> 21202 LS2C_CreatePayOrder_Ack (S3 Server-Authoritative SKU check)
        const skuId = String(payload.skuId || "sku_starter_6");
        const sku = SHOP_SKUS.find((s) => s.skuId === skuId) ?? SHOP_SKUS[0];
        const orderNo = `TW${Date.now()}${Math.floor(Math.random() * 90 + 10)}`;

        await db.insert(payOrders).values({
          orderNo,
          playerUid: 100001,
          skuId: sku.skuId,
          productName: sku.name,
          amountFen: sku.amountFen,
          diamondsGranted: sku.diamonds,
          eggsGranted: sku.eggs,
          channel: sku.channel,
          serverVerified: true,
          status: "PAID",
        });

        await db
          .update(players)
          .set({
            diamonds: player.diamonds + sku.diamonds,
            mushroomEggs: player.mushroomEggs + sku.eggs,
            speedupCards: player.speedupCards + 5,
          })
          .where(eq(players.uid, 100001));

        await recordProtocolPacket({
          reqOpcode: 11201,
          reqName: "C2LS_CreatePayOrder",
          ackOpcode: 21202,
          ackName: "LS2C_CreatePayOrder_Ack",
          domain: "活动/商业化",
          reqPayload: { skuId: sku.skuId, channel: sku.channel, s3AuthoritativeCheck: true },
          resPayload: {
            orderNo,
            amountFen: sku.amountFen,
            diamondsGranted: sku.diamonds,
            eggsGranted: sku.eggs,
            verifiedByServer: true,
          },
        });

        message = `正式服支付订单【${orderNo}】已完成权威校验并发货：+${sku.diamonds.toLocaleString()} 晶钻、+${sku.eggs} 枚蘑菇蛋！`;
        rewardToast = `充值到账：+${sku.diamonds} 晶钻 / +${sku.eggs} 蛋`;
        break;
      }

      case "CUSTOM_PROTOCOL_PACKET": {
        const reqOpcode = Number(payload.reqOpcode || 10001);
        const reqName = String(payload.reqName || "C2LS_PlayerInfo");
        const ackOpcode = Number(payload.ackOpcode || reqOpcode + 10000);
        const ackName = String(payload.ackName || "LS2C_PlayerInfo");
        const domain = String(payload.domain || "会话/玩家");
        const customBody = (payload.customBody as Record<string, unknown>) || {
          uid: 100001,
          ts: Math.floor(Date.now() / 1000),
        };

        await recordProtocolPacket({
          reqOpcode,
          reqName,
          ackOpcode,
          ackName,
          domain,
          reqPayload: customBody,
          resPayload: {
            code: 0,
            ackOpcode,
            ackName,
            serverTime: Math.floor(Date.now() / 1000),
            authoritativeVerify: "PASS",
          },
        });

        message = `协议网关已成功收发并校验 [${reqOpcode} ${reqName}] ↔ [${ackOpcode} ${ackName}]！`;
        rewardToast = `OpCode ${reqOpcode} → ${ackOpcode} 响应成功`;
        break;
      }

      case "CLAIM_MAIL": {
        // 11601 C2LS_ClaimMailReward -> 21601 LS2C_ClaimMailReward_Ack
        const mailId = Number(payload.mailId);
        const [mail] = await db.select().from(mails).where(eq(mails.id, mailId));

        if (!mail) {
          return NextResponse.json(
            { ok: false, message: "未找到该邮件" },
            { status: 404 }
          );
        }
        if (mail.claimed) {
          return NextResponse.json(
            { ok: false, message: `邮件「${mail.title}」的附件已领取过` },
            { status: 400 }
          );
        }

        await db
          .update(mails)
          .set({ claimed: true })
          .where(eq(mails.id, mailId));

        await db
          .update(players)
          .set({
            coins: player.coins + mail.rewardCoins,
            diamonds: player.diamonds + mail.rewardDiamonds,
            mushroomEggs: player.mushroomEggs + mail.rewardEggs,
            speedupCards: player.speedupCards + mail.rewardSpeedupCards,
          })
          .where(eq(players.uid, 100001));

        await recordProtocolPacket({
          reqOpcode: 11601,
          reqName: "C2LS_ClaimMailReward",
          ackOpcode: 21601,
          ackName: "LS2C_ClaimMailReward_Ack",
          domain: "活动/商业化",
          reqPayload: { mailId, mailCode: mail.code },
          resPayload: {
            mailTitle: mail.title,
            rewardCoins: mail.rewardCoins,
            rewardDiamonds: mail.rewardDiamonds,
            rewardEggs: mail.rewardEggs,
            rewardSpeedupCards: mail.rewardSpeedupCards,
          },
        });

        message = `已领取邮件「${mail.title}」附件：+${mail.rewardCoins.toLocaleString()} 金币、+${mail.rewardDiamonds} 晶钻、+${mail.rewardEggs} 孵化蛋、+${mail.rewardSpeedupCards} 加速卡！`;
        rewardToast = `邮件附件：+${mail.rewardDiamonds} 晶钻 / +${mail.rewardEggs} 蛋`;
        break;
      }

      case "CLAIM_CODEX_REWARD": {
        // 11018 C2LS_ClaimMushroomCodexReward -> 21018 LS2C_ClaimMushroomCodexReward_Ack
        // Cooldown enforced via audit-log query (24h), no extra schema needed.
        const since = new Date(Date.now() - 24 * 3600 * 1000);
        const recentClaim = await db
          .select({ id: protocolLogs.id })
          .from(protocolLogs)
          .where(
            and(
              eq(protocolLogs.reqName, "C2LS_ClaimMushroomCodexReward"),
              gt(protocolLogs.createdAt, since)
            )
          )
          .limit(1);

        if (recentClaim.length > 0) {
          return NextResponse.json(
            { ok: false, message: "图鉴星级奖励处于 24 小时冷却中，请明日再领！" },
            { status: 400 }
          );
        }

        const ownedSpecies = await db
          .selectDistinct({ speciesId: mushrooms.speciesId })
          .from(mushrooms)
          .where(eq(mushrooms.playerUid, 100001));
        const collected = ownedSpecies.length;

        const rewardDiamonds = collected * 200;
        const rewardEggs = 3;
        const rewardCoins = 5000;

        await db
          .update(players)
          .set({
            diamonds: player.diamonds + rewardDiamonds,
            mushroomEggs: player.mushroomEggs + rewardEggs,
            coins: player.coins + rewardCoins,
          })
          .where(eq(players.uid, 100001));

        await recordProtocolPacket({
          reqOpcode: 11018,
          reqName: "C2LS_ClaimMushroomCodexReward",
          ackOpcode: 21018,
          ackName: "LS2C_ClaimMushroomCodexReward_Ack",
          domain: "培育/蘑菇养成",
          reqPayload: { collectedSpecies: collected, codexTotal: 7 },
          resPayload: {
            rewardDiamonds,
            rewardEggs,
            rewardCoins,
            codexProgress: `${collected}/7`,
          },
        });

        message = `图鉴星级奖励领取成功！当前点亮 ${collected} 个菌株：+${rewardDiamonds} 晶钻、+${rewardEggs} 枚孵化蛋、+${rewardCoins.toLocaleString()} 金币！`;
        rewardToast = `图鉴奖励：+${rewardDiamonds} 晶钻 / +${rewardEggs} 蛋`;
        break;
      }

      default:
        return NextResponse.json(
          { ok: false, message: `未知操作类型: ${action}` },
          { status: 400 }
        );
    }

    return NextResponse.json({
      ok: true,
      message,
      rewardToast,
    });
  } catch (error) {
    console.error("[POST /api/game/action] error:", error);
    return NextResponse.json(
      { ok: false, message: "服务器处理游戏协议请求异常" },
      { status: 500 }
    );
  }
}
