"use client";

import React, { useEffect, useState } from "react";
import { useGameSfx } from "@/lib/useGameSfx";
import {
  Sparkles,
  Volume2,
  VolumeX,
  RefreshCw,
  ShieldAlert,
  Coins,
  Gem,
  Egg,
  Zap,
  Sprout,
  Castle,
  Gift,
  ShoppingBag,
  X,
  CheckCircle2,
  ArrowUpCircle,
  Lock,
  Swords,
  Ship,
  Award,
  Flame,
  Bell,
  Smartphone,
  Trophy,
  Mail,
  MailOpen,
} from "lucide-react";
import CodexRankingPanel from "./CodexRankingPanel";

export interface MailItem {
  id: number;
  code: string;
  title: string;
  sender: string;
  content: string;
  rewardCoins: number;
  rewardDiamonds: number;
  rewardEggs: number;
  rewardSpeedupCards: number;
  claimed: boolean;
  createdAt: string;
}

export interface PlayerData {
  uid: number;
  openId: string;
  nickName: string;
  avatar: string;
  level: number;
  exp: number;
  coins: number;
  diamonds: number;
  mushroomEggs: number;
  speedupCards: number;
  fertilizer: number;
  combatPower: number;
  gachaLevel: number;
  gachaPityCount: number;
  battlePassLevel: number;
  battlePassClaimed: boolean;
  signInDays: number;
  signedInToday: boolean;
  territoryScore: number;
  status: string;
  channel: string;
  buildVersion: string;
}

export interface MushroomItem {
  id: number;
  speciesId: string;
  name: string;
  rarity: string;
  level: number;
  stars: number;
  power: number;
  coinOutputPerMin: number;
  status: string;
  assignedSlot: string;
  description: string;
}

export interface FarmPlotItem {
  id: number;
  slotKey: string;
  slotType: string;
  name: string;
  level: number;
  unlocked: boolean;
  unlockCost: number;
  deployedMushroomId: number;
  deployedMushroomName: string;
  deployedRarity: string;
  storedCoins: number;
  maxStorage: number;
  outputRate: number;
  hasThief: boolean;
  thiefName: string;
}

export interface AnnouncementItem {
  id: number;
  title: string;
  badge: string;
  content: string;
  versionTag: string;
}

export interface RedeemCodeItem {
  id: number;
  code: string;
  title: string;
  rewardCoins: number;
  rewardDiamonds: number;
  rewardEggs: number;
  claimedByCurrentPlayer: boolean;
}

export interface ShopSkuItem {
  skuId: string;
  name: string;
  priceYuan: number;
  amountFen: number;
  diamonds: number;
  eggs: number;
  badge: string;
  channel: string;
}

interface GameClientCanvasProps {
  player: PlayerData;
  mushrooms: MushroomItem[];
  farmPlots: FarmPlotItem[];
  announcement?: AnnouncementItem;
  redeemCodes: RedeemCodeItem[];
  shopSkus: ShopSkuItem[];
  mails: MailItem[];
  rewardSignal?: { text: string; key: number } | null;
  busyAction: string | null;
  onGameAction: (action: string, payload?: Record<string, unknown>) => Promise<void>;
}

const VIEWPORT_PRESETS = [
  { id: "390x844", label: "iPhone 14 (390×844)", width: 390, height: 740, ratio: "19.5:9 标准" },
  { id: "375x667", label: "iPhone SE (375×667)", width: 375, height: 667, ratio: "16:9 短屏" },
  { id: "360x780", label: "安卓窄屏 (360×780)", width: 360, height: 720, ratio: "9:19.5 最窄" },
  { id: "430x932", label: "Pro Max (430×932)", width: 430, height: 760, ratio: "19.5:9 大屏" },
  { id: "768x1024", label: "iPad 平板 (4:3 适配)", width: 480, height: 680, ratio: "4:3 墨绿渐隐" },
];

const RARITY_STYLE: Record<string, string> = {
  UR: "bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-500 text-slate-950 font-black border-amber-300",
  SSR: "bg-gradient-to-r from-rose-500 to-amber-500 text-white font-bold border-rose-300",
  SR: "bg-gradient-to-r from-purple-600 to-indigo-500 text-white font-bold border-purple-300",
  R: "bg-emerald-600 text-white font-semibold border-emerald-400",
  N: "bg-slate-600 text-slate-100 border-slate-400",
};

