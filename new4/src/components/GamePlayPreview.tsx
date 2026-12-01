import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  Compass,
  Swords,
  Shield,
  Coins,
  Gem,
  Wine,
  Trees,
  Sparkles,
  Play,
  Pause,
  SkipForward,
  RotateCcw,
  FastForward,
  ArrowUpCircle,
  MapPin,
  Terminal,
  FileCode2,
  Award,
  CheckCircle2,
  Flame,
  Ship,
  Crosshair,
  Users,
  TrendingUp,
  AlertTriangle
} from 'lucide-react';
import {
  type BattleSimulation,
  type IslandBuilding,
  type IslandNode,
  type PirateUnit,
  computeFleetSummary,
  computePirateStats,
  generateBattleSeed,
  getUpgradeCost,
  simulateNavalBattle
} from '../lib/gameEngine';

interface GamePlayPreviewProps {
  onJumpToCodeFile: (filePath: string) => void;
}

interface AuditLogEntry {
  id: string;
  action: string;
  detail: string;
  versionAfter: number;
  time: string;
}

const INITIAL_PIRATES: PirateUnit[] = [
  {
    id: 'p1',
    pirateCode: 'drake_twilight',
    name: '德雷克·暮光之刃',
    title: '黑帆旗舰大船长',
    rarity: 'UR',
    role: 'captain',
    roleLabel: '旗舰船长',
    level: 25,
    stars: 4,
    awakenedTier: 2,
    baseAtk: 420,
    baseHp: 2950,
    baseArmor: 165,
    baseSpeed: 138,
    skillName: '暮光幽灵齐射',
    skillDesc: '号令全舰黑火药重炮轰击敌方前排，造成 215% 火炮伤害并提升全队 15% 暴击。',
    skillMultiplier: 2.15,
    avatarEmoji: '🏴‍☠️',
    accentColor: 'from-amber-500 to-orange-600',
    deployed: true
  },
  {
    id: 'p2',
    pirateCode: 'sylas_abyss',
    name: '塞拉斯·深渊火炮手',
    title: '重型炼金臼炮专家',
    rarity: 'SSR',
    role: 'gunner',
    roleLabel: '首席火炮手',
    level: 22,
    stars: 3,
    awakenedTier: 1,
    baseAtk: 465,
    baseHp: 2300,
    baseArmor: 130,
    baseSpeed: 126,
    skillName: '龙息炼金爆破',
    skillDesc: '发射龙息燃烧弹，对目标造成 240% 穿甲高爆伤害。',
    skillMultiplier: 2.4,
    avatarEmoji: '💣',
    accentColor: 'from-rose-500 to-red-600',
    deployed: true
  },
  {
    id: 'p3',
    pirateCode: 'lyra_astrolabe',
    name: '莱拉·星盘领航员',
    title: '迷雾海图观测者',
    rarity: 'SSR',
    role: 'navigator',
    roleLabel: '星盘领航员',
    level: 20,
    stars: 3,
    awakenedTier: 1,
    baseAtk: 340,
    baseHp: 2480,
    baseArmor: 145,
    baseSpeed: 152,
    skillName: '星轨顺风结界',
    skillDesc: '借暮光潮汐之力引导航向，造成 185% 伤害并打乱敌舰阵型。',
    skillMultiplier: 1.85,
    avatarEmoji: '🧭',
    accentColor: 'from-sky-500 to-cyan-600',
    deployed: true
  },
  {
    id: 'p4',
    pirateCode: 'morgana_tide',
    name: '莫甘娜·海妖咒术师',
    title: '深海亡魂契约者',
    rarity: 'UR',
    role: 'warlock',
    roleLabel: '深海咒术师',
    level: 24,
    stars: 4,
    awakenedTier: 2,
    baseAtk: 450,
    baseHp: 2560,
    baseArmor: 140,
    baseSpeed: 134,
    skillName: '克拉肯深渊触手',
    skillDesc: '召唤深渊海怪触手拍击敌舰，造成 230% 暗影海域伤害。',
    skillMultiplier: 2.3,
    avatarEmoji: '🐙',
    accentColor: 'from-purple-500 to-indigo-600',
    deployed: true
  },
  {
    id: 'p5',
    pirateCode: 'valen_rapier',
    name: '瓦伦·双刀接舷客',
    title: '银月决斗剑士',
    rarity: 'SSR',
    role: 'duelist',
    roleLabel: '接舷剑士',
    level: 21,
    stars: 3,
    awakenedTier: 1,
    baseAtk: 430,
    baseHp: 2420,
    baseArmor: 150,
    baseSpeed: 146,
    skillName: '疾风荡索斩',
    skillDesc: '荡过缆索突袭敌方后排火炮手，造成 210% 高暴击斩击伤害。',
    skillMultiplier: 2.1,
    avatarEmoji: '⚔️',
    accentColor: 'from-emerald-500 to-teal-600',
    deployed: true
  },
  {
    id: 'p6',
    pirateCode: 'barnabas_rum',
    name: '巴纳巴斯·橡木桶船医',
    title: '烈酒与缝合大师',
    rarity: 'SR',
    role: 'surgeon',
    roleLabel: '随舰船医',
    level: 18,
    stars: 2,
    awakenedTier: 0,
    baseAtk: 290,
    baseHp: 2700,
    baseArmor: 160,
    baseSpeed: 118,
    skillName: '特调朗姆振奋剂',
    skillDesc: '投掷烈性朗姆药剂，恢复友军状态并造成 170% 溅射伤害。',
    skillMultiplier: 1.7,
    avatarEmoji: '🍺',
    accentColor: 'from-lime-500 to-green-600',
    deployed: false
  }
];

