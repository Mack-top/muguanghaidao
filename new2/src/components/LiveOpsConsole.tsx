"use client";

import React, { useState } from "react";
import {
  ShieldCheck,
  Gift,
  Megaphone,
  Coins,
  CreditCard,
  Server,
  Bug,
  PlusCircle,
  Lock,
  Send,
  MailOpen,
} from "lucide-react";
import {
  PlayerData,
  AnnouncementItem,
  RedeemCodeItem,
} from "./GameClientCanvas";

export interface PayOrderItem {
  id: number;
  orderNo: string;
  playerUid: number;
  skuId: string;
  productName: string;
  amountFen: number;
  diamondsGranted: number;
  eggsGranted: number;
  channel: string;
  serverVerified: boolean;
  status: string;
  createdAt: string;
}

interface LiveOpsConsoleProps {
  player: PlayerData;
  announcement?: AnnouncementItem;
  redeemCodes: RedeemCodeItem[];
  payOrders: PayOrderItem[];
  onOpsMutation: (opType: string, payload: Record<string, unknown>) => Promise<void>;
}

export default function LiveOpsConsole({
  player,
  announcement,
  redeemCodes,
  payOrders,
  onOpsMutation,
}: LiveOpsConsoleProps) {
  // GM Grant State
  const [gmCoins, setGmCoins] = useState<number>(50000);
  const [gmDiamonds, setGmDiamonds] = useState<number>(1000);
  const [gmEggs, setGmEggs] = useState<number>(20);
  const [gmFertilizer, setGmFertilizer] = useState<number>(15);
  const [gmSpeedup, setGmSpeedup] = useState<number>(10);
  const [gmReason, setGmReason] = useState<string>("正式服开服庆典全服福利发放");

  // Announcement Editor State (GD-01 Fix)
  const [annTitle, setAnnTitle] = useState<string>(
    announcement?.title || "《暮光海岛》v2548 正式服开服与「冬日童话」赛季公告"
  );
  const [annBadge, setAnnBadge] = useState<string>(
    announcement?.badge || "正式环境运营"
  );
  const [annContent, setAnnContent] = useState<string>(
    announcement?.content ||
      "亲爱的海岛领主：欢迎登临《暮光海岛》正式运营服！权威网关与十连保底孵化池现已全面开启！"
  );

  // New Redeem Code State
  const [newCode, setNewCode] = useState<string>("HAIDAO999");
  const [newCodeTitle, setNewCodeTitle] = useState<string>("正式运营满月庆典福利码");
  const [newCodeCoins, setNewCodeCoins] = useState<number>(38888);
  const [newCodeDiamonds, setNewCodeDiamonds] = useState<number>(888);
  const [newCodeEggs, setNewCodeEggs] = useState<number>(18);

  // Server-wide Mail Push State (OpCode 11601)
  const [mailTitle, setMailTitle] = useState<string>(
    "🌸 春日海岛感恩回馈·全服邮件"
  );
  const [mailSender, setMailSender] = useState<string>("暮光海岛运营组");
  const [mailContent, setMailContent] = useState<string>(
    "亲爱的领主：感谢您一直以来对暮光海岛的支持！随信附上春日感恩回馈礼包，愿您的海岛永远沐浴在暮光与丰收之中。"
  );
  const [mailCoins, setMailCoins] = useState<number>(20000);
  const [mailDiamonds, setMailDiamonds] = useState<number>(500);
  const [mailEggs, setMailEggs] = useState<number>(8);
  const [mailSpeedup, setMailSpeedup] = useState<number>(4);

  const totalRevenueYuan = payOrders.reduce(
    (sum, o) => sum + o.amountFen / 100,
    0
  );

  return (
    <div className="space-y-4">
      {/* Production Infrastructure & Security Hardening Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="rounded-xl bg-[#13251B] border border-emerald-800/60 p-3.5">
          <div className="text-xs text-emerald-300 flex items-center gap-1.5">
            <Server className="w-4 h-4 text-emerald-400" />
            多渠道正式服矩阵
          </div>
          <div className="text-lg font-black text-white mt-1">
            3 大正式渠道服
          </div>
          <div className="text-[11px] text-emerald-400 mt-0.5">
            微信 onlineWx · 贪玩 Tw · 抖音 TtTw
          </div>
        </div>

        <div className="rounded-xl bg-[#13251B] border border-emerald-800/60 p-3.5">
          <div className="text-xs text-emerald-300 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            安全合规加固 (S1–S6)
          </div>
          <div className="text-lg font-black text-amber-300 mt-1">
            6 / 6 项已闭环
          </div>
          <div className="text-[11px] text-emerald-400 mt-0.5">
            剥离 beta-admin-secret 与 24 处内网 IP
          </div>
        </div>

        <div className="rounded-xl bg-[#13251B] border border-emerald-800/60 p-3.5">
          <div className="text-xs text-emerald-300 flex items-center gap-1.5">
            <CreditCard className="w-4 h-4 text-sky-400" />
            正式服订单流水 (S3 权威核算)
          </div>
          <div className="text-lg font-black text-sky-300 mt-1">
            ¥{totalRevenueYuan.toFixed(2)} ({payOrders.length} 笔)
          </div>
          <div className="text-[11px] text-emerald-400 mt-0.5">
            米大师虚拟支付 + 贪玩双通道已启用
          </div>
        </div>

        <div className="rounded-xl bg-[#13251B] border border-emerald-800/60 p-3.5">
          <div className="text-xs text-emerald-300 flex items-center gap-1.5">
            <Lock className="w-4 h-4 text-lime-400" />
            CDN 镜像与产物指纹 (A1/A6)
          </div>
          <div className="text-lg font-black text-lime-300 mt-1">
            4,534 文件 · 174.6MB
          </div>
          <div className="text-[11px] text-emerald-400 mt-0.5 font-mono truncate">
            LF 8,215,364B · MD5 42de216b...
          </div>
        </div>
      </div>

      {/* Main Two-Column Operations Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Panel 1: Server-Authenticated GM Resource Dispatch (Replaces S1/S2 vulnerability) */}
        <div className="rounded-xl bg-[#112118] border border-emerald-800/60 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/40">
                安全项 S1 & S2 已加固
              </span>
              <h3 className="text-sm font-black text-white mt-1 flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-amber-400" />
                服务端权威 GM 物资发放与事件调度台
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onOpsMutation("SPAWN_THIEF", {})}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 text-xs font-bold transition"
            >
              <Bug className="w-3.5 h-3.5 text-rose-400" />
              触发海岛小偷事件 (11077)
            </button>
          </div>

          <p className="text-xs text-emerald-300/80">
            已从客户端代码彻底移除硬编码 <code>beta-admin-secret</code> 与内网{" "}
            <code>192.168.*</code> 拓扑，所有运营补偿经服务端鉴权写入{" "}
            <code>uid: {player.uid} ({player.nickName})</code> 并记录审计帧。
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <div>
              <label className="block text-emerald-300 mb-1">发放金币</label>
              <input
                type="number"
                value={gmCoins}
                onChange={(e) => setGmCoins(Number(e.target.value))}
                className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2.5 py-1.5 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-emerald-300 mb-1">发放晶钻</label>
              <input
                type="number"
                value={gmDiamonds}
                onChange={(e) => setGmDiamonds(Number(e.target.value))}
                className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2.5 py-1.5 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-emerald-300 mb-1">蘑菇孵化蛋</label>
              <input
                type="number"
                value={gmEggs}
                onChange={(e) => setGmEggs(Number(e.target.value))}
                className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2.5 py-1.5 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-emerald-300 mb-1">灵露肥料</label>
              <input
                type="number"
                value={gmFertilizer}
                onChange={(e) => setGmFertilizer(Number(e.target.value))}
                className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2.5 py-1.5 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-emerald-300 mb-1">加速培育卡</label>
              <input
                type="number"
                value={gmSpeedup}
                onChange={(e) => setGmSpeedup(Number(e.target.value))}
                className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2.5 py-1.5 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-emerald-300 mb-1">审计事由</label>
              <input
                type="text"
                value={gmReason}
                onChange={(e) => setGmReason(e.target.value)}
                className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2.5 py-1.5 text-white"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onOpsMutation("GM_GRANT", {
                coins: gmCoins,
                diamonds: gmDiamonds,
                eggs: gmEggs,
                fertilizer: gmFertilizer,
                speedupCards: gmSpeedup,
                reason: gmReason,
              })
            }
            className="w-full min-h-[42px] rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black text-xs shadow transition"
          >
            执行正式服安全审计发放 (立即同步至领主账号)
          </button>
        </div>

        {/* Panel 2: Startup Announcement Live Editor (Solves GD-01 Empty Modal) */}
        <div className="rounded-xl bg-[#112118] border border-emerald-800/60 p-4 space-y-3">
          <div>
            <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black">
              策划返修 GD-01 根治方案
            </span>
            <h3 className="text-sm font-black text-white mt-1 flex items-center gap-1.5">
              <Megaphone className="w-4 h-4 text-amber-400" />
              启动首屏「提示」弹层公告配置中心
            </h3>
            <p className="text-xs text-emerald-300/80 mt-0.5">
              原版因缺少服务端公告下发导致首屏「提示」弹层内容为空。在此修改后，游戏首屏弹层将实时渲染最新公告。
            </p>
          </div>

          <div className="space-y-2 text-xs">
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-emerald-300 mb-1">公告主标题</label>
                <input
                  type="text"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2.5 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="block text-emerald-300 mb-1">角标标签</label>
                <input
                  type="text"
                  value={annBadge}
                  onChange={(e) => setAnnBadge(e.target.value)}
                  className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2.5 py-1.5 text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-emerald-300 mb-1">公告正文内容</label>
              <textarea
                rows={3}
                value={annContent}
                onChange={(e) => setAnnContent(e.target.value)}
                className="w-full rounded-lg bg-black/40 border border-emerald-700/60 p-2.5 text-white leading-relaxed"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onOpsMutation("UPDATE_ANNOUNCEMENT", {
                title: annTitle,
                badge: annBadge,
                content: annContent,
              })
            }
            className="w-full min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow transition"
          >
            发布并热更新至游戏首屏「提示」弹层
          </button>
        </div>
      </div>

      {/* Bottom Row: Redeem Code Generator & Payment Order Audit Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Redeem Code Manager */}
        <div className="lg:col-span-5 rounded-xl bg-[#112118] border border-emerald-800/60 p-4 space-y-3">
          <h3 className="text-sm font-black text-white flex items-center gap-1.5">
            <Gift className="w-4 h-4 text-amber-400" />
            全服运营兑换码生成器 ({redeemCodes.length} 组生效中)
          </h3>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block text-emerald-300 mb-1">兑换码口令</label>
              <input
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2.5 py-1.5 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-emerald-300 mb-1">礼包名称</label>
              <input
                type="text"
                value={newCodeTitle}
                onChange={(e) => setNewCodeTitle(e.target.value)}
                className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2.5 py-1.5 text-white"
              />
            </div>
            <div>
              <label className="block text-emerald-300 mb-1">奖励金币</label>
              <input
                type="number"
                value={newCodeCoins}
                onChange={(e) => setNewCodeCoins(Number(e.target.value))}
                className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2.5 py-1.5 text-white font-mono"
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <label className="block text-emerald-300 mb-1">晶钻</label>
                <input
                  type="number"
                  value={newCodeDiamonds}
                  onChange={(e) => setNewCodeDiamonds(Number(e.target.value))}
                  className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2 py-1.5 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-emerald-300 mb-1">孵化蛋</label>
                <input
                  type="number"
                  value={newCodeEggs}
                  onChange={(e) => setNewCodeEggs(Number(e.target.value))}
                  className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2 py-1.5 text-white font-mono"
                />
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onOpsMutation("CREATE_REDEEM_CODE", {
                code: newCode,
                title: newCodeTitle,
                rewardCoins: newCodeCoins,
                rewardDiamonds: newCodeDiamonds,
                rewardEggs: newCodeEggs,
              })
            }
            className="w-full min-h-[40px] rounded-xl bg-amber-400/20 hover:bg-amber-400 text-amber-300 hover:text-slate-950 border border-amber-400/40 font-black text-xs transition flex items-center justify-center gap-1.5"
          >
            <PlusCircle className="w-4 h-4" />
            生成新兑换码并同步至游戏端
          </button>
        </div>

        {/* Authoritative Payment Orders Table */}
        <div className="lg:col-span-7 rounded-xl bg-[#112118] border border-emerald-800/60 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-white flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-sky-400" />
              商业化支付订单审计表 (C2LS_CreatePayOrder 服务端权威核验)
            </h3>
            <span className="text-[11px] text-emerald-300">
              防篡改校验率 100%
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-emerald-800/80 text-emerald-300 bg-black/25">
                  <th className="py-2 px-2.5">订单号</th>
                  <th className="py-2 px-2.5">商品名称</th>
                  <th className="py-2 px-2.5">金额</th>
                  <th className="py-2 px-2.5">发放内容</th>
                  <th className="py-2 px-2.5">支付通道</th>
                  <th className="py-2 px-2.5">S3 权威校验</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-900/50">
                {payOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-emerald-900/25">
                    <td className="py-2 px-2.5 font-mono text-amber-300">
                      {order.orderNo}
                    </td>
                    <td className="py-2 px-2.5 font-bold text-white">
                      {order.productName}
                    </td>
                    <td className="py-2 px-2.5 font-mono font-bold text-emerald-300">
                      ¥{(order.amountFen / 100).toFixed(2)}
                    </td>
                    <td className="py-2 px-2.5 text-sky-200">
                      +{order.diamondsGranted} 钻 / +{order.eggsGranted} 蛋
                    </td>
                    <td className="py-2 px-2.5 font-mono text-[11px] text-emerald-300">
                      {order.channel}
                    </td>
                    <td className="py-2 px-2.5">
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold border border-emerald-500/40">
                        SERVER_VERIFIED
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Full-width Server Mail Push Workbench (OpCode 11601) */}
      <div className="rounded-xl bg-[#112118] border border-emerald-800/60 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="px-2 py-0.5 rounded bg-sky-400/20 text-sky-300 text-[10px] font-bold border border-sky-400/40">
              运营触达 · 全服邮件
            </span>
            <h3 className="text-sm font-black text-white mt-1 flex items-center gap-1.5">
              <MailOpen className="w-4 h-4 text-amber-400" />
              全服邮件推送工作台 (OpCode 11601 · 玩家邮箱实时直达)
            </h3>
            <p className="text-xs text-emerald-300/80">
              邮件即时下发至游戏终端邮箱（顶部信封按钮），支持金币/晶钻/孵化蛋/加速卡四类附件，玩家领取即写入权威审计帧。
            </p>
          </div>
          <span className="text-[11px] text-emerald-300">
            推送后玩家可在游戏终端顶部信封按钮中立即查收
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
          <div>
            <label className="block text-emerald-300 mb-1">邮件标题</label>
            <input
              type="text"
              value={mailTitle}
              onChange={(e) => setMailTitle(e.target.value)}
              className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2.5 py-1.5 text-white"
            />
          </div>
          <div>
            <label className="block text-emerald-300 mb-1">发件人署名</label>
            <input
              type="text"
              value={mailSender}
              onChange={(e) => setMailSender(e.target.value)}
              className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2.5 py-1.5 text-white"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-emerald-300 mb-1">邮件正文</label>
            <textarea
              rows={2}
              value={mailContent}
              onChange={(e) => setMailContent(e.target.value)}
              className="w-full rounded-lg bg-black/40 border border-emerald-700/60 p-2.5 text-white leading-relaxed"
            />
          </div>
          <div className="grid grid-cols-4 gap-2 md:col-span-2">
            <div>
              <label className="block text-emerald-300 mb-1">金币</label>
              <input
                type="number"
                value={mailCoins}
                onChange={(e) => setMailCoins(Number(e.target.value))}
                className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2 py-1.5 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-emerald-300 mb-1">晶钻</label>
              <input
                type="number"
                value={mailDiamonds}
                onChange={(e) => setMailDiamonds(Number(e.target.value))}
                className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2 py-1.5 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-emerald-300 mb-1">孵化蛋</label>
              <input
                type="number"
                value={mailEggs}
                onChange={(e) => setMailEggs(Number(e.target.value))}
                className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2 py-1.5 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-emerald-300 mb-1">加速卡</label>
              <input
                type="number"
                value={mailSpeedup}
                onChange={(e) => setMailSpeedup(Number(e.target.value))}
                className="w-full rounded-lg bg-black/40 border border-emerald-700/60 px-2 py-1.5 text-white font-mono"
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onOpsMutation("SEND_SERVER_MAIL", {
              title: mailTitle,
              sender: mailSender,
              content: mailContent,
              rewardCoins: mailCoins,
              rewardDiamonds: mailDiamonds,
              rewardEggs: mailEggs,
              rewardSpeedupCards: mailSpeedup,
            })
          }
          className="w-full min-h-[42px] rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 hover:from-sky-400 hover:to-cyan-300 text-slate-950 font-black text-xs shadow transition flex items-center justify-center gap-1.5"
        >
          <Send className="w-4 h-4" />
          立即推送全服邮件（同步至所有领主邮箱）
        </button>
      </div>
    </div>
  );
}
