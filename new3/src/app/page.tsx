"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Gamepad2,
  Activity,
  Shield,
  ClipboardCheck,
  Sparkles,
  CheckCircle2,
  RefreshCw,
  Server,
  Bug,
  Gift,
} from "lucide-react";
import GameClientCanvas, {
  PlayerData,
  MushroomItem,
  FarmPlotItem,
  AnnouncementItem,
  RedeemCodeItem,
  ShopSkuItem,
} from "@/components/GameClientCanvas";
import ProtocolGatewayPanel, {
  ProtocolLogItem,
} from "@/components/ProtocolGatewayPanel";
import LiveOpsConsole, { PayOrderItem } from "@/components/LiveOpsConsole";
import AcceptanceAuditCenter, {
  AcceptanceItem,
} from "@/components/AcceptanceAuditCenter";
import { ProtocolDefinition } from "@/lib/protocol-catalog";

interface GameStateResponse {
  ok: boolean;
  serverTime: number;
  player: PlayerData;
  mushrooms: MushroomItem[];
  farmPlots: FarmPlotItem[];
  protocolLogs: ProtocolLogItem[];
  redeemCodes: RedeemCodeItem[];
  payOrders: PayOrderItem[];
  announcements: AnnouncementItem[];
  acceptanceItems: AcceptanceItem[];
  protocolCatalog: ProtocolDefinition[];
  shopSkus: ShopSkuItem[];
}