const INITIAL_BUILDINGS: IslandBuilding[] = [
  {
    code: 'flagship_dock',
    name: '暮光旗舰船坞',
    desc: '建造与加固黑帆战列舰，持续产出贸易金币。',
    level: 8,
    outputResource: 'gold',
    outputLabel: '暮光金币',
    baseRatePerMin: 420,
    upgradeCostGold: 2200,
    upgradeCostTimber: 450
  },
  {
    code: 'abyss_lighthouse',
    name: '深渊引航灯塔',
    desc: '照亮迷雾海域，每升 1 级为全舰队提供 +2% 全属性科技加成，并提炼海晶石。',
    level: 6,
    outputResource: 'seaCrystal',
    outputLabel: '海晶石',
    baseRatePerMin: 35,
    upgradeCostGold: 3000,
    upgradeCostTimber: 600
  },
  {
    code: 'black_sail_tavern',
    name: '黑帆海盗酒馆',
    desc: '酿造陈年朗姆酒，吸引传奇海盗船员前来投奔。',
    level: 7,
    outputResource: 'rum',
    outputLabel: '陈年朗姆酒',
    baseRatePerMin: 110,
    upgradeCostGold: 1800,
    upgradeCostTimber: 380
  },
  {
    code: 'ironwood_sawmill',
    name: '铁木伐木工坊',
    desc: '采伐暮光群岛特有的防弹铁木，用于船坞与海岛扩建。',
    level: 7,
    outputResource: 'timber',
    outputLabel: '铁木木材',
    baseRatePerMin: 260,
    upgradeCostGold: 1500,
    upgradeCostTimber: 300
  }
];

const INITIAL_ISLANDS: IslandNode[] = [
  { id: 'n1', row: 0, col: 0, name: '暮光主港·黑帆湾', type: 'harbor', explored: true, cleared: true, powerReq: 0, rewardText: '主基地安全港' },
  { id: 'n2', row: 0, col: 1, name: '浅滩沉船打捞点', type: 'treasure', explored: true, cleared: true, powerReq: 8000, rewardText: '金币 +2500 / 木材 +400' },
  { id: 'n3', row: 0, col: 2, name: '皇家巡逻护卫舰', type: 'enemy_fleet', explored: true, cleared: false, powerReq: 24000, rewardText: '海晶石 +120 / 朗姆酒 +200' },
  { id: 'n4', row: 0, col: 3, name: '迷雾古灯塔遗址', type: 'lighthouse', explored: false, cleared: false, powerReq: 28000, rewardText: '全舰攻击加成 +5%' },
  { id: 'n5', row: 1, col: 0, name: '走私者珊瑚礁', type: 'treasure', explored: true, cleared: false, powerReq: 18000, rewardText: '金币 +3800 / 海晶石 +80' },
  { id: 'n6', row: 1, col: 1, name: '漩涡风暴眼', type: 'whirlpool', explored: true, cleared: false, powerReq: 32000, rewardText: '稀有船首像图纸' },
  { id: 'n7', row: 1, col: 2, name: '红胡子残党舰队', type: 'enemy_fleet', explored: false, cleared: false, powerReq: 38000, rewardText: 'SSR 船员碎片 ×20' },
  { id: 'n8', row: 1, col: 3, name: '深渊巨兽·克拉肯巢穴', type: 'kraken_boss', explored: false, cleared: false, powerReq: 48000, rewardText: 'UR 暮光海皇圣物 + 海晶石 ×500' }
];

const TAB_CODE_MAP = {
  harbor: 'backend/src/db/schema.sql',
  roster: 'backend/src/domain/power.ts',
  battle: 'backend/src/services/battle.service.ts',
  map: 'backend/src/routes/game.routes.ts',
  gm: 'backend/src/domain/save-document.ts'
} as const;

const INITIAL_LIGHTHOUSE_LEVEL = 6;
const DEMO_SEED = 20261118;
const DEMO_STAGE = '暮光暗礁 · 皇家巡逻舰队 (Stage 1-4)';

