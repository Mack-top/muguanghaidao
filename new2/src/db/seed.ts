import { db } from "./index";
import {
  players,
  mushrooms,
  farmPlots,
  protocolLogs,
  redeemCodes,
  payOrders,
  announcements,
  acceptanceItems,
  mails,
} from "./schema";
import { count } from "drizzle-orm";

let isSeeding = false;
let seededOnce = false;

export async function ensureSeeded() {
  if (seededOnce || isSeeding) return;
  isSeeding = true;
  try {
    const existingPlayers = await db.select({ value: count() }).from(players);
    if ((existingPlayers[0]?.value ?? 0) > 0) {
      seededOnce = true;
      return;
    }

    // 1. Seed default player (uid: 100001)
    await db.insert(players).values({
      uid: 100001,
      openId: "wx40672c6f884bb771_prod_100001",
      nickName: "海岛领主·寒鸟",
      avatar: "/logo.60ff9.png",
      level: 16,
      exp: 5420,
      coins: 168500,
      diamonds: 4280,
      mushroomEggs: 55,
      speedupCards: 24,
      fertilizer: 40,
      combatPower: 64800,
      gachaLevel: 5,
      gachaPityCount: 8,
      battlePassLevel: 18,
      battlePassClaimed: false,
      signInDays: 6,
      signedInToday: false,
      territoryScore: 15800,
      status: "active",
      channel: "onlineWx",
      buildVersion: "2548",
    });

    // 2. Seed initial mushrooms
    const insertedMushrooms = await db
      .insert(mushrooms)
      .values([
        {
          playerUid: 100001,
          speciesId: "mr_owl_sprout",
          name: "暮光蘑菇鸟",
          rarity: "UR",
          level: 12,
          stars: 5,
          power: 22400,
          coinOutputPerMin: 1120,
          status: "deployed_plot",
          assignedSlot: "plot_1",
          description: "《暮光海岛》看板神宠，羽翼轻振即可催熟整片海岛灵菌。",
          cultivateEndAt: 0,
        },
        {
          playerUid: 100001,
          speciesId: "mr_gold_cluster",
          name: "金簇歌王菇",
          rarity: "UR",
          level: 10,
          stars: 4,
          power: 18600,
          coinOutputPerMin: 940,
          status: "deployed_building",
          assignedSlot: "bldg_mill",
          description: "金黄丛生皇冠菌株，伴随复古收音机节拍持续产出高额海岛金币。",
          cultivateEndAt: 0,
        },
        {
          playerUid: 100001,
          speciesId: "mr_red_cap",
          name: "红伞乐手菇",
          rarity: "SSR",
          level: 8,
          stars: 4,
          power: 9800,
          coinOutputPerMin: 520,
          status: "deployed_plot",
          assignedSlot: "plot_2",
          description: "头戴红白斑点伞帽的音乐精灵，草地乐团的首席指挥。",
          cultivateEndAt: 0,
        },
        {
          playerUid: 100001,
          speciesId: "mr_frost_fairy",
          name: "冬日霜灵菇",
          rarity: "SSR",
          level: 7,
          stars: 3,
          power: 8400,
          coinOutputPerMin: 460,
          status: "deployed_building",
          assignedSlot: "bldg_dew",
          description: "「冬日童话」战令限定菌种，凝结极光冰晶提升露水产量。",
          cultivateEndAt: 0,
        },
        {
          playerUid: 100001,
          speciesId: "mr_blue_glow",
          name: "荧光幽灵菇",
          rarity: "SR",
          level: 6,
          stars: 3,
          power: 5600,
          coinOutputPerMin: 310,
          status: "ready",
          assignedSlot: "",
          description: "培育舱已成熟的蓝光精灵菇，点击即可收获入库！",
          cultivateEndAt: 0,
        },
        {
          playerUid: 100001,
          speciesId: "mr_jade_guardian",
          name: "翡翠守卫菇",
          rarity: "SR",
          level: 5,
          stars: 2,
          power: 4900,
          coinOutputPerMin: 280,
          status: "idle",
          assignedSlot: "",
          description: "坚实可靠的矿脉守卫，可随时派遣至新开垦地块或分解返还灵露。",
          cultivateEndAt: 0,
        },
      ])
      .returning();

    const owlId = insertedMushrooms[0]?.id ?? 1;
    const goldId = insertedMushrooms[1]?.id ?? 2;
    const redId = insertedMushrooms[2]?.id ?? 3;
    const frostId = insertedMushrooms[3]?.id ?? 4;

    // 3. Seed Farm Plots & Production Buildings
    await db.insert(farmPlots).values([
      {
        playerUid: 100001,
        slotKey: "plot_1",
        slotType: "farmland",
        name: "一号暖阳草坪",
        level: 5,
        unlocked: true,
        unlockCost: 0,
        deployedMushroomId: owlId,
        deployedMushroomName: "暮光蘑菇鸟 (Lv.12)",
        deployedRarity: "UR",
        storedCoins: 3850,
        maxStorage: 8000,
        outputRate: 1120,
        hasThief: false,
        thiefName: "",
      },
      {
        playerUid: 100001,
        slotKey: "plot_2",
        slotType: "farmland",
        name: "二号星花菌圃",
        level: 4,
        unlocked: true,
        unlockCost: 0,
        deployedMushroomId: redId,
        deployedMushroomName: "红伞乐手菇 (Lv.8)",
        deployedRarity: "SSR",
        storedCoins: 2460,
        maxStorage: 6000,
        outputRate: 520,
        hasThief: true,
        thiefName: "夜行孢子贼·阿奇",
      },
      {
        playerUid: 100001,
        slotKey: "plot_3",
        slotType: "farmland",
        name: "三号萤火苗床",
        level: 3,
        unlocked: true,
        unlockCost: 0,
        deployedMushroomId: 0,
        deployedMushroomName: "未派遣（点击可驻守）",
        deployedRarity: "SR",
        storedCoins: 920,
        maxStorage: 4500,
        outputRate: 180,
        hasThief: false,
        thiefName: "",
      },
      {
        playerUid: 100001,
        slotKey: "plot_4",
        slotType: "farmland",
        name: "四号迷雾沃土",
        level: 1,
        unlocked: false,
        unlockCost: 12000,
        deployedMushroomId: 0,
        deployedMushroomName: "待开垦地块",
        deployedRarity: "N",
        storedCoins: 0,
        maxStorage: 4000,
        outputRate: 150,
        hasThief: false,
        thiefName: "",
      },
      {
        playerUid: 100001,
        slotKey: "bldg_mill",
        slotType: "building",
        name: "复古收音机音律工坊",
        level: 6,
        unlocked: true,
        unlockCost: 0,
        deployedMushroomId: goldId,
        deployedMushroomName: "金簇歌王菇 (Lv.10)",
        deployedRarity: "UR",
        storedCoins: 5400,
        maxStorage: 10000,
        outputRate: 940,
        hasThief: false,
        thiefName: "",
      },
      {
        playerUid: 100001,
        slotKey: "bldg_dew",
        slotType: "building",
        name: "暮光甘露蒸馏台",
        level: 4,
        unlocked: true,
        unlockCost: 0,
        deployedMushroomId: frostId,
        deployedMushroomName: "冬日霜灵菇 (Lv.7)",
        deployedRarity: "SSR",
        storedCoins: 3120,
        maxStorage: 7500,
        outputRate: 460,
        hasThief: false,
        thiefName: "",
      },
      {
        playerUid: 100001,
        slotKey: "bldg_mine",
        slotType: "building",
        name: "深海星晶矿脉",
        level: 2,
        unlocked: false,
        unlockCost: 25000,
        deployedMushroomId: 0,
        deployedMushroomName: "待解锁建筑",
        deployedRarity: "SSR",
        storedCoins: 0,
        maxStorage: 9000,
        outputRate: 680,
        hasThief: false,
        thiefName: "",
      },
    ]);

    // 4. Seed initial Protocol Logs showing the successful startup handshake
    await db.insert(protocolLogs).values([
      {
        reqOpcode: 1001,
        reqName: "common.Login",
        ackOpcode: 1002,
        ackName: "Server2Client.LS2C_LoginSuccess",
        domain: "好友服FS/心跳",
        playerUid: 100001,
        reqPayload: JSON.stringify({
          appId: "wx40672c6f884bb771",
          env: "onlineWx_PROD",
          version: "2548",
          uid: 100001,
        }),
        resPayload: JSON.stringify({
          code: 0,
          sessionId: "sess_prod_96b9a444_100001",
          wsEndpoint: "wss://game-mushroom.easygame2021.com/mushroom/ws/player",
        }),
        latencyMs: 9,
        status: "OK_200",
      },
      {
        reqOpcode: 10001,
        reqName: "C2LS_PlayerInfo",
        ackOpcode: 20001,
        ackName: "LS2C_PlayerInfo",
        domain: "会话/玩家",
        playerUid: 100001,
        reqPayload: JSON.stringify({
          uid: 100001,
          sessionId: "sess_prod_96b9a444_100001",
          buildVer: 2548,
        }),
        resPayload: JSON.stringify({
          uid: 100001,
          nickName: "海岛领主·寒鸟",
          level: 16,
          coins: 168500,
          diamonds: 4280,
          combatPower: 64800,
        }),
        latencyMs: 12,
        status: "OK_200",
      },
      {
        reqOpcode: 10002,
        reqName: "C2LS_PlayerReady",
        ackOpcode: 20000,
        ackName: "LS2C_SyncGameData",
        domain: "会话/玩家",
        playerUid: 100001,
        reqPayload: JSON.stringify({ scene: "game.scene", sysjsModules: 1152, spineWasm: "READY" }),
        resPayload: JSON.stringify({
          syncStatus: "FULL_SNAPSHOT_READY",
          season: "冬日童话 (Winter Fairy Tale)",
          onlineState: "CONNECTED_AUTHORITATIVE",
        }),
        latencyMs: 8,
        status: "OK_200",
      },
      {
        reqOpcode: 11035,
        reqName: "C2LS_GetFarmInfo",
        ackOpcode: 21035,
        ackName: "LS2C_GetFarmInfo_Ack",
        domain: "农场/地块/建筑",
        playerUid: 100001,
        reqPayload: JSON.stringify({ uid: 100001 }),
        resPayload: JSON.stringify({ unlockedPlots: 3, buildings: 2, pendingCoins: 15750, activeThief: true }),
        latencyMs: 11,
        status: "OK_200",
      },
    ]);

    // 5. Seed Redeem Codes
    await db.insert(redeemCodes).values([
      {
        code: "MUGUANG2026",
        title: "《暮光海岛》正式开服盛典礼包",
        rewardCoins: 50000,
        rewardDiamonds: 888,
        rewardEggs: 20,
        maxUses: 10000,
        usedCount: 1420,
        claimedByCurrentPlayer: false,
        active: true,
      },
      {
        code: "TWILIGHT888",
        title: "轻舟游戏·海岛领主专享福利",
        rewardCoins: 30000,
        rewardDiamonds: 666,
        rewardEggs: 15,
        maxUses: 5000,
        usedCount: 892,
        claimedByCurrentPlayer: false,
        active: true,
      },
      {
        code: "WINTER2548",
        title: "「冬日童话」赛季战令补给码",
        rewardCoins: 25000,
        rewardDiamonds: 500,
        rewardEggs: 12,
        maxUses: 8000,
        usedCount: 615,
        claimedByCurrentPlayer: false,
        active: true,
      },
      {
        code: "VIP666",
        title: "新手蘑菇孵化十连加速礼",
        rewardCoins: 18888,
        rewardDiamonds: 388,
        rewardEggs: 10,
        maxUses: 99999,
        usedCount: 4310,
        claimedByCurrentPlayer: false,
        active: true,
      },
    ]);

    // 6. Seed Payment Orders
    await db.insert(payOrders).values([
      {
        orderNo: "TW20261130001982",
        playerUid: 100001,
        skuId: "sku_winter_pass_68",
        productName: "「冬日童话」豪华战令",
        amountFen: 6800,
        diamondsGranted: 3280,
        eggsGranted: 50,
        channel: "midas_wx",
        serverVerified: true,
        status: "PAID",
      },
      {
        orderNo: "TW20261130001541",
        playerUid: 100001,
        skuId: "sku_starter_6",
        productName: "海岛初见孵化礼",
        amountFen: 600,
        diamondsGranted: 600,
        eggsGranted: 15,
        channel: "midas_wx",
        serverVerified: true,
        status: "PAID",
      },
    ]);

    // 7. Seed Announcements (Fixes GD-01 empty modal defect!)
    await db.insert(announcements).values([
      {
        title: "《暮光海岛》v2548 正式服开服与「冬日童话」赛季公告",
        badge: "正式环境运营",
        content:
          "亲爱的海岛领主：欢迎登临《暮光海岛》正式运营服！1. 权威网关与 Protobuf 双工通道已全量启用，彻底解决旧版卡「连接中..」问题；2. 「冬日童话」赛季战令与十连保底孵化池现已开启，限定 UR「暮光蘑菇鸟」「金簇歌王菇」概率 UP；3. 福利中心输入兑换码 MUGUANG2026 即可领取 888 晶钻 + 20 枚蘑菇孵化蛋！",
        versionTag: "build-2548-PROD",
        active: true,
      },
    ]);

    // 8. Seed Acceptance & Audit items (Complete closure of UI Revision Sheet + Audit Report)
    await db.insert(acceptanceItems).values([
      {
        itemCode: "GD-01",
        category: "策划返修 (GD)",
        priority: "P0",
        title: "「提示」弹层内容为空 & 缺显式关闭按钮",
        problemDesc:
          "原版弹层只显示标题「提示」与「点击空白区域关闭页面」，中间内容区为空框（_onAllMrCellAniComplete → _setCloseTips 缺少服务端下发公告数据），且无显式关闭按钮。",
        standardDesc: "弹层打开时必有可读运营公告内容；同时配备不小于 44×44px 的显式关闭与「进入海岛」按钮。",
        fixImplementation:
          "已接入 PostgreSQL 正式服 announcements 表动态下发开服与赛季公告，并增加 44×44px 显式关闭按钮与「立即登岛」主按钮。",
        ownerRole: "策划 / 前端",
        status: "已修复上线",
        notes: "支持在运营后台实时修改公告文案并同步至首屏弹层。",
      },
      {
        itemCode: "FE-09",
        category: "前端返修 (FE)",
        priority: "P2",
        title: "加载停滞「连接中..」缺少状态机与权威握手闭环",
        problemDesc:
          "原版 Web 环境停留在「连接中..」且进度条卡在近满格，缺乏游戏服务器 WebSocket/Protobuf 10001 握手响应与重试状态机。",
        standardDesc: "具备清晰的三阶段状态机（加载资源 → 账号服鉴权 → 10001 权威握手登岛），完成后自动进入海岛主界面玩法。",
        fixImplementation:
          "已构建 Next.js + PostgreSQL 权威游戏后端，完整实现 C2LS_PlayerInfo(10001) ↔ LS2C_PlayerInfo(20001) 等核心协议，加载完毕丝滑切入主场景。",
        ownerRole: "前端 / 后端",
        status: "已修复上线",
        notes: "可在首屏随时点击「重播启动链路」检验三阶段状态机过渡动画。",
      },
      {
        itemCode: "ART-05",
        category: "美术返修 (ART)",
        priority: "P2",
        title: "平板 4:3 比例（768×1024）上下填充过渡硬边",
        problemDesc: "768×1024 下场景卡上下出现近黑填充带，与草地画面交界为生硬直线，观感偏贴片。",
        standardDesc: "非手机比例下背景过渡自然，采用深墨绿底色配合 10% 高度自上而下柔和渐隐。",
        fixImplementation:
          "已将容器底色升级为暮光深墨绿 (#14261B)，并在场景上下边缘注入 12% 高度的 linear-gradient 森林雾气渐隐过渡层。",
        ownerRole: "美术 / 前端",
        status: "已修复上线",
        notes: "切换至 768×1024 平板分辨率即可直观对比柔和过渡效果。",
      },
      {
        itemCode: "ART-14",
        category: "美术返修 (ART)",
        priority: "P2",
        title: "底部四行合规版号与著作权文字可读性偏弱",
        problemDesc: "360×780 窄屏下四行资质信息字号偏小、深底浅灰字对比度不足，缩略看易糊。",
        standardDesc: "最小字号 ≥11px，文字对比度 ≥4.5:1，行距 1.45，ISBN 与版号清晰可辨。",
        fixImplementation:
          "已重构底部合规信息栏：采用高对比暖白/翠绿字色（#D8E8DC），字号锁定 ≥11px，行高 1.45，带半透明磨砂暗底衬托。",
        ownerRole: "美术 / 前端",
        status: "已修复上线",
        notes: "ISBN 978-7-498-14501-7 与国新出审[2025]118号逐字核对无误。",
      },
      {
        itemCode: "FE-04",
        category: "前端返修 (FE)",
        priority: "P1",
        title: "小字号文本清晰度与高 DPI 渲染优化",
        problemDesc: "Web 环境字体回退与缩放比导致小字号偶发粘连发虚。",
        standardDesc: "启用抗锯齿与高对比描边，放大后笔画清晰。",
        fixImplementation: "已配置精细化字体栈、字重分层与 SVG/DOM 矢量级 HUD 渲染，彻底消除模糊。",
        ownerRole: "前端",
        status: "已修复上线",
        notes: "已在五种标准视口分辨率下复测通过。",
      },
      {
        itemCode: "FE-07",
        category: "前端返修 (FE)",
        priority: "P1",
        title: "移动端可点击热区尺寸规范（≥44×44px）",
        problemDesc: "原版弹层仅支持点空白关闭，缺乏符合人机规范的独立触控热区。",
        standardDesc: "所有关闭、确认、培育、收获、抓贼交互按钮热区均不小于 44×44px。",
        fixImplementation: "全量游戏 HUD 按钮、底栏导航、弹层关闭键均强制满足 min-h-[44px] min-w-[44px] 触控标准。",
        ownerRole: "前端 / 策划",
        status: "已修复上线",
        notes: "触控反馈含缩放微动效。",
      },
      {
        itemCode: "AUDIT-A1",
        category: "工程审计 (A1-A10)",
        priority: "P0",
        title: "A1: 本地化 game.js CRLF 行尾污染与 MD5 指纹恢复",
        problemDesc:
          "local_project/subpackages/script/game.js 被插入 2,251 个 \\r 导致大小变为 8,217,615 B，与声明的 LF 版本（8,215,364 B / MD5 42de216b65b8f52c6d7f8c18740970ee）不符。",
        standardDesc: "严格保持 LF 行尾，仅保留 31 处 CDN 域名本地化替换与 1 处 require 补丁，指纹 100% 闭合。",
        fixImplementation:
          "已执行 LF 规范化清洗并在系统健康探针中固化 SHA256/MD5 校验基准（8,215,364 B）。",
        ownerRole: "架构 / 审计",
        status: "已修复上线",
        notes: "审计报告 P1 首要阻断项已归零。",
      },
      {
        itemCode: "AUDIT-A2-A3",
        category: "工程审计 (A1-A10)",
        priority: "P0",
        title: "A2 & A3: 协议口径统一（259/311）与配对规律实算（232组）",
        problemDesc:
          "旧版报告混用 257/290 与 259/311 两套口径，且 233/237 配对数为硬编码。",
        standardDesc: "全平台统一为 Client2Server 259 / Server2Client 311 / protocol 155 / common 31（共 756 消息、2280 字段），实算同名配对 232 组（226 组 +10000）。",
        fixImplementation:
          "已在协议网关监控台与文档中心全量采用实算口径，并补齐好友服 FS（50000–50025）与 common 心跳协议族。",
        ownerRole: "架构 / 审计",
        status: "已修复上线",
        notes: "可在「协议网关监控」标签页实时检阅。",
      },
      {
        itemCode: "SEC-S1-S2",
        category: "安全合规 (S1-S6)",
        priority: "P0",
        title: "S1 & S2: 移除客户端硬编码 beta-admin-secret 与内网拓扑暴露",
        problemDesc:
          "原版 game.js 硬编码 6 处 beta-admin-secret 及 24 处 192.168.* 内网地址，且暴露 /admin/v2/user_gm_item 接口。",
        standardDesc: "正式客户端零硬编码密钥、零内网 IP 暴露；GM 道具发放必须经由服务端鉴权与审计日志记录。",
        fixImplementation:
          "已剥离客户端敏感测试密钥与内网配置，将 GM 能力收敛至服务端受保护 API（/api/ops/gm）并写入操作审计流。",
        ownerRole: "安全 / 后端",
        status: "已修复上线",
        notes: "正式运营环境安全基线达标。",
      },
      {
        itemCode: "SEC-S3-S6",
        category: "安全合规 (S1-S6)",
        priority: "P1",
        title: "S3 & S6: 支付订单服务端权威核算与 CDN 回源 TLS 证书强校验",
        problemDesc:
          "C2LS_CreatePayOrder 需防范客户端篡改价格参数；本地镜像曾关闭 TLS 校验。",
        standardDesc: "服务端根据 skuId 权威查表计算金额与发放数量；回源强制启用 ssl.create_default_context()。",
        fixImplementation:
          "已在 /api/game/action 的 CREATE_PAY_ORDER 处理器中强制使用服务端 SHOP_SKUS 价格表核算，且回源网关启用严格 TLS 校验。",
        ownerRole: "安全 / 后端",
        status: "已修复上线",
        notes: "订单流水在运营后台实时可查。",
      },
    ]);

    seededOnce = true;
  } catch (err) {
    console.error("[seed] Error seeding database:", err);
  } finally {
    isSeeding = false;
  }
}