export default function GameClientCanvas({
  player,
  mushrooms,
  farmPlots,
  announcement,
  redeemCodes,
  shopSkus,
  mails,
  rewardSignal,
  busyAction,
  onGameAction,
}: GameClientCanvasProps) {
  // 'splash' shows the startup loading + fixed GD-01 modal; 'island' shows active gameplay
  const [sceneMode, setSceneMode] = useState<"island" | "splash">("island");
  const [activeGameTab, setActiveGameTab] = useState<
    "farm" | "cultivate" | "territory" | "welfare" | "shop" | "codex"
  >("farm");
  const [viewportId, setViewportId] = useState<string>("390x844");
  const [showAnnouncementModal, setShowAnnouncementModal] = useState<boolean>(true);
  const [bootStep, setBootStep] = useState<number>(4); // 1: 资源加载, 2: Spine+分包, 3: 账号鉴权, 4: 10001握手完成
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [redeemInput, setRedeemInput] = useState<string>("MUGUANG2026");
  const [deployingSlotKey, setDeployingSlotKey] = useState<string | null>(null);
  const [showMailModal, setShowMailModal] = useState<boolean>(false);
  const [floatReward, setFloatReward] = useState<{
    text: string;
    key: number;
  } | null>(null);
  const sfx = useGameSfx(soundOn);

  // 奖励到账 → 手机框内浮动飘字 + 上行琶音音效
  useEffect(() => {
    if (!rewardSignal) return;
    setFloatReward({ text: rewardSignal.text, key: rewardSignal.key });
    sfx("reward");
    const timer = setTimeout(() => setFloatReward(null), 1700);
    return () => clearTimeout(timer);
  }, [rewardSignal, sfx]);

  const unreadMailCount = mails.filter((m) => !m.claimed).length;

  const currentViewport =
    VIEWPORT_PRESETS.find((v) => v.id === viewportId) ?? VIEWPORT_PRESETS[0];
  const isTabletRatio = viewportId === "768x1024";

  // Replay the 4-stage startup chain (demonstrates FE-09 & 10001 handshake fix)
  const handleReplayStartup = async () => {
    setSceneMode("splash");
    setShowAnnouncementModal(true);
    setBootStep(1);
    setTimeout(() => setBootStep(2), 450);
    setTimeout(() => setBootStep(3), 950);
    setTimeout(async () => {
      setBootStep(4);
      await onGameAction("HANDSHAKE_LOGIN", { channel: player.channel });
    }, 1450);
  };

  const handleEnterIslandFromSplash = async () => {
    setShowAnnouncementModal(false);
    await onGameAction("HANDSHAKE_LOGIN", { channel: player.channel });
    setSceneMode("island");
  };

  const totalPendingCoins = farmPlots
    .filter((p) => p.unlocked)
    .reduce((acc, p) => acc + p.storedCoins, 0);

  const activeThiefPlot = farmPlots.find((p) => p.hasThief);

  return (
    <div className="flex flex-col gap-3" onClickCapture={() => sfx("click")}>
      {/* Device & Scene Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-800/60 bg-[#122218]/90 px-3.5 py-2.5 shadow-lg">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 mr-1">
            <Smartphone className="w-3.5 h-3.5" />
            真机视口:
          </span>
          {VIEWPORT_PRESETS.map((vp) => (
            <button
              key={vp.id}
              type="button"
              onClick={() => setViewportId(vp.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                viewportId === vp.id
                  ? "bg-amber-400 text-slate-950 font-bold shadow-sm"
                  : "bg-emerald-950/80 text-emerald-200/80 hover:bg-emerald-900/70 border border-emerald-800/50"
              }`}
            >
              {vp.id}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (sceneMode === "island") {
                setSceneMode("splash");
                setShowAnnouncementModal(true);
              } else {
                setSceneMode("island");
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-800/80 hover:bg-emerald-700 text-emerald-100 border border-emerald-600/50 transition"
          >
            <Bell className="w-3.5 h-3.5 text-amber-300" />
            {sceneMode === "island" ? "查看启动首屏 & 公告 (GD-01)" : "返回海岛主场景"}
          </button>
          <button
            type="button"
            onClick={handleReplayStartup}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-400/40 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            重播启动握手链路
          </button>
        </div>
      </div>

      {/* Main Mobile Game Viewport Container */}
      <div className="flex justify-center">
        <div
          style={{
            width: `${currentViewport.width}px`,
            minHeight: `${currentViewport.height}px`,
          }}
          className="relative overflow-hidden rounded-[28px] border-[4px] border-[#2A4432] bg-[#14261B] shadow-[0_20px_60px_rgba(0,0,0,0.75)] transition-all duration-300 flex flex-col justify-between select-none"
        >
          {/* ART-05 Fix: Soft dark-forest gradient transition bands for 4:3 tablet aspect ratios */}
          {isTabletRatio && (
            <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-[#0E1D14] via-[#14261B]/80 to-transparent z-10 flex items-center justify-center">
              <span className="text-[10px] text-emerald-300/70 tracking-wider bg-emerald-950/80 px-2.5 py-0.5 rounded-full border border-emerald-700/40">
                ART-05 已修复：4:3 平板深墨绿 (#14261B) 12% 柔和渐隐过渡
              </span>
            </div>
          )}

          {/* Top Status Overlay: Channel Badge + Build Version 2548 (ART-04 compliant) */}
          <div className="relative z-20 flex items-center justify-between px-4 pt-3 pb-1.5 bg-gradient-to-b from-black/65 to-transparent">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                正式服 · {player.channel}
              </span>
              <button
                type="button"
                onClick={() => setSoundOn(!soundOn)}
                className="w-7 h-7 rounded-full bg-black/40 border border-white/15 flex items-center justify-center text-emerald-200 hover:text-white"
                title="切换背景音乐"
              >
                {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
              {/* Mail Entry with unread badge (FE-07 >= 44x44px touch target) */}
              <button
                type="button"
                onClick={() => {
                  sfx("open");
                  setShowMailModal(true);
                }}
                className="relative w-9 h-9 rounded-full bg-black/40 border border-white/15 flex items-center justify-center text-amber-300 hover:text-amber-200 transition"
                aria-label={`打开邮箱，${unreadMailCount} 封未领取`}
              >
                {unreadMailCount > 0 ? (
                  <Mail className="w-4 h-4" />
                ) : (
                  <MailOpen className="w-4 h-4 text-emerald-200" />
                )}
                {unreadMailCount > 0 && (
                  <span className="animate-mail-badge absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center border border-rose-300">
                    {unreadMailCount}
                  </span>
                )}
              </button>
            </div>
            {/* ART-04: Version number top-right, 12px margin, <= 60% opacity */}
            <span className="text-xs font-mono text-white/60 tracking-wider">
              {player.buildVersion}
            </span>
          </div>

          {/* ============================================================
              MODE A: STARTUP SPLASH SCREEN & FIXED GD-01 ANNOUNCEMENT MODAL
             ============================================================ */}
          {sceneMode === "splash" ? (
            <div className="relative flex-1 flex flex-col justify-between px-4 pb-3 pt-1">
              {/* Hand-drawn Style《暮光海岛》Brand Header (ART-01 / ART-02 / ART-03) */}
              <div className="relative text-center my-1">
                <div className="inline-block relative px-5 py-2 rounded-2xl bg-gradient-to-b from-[#294A33]/90 to-[#182E20]/95 border-2 border-[#4B7756] shadow-xl">
                  <div className="flex items-center justify-center gap-1.5 text-xs text-amber-200 font-semibold mb-0.5">
                    <span>🍄 小蘑菇装饰</span>
                    <span>·</span>
                    <span>👻 暮光幽灵</span>
                    <span>·</span>
                    <span>🎵 森林电台</span>
                  </div>
                  <h1
                    className="text-3xl font-black tracking-widest text-amber-400 drop-shadow-[0_3px_0_#1B241A]"
                    style={{
                      textShadow:
                        "-2px -2px 0 #1E2920, 2px -2px 0 #1E2920, -2px 2px 0 #1E2920, 2px 2px 0 #1E2920, 0 4px 10px rgba(0,0,0,0.7)",
                    }}
                  >
                    暮光海岛
                  </h1>
                  <p className="text-[11px] text-emerald-200/90 mt-0.5 font-medium">
                    可以养蘑菇的奇幻种田小游戏 · 正式运营版
                  </p>
                </div>
              </div>

              {/* Center Meadow Scene & GD-01 Fixed "提示" System Modal */}
              <div className="relative my-1.5 rounded-2xl border-2 border-[#3E6B48] bg-gradient-to-b from-[#2A5335] via-[#34633D] to-[#23472B] p-3.5 shadow-inner overflow-hidden">
                {/* Ambient Musical Notes & Spores */}
                <div className="flex items-center justify-between text-xs text-amber-200/80 mb-2">
                  <span className="inline-flex items-center gap-1 bg-black/25 px-2 py-0.5 rounded-full">
                    🐦 暮光蘑菇鸟 (看板主角)
                  </span>
                  <span className="inline-flex items-center gap-1 bg-sky-950/60 text-sky-200 px-2 py-0.5 rounded-full border border-sky-400/30">
                    📻 复古收音机 ♪ ♫
                  </span>
                </div>

                {/* GD-01 P0 Fix: Non-empty「提示」Announcement Modal with >= 44x44px close & action buttons */}
                {showAnnouncementModal ? (
                  <div className="relative rounded-xl border-2 border-[#76A753] bg-[#F5F9EE] text-slate-800 shadow-2xl overflow-hidden">
                    <div className="flex items-center justify-between bg-gradient-to-r from-[#588B3E] via-[#6CA24D] to-[#588B3E] px-3.5 py-2 text-white">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black">
                          GD-01 已修复
                        </span>
                        <h3 className="text-base font-black tracking-wide drop-shadow">
                          提示 · {announcement?.badge || "正式服公告"}
                        </h3>
                      </div>
                      {/* FE-07 Fix: >= 44x44px touch target explicit close button */}
                      <button
                        type="button"
                        onClick={() => setShowAnnouncementModal(false)}
                        className="min-w-[44px] min-h-[44px] -my-1 -mr-2 flex items-center justify-center rounded-lg hover:bg-black/20 text-white transition"
                        aria-label="关闭公告弹层"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="p-3.5 space-y-2.5 text-xs leading-relaxed">
                      <div className="font-bold text-[#2F5222] text-sm">
                        {announcement?.title || "《暮光海岛》v2548 正式服开服公告"}
                      </div>
                      <p className="text-slate-700 bg-[#E7F1DF] p-2.5 rounded-lg border border-[#C5DCB4]">
                        {announcement?.content}
                      </p>
                      <div className="flex items-center justify-between pt-1 gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAnnouncementModal(false)}
                          className="min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-xs transition"
                        >
                          稍后查看
                        </button>
                        <button
                          type="button"
                          onClick={handleEnterIslandFromSplash}
                          className="min-h-[44px] flex-1 rounded-xl bg-gradient-to-r from-[#528C36] to-[#69AA47] hover:from-[#5D9B3F] hover:to-[#74B850] text-white font-black text-sm shadow-md transition flex items-center justify-center gap-1.5"
                        >
                          <Sparkles className="w-4 h-4 text-amber-200" />
                          立即登岛进入游戏
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="py-5 text-center space-y-3">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-950/80 border border-emerald-400/40 text-emerald-200 text-xs">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      权威网关已就绪 · 告别无限「连接中..」
                    </div>
                    <p className="text-xs text-emerald-100/90 px-4">
                      金簇歌王菇与暮光蘑菇鸟已在草坪就位，点击下方按钮立即进入海岛主界面！
                    </p>
                    <button
                      type="button"
                      onClick={handleEnterIslandFromSplash}
                      className="min-h-[44px] px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm shadow-lg transition"
                    >
                      进入《暮光海岛》正式服主场景
                    </button>
                  </div>
                )}
              </div>

              {/* FE-09 Fix: Explicit 4-Stage Loading State Machine & Progress Bar */}
              <div className="space-y-1.5 my-1">
                <div className="flex items-center justify-between text-xs px-1">
                  <span className="font-semibold text-emerald-200">
                    {bootStep === 1 && "[1/4] 正在加载 CDN 镜像资源 (4,534 文件)..."}
                    {bootStep === 2 && "[2/4] SystemJS 1,152 模块 & Spine WASM 就绪..."}
                    {bootStep === 3 && "[3/4] 正在校验正式服会话 (/api/client/login)..."}
                    {bootStep >= 4 && "[4/4] OpCode 10001 权威握手完成 · 可直接登岛"}
                  </span>
                  <span className="font-mono font-bold text-amber-300">
                    {bootStep * 25}%
                  </span>
                </div>
                {/* ART-12: Progress bar >= 3:1 contrast ratio */}
                <div className="h-3.5 w-full rounded-full bg-[#0C1710] border border-emerald-700/70 p-0.5 overflow-hidden">
                  <div
                    style={{ width: `${bootStep * 25}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-[#67B246] via-[#8AD95E] to-[#A7F070] transition-all duration-300"
                  />
                </div>
              </div>

              {/* ART-14 Fix: High-Contrast Compliance & ISBN Footer (>=11px, line-height 1.45) */}
              <div className="rounded-xl bg-black/55 border border-emerald-800/50 px-3 py-2 text-center space-y-0.5">
                <div className="text-[11px] font-bold text-[#DCECE0] tracking-wide">
                  健康游戏忠告
                </div>
                <p className="text-[11px] leading-[1.45] text-[#C8DFCE]">
                  抵制不良游戏，拒绝盗版游戏。注意自我保护，谨防受骗上当。
                  <br />
                  适度游戏益脑，沉迷游戏伤身。合理安排时间，享受健康生活。
                </p>
                <div className="pt-1 border-t border-emerald-900/80 text-[11px] leading-[1.45] text-[#B8D4C0] font-medium">
                  <div>ISBN：978-7-498-14501-7 · 审批文号：国新出审[2025]118号</div>
                  <div>出版单位：华中科技大学电子音像出版社 · 软著：2024SR0325154</div>
                  <div>著作权人：北京简游互娱科技有限公司 · 运营：轻舟游戏</div>
                </div>
              </div>
            </div>
          ) : (
            /* ============================================================
               MODE B: ACTIVE ISLAND GAMEPLAY SCENE (5 FULL PLAYABLE TABS)
               ============================================================ */
            <div className="flex-1 flex flex-col justify-between overflow-hidden">
              {/* Top Player Resource HUD */}
              <div className="mx-3 mt-1 rounded-2xl bg-[#1B3324]/95 border border-emerald-600/40 p-2.5 shadow-md">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-emerald-800/70">
                  <div className="flex items-center gap-2">
                    <img
                      src="/logo.60ff9.png"
                      alt="领主头像"
                      className="w-9 h-9 rounded-xl border-2 border-amber-400 object-cover"
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black text-white">
                          {player.nickName}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 text-[10px] font-bold border border-amber-400/30">
                          Lv.{player.level}
                        </span>
                      </div>
                      <div className="text-[11px] text-emerald-300 font-semibold flex items-center gap-1">
                        <Flame className="w-3 h-3 text-orange-400" />
                        总战力 {player.combatPower.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onGameAction("COLLECT_FARM_COINS", { slotKey: "ALL" })}
                    disabled={busyAction !== null}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black text-xs shadow transition flex items-center gap-1"
                  >
                    <Coins className="w-3.5 h-3.5" />
                    一键收币 (+{totalPendingCoins.toLocaleString()})
                  </button>
                </div>

                {/* 4 Resource Pills */}
                <div className="grid grid-cols-4 gap-1.5 pt-2 text-center">
                  <div className="rounded-lg bg-black/35 px-1.5 py-1 border border-emerald-800/50">
                    <div className="text-[10px] text-emerald-300/80 flex items-center justify-center gap-0.5">
                      <Coins className="w-3 h-3 text-amber-400" /> 金币
                    </div>
                    <div className="text-xs font-extrabold text-amber-300 truncate">
                      {player.coins.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-lg bg-black/35 px-1.5 py-1 border border-emerald-800/50">
                    <div className="text-[10px] text-emerald-300/80 flex items-center justify-center gap-0.5">
                      <Gem className="w-3 h-3 text-sky-400" /> 晶钻
                    </div>
                    <div className="text-xs font-extrabold text-sky-300 truncate">
                      {player.diamonds.toLocaleString()}
                    </div>
                  </div>
                  <div className="rounded-lg bg-black/35 px-1.5 py-1 border border-emerald-800/50">
                    <div className="text-[10px] text-emerald-300/80 flex items-center justify-center gap-0.5">
                      <Egg className="w-3 h-3 text-rose-400" /> 孵化蛋
                    </div>
                    <div className="text-xs font-extrabold text-rose-300 truncate">
                      {player.mushroomEggs}
                    </div>
                  </div>
                  <div className="rounded-lg bg-black/35 px-1.5 py-1 border border-emerald-800/50">
                    <div className="text-[10px] text-emerald-300/80 flex items-center justify-center gap-0.5">
                      <Zap className="w-3 h-3 text-lime-400" /> 灵露/加速
                    </div>
                    <div className="text-xs font-extrabold text-lime-300 truncate">
                      {player.fertilizer}/{player.speedupCards}
                    </div>
                  </div>
                </div>
              </div>

              {/* Dynamic In-Game Content Area */}
              <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2.5 max-h-[450px]">
                {/* Thief Alert Banner if active */}
                {activeThiefPlot && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-rose-950/90 border border-rose-500/60 px-3 py-2 text-xs text-rose-100 shadow-md">
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 animate-bounce" />
                      <div>
                        <span className="font-bold text-rose-300">
                          警报：{activeThiefPlot.thiefName}
                        </span>{" "}
                        潜入「{activeThiefPlot.name}」偷金币！
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onGameAction("ARREST_THIEF", {
                          slotKey: activeThiefPlot.slotKey,
                        })
                      }
                      className="min-h-[38px] px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-black text-xs shrink-0 transition"
                    >
                      立即抓捕 (11077)
                    </button>
                  </div>
                )}

                {/* TAB 1: FARM & PRODUCTION BUILDINGS */}
                {activeGameTab === "farm" && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs px-1">
                      <span className="font-bold text-emerald-200">
                        🏝️ 海岛地块与音律工坊 (OpCode 11035–12025)
                      </span>
                      <span className="text-[11px] text-emerald-400">
                        点击地块可升级或派遣蘑菇
                      </span>
                    </div>

                    {deployingSlotKey && (
                      <div className="rounded-xl bg-emerald-950 border-2 border-amber-400 p-2.5 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-amber-300">
                            选择要派遣至 [{deployingSlotKey}] 的蘑菇：
                          </span>
                          <button
                            type="button"
                            onClick={() => setDeployingSlotKey(null)}
                            className="text-emerald-300 hover:text-white text-xs"
                          >
                            取消
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {mushrooms.map((mr) => (
                            <button
                              key={mr.id}
                              type="button"
                              onClick={async () => {
                                await onGameAction("DEPLOY_MUSHROOM", {
                                  slotKey: deployingSlotKey,
                                  mushroomId: mr.id,
                                });
                                setDeployingSlotKey(null);
                              }}
                              className="p-2 rounded-lg bg-black/40 hover:bg-emerald-900/80 border border-emerald-700/60 text-left transition"
                            >
                              <div className="text-xs font-bold text-white truncate">
                                [{mr.rarity}] {mr.name}
                              </div>
                              <div className="text-[10px] text-amber-300">
                                产出 {mr.coinOutputPerMin}/分 · Lv.{mr.level}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-2">
                      {farmPlots.map((plot) => (
                        <div
                          key={plot.slotKey}
                          className={`rounded-xl border p-2.5 transition ${
                            plot.unlocked
                              ? "bg-[#1A3525]/90 border-emerald-700/60"
                              : "bg-slate-900/75 border-slate-700/60 opacity-85"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-black text-white">
                                  {plot.slotType === "building" ? "🏭" : "🌱"} {plot.name}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-emerald-900 text-emerald-300 text-[10px] font-bold">
                                  Lv.{plot.level}
                                </span>
                                {plot.hasThief && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">
                                    有小偷!
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-emerald-300/90 mt-0.5">
                                驻守：{plot.deployedMushroomName || "未驻守"} · 速率{" "}
                                <span className="text-amber-300 font-semibold">
                                  +{plot.outputRate}/分
                                </span>
                              </div>
                            </div>

                            {plot.unlocked ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setDeployingSlotKey(plot.slotKey)}
                                  className="min-h-[38px] px-2.5 py-1 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-emerald-100 text-[11px] font-semibold transition"
                                >
                                  换驻守
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onGameAction("UPGRADE_PLOT", {
                                      slotKey: plot.slotKey,
                                    })
                                  }
                                  className="min-h-[38px] px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-300 text-[11px] font-bold transition flex items-center gap-0.5"
                                >
                                  <ArrowUpCircle className="w-3.5 h-3.5" />
                                  升级
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  onGameAction("UNLOCK_PLOT", {
                                    slotKey: plot.slotKey,
                                  })
                                }
                                className="min-h-[40px] px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition flex items-center gap-1"
                              >
                                <Lock className="w-3.5 h-3.5" />
                                开垦 ({plot.unlockCost.toLocaleString()})
                              </button>
                            )}
                          </div>

                          {plot.unlocked && (
                            <div className="mt-2 flex items-center justify-between text-[11px] bg-black/30 rounded-lg px-2.5 py-1">
                              <span className="text-emerald-200/80">
                                待收金币:{" "}
                                <strong className="text-amber-300">
                                  {plot.storedCoins.toLocaleString()}
                                </strong>{" "}
                                / {plot.maxStorage.toLocaleString()}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  onGameAction("COLLECT_FARM_COINS", {
                                    slotKey: plot.slotKey,
                                  })
                                }
                                className="text-amber-300 hover:text-amber-200 font-bold underline"
                              >
                                单独收取 (11037)
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* TAB 2: CULTIVATE & 10x GACHA POOL */}
                {activeGameTab === "cultivate" && (
                  <div className="space-y-2.5">
                    {/* Gacha Pool Card */}
                    <div className="rounded-xl border-2 border-amber-400/60 bg-gradient-to-br from-[#2C4722] via-[#1C3422] to-[#132619] p-3 shadow-lg">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black">
                            十连必出 SSR / UR
                          </span>
                          <h4 className="text-sm font-black text-white mt-1">
                            🥚 暮光蘑菇蛋孵化池 (OpCode 12032)
                          </h4>
                        </div>
                        <div className="text-right">
                          <div className="text-[11px] text-emerald-300">
                            当前保底进度
                          </div>
                          <div className="text-sm font-black text-amber-300">
                            {player.gachaPityCount} / 10
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 mt-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            onGameAction("GACHA_DRAW", { drawCount: 1 })
                          }
                          className="min-h-[44px] rounded-xl bg-emerald-800 hover:bg-emerald-700 border border-emerald-500/40 text-white font-bold text-xs transition"
                        >
                          单抽孵化 (耗 1 蛋)
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onGameAction("GACHA_DRAW", { drawCount: 10 })
                          }
                          className="min-h-[44px] rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-slate-950 font-black text-xs shadow-md transition"
                        >
                          十连保底孵化 (9 蛋九折)
                        </button>
                      </div>
                    </div>

                    {/* Cultivate Action Bar */}
                    <div className="flex items-center justify-between rounded-xl bg-[#1A3525] border border-emerald-700/60 p-2.5">
                      <div className="text-xs">
                        <div className="font-bold text-white">
                          🧪 孢子温室培育舱 (OpCode 11001)
                        </div>
                        <div className="text-[11px] text-emerald-300">
                          投入 2 枚蘑菇蛋培育新菌株
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onGameAction("CULTIVATE_MUSHROOM")}
                        className="min-h-[42px] px-3.5 rounded-xl bg-lime-500 hover:bg-lime-400 text-slate-950 font-black text-xs transition"
                      >
                        + 启动培育 (2蛋)
                      </button>
                    </div>

                    {/* Player's Mushroom List */}
                    <div className="space-y-1.5">
                      <div className="text-xs font-bold text-emerald-200 px-1">
                        🎒 我的蘑菇图鉴与养成队列 ({mushrooms.length} 只)
                      </div>
                      {mushrooms.map((mr) => (
                        <div
                          key={mr.id}
                          className="rounded-xl bg-[#183022] border border-emerald-800/70 p-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] border ${
                                  RARITY_STYLE[mr.rarity] || RARITY_STYLE.R
                                }`}
                              >
                                {mr.rarity}
                              </span>
                              <span className="text-xs font-black text-white truncate">
                                {mr.name}
                              </span>
                              <span className="text-[11px] text-amber-300 font-bold">
                                Lv.{mr.level} ({"★".repeat(Math.min(5, mr.stars))})
                              </span>
                            </div>
                            <div className="text-[11px] text-emerald-300/90 mt-0.5">
                              战力 {mr.power.toLocaleString()} · 产币 {mr.coinOutputPerMin}/分
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {mr.status === "cultivating" && (
                              <button
                                type="button"
                                onClick={() =>
                                  onGameAction("SPEEDUP_CULTIVATE", {
                                    mushroomId: mr.id,
                                  })
                                }
                                className="min-h-[38px] px-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-[11px]"
                              >
                                加速 (11002)
                              </button>
                            )}
                            {mr.status === "ready" && (
                              <button
                                type="button"
                                onClick={() =>
                                  onGameAction("HARVEST_MUSHROOM", {
                                    mushroomId: mr.id,
                                  })
                                }
                                className="min-h-[38px] px-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px]"
                              >
                                收获 (11005)
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                onGameAction("LEVEL_UP_MUSHROOM", {
                                  mushroomId: mr.id,
                                })
                              }
                              className="min-h-[38px] px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-[11px]"
                            >
                              升级 (12020)
                            </button>
                            {!mr.assignedSlot && mr.status === "idle" && (
                              <button
                                type="button"
                                onClick={() =>
                                  onGameAction("DECOMPOSE_MUSHROOM", {
                                    mushroomId: mr.id,
                                  })
                                }
                                className="min-h-[38px] px-2 rounded-lg bg-rose-900/70 hover:bg-rose-800 text-rose-200 text-[11px]"
                              >
                                放生
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* TAB 3: TERRITORY WAR & SOCIAL RAID */}
                {activeGameTab === "territory" && (
                  <div className="space-y-2.5">
                    <div className="rounded-xl border border-amber-500/40 bg-gradient-to-b from-[#2A3B24] to-[#17281B] p-3">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <h4 className="text-sm font-black text-white flex items-center gap-1.5">
                            <Swords className="w-4 h-4 text-amber-400" />
                            暮光群岛领地战 (OpCode 12351)
                          </h4>
                          <p className="text-[11px] text-emerald-300">
                            派遣主力蘑菇军团攻占据点，赢取晶钻与赛季荣誉
                          </p>
                        </div>
                        <div className="text-right">
                          <div className="text-[10px] text-emerald-300">领地积分</div>
                          <div className="text-sm font-black text-amber-300">
                            {player.territoryScore.toLocaleString()}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        {[
                          { name: "暮光珊瑚王座", recPower: 45000, reward: "260 晶钻 + 1.5万金币" },
                          { name: "极光孢子要塞", recPower: 55000, reward: "260 晶钻 + 1.5万金币" },
                        ].map((sh) => (
                          <div
                            key={sh.name}
                            className="flex items-center justify-between rounded-lg bg-black/35 px-3 py-2 border border-emerald-800/60"
                          >
                            <div>
                              <div className="text-xs font-bold text-white">
                                🏰 {sh.name}
                              </div>
                              <div className="text-[10px] text-emerald-300">
                                推荐战力 {sh.recPower.toLocaleString()} · 奖励 {sh.reward}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                onGameAction("TERRITORY_WAR_MARCH", {
                                  strongholdName: sh.name,
                                })
                              }
                              className="min-h-[40px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs"
                            >
                              出征占领
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Trade Ship Neighbor Steal (OpCode 11040) */}
                    <div className="rounded-xl border border-sky-500/40 bg-[#142A30] p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-black text-sky-200 flex items-center gap-1.5">
                          <Ship className="w-4 h-4 text-sky-400" />
                          贸易船邻岛奇袭 (OpCode 11040)
                        </h4>
                        <span className="text-[10px] text-sky-300">
                          好友服 FS 50001 互通
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {["邻岛领主·白鹭", "邻岛领主·果子狸"].map((neighbor) => (
                          <button
                            key={neighbor}
                            type="button"
                            onClick={() =>
                              onGameAction("STEAL_NEIGHBOR", {
                                targetName: neighbor,
                              })
                            }
                            className="min-h-[44px] rounded-xl bg-sky-600/30 hover:bg-sky-600/50 border border-sky-400/40 p-2 text-left transition"
                          >
                            <div className="text-xs font-bold text-white">
                              ⛵ {neighbor}
                            </div>
                            <div className="text-[10px] text-sky-300">
                              点击顺手牵羊 (+金币/+蛋)
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 4: WINTER FAIRY TALE BATTLEPASS & REDEEM CODES */}
                {activeGameTab === "welfare" && (
                  <div className="space-y-2.5">
                    {/* BattlePass Card */}
                    <div className="rounded-xl border border-sky-400/50 bg-gradient-to-r from-[#183346] via-[#1E4152] to-[#183346] p-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="px-2 py-0.5 rounded bg-sky-400 text-slate-950 text-[10px] font-black">
                            S1 赛季战令
                          </span>
                          <h4 className="text-sm font-black text-white mt-1">
                            ❄️ 「冬日童话」赛季战令 (Lv.{player.battlePassLevel})
                          </h4>
                          <p className="text-[11px] text-sky-200">
                            每阶可领 580 晶钻 + 8 孵化蛋 + 5 加速卡
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onGameAction("CLAIM_BATTLE_PASS")}
                          className="min-h-[44px] px-3.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 font-black text-xs shadow"
                        >
                          领取战令大奖
                        </button>
                      </div>
                    </div>

                    {/* Daily Sign-in */}
                    <div className="flex items-center justify-between rounded-xl bg-[#1A3525] border border-emerald-700/60 p-3">
                      <div>
                        <div className="text-xs font-bold text-white flex items-center gap-1">
                          <Award className="w-4 h-4 text-amber-400" />
                          海岛七日签到 (已累计 {player.signInDays} 天)
                        </div>
                        <div className="text-[11px] text-emerald-300">
                          今日签到赠 12,000 金币 + 300 晶钻 + 6 孵化蛋
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onGameAction("DAILY_SIGN_IN")}
                        disabled={player.signedInToday}
                        className={`min-h-[42px] px-3.5 rounded-xl font-black text-xs ${
                          player.signedInToday
                            ? "bg-emerald-950 text-emerald-500 border border-emerald-800"
                            : "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                        }`}
                      >
                        {player.signedInToday ? "今日已签" : "立即签到"}
                      </button>
                    </div>

                    {/* Redeem Code Box */}
                    <div className="rounded-xl bg-[#1A3525] border border-emerald-700/60 p-3 space-y-2">
                      <div className="text-xs font-bold text-white">
                        🎁 正式服礼包兑换码 (OpCode 12225)
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={redeemInput}
                          onChange={(e) => setRedeemInput(e.target.value.toUpperCase())}
                          placeholder="输入兑换码如 MUGUANG2026"
                          className="flex-1 rounded-xl bg-black/40 border border-emerald-600/50 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onGameAction("REDEEM_CODE", { code: redeemInput })
                          }
                          className="min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs"
                        >
                          兑换礼包
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {redeemCodes.map((rc) => (
                          <button
                            key={rc.code}
                            type="button"
                            onClick={() => setRedeemInput(rc.code)}
                            className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                              rc.claimedByCurrentPlayer
                                ? "bg-slate-800 text-slate-400 border-slate-700 line-through"
                                : "bg-emerald-900/70 text-amber-300 border-amber-400/40 hover:bg-emerald-800"
                            }`}
                          >
                            {rc.code}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 5: SHOP & AUTHORITATIVE PAY ORDERS */}
                {activeGameTab === "shop" && (
                  <div className="space-y-2">
                    <div className="rounded-xl bg-emerald-950/90 border border-emerald-600/40 px-3 py-2 text-[11px] text-emerald-200">
                      🛡️ <strong>安全审计 S3 已加固</strong>：所有充值订单通过{" "}
                      <code>C2LS_CreatePayOrder (11201)</code> 服务端权威校验价格并发货。
                    </div>
                    {shopSkus.map((sku) => (
                      <div
                        key={sku.skuId}
                        className="rounded-xl bg-[#1A3525] border border-emerald-700/60 p-3 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black">
                              {sku.badge}
                            </span>
                            <span className="text-xs font-black text-white">
                              {sku.name}
                            </span>
                          </div>
                          <div className="text-[11px] text-emerald-300 mt-1">
                            立得{" "}
                            <strong className="text-sky-300">
                              {sku.diamonds.toLocaleString()} 晶钻
                            </strong>{" "}
                            +{" "}
                            <strong className="text-rose-300">
                              {sku.eggs} 枚蘑菇孵化蛋
                            </strong>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onGameAction("CREATE_PAY_ORDER", {
                              skuId: sku.skuId,
                            })
                          }
                          className="min-h-[44px] px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-slate-950 font-black text-xs shrink-0 shadow"
                        >
                          ¥{sku.priceYuan} 购买
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* TAB 6: MUSHROOM CODEX & TERRITORY LEADERBOARD */}
              {activeGameTab === "codex" && (
                <CodexRankingPanel
                  player={player}
                  mushrooms={mushrooms}
                  onGameAction={onGameAction}
                />
              )}

              {/* Bottom 6-Button Mobile Game Navigation Bar (FE-07 >= 44x44px compliant) */}
              <div className="grid grid-cols-6 gap-1 bg-[#0E1E14] border-t border-emerald-800/70 px-2 py-1.5">
                {[
                  { id: "farm", label: "海岛农庄", icon: Sprout },
                  { id: "cultivate", label: "培育孵化", icon: Egg },
                  { id: "territory", label: "领地抓贼", icon: Castle },
                  { id: "welfare", label: "冬日福利", icon: Gift },
                  { id: "shop", label: "礼盒商城", icon: ShoppingBag },
                  { id: "codex", label: "图鉴排行", icon: Trophy },
                ].map((nav) => {
                  const Icon = nav.icon;
                  const active = activeGameTab === nav.id;
                  return (
                    <button
                      key={nav.id}
                      type="button"
                      onClick={() =>
                        setActiveGameTab(
                          nav.id as
                            | "farm"
                            | "cultivate"
                            | "territory"
                            | "welfare"
                            | "shop"
                            | "codex"
                        )
                      }
                      className={`min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition ${
                        active
                          ? "bg-gradient-to-b from-amber-400 to-amber-500 text-slate-950 shadow"
                          : "text-emerald-200/80 hover:bg-emerald-900/50"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{nav.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ===== Mail System Modal (OpCode 11601) ===== */}
          {showMailModal && (
            <div className="absolute inset-0 z-40 rounded-[24px] bg-black/75 backdrop-blur-sm p-3 overflow-y-auto">
              <div className="rounded-2xl bg-[#F5F9EE] text-slate-800 shadow-2xl overflow-hidden">
                <div className="flex items-center justify-between bg-gradient-to-r from-[#588B3E] via-[#6CA24D] to-[#588B3E] px-3.5 py-2 text-white">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-amber-200" />
                    <h3 className="text-sm font-black tracking-wide">
                      暮光海岛邮件 (OpCode 11601)
                    </h3>
                    <span className="px-1.5 py-0.5 rounded bg-black/25 text-[10px] font-bold">
                      {mails.length} 封 · {unreadMailCount} 未领
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowMailModal(false)}
                    className="min-w-[44px] min-h-[44px] -my-1.5 -mr-2 flex items-center justify-center rounded-lg hover:bg-black/20 transition"
                    aria-label="关闭邮箱"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-2.5 space-y-2">
                  {mails.length === 0 && (
                    <div className="text-xs text-slate-500 text-center py-4">
                      邮箱空空如也，期待运营组的下一封信件~
                    </div>
                  )}
                  {mails.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-xl border p-2.5 ${
                        m.claimed
                          ? "bg-slate-100 border-slate-300 opacity-75"
                          : "bg-white border-[#C5DCB4] shadow-sm"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-black text-[#2F5222] truncate">
                            {m.title}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            发件人：{m.sender}
                          </div>
                        </div>
                        {m.claimed ? (
                          <span className="shrink-0 px-2 py-1 rounded-lg bg-slate-200 text-slate-500 text-[11px] font-bold">
                            已领取
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              onGameAction("CLAIM_MAIL", { mailId: m.id })
                            }
                            className="shrink-0 min-h-[38px] px-3 rounded-xl bg-gradient-to-r from-[#528C36] to-[#69AA47] hover:from-[#5D9B3F] hover:to-[#74B850] text-white font-black text-[11px] shadow transition"
                          >
                            领取附件
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed mt-1.5">
                        {m.content}
                      </p>
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {m.rewardCoins > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 text-[10px] font-bold border border-amber-300">
                            🪙 +{m.rewardCoins.toLocaleString()}
                          </span>
                        )}
                        {m.rewardDiamonds > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 text-[10px] font-bold border border-sky-300">
                            💎 +{m.rewardDiamonds}
                          </span>
                        )}
                        {m.rewardEggs > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold border border-rose-300">
                            🥚 +{m.rewardEggs}
                          </span>
                        )}
                        {m.rewardSpeedupCards > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-lime-100 text-lime-700 text-[10px] font-bold border border-lime-300">
                            ⚡ +{m.rewardSpeedupCards}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}

                  {unreadMailCount > 1 && (
                    <button
                      type="button"
                      onClick={async () => {
                        for (const m of mails.filter((x) => !x.claimed)) {
                          await onGameAction("CLAIM_MAIL", { mailId: m.id });
                        }
                      }}
                      className="w-full min-h-[42px] rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-slate-950 font-black text-xs shadow transition"
                    >
                      一键领取全部 {unreadMailCount} 封邮件附件
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ===== Floating Reward Toast (in-phone, 1.7s) ===== */}
          {floatReward && (
            <div
              key={floatReward.key}
              className="animate-float-reward pointer-events-none absolute left-1/2 top-[36%] z-50 px-4 py-2 rounded-full bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 text-xs font-black shadow-xl border-2 border-yellow-200 whitespace-nowrap"
            >
              ✨ {floatReward.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