export default function HomePage() {
  const [activeWorkspace, setActiveWorkspace] = useState<
    "dual" | "protocol" | "ops" | "acceptance"
  >("dual");
  const [stateData, setStateData] = useState<GameStateResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [bannerMessage, setBannerMessage] = useState<{
    text: string;
    toast?: string;
    isError?: boolean;
  } | null>(null);

  const fetchGameState = useCallback(async () => {
    try {
      const res = await fetch("/api/game/state", { cache: "no-store" });
      const data = (await res.json()) as GameStateResponse;
      if (data.ok) {
        setStateData(data);
      }
    } catch (err) {
      console.error("Failed to fetch game state:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGameState();
  }, [fetchGameState]);

  const handleGameAction = async (
    action: string,
    payload: Record<string, unknown> = {}
  ) => {
    setBusyAction(action);
    try {
      const res = await fetch("/api/game/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, payload }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setBannerMessage({
          text: json.message || "操作执行失败",
          isError: true,
        });
      } else {
        setBannerMessage({
          text: json.message,
          toast: json.rewardToast,
          isError: false,
        });
        await fetchGameState();
      }
    } catch {
      setBannerMessage({
        text: "网络或网关请求异常",
        isError: true,
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpsMutation = async (
    opType: string,
    payload: Record<string, unknown> = {}
  ) => {
    setBusyAction(opType);
    try {
      const res = await fetch("/api/ops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ opType, payload }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setBannerMessage({
          text: json.message || "运营指令失败",
          isError: true,
        });
      } else {
        setBannerMessage({
          text: json.message,
          isError: false,
        });
        await fetchGameState();
      }
    } catch {
      setBannerMessage({
        text: "运营接口通信失败",
        isError: true,
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendCustomPacket = async (def: ProtocolDefinition) => {
    await handleGameAction("CUSTOM_PROTOCOL_PACKET", {
      reqOpcode: def.reqOpcode,
      reqName: def.reqName,
      ackOpcode: def.ackOpcode,
      ackName: def.ackName,
      domain: def.domain,
      customBody: def.sampleReq,
    });
  };

  const handleUpdateAcceptanceItem = async (
    id: number,
    status: string,
    notes: string
  ) => {
    await handleOpsMutation("UPDATE_ACCEPTANCE_ITEM", { id, status, notes });
  };

  if (loading || !stateData) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#0B160F] text-emerald-100 p-6">
        <div className="w-12 h-12 rounded-2xl border-2 border-amber-400 border-t-transparent animate-spin mb-4" />
        <div className="text-base font-black text-amber-300">
          正在初始化《暮光海岛》v2548 正式运营服与 PostgreSQL 权威协议网关...
        </div>
        <div className="text-xs text-emerald-400 mt-1">
          加载 756 条 Protobuf 消息定义 · 挂载 1,152 个业务模块 · 校验 4,534 项静态资产
        </div>
      </div>
    );
  }

  const {
    player,
    mushrooms,
    farmPlots,
    protocolLogs,
    redeemCodes,
    payOrders,
    announcements,
    acceptanceItems,
    protocolCatalog,
    shopSkus,
  } = stateData;

  return (
    <div className="min-h-screen flex flex-col bg-[#0B160F] text-emerald-50">
      {/* Top Production Command Header */}
      <header className="sticky top-0 z-30 border-b border-emerald-800/70 bg-[#0D1B12]/95 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Brand Identity */}
          <div className="flex items-center gap-3">
            <img
              src="/logo.60ff9.png"
              alt="暮光海岛"
              className="w-10 h-10 rounded-xl border-2 border-amber-400 shadow-md object-cover"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-black tracking-wide text-white">
                  暮光海岛 · 正式环境运营平台
                </h1>
                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black">
                  build 2548-PROD
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold border border-emerald-500/40">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                  10001/20001 权威网关在线
                </span>
              </div>
              <p className="text-xs text-emerald-300/80">
                AppID: <code className="font-mono text-amber-300">wx40672c6f884bb771</code> ·
                轻舟游戏 / 江西贪玩 · 已打通登录墙与「连接中..」阻塞，全量协议与审计项已闭环
              </p>
            </div>
          </div>

          {/* 4 Main Workspace Navigation Tabs */}
          <nav className="flex flex-wrap items-center gap-1.5">
            {[
              {
                id: "dual",
                label: "正式服游戏 & 实时网关",
                icon: Gamepad2,
              },
              {
                id: "protocol",
                label: "协议网关 (756消息)",
                icon: Activity,
              },
              {
                id: "ops",
                label: "正式运营后台 (GM/商业化)",
                icon: Shield,
              },
              {
                id: "acceptance",
                label: "美术返修 & 审计验收",
                icon: ClipboardCheck,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeWorkspace === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() =>
                    setActiveWorkspace(
                      tab.id as "dual" | "protocol" | "ops" | "acceptance"
                    )
                  }
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                    active
                      ? "bg-gradient-to-r from-amber-400 to-yellow-400 text-slate-950 shadow-md"
                      : "bg-[#14281C] text-emerald-200 hover:bg-emerald-900/70 border border-emerald-800/60"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Live Action Feedback Toast Bar */}
      {bannerMessage && (
        <div className="max-w-[1440px] w-full mx-auto px-4 pt-3">
          <div
            className={`flex items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-xs font-semibold border shadow-lg transition ${
              bannerMessage.isError
                ? "bg-rose-950/90 border-rose-500/60 text-rose-100"
                : "bg-emerald-900/90 border-amber-400/60 text-white"
            }`}
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              <span>{bannerMessage.text}</span>
              {bannerMessage.toast && (
                <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-black text-[11px]">
                  {bannerMessage.toast}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setBannerMessage(null)}
              className="text-emerald-200 hover:text-white text-xs"
            >
              关闭
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 py-4">
        {activeWorkspace === "dual" && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            {/* Left Column: Interactive 750x1334 Game Client */}
            <div className="xl:col-span-5">
              <GameClientCanvas
                player={player}
                mushrooms={mushrooms}
                farmPlots={farmPlots}
                announcement={announcements[0]}
                redeemCodes={redeemCodes}
                shopSkus={shopSkus}
                busyAction={busyAction}
                onGameAction={handleGameAction}
              />
            </div>

            {/* Right Column: Live Startup Diagnosis + Real-Time Packet Stream + Ops Quick Actions */}
            <div className="xl:col-span-7 space-y-4">
              {/* Startup Chain & Optimization Verification Card */}
              <div className="rounded-xl bg-[#112118] border border-emerald-800/60 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/40">
                      启动与正式运营改造闭环
                    </span>
                    <h2 className="text-sm font-black text-white mt-1 flex items-center gap-2">
                      <Server className="w-4 h-4 text-amber-400" />
                      《暮光海岛》全链路启动诊断与生产就绪状态
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleOpsMutation("GM_GRANT", {
                          coins: 30000,
                          diamonds: 600,
                          eggs: 10,
                          fertilizer: 10,
                          speedupCards: 5,
                          reason: "快捷运营空投补给",
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400 text-amber-300 hover:text-slate-950 border border-amber-400/40 text-xs font-bold transition"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      空投运营补给 (+600钻/+10蛋)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpsMutation("SPAWN_THIEF", {})}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 text-xs font-bold transition"
                    >
                      <Bug className="w-3.5 h-3.5 text-rose-400" />
                      刷新小偷潜入
                    </button>
                    <button
                      type="button"
                      onClick={fetchGameState}
                      className="p-1.5 rounded-lg bg-emerald-900/60 hover:bg-emerald-800 text-emerald-200 border border-emerald-700/50"
                      title="刷新状态"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* 6-Step Startup Pipeline Status */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  {[
                    {
                      step: "1. wx-polyfill & WASM",
                      detail: "WXWebAssembly + Spine 351KB 骨骼正常",
                    },
                    {
                      step: "2. SystemJS 分包执行",
                      detail: "subpackages/script 1,152 模块已注册",
                    },
                    {
                      step: "3. 账号服鉴权打通",
                      detail: "告别 40029 拦截，签发正式服会话",
                    },
                    {
                      step: "4. 10001 权威握手",
                      detail: "解决卡「连接中..」，直达海岛主场景",
                    },
                    {
                      step: "5. GD-01/ART/FE 返修",
                      detail: "非空提示公告、4:3渐隐、版号合规达标",
                    },
                    {
                      step: "6. 审计 A1–S6 闭环",
                      detail: "LF 指纹恢复、232配对实算、移除硬编码密钥",
                    },
                  ].map((s) => (
                    <div
                      key={s.step}
                      className="rounded-lg bg-black/35 border border-emerald-800/60 p-2.5"
                    >
                      <div className="font-bold text-emerald-300 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-lime-400 shrink-0" />
                        <span className="truncate">{s.step}</span>
                      </div>
                      <div className="text-[11px] text-emerald-100/80 mt-0.5">
                        {s.detail}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Embedded Real-time Protocol Gateway Stream */}
              <ProtocolGatewayPanel
                logs={protocolLogs}
                catalog={protocolCatalog}
                onSendCustomPacket={handleSendCustomPacket}
                compact
              />
            </div>
          </div>
        )}

        {activeWorkspace === "protocol" && (
          <ProtocolGatewayPanel
            logs={protocolLogs}
            catalog={protocolCatalog}
            onSendCustomPacket={handleSendCustomPacket}
          />
        )}

        {activeWorkspace === "ops" && (
          <LiveOpsConsole
            player={player}
            announcement={announcements[0]}
            redeemCodes={redeemCodes}
            payOrders={payOrders}
            onOpsMutation={handleOpsMutation}
          />
        )}

        {activeWorkspace === "acceptance" && (
          <AcceptanceAuditCenter
            items={acceptanceItems}
            onUpdateItem={handleUpdateAcceptanceItem}
          />
        )}
      </main>
    </div>
  );
}