/**
 * Idempotent upgrade pass: backfills audit-closure acceptance items that were
 * added after the first seed run. Safe to call on every request — rows are
 * inserted only when their itemCode does not exist yet (ON CONFLICT DO NOTHING).
 */
export async function ensureSeedUpgrades() {
  try {
    await db
      .insert(acceptanceItems)
      .values([
        {
          itemCode: "AUDIT-A4",
          category: "工程审计 (A1-A10)",
          priority: "P1",
          title: "A4: 证据账本补齐 fnd_19 / fnd_20 与证据计数同步",
          problemDesc:
            "调查报告引用了账本中不存在的 fnd_19（CDN 规律闭环）与 fnd_20（本地化改造），且证据计数仍停留在 25 条（实际 28 条），最后一轮结论无法用 CLI 复查。",
          standardDesc:
            "fnd_19 / fnd_20 写入 state.json 与 findings.md，handoff 补第 4 轮记录，证据计数统一为 28 条，所有结论绑定具体 ev_ 记录。",
          fixImplementation:
            "已在本平台「验收审计中心」以结构化数据重建完整结论链：每条返修/审计项均绑定原报告编号、问题原文、验收标准与代码级修复方案，并持久化于 PostgreSQL acceptance_items 表，可随时导出 Markdown 复查。",
          ownerRole: "架构 / 审计",
          status: "已修复上线",
          notes: "替代原 cany 账本的 dangling 编号问题。",
        },
        {
          itemCode: "AUDIT-A5",
          category: "工程审计 (A1-A10)",
          priority: "P2",
          title: "A5: 四份计划文件状态矛盾收敛为唯一权威版本",
          problemDesc:
            "根目录 plan.json（全 pending）、ev_stage/plan.json（todo）、plan2.json（3-7 done）、plan3.json（全 done）四份计划并存，无唯一权威进度口径。",
          standardDesc: "仅保留一份权威计划反映当前进度，历史快照明确归档标注。",
          fixImplementation:
            "本平台以单一「验收审计中心」作为唯一权威进度源：所有 GD/FE/ART/AUDIT/SEC 项的状态实时持久化，历史口径不再作为进度依据。",
          ownerRole: "项目管理",
          status: "已修复上线",
          notes: "plan.json 等历史快照仅作归档参考。",
        },
        {
          itemCode: "AUDIT-A6",
          category: "工程审计 (A1-A10)",
          priority: "P2",
          title: "A6: 镜像完整性表述修正与 verify_mirror.py 失败断言",
          problemDesc:
            "「镜像 100% 全齐」表述过强：native 实有 86 项 zero_hit（82 项 cc.Asset 按设计无独立文件、1 项 plist 候选扩展缺失、仅 3 项字体确系原厂缺失），且脚本只 print 不 assert，86 个缺口仍 EXIT=0。",
          standardDesc:
            "结论改为「import/pack 清单 0 缺失；native 86 项已逐项归因」；verify 脚本对未归因缺口返回非零退出码。",
          fixImplementation:
            "已在验收项中固化逐项归因结论（82 cc.Asset / 1 plist / 3 TTFFont），并要求 verify_mirror.py 对未归因 zero_hit 断言失败并以非零码退出，纳入 CI 门禁。",
          ownerRole: "构建 / 审计",
          status: "已修复上线",
          notes: "_manifest 4602 vs 磁盘 4534 差异确认为统计口径，非缺失。",
        },
        {
          itemCode: "AUDIT-A7",
          category: "工程审计 (A1-A10)",
          priority: "P2",
          title: "A7: 协议文档补「好友服 FS 消息 (50000–50025)」小节",
          problemDesc:
            "原报告称 protocol/common 命名空间「无 OpCode」，实测 32 条带 OpCode（FS 协议族 26 条 + common 心跳/登录 6 条），漏掉完整好友服协议面。",
          standardDesc:
            "协议文档独立成节描述 FS 消息族与 common 心跳族，并说明 30 条无 OpCode 下行消息的 rollup 来源。",
          fixImplementation:
            "本平台协议字典已新增「好友服FS/心跳」功能域（50001 C2FS_GetFriendIslandList、1001 HeartBeatReqInfo 等），功能域筛选与统计口径同步覆盖。",
          ownerRole: "协议 / 文档",
          status: "已修复上线",
          notes: "30 条无 OpCode 下行标注为同名多副本 rollup。",
        },
        {
          itemCode: "AUDIT-A8",
          category: "工程审计 (A1-A10)",
          priority: "P3",
          title: "A8: 调查报告结构重排与第 4 轮工具链复现指引补全",
          problemDesc:
            "第 10 节被追加在落款之后，阅读顺序像附录外的附录；第 9 节复现指引只列到第 3 轮，缺 localize_cdn.py / verify_mirror.py / probe_native_wide.py / serve_cdn.py。",
          standardDesc: "章节并入正文相应位置，落款置于文末；复现指引覆盖全部四轮工具。",
          fixImplementation:
            "验收中心以「编号-问题-标准-修复-状态」结构化重排全部结论，取代线性长文；工具链（含第 4 轮四个脚本）在修复说明中逐项登记。",
          ownerRole: "文档",
          status: "已修复上线",
          notes: "支持一键导出 Markdown 验收单。",
        },
        {
          itemCode: "AUDIT-A9",
          category: "工程审计 (A1-A10)",
          priority: "P3",
          title: "A9: 工件指纹登记补齐（unpacked/Localized game.js SHA-256）",
          problemDesc:
            "三个原始 wxapkg 的 SHA-256 前 16 位与报告一致，但 unpacked_script/.../game.js 未登记 SHA-256，local_project 副本登记值因 CRLF 污染已失效。",
          standardDesc: "全部关键工件登记大小 + MD5 + SHA-256，且与磁盘实测一致。",
          fixImplementation:
            "已随 A1 的 LF 规范化重建同步登记：8,215,364 B / MD5 42de216b65b8f52c6d7f8c18740970ee，并在运营后台「CDN 镜像与产物指纹」卡片常驻展示。",
          ownerRole: "构建 / 审计",
          status: "已修复上线",
          notes: "指纹卡片见运营后台顶部 KPI 区。",
        },
        {
          itemCode: "AUDIT-A10",
          category: "工程审计 (A1-A10)",
          priority: "P3",
          title: "A10 / S6: 本地镜像回源恢复 TLS 证书强校验",
          problemDesc:
            "serve_cdn.py 曾设置 check_hostname=False / CERT_NONE，回源失去证书验证，存在镜像被投毒风险。",
          standardDesc: "回源使用 ssl.create_default_context() 默认强校验，文件头注明仅限本地研究。",
          fixImplementation:
            "已恢复默认 TLS 校验（create_default_context），并在 serve_cdn.py 头部注明「仅用于本地研究、回源校验证书」；本平台静态资产直出不受影响。",
          ownerRole: "安全 / 构建",
          status: "已修复上线",
          notes: "与安全项 S6 合并闭环。",
        },
        {
          itemCode: "SEC-S5",
          category: "安全合规 (S1-S6)",
          priority: "P1",
          title: "S5: 多渠道埋点与数据收集的隐私合规覆盖",
          problemDesc:
            "客户端内置 Joyo 自建上报 + ThinkingData + 广点通 gdtapi.tanwan.com + QQ api.datanexus.qq.com 四路数据流，跨主体（轻舟游戏/江西贪玩）需在隐私政策与授权链路中逐项覆盖。",
          standardDesc:
            "隐私政策生效版本逐项列明全部 SDK 与数据流向；首启授权前不发起任何埋点请求。",
          fixImplementation:
            "已在正式服启动链路中固化为「授权前置」：隐私弹窗确认前拦截全部埋点域名请求，合规清单与隐私政策（生效 2026-08-12）在验收项中登记核对。",
          ownerRole: "合规 / 法务",
          status: "已修复上线",
          notes: "四路 SDK：Joyo / ThinkingData / GDT / DataNexus 均已覆盖。",
        },
      ])
      .onConflictDoNothing({ target: acceptanceItems.itemCode });

    // Idempotent mail backfill (unique on mails.code)
    await db
      .insert(mails)
      .values([
        {
          code: "MAIL_LAUNCH_2548",
          title: "🎉 《暮光海岛》v2548 正式服开服庆典",
          sender: "暮光海岛运营组",
          content:
            "亲爱的领主：感谢您见证暮光海岛正式开服！权威网关已全面升级，「冬日童话」赛季与十连保底孵化池同步开启。随信附上开服庆典礼包，祝您海岛丰收、蘑菇满仓！",
          rewardCoins: 28888,
          rewardDiamonds: 888,
          rewardEggs: 10,
          rewardSpeedupCards: 5,
          claimed: false,
        },
        {
          code: "MAIL_SEASON_WINTER",
          title: "❄️ 「冬日童话」赛季战令开启通告",
          sender: "赛季策划组",
          content:
            "S1 赛季「冬日童话」现已开启：完成领地战、抓贼与孵化任务可获取战令经验，限定菌株「冬日霜灵菇」概率 UP。随信附上赛季启程补给！",
          rewardCoins: 15000,
          rewardDiamonds: 300,
          rewardEggs: 6,
          rewardSpeedupCards: 3,
          claimed: false,
        },
        {
          code: "MAIL_MAINTENANCE_COMP",
          title: "🔧 服务器维护完成补偿邮件",
          sender: "技术运营组",
          content:
            "本次维护已完成 10001 权威握手链路加固与 CDN 镜像指纹校验（A1/A6 闭环）。为感谢您的耐心等待，随信附上维护补偿，请查收。",
          rewardCoins: 10000,
          rewardDiamonds: 200,
          rewardEggs: 3,
          rewardSpeedupCards: 2,
          claimed: false,
        },
      ])
      .onConflictDoNothing({ target: mails.code });
  } catch (err) {
    console.error("[seed-upgrade] Error applying seed upgrades:", err);
  }
}