export const GamePlayPreview: React.FC<GamePlayPreviewProps> = ({ onJumpToCodeFile }) => {
  const [activeTab, setActiveTab] = useState<'harbor' | 'roster' | 'battle' | 'map' | 'gm'>('harbor');

  // 玩家资源与存档版本
  const [gold, setGold] = useState(28500);
  const [seaCrystal, setSeaCrystal] = useState(1680);
  const [rum, setRum] = useState(920);
  const [timber, setTimber] = useState(3400);
  const [saveVersion, setSaveVersion] = useState(14);

  // 船员 / 建筑 / 海图
  const [pirates, setPirates] = useState<PirateUnit[]>(INITIAL_PIRATES);
  const [selectedPirateId, setSelectedPirateId] = useState(INITIAL_PIRATES[0].id);
  const [buildings, setBuildings] = useState<IslandBuilding[]>(INITIAL_BUILDINGS);
  const [islands, setIslands] = useState<IslandNode[]>(INITIAL_ISLANDS);

  // 海战回放
  const [battle, setBattle] = useState<BattleSimulation>(() =>
    simulateNavalBattle({
      seed: DEMO_SEED,
      stageName: DEMO_STAGE,
      units: INITIAL_PIRATES,
      lighthouseLevel: INITIAL_LIGHTHOUSE_LEVEL
    })
  );
  const [visibleCount, setVisibleCount] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [battleSpeed, setBattleSpeed] = useState<1 | 2 | 4>(1);
  const [seedInput, setSeedInput] = useState(String(DEMO_SEED));

  // 演示局不发放奖励；已结算战报集合可防止同种子/同阵容反复刷奖励
  const settledBattleIdsRef = useRef<Set<string>>(new Set());
  const pendingIslandIdRef = useRef<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const battleLogRef = useRef<HTMLDivElement | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'ok' | 'warn' } | null>(null);

  const [gmLogs, setGmLogs] = useState<AuditLogEntry[]>([
    {
      id: 'gm_1',
      action: 'INIT_AUTHORITATIVE_SAVE',
      detail: '加载 s1_twilight_bay 初始权威存档快照 (SaveDocument v14)',
      versionAfter: 14,
      time: '初始化'
    }
  ]);

  const notify = (message: string, tone: 'ok' | 'warn' = 'ok') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ message, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const lighthouseLevel = useMemo(
    () => buildings.find((building) => building.code === 'abyss_lighthouse')?.level ?? 1,
    [buildings]
  );

  const deployedPirates = useMemo(() => pirates.filter((pirate) => pirate.deployed), [pirates]);
  const fleetSummary = useMemo(
    () => computeFleetSummary(pirates, lighthouseLevel),
    [pirates, lighthouseLevel]
  );
  const battleFleetSummary = useMemo(
    () => computeFleetSummary(battle.roster, battle.lighthouseLevel),
    [battle.roster, battle.lighthouseLevel]
  );
  const rosterChangedSinceBattle =
    battle.roster.map((pirate) => pirate.pirateCode).sort().join('|') !==
    deployedPirates.map((pirate) => pirate.pirateCode).sort().join('|');
  const selectedPirate = useMemo(
    () => pirates.find((pirate) => pirate.id === selectedPirateId) ?? pirates[0],
    [pirates, selectedPirateId]
  );
  const selectedPirateStats = useMemo(
    () => computePirateStats(selectedPirate, lighthouseLevel),
    [selectedPirate, lighthouseLevel]
  );

  const lighthouseUpgradeCost = useMemo(() => {
    const lighthouse = buildings.find((building) => building.code === 'abyss_lighthouse');
    return lighthouse ? getUpgradeCost(lighthouse) : { gold: 0, timber: 0 };
  }, [buildings]);

  const visibleFrames = useMemo(
    () => battle.frames.slice(0, visibleCount),
    [battle.frames, visibleCount]
  );
  const lastFrame = visibleFrames[visibleFrames.length - 1];
  const playerHpPercent = lastFrame ? lastFrame.playerHpAfter : 100;
  const enemyHpPercent = lastFrame ? lastFrame.enemyHpAfter : 100;
  const isBattleComplete = battle.frames.length > 0 && visibleCount >= battle.frames.length;

  const totalDamageDealt = useMemo(
    () =>
      visibleFrames
        .filter((frame) => frame.actorSide === 'player')
        .reduce((sum, frame) => sum + frame.damage, 0),
    [visibleFrames]
  );

  // 回放计时器：随暂停 / 倍速 / 帧数变化自动清理，卸载时不会泄漏
  useEffect(() => {
    if (!isPlaying) return;
    if (visibleCount >= battle.frames.length) {
      setIsPlaying(false);
      return;
    }
    const delay = Math.max(110, 520 / battleSpeed);
    const timer = window.setTimeout(() => {
      setVisibleCount((count) => Math.min(battle.frames.length, count + 1));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [isPlaying, visibleCount, battleSpeed, battle.frames.length]);

  // 新动作帧到达时把日志滚动到底部，便于持续观战
  useEffect(() => {
    const node = battleLogRef.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [visibleCount, battle.id]);

  // 结算：同一战报（种子 + 关卡 + 阵容 + 灯塔）只结算一次
  useEffect(() => {
    if (!isBattleComplete) return;
    setIsPlaying(false);
    if (settledBattleIdsRef.current.has(battle.id)) {
      pendingIslandIdRef.current = null;
      return;
    }
    settledBattleIdsRef.current.add(battle.id);

    const capturedIslandId = pendingIslandIdRef.current;
    pendingIslandIdRef.current = null;

    if (battle.winner === 'player') {
      setGold((value) => value + battle.rewards.gold);
      setSeaCrystal((value) => value + battle.rewards.seaCrystal);
      setRum((value) => value + battle.rewards.rum);
      setSaveVersion((version) => version + 1);
      if (capturedIslandId) {
        setIslands((current) =>
          current.map((island) => (island.id === capturedIslandId ? { ...island, cleared: true } : island))
        );
      }
      setGmLogs((logs) => [
        {
          id: `battle_${battle.id}`,
          action: 'SETTLE_NAVAL_BATTLE',
          detail: `${battle.stageName} · 种子 ${battle.seed} · MVP ${battle.mvp.name}（${battle.mvp.totalDamage.toLocaleString()} 伤害）`,
          versionAfter: saveVersion + 1,
          time: new Date().toLocaleTimeString()
        },
        ...logs
      ]);
      notify(
        `🏆 海战告捷${capturedIslandId ? '，海域已占领' : ''}！战利品已入库：金币 +${battle.rewards.gold.toLocaleString()}、海晶石 +${battle.rewards.seaCrystal}、朗姆酒 +${battle.rewards.rum}`
      );
    } else {
      notify('⚠️ 敌方火力压制过强，舰队败退；该海域未被占领。提升船员星级或灯塔科技后再次挑战。', 'warn');
    }
  }, [isBattleComplete, battle, saveVersion]);

  const startBattle = (stageName = battle.stageName, seedOverride?: number, islandId?: string) => {
    if (deployedPirates.length === 0) {
      notify('⚠️ 请先编入至少 1 名船员再发起海战。', 'warn');
      return;
    }
    const finalSeed = seedOverride ?? generateBattleSeed();
    const simulation = simulateNavalBattle({
      seed: finalSeed,
      stageName,
      units: pirates,
      lighthouseLevel
    });
    pendingIslandIdRef.current = islandId ?? null;
    setBattle(simulation);
    setVisibleCount(0);
    setSeedInput(String(finalSeed));
    setIsPlaying(true);
    setActiveTab('battle');

    // 已结算战报只做回放展示，避免同种子/同阵容反复领取奖励
    if (settledBattleIdsRef.current.has(simulation.id)) {
      notify('🧭 复现回放：该种子与阵容的战报已结算，本次不重复发放奖励。');
    }
  };

  const handleToggleDeploy = (pirateId: string) => {
    const target = pirates.find((pirate) => pirate.id === pirateId);
    if (!target) return;
    if (target.deployed && deployedPirates.length <= 1) {
      notify('⚠️ 至少保留 1 名船员看守舰队。', 'warn');
      return;
    }
    if (!target.deployed && deployedPirates.length >= 5) {
      notify('⚠️ 出战编队最多 5 人，请先撤下另一名船员。', 'warn');
      return;
    }
    setPirates((current) =>
      current.map((pirate) =>
        pirate.id === pirateId ? { ...pirate, deployed: !pirate.deployed } : pirate
      )
    );
    setSaveVersion((version) => version + 1);
    notify(`${target.deployed ? '已撤下' : '已编入'}「${target.name}」${target.deployed ? '' : '，出战阵容已更新。'}`);
  };

  const handleUpgradeBuilding = (code: string) => {
    const building = buildings.find((item) => item.code === code);
    if (!building) return;
    const cost = getUpgradeCost(building);
    if (gold < cost.gold || timber < cost.timber) {
      notify('⚠️ 资源不足：需要更多暮光金币或铁木木材。', 'warn');
      return;
    }
    setGold((value) => value - cost.gold);
    setTimber((value) => value - cost.timber);
    setSaveVersion((version) => version + 1);
    setBuildings((current) =>
      current.map((item) =>
        item.code === code
          ? { ...item, level: item.level + 1, baseRatePerMin: Math.round(item.baseRatePerMin * 1.22) }
          : item
      )
    );
    notify(`⚓「${building.name}」升级至 Lv.${building.level + 1}，存档版本 v${saveVersion + 1}`);
  };

  const handleCollectHarbor = () => {
    const rate = (code: string, fallback: number) =>
      buildings.find((building) => building.code === code)?.baseRatePerMin ?? fallback;
    const gains = {
      gold: rate('flagship_dock', 400) * 5,
      seaCrystal: Math.round(rate('abyss_lighthouse', 30) * 2),
      rum: rate('black_sail_tavern', 100) * 3,
      timber: rate('ironwood_sawmill', 240) * 4
    };
    setGold((value) => value + gains.gold);
    setSeaCrystal((value) => value + gains.seaCrystal);
    setRum((value) => value + gains.rum);
    setTimber((value) => value + gains.timber);
    setSaveVersion((version) => version + 1);
    notify(
      `💰 征收完成：金币 +${gains.gold.toLocaleString()}、海晶石 +${gains.seaCrystal}、朗姆酒 +${gains.rum.toLocaleString()}、木材 +${gains.timber.toLocaleString()}`
    );
  };

  const handleLevelUpPirate = (pirateId: string) => {
    const target = pirates.find((pirate) => pirate.id === pirateId);
    if (!target) return;
    if (gold < 1200 || rum < 80) {
      notify('⚠️ 金币或陈年朗姆酒不足，无法训练船员。', 'warn');
      return;
    }
    setGold((value) => value - 1200);
    setRum((value) => value - 80);
    setSaveVersion((version) => version + 1);
    setPirates((current) =>
      current.map((pirate) =>
        pirate.id === pirateId ? { ...pirate, level: pirate.level + 1 } : pirate
      )
    );
    notify(`⚔️「${target.name}」等级提升至 Lv.${target.level + 1}`);
  };

  const handleStarUpPirate = (pirateId: string) => {
    const target = pirates.find((pirate) => pirate.id === pirateId);
    if (!target) return;
    if (target.stars >= 6) {
      notify('⚠️ 该船员已达 6 星觉醒上限。', 'warn');
      return;
    }
    if (seaCrystal < 240) {
      notify('⚠️ 海晶石不足（需 240），可通过港口征收或 GM 控制台补充。', 'warn');
      return;
    }
    setSeaCrystal((value) => value - 240);
    setSaveVersion((version) => version + 1);
    setPirates((current) =>
      current.map((pirate) =>
        pirate.id === pirateId
          ? { ...pirate, stars: pirate.stars + 1, awakenedTier: pirate.awakenedTier + 1 }
          : pirate
      )
    );
    notify(`🌟「${target.name}」突破至 ${target.stars + 1} 星，舰队战力显著提升！`);
  };

  const handleInteractIsland = (node: IslandNode) => {
    if (!node.explored) {
      setIslands((current) =>
        current.map((item) => (item.id === node.id ? { ...item, explored: true } : item))
      );
      setSaveVersion((version) => version + 1);
      notify(`🧭 星盘驱散迷雾：发现海域节点「${node.name}」`);
      return;
    }
    if (node.cleared) {
      notify(`✅「${node.name}」已完全征服。`);
      return;
    }
    if (fleetSummary.totalPower < node.powerReq) {
      notify(
        `⚠️ 战力不足：当前 ${fleetSummary.totalPower.toLocaleString()} / 需求 ${node.powerReq.toLocaleString()}，请先升级船员或灯塔。`,
        'warn'
      );
      return;
    }
    // 占领状态在战斗胜利结算时写入，避免未战胜就提前标记 cleared
    startBattle(`群岛远征 · ${node.name}`, undefined, node.id);
    notify(`⚔️ 已派遣黑帆舰队讨伐「${node.name}」，胜利后自动占领。`);
  };

  const handleGmGrant = (goldAdd: number, crystalAdd: number, rumAdd: number, label: string) => {
    setGold((value) => value + goldAdd);
    setSeaCrystal((value) => value + crystalAdd);
    setRum((value) => value + rumAdd);
    const nextVersion = saveVersion + 1;
    setSaveVersion(nextVersion);
    setGmLogs((logs) => [
      {
        id: `gm_${Date.now()}`,
        action: 'GM_GRANT_RESOURCE',
        detail: `${label}（金币 +${goldAdd.toLocaleString()}、海晶石 +${crystalAdd}、朗姆酒 +${rumAdd}）`,
        versionAfter: nextVersion,
        time: new Date().toLocaleTimeString()
      },
      ...logs
    ]);
    notify(`🛠️ GM 指令已生效：${label}，存档版本更新至 v${nextVersion}`);
  };

  const handleApplySeed = () => {
    const parsed = Number.parseInt(seedInput.trim(), 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      notify('⚠️ 请输入大于 0 的整数种子，才能复现海战帧序列。', 'warn');
      return;
    }
    startBattle(battle.stageName, parsed);
  };

  const liveSaveDocumentJson = useMemo(
    () =>
      JSON.stringify(
        {
          schemaVersion: 3,
          accountId: 'acc_mack_top_captain',
          serverId: 's1_twilight_bay',
          version: saveVersion,
          sha256Signature: `e94c8a...${(saveVersion * 7919).toString(16)}f28b`,
          resources: { gold, seaCrystal, rum, timber },
          fleetPower: fleetSummary.totalPower,
          synergies: fleetSummary.synergies.map((synergy) => synergy.label),
          buildings: Object.fromEntries(buildings.map((building) => [building.code, { level: building.level }])),
          deployedPirateCodes: deployedPirates.map((pirate) => pirate.pirateCode),
          exploredIslands: islands.filter((island) => island.explored).map((island) => island.id),
          guideCompleted: true
        },
        null,
        2
      ),
    [saveVersion, gold, seaCrystal, rum, timber, fleetSummary, buildings, deployedPirates, islands]
  );

  const tabs = [
    { id: 'harbor', label: '暮光主港建设', icon: Anchor },
    { id: 'roster', label: '海盗船员 & 战力', icon: Shield },
    { id: 'battle', label: '5v5 确定性海战', icon: Swords },
    { id: 'map', label: '迷雾群岛远征', icon: Compass },
    { id: 'gm', label: 'GM 后台 & 存档', icon: Terminal }
  ] as const;

  return (
    <div className="space-y-4">
      {/* HUD */}
      <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950/90 p-4 shadow-xl">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 text-2xl shadow-lg shadow-amber-500/20">
              🏴‍☠️
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-white">暮光海盗 · 黑帆旗舰指挥舱</h2>
                <span className="rounded-full border border-amber-500/40 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                  总战力 {fleetSummary.totalPower.toLocaleString()}
                </span>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                  Save v{saveVersion}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-300">
                出战 {deployedPirates.length}/5 · 羁绊加成 +{Math.round(fleetSummary.bonusRatio * 100)}% · 灯塔 Lv.{lighthouseLevel}（
                +{lighthouseLevel * 2}% 全属性）
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {[
              { icon: Coins, label: '金币', value: gold.toLocaleString(), tone: 'text-amber-300 border-amber-500/30', color: 'text-amber-400' },
              { icon: Gem, label: '海晶石', value: seaCrystal.toLocaleString(), tone: 'text-sky-300 border-sky-500/30', color: 'text-sky-400' },
              { icon: Wine, label: '朗姆酒', value: rum.toLocaleString(), tone: 'text-rose-300 border-rose-500/30', color: 'text-rose-400' },
              { icon: Trees, label: '铁木', value: timber.toLocaleString(), tone: 'text-emerald-300 border-emerald-500/30', color: 'text-emerald-400' }
            ].map((resource) => {
              const Icon = resource.icon;
              return (
                <div
                  key={resource.label}
                  className={`flex items-center gap-1.5 rounded-xl border bg-slate-950/80 px-3 py-1.5 text-xs ${resource.tone}`}
                >
                  <Icon className={`h-4 w-4 ${resource.color}`} />
                  <span className="hidden text-slate-400 sm:inline">{resource.label}:</span>
                  <span className={`font-mono font-bold ${resource.color}`}>{resource.value}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 border-t border-slate-800/80 pt-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-pressed={active}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 ${
                    active
                      ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/25'
                      : 'border border-slate-800 bg-slate-950/70 text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onJumpToCodeFile(TAB_CODE_MAP[activeTab])}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            查看本模块后端源码
          </button>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-lg ${
            toast.tone === 'warn'
              ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
              : 'border-amber-400/50 bg-amber-500/15 text-amber-200'
          }`}
        >
          <Sparkles className="h-4 w-4 shrink-0 text-amber-400" />
          <span>{toast.message}</span>
        </div>
      )}

      {/* TAB: HARBOR */}
      {activeTab === 'harbor' && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
            {buildings.map((building) => {
              const cost = getUpgradeCost(building);
              const affordable = gold >= cost.gold && timber >= cost.timber;
              return (
                <div
                  key={building.code}
                  className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/90 p-5 transition hover:border-amber-500/40"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="rounded-lg border border-amber-500/30 bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                        Lv.{building.level}
                      </span>
                      <span className="font-mono text-xs text-emerald-400">
                        +{building.baseRatePerMin.toLocaleString()} {building.outputLabel}/分
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-bold text-white">{building.name}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-400">{building.desc}</p>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                    <div className="text-[11px] text-slate-400">
                      升级消耗:{' '}
                      <span className={gold >= cost.gold ? 'font-mono text-amber-300' : 'font-mono text-rose-400'}>
                        {cost.gold.toLocaleString()} 金币
                      </span>{' '}
                      /{' '}
                      <span className={timber >= cost.timber ? 'font-mono text-emerald-300' : 'font-mono text-rose-400'}>
                        {cost.timber.toLocaleString()} 木材
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUpgradeBuilding(building.code)}
                      disabled={!affordable}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition enabled:hover:bg-amber-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
                    >
                      <ArrowUpCircle className="h-3.5 w-3.5" />
                      升级
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                <Ship className="h-4 w-4" />
                暮光主港总督府
              </div>
              <h3 className="text-lg font-bold text-white">黑帆海盗港经济循环</h3>
              <p className="text-xs leading-relaxed text-slate-300">
                建筑等级写入 <code className="text-amber-300">island_buildings</code> 表；灯塔等级作为全局乘数参与{' '}
                <code className="text-amber-300">computePirateStats()</code> 战力计算（当前 +{lighthouseLevel * 2}%）。
              </p>

              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/90 p-3.5 text-xs">
                <div className="flex justify-between text-slate-300">
                  <span>灯塔全局战力加成</span>
                  <span className="font-mono font-bold text-emerald-400">+{lighthouseLevel * 2}%</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>灯塔下次升级</span>
                  <span className="font-mono text-amber-300">
                    {lighthouseUpgradeCost.gold.toLocaleString()} 金币 / {lighthouseUpgradeCost.timber.toLocaleString()} 木材
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>当前羁绊加成</span>
                  <span className="font-mono text-sky-300">+{Math.round(fleetSummary.bonusRatio * 100)}%</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>权威存档版本</span>
                  <span className="font-mono text-sky-300">v{saveVersion}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                {fleetSummary.synergies.map((synergy) => (
                  <div
                    key={synergy.label}
                    className="flex items-center justify-between rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-200"
                  >
                    <span>{synergy.label}</span>
                    <span className="font-mono font-bold">+{Math.round(synergy.bonus * 100)}%</span>
                  </div>
                ))}
                {fleetSummary.synergies.length === 0 && (
                  <div className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-[11px] text-slate-400">
                    当前阵容未激活羁绊，尝试组合船长 + 领航员。
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleCollectHarbor}
              className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-3 text-xs font-extrabold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-110"
            >
              ⚡ 一键征收全港产出（触发 SaveSync）
            </button>
          </div>
        </div>
      )}

      {/* TAB: ROSTER */}
      {activeTab === 'roster' && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
            {pirates.map((pirate) => {
              const stats = computePirateStats(pirate, lighthouseLevel);
              const isSelected = pirate.id === selectedPirate.id;
              return (
                <div
                  key={pirate.id}
                  onClick={() => setSelectedPirateId(pirate.id)}
                  className={`cursor-pointer rounded-2xl border p-4 transition ${
                    isSelected
                      ? 'border-amber-400 bg-amber-500/10 shadow-lg'
                      : 'border-slate-800 bg-slate-900/90 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${pirate.accentColor} text-2xl shadow-md`}
                      >
                        {pirate.avatarEmoji}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                            {pirate.rarity}
                          </span>
                          <h4 className="truncate text-sm font-bold text-white">{pirate.name}</h4>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {pirate.roleLabel} · Lv.{pirate.level} · {'★'.repeat(pirate.stars)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleToggleDeploy(pirate.id);
                      }}
                      className={`shrink-0 rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
                        pirate.deployed
                          ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                          : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-amber-400/50 hover:text-amber-300'
                      }`}
                    >
                      {pirate.deployed ? '出战中' : '编入舰队'}
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-950/80 p-2 text-center text-[11px]">
                    <div>
                      <span className="block text-slate-500">攻击</span>
                      <span className="font-mono font-bold text-slate-200">{stats.atk.toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="block text-slate-500">生命</span>
                      <span className="font-mono font-bold text-slate-200">{stats.hp.toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="block text-slate-500">单兵战力</span>
                      <span className="font-mono font-bold text-amber-300">{stats.power.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 lg:col-span-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${selectedPirate.accentColor} text-3xl`}
                  >
                    {selectedPirate.avatarEmoji}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-amber-500 px-2 py-0.5 text-xs font-black text-slate-950">
                        {selectedPirate.rarity}
                      </span>
                      <h3 className="text-base font-bold text-white">{selectedPirate.name}</h3>
                    </div>
                    <p className="mt-0.5 text-xs text-amber-300/90">
                      {selectedPirate.title} · {'★'.repeat(selectedPirate.stars)}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="block text-[11px] text-slate-400">权威战力</span>
                  <span className="font-mono text-lg font-extrabold text-amber-400">
                    {selectedPirateStats.power.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {[
                  { label: '火炮攻击 (ATK)', value: selectedPirateStats.atk },
                  { label: '船体耐久 (HP)', value: selectedPirateStats.hp },
                  { label: '铁木护甲 (ARM)', value: selectedPirateStats.armor },
                  { label: '航行速度 (SPD)', value: selectedPirateStats.speed }
                ].map((stat) => (
                  <div key={stat.label} className="flex justify-between rounded-xl border border-slate-800 bg-slate-950 p-3">
                    <span className="text-slate-400">{stat.label}</span>
                    <span className="font-mono font-bold text-white">{stat.value.toLocaleString()}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5">
                <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                  <span>🔥 必杀奥义：{selectedPirate.skillName}</span>
                  <span>{Math.round(selectedPirate.skillMultiplier * 100)}%</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-200">{selectedPirate.skillDesc}</p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-400">
                <div className="mb-1 font-semibold text-slate-300">// power.ts 同构公式</div>
                <div>rarity × stars × level × awaken × lighthouse</div>
                <div className="text-amber-300">
                  = {selectedPirate.rarity} × {selectedPirate.stars}★ × Lv.{selectedPirate.level} × +{selectedPirate.awakenedTier} ×{' '}
                  {(1 + lighthouseLevel * 0.02).toFixed(2)}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleLevelUpPirate(selectedPirate.id)}
                  disabled={gold < 1200 || rum < 80}
                  className="rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-slate-950 transition enabled:hover:bg-amber-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
                >
                  ⬆️ 升级（1200 金币 + 80 朗姆）
                </button>
                <button
                  type="button"
                  onClick={() => handleStarUpPirate(selectedPirate.id)}
                  disabled={seaCrystal < 240 || selectedPirate.stars >= 6}
                  className="rounded-xl border border-amber-400/50 bg-amber-500/15 py-2.5 text-xs font-extrabold text-amber-300 transition enabled:hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:border-slate-700 disabled:bg-slate-800 disabled:text-slate-500"
                >
                  🌟 升星（240 海晶石）
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleToggleDeploy(selectedPirate.id)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 text-xs font-bold text-slate-300 transition hover:border-amber-400/60 hover:text-amber-300"
              >
                {selectedPirate.deployed ? '撤下出战阵容' : '编入出战阵容'}（{deployedPirates.length}/5）
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB: BATTLE */}
      {activeTab === 'battle' && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="flex flex-col justify-between space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 lg:col-span-7">
            <div>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
                    <Crosshair className="h-3.5 w-3.5" />
                    Mulberry32 确定性海战引擎
                  </span>
                  <h3 className="mt-0.5 text-base font-bold text-white">{battle.stageName}</h3>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    相同种子 + 相同阵容 ⇒ 完全一致的帧序列，可反复复现与回放。
                  </p>
                  {rosterChangedSinceBattle && (
                    <p className="mt-1.5 inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-200">
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      当前编队已变更，本战报仍使用开战时的 {battle.roster.length} 人快照
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <div className="rounded-xl border border-slate-800 bg-slate-950 px-2.5 py-1.5">
                    <label htmlFor="battle-seed" className="block text-[10px] uppercase tracking-wide text-slate-500">
                      复现种子
                    </label>
                    <input
                      id="battle-seed"
                      value={seedInput}
                      onChange={(event) => setSeedInput(event.target.value.replace(/[^\d]/g, ''))}
                      inputMode="numeric"
                      className="w-28 bg-transparent font-mono text-xs text-sky-300 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplySeed}
                    className="h-10 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 text-xs font-bold text-sky-300 transition hover:bg-sky-500/25"
                  >
                    应用种子
                  </button>
                </div>
              </div>

              <div className="mt-4 space-y-5 rounded-2xl border border-sky-500/20 bg-gradient-to-b from-slate-950 via-sky-950/40 to-slate-950 p-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-amber-300">🏴‍☠️ 我方黑帆舰队（{battle.roster.length} 艘 · 开战快照）</span>
                      <span className="font-mono text-emerald-400">{playerHpPercent}%</span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label="我方舰队耐久"
                      aria-valuenow={playerHpPercent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="h-3 overflow-hidden rounded-full bg-slate-800"
                    >
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
                        style={{ width: `${playerHpPercent}%` }}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-rose-300">☠️ 敌方深渊舰队（5 艘）</span>
                      <span className="font-mono text-rose-400">{enemyHpPercent}%</span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label="敌方舰队耐久"
                      aria-valuenow={enemyHpPercent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="h-3 overflow-hidden rounded-full bg-slate-800"
                    >
                      <div
                        className="h-full bg-gradient-to-r from-rose-500 to-orange-500 transition-all duration-300"
                        style={{ width: `${enemyHpPercent}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    {battle.roster.map((pirate) => (
                      <div
                        key={pirate.id}
                        className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2 text-xs"
                      >
                        <span className="flex items-center gap-2 truncate font-semibold text-slate-100">
                          <span>{pirate.avatarEmoji}</span>
                          <span className="truncate">{pirate.name}</span>
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-amber-300">Lv.{pirate.level}</span>
                      </div>
                    ))}
                    {battle.roster.length === 0 && (
                      <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-3 text-xs text-rose-200">
                        该战报没有出战船员，请前往「海盗船员」页组建舰队。
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    {['皇家铁甲旗舰·君权号', '深渊海盗重炮舰', '迷雾幽灵护卫舰', '黑潮炼金火船', '克拉肯祭司战船'].map(
                      (enemyName) => (
                        <div
                          key={enemyName}
                          className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs transition ${
                            enemyHpPercent === 0
                              ? 'border-slate-800/50 bg-slate-950/40 text-slate-600 line-through'
                              : 'border-rose-500/20 bg-rose-950/20 text-rose-200'
                          }`}
                        >
                          <span className="flex items-center gap-2 truncate font-semibold">
                            <span>🚢</span>
                            <span className="truncate">{enemyName}</span>
                          </span>
                          <span className="shrink-0 font-mono text-[11px] text-rose-400">
                            {enemyHpPercent === 0 ? '击沉' : '交战中'}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-2">
                    <span className="block text-slate-500">已播放帧</span>
                    <span className="font-mono font-bold text-slate-200">
                      {visibleCount}/{battle.frames.length}
                    </span>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-2">
                    <span className="block text-slate-500">累计伤害</span>
                    <span className="font-mono font-bold text-amber-300">{totalDamageDealt.toLocaleString()}</span>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-2">
                    <span className="block text-slate-500">MVP</span>
                    <span className="truncate font-mono font-bold text-emerald-300">
                      {isBattleComplete ? battle.mvp.name : '待揭晓'}
                    </span>
                  </div>
                </div>

                <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-200"
                    style={{ width: `${battle.frames.length ? (visibleCount / battle.frames.length) * 100 : 0}%` }}
                  />
                </div>

                {isBattleComplete && (
                  <div
                    className={`rounded-xl border p-3 text-center ${
                      battle.winner === 'player'
                        ? 'border-emerald-500/40 bg-emerald-500/15'
                        : 'border-rose-500/40 bg-rose-500/15'
                    }`}
                  >
                    <div
                      className={`flex items-center justify-center gap-1.5 text-sm font-extrabold ${
                        battle.winner === 'player' ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {battle.winner === 'player' ? <Award className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                      {battle.winner === 'player' ? '海战大获全胜！战利品已结算入存档' : '舰队败退：建议强化阵容后重试'}
                    </div>
                    <p className="mt-1 text-xs text-slate-200">
                      种子 <span className="font-mono text-sky-300">{battle.seed}</span> · MVP {battle.mvp.name}（
                      {battle.mvp.totalDamage.toLocaleString()} 伤害 / {battle.mvp.crits} 次暴击）· 总伤害{' '}
                      {battle.totalDamage.toLocaleString()}
                    </p>
                    {battle.winner === 'player' && (
                      <p className="mt-1 text-[11px] text-emerald-200/90">
                        金币 +{battle.rewards.gold.toLocaleString()} · 海晶石 +{battle.rewards.seaCrystal} · 朗姆酒 +
                        {battle.rewards.rum} · 掉落 {battle.rewards.drop}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (deployedPirates.length === 0) {
                      notify('⚠️ 请先编入至少 1 名船员再发起海战。', 'warn');
                      return;
                    }
                    if (isBattleComplete) {
                      startBattle(battle.stageName);
                    } else {
                      setIsPlaying((value) => !value);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-amber-400"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {isPlaying ? '暂停推演' : isBattleComplete ? '重新推演' : visibleCount === 0 ? '开始推演' : '继续推演'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setVisibleCount((count) => Math.min(battle.frames.length, count + 1));
                  }}
                  disabled={isBattleComplete || battle.frames.length === 0}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 transition enabled:hover:border-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <SkipForward className="h-3.5 w-3.5 text-amber-400" />
                  单步
                </button>

                <button
                  type="button"
                  onClick={() => setBattleSpeed((speed) => (speed === 1 ? 2 : speed === 2 ? 4 : 1))}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 transition hover:border-amber-400"
                >
                  <FastForward className="h-3.5 w-3.5 text-amber-400" />
                  {battleSpeed}x
                </button>

                <button
                  type="button"
                  onClick={() => startBattle(battle.stageName, battle.seed)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 transition hover:border-amber-400"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-amber-400" />
                  同种子重放
                </button>

                <button
                  type="button"
                  onClick={() => startBattle(battle.stageName)}
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/20"
                >
                  <Flame className="h-3.5 w-3.5" />
                  新种子开战
                </button>
              </div>

              <span className="text-[11px] text-slate-400">服务端权威 · 客户端仅播放帧</span>
            </div>
          </div>

          <div className="flex flex-col rounded-2xl border border-slate-800 bg-slate-950 p-4 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <span className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                <Swords className="h-4 w-4 text-amber-400" />
                动作帧日志 (BattleActionFrame[])
              </span>
              <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-400">
                {visibleCount}/{battle.frames.length}
              </span>
            </div>

            <div
              ref={battleLogRef}
              role="log"
              aria-label="海战动作帧日志"
              className="mt-3 max-h-[360px] space-y-2 overflow-y-auto pr-1 font-mono text-xs lg:max-h-[430px]"
            >
              {visibleFrames.map((frame, index) => (
                <div
                  key={`${battle.id}-${index}`}
                  className={`rounded-xl border p-2.5 leading-relaxed ${
                    frame.actorSide === 'player'
                      ? frame.isUltimate
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-100'
                        : 'border-slate-800 bg-slate-900/70 text-slate-200'
                      : 'border-rose-500/30 bg-rose-950/20 text-rose-200'
                  }`}
                >
                  {frame.text}
                </div>
              ))}

              {visibleFrames.length === 0 && (
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-6 text-center text-slate-400">
                  <Crosshair className="mx-auto mb-2 h-6 w-6 text-slate-600" />
                  点击「开始推演」播放权威战斗帧
                </div>
              )}
            </div>

            <div className="mt-3 space-y-1.5 border-t border-slate-800 pt-3 text-[11px]">
              <div className="mb-1 text-slate-500">战报阵容羁绊（开战快照）</div>
              {battleFleetSummary.synergies.map((synergy) => (
                <div key={synergy.label} className="flex justify-between text-slate-400">
                  <span>{synergy.label}</span>
                  <span className="text-emerald-400">+{Math.round(synergy.bonus * 100)}%</span>
                </div>
              ))}
              {battleFleetSummary.synergies.length === 0 && (
                <div className="text-slate-500">该战报阵容未激活羁绊</div>
              )}
              <div className="flex justify-between text-slate-400">
                <span>战报阵容战力</span>
                <span className="font-mono text-amber-300">{battleFleetSummary.totalPower.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: MAP */}
      {activeTab === 'map' && (
        <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="flex items-center gap-2 text-base font-bold text-white">
                <Compass className="h-5 w-5 text-amber-400" />
                暮光群岛 · 星盘迷雾海图
              </h3>
              <p className="text-xs text-slate-400">
                未探索节点先派遣领航员驱散迷雾；已探索节点将依据舰队总战力决定是否可讨伐。
              </p>
            </div>
            <span className="text-xs font-semibold text-amber-300">
              已探索 {islands.filter((island) => island.explored).length} / {islands.length} · 已占领{' '}
              {islands.filter((island) => island.cleared).length}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {islands.map((node) => {
              const canAttack = fleetSummary.totalPower >= node.powerReq;
              return (
                <div
                  key={node.id}
                  className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                    !node.explored
                      ? 'border-slate-800 bg-slate-950/90 hover:border-sky-500/50'
                      : node.cleared
                      ? 'border-emerald-500/35 bg-emerald-950/20'
                      : 'border-amber-500/40 bg-slate-950/70 hover:border-amber-400'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-slate-400">
                        海域 [{node.row + 1}, {node.col + 1}]
                      </span>
                      {!node.explored ? (
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400">🌫️ 迷雾</span>
                      ) : node.cleared ? (
                        <span className="flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> 已占领
                        </span>
                      ) : (
                        <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          ⚔️ 可征战
                        </span>
                      )}
                    </div>

                    <h4 className="mt-3 flex items-center gap-1.5 text-sm font-bold text-white">
                      <MapPin className="h-4 w-4 shrink-0 text-amber-400" />
                      {node.explored ? node.name : '未知迷雾海域'}
                    </h4>
                    <p className="mt-1.5 text-xs text-slate-400">
                      {node.explored ? `战利品：${node.rewardText}` : '派遣星盘领航员驱散迷雾'}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-col gap-2 border-t border-slate-800/80 pt-2.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">
                        推荐战力 <strong className={canAttack ? 'text-emerald-300' : 'text-rose-300'}>{node.powerReq.toLocaleString()}</strong>
                      </span>
                      <span className="font-mono text-slate-500">当前 {fleetSummary.totalPower.toLocaleString()}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleInteractIsland(node)}
                      disabled={node.cleared || (node.explored && !canAttack)}
                      className={`w-full rounded-lg py-1.5 text-[11px] font-bold transition ${
                        node.cleared
                          ? 'cursor-not-allowed bg-slate-900 text-slate-500'
                          : !node.explored
                          ? 'bg-sky-500/20 text-sky-300 hover:bg-sky-500/30'
                          : canAttack
                          ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                          : 'cursor-not-allowed bg-slate-900 text-rose-300/70'
                      }`}
                    >
                      {!node.explored ? '探索海域' : node.cleared ? '已完全占领' : canAttack ? '发起讨伐 →' : '战力不足，无法讨伐'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB: GM */}
      {activeTab === 'gm' && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 lg:col-span-6">
            <div>
              <h3 className="flex items-center gap-2 text-base font-bold text-white">
                <Terminal className="h-5 w-5 text-amber-400" />
                GM 运营控制台 & 审计日志
              </h3>
              <p className="text-xs text-slate-400">
                对应 <code className="text-amber-300">gm.service.ts</code>：每次资源发放自动递增存档版本并写入审计流水。
              </p>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => handleGmGrant(10000, 500, 300, '发放新服开荒航海补给包')}
                className="rounded-xl border border-amber-500/40 bg-amber-500/15 p-3 text-left transition hover:bg-amber-500/25"
              >
                <div className="text-xs font-bold text-amber-300">🎁 新服航海补给包</div>
                <div className="mt-1 text-[11px] text-slate-300">金币 +10,000 / 海晶石 +500 / 朗姆酒 +300</div>
              </button>
              <button
                type="button"
                onClick={() => handleGmGrant(25000, 1200, 600, '全服停机维护补偿邮件')}
                className="rounded-xl border border-sky-500/40 bg-sky-500/15 p-3 text-left transition hover:bg-sky-500/25"
              >
                <div className="text-xs font-bold text-sky-300">📬 全服维护补偿邮件</div>
                <div className="mt-1 text-[11px] text-slate-300">金币 +25,000 / 海晶石 +1,200 / 朗姆酒 +600</div>
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300">
                <Users className="h-3.5 w-3.5 text-slate-400" />
                审计流水（gm_audit_logs）
              </div>
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {gmLogs.map((log) => (
                  <div key={log.id} className="space-y-1 rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-mono font-bold text-emerald-400">{log.action}</span>
                      <span className="shrink-0 font-mono text-[11px] text-slate-500">
                        v{log.versionAfter} · {log.time}
                      </span>
                    </div>
                    <p className="text-slate-300">{log.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-950 p-5 lg:col-span-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <h4 className="font-mono text-sm font-bold text-white">SaveDocument (v{saveVersion})</h4>
                  <p className="text-[11px] text-slate-400">
                    乐观锁 + SHA-256 签名结构，对应 <code className="text-amber-300">save-document.ts</code>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSaveVersion((version) => version + 1);
                    notify(`🔄 已触发 /api/game/save-sync 乐观锁同步，版本 v${saveVersion + 1}`);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/30"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  同步存档
                </button>
              </div>

              <pre className="mt-3 max-h-[360px] overflow-auto rounded-xl bg-slate-900/90 p-3.5 font-mono text-xs leading-relaxed text-emerald-300">
                {liveSaveDocumentJson}
              </pre>
            </div>

            <div className="mt-3 flex items-start gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-[11px] text-slate-400">
              <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
              优化点：羁绊与舰队战力全部由共享引擎计算，存档 JSON 随升级、编队与探索实时重算，不再出现硬编码数值漂移。
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
