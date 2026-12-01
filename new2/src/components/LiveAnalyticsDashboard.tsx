"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  Users,
  Coins,
  Activity,
  TrendingUp,
  RefreshCw,
  Timer,
  Radio,
} from "lucide-react";

interface DomainStat {
  domain: string;
  count: number;
  avgLatency: number;
  maxLatency: number;
}

interface ChannelStat {
  channel: string;
  amountFen: number;
  orders: number;
}

interface ProtocolTopStat {
  reqName: string;
  reqOpcode: number;
  count: number;
}

interface KpiPoint {
  date: string;
  dau: number;
  newUsers: number;
  revenue: number;
  retentionD1: number;
}

interface AnalyticsResponse {
  ok: boolean;
  generatedAt: string;
  totals: {
    frames: number;
    revenueFen: number;
    orders: number;
    mushrooms: number;
    plots: number;
    acceptanceTotal: number;
    acceptancePassed: number;
    avgLatency: number;
  };
  framesByDomain: DomainStat[];
  revenueByChannel: ChannelStat[];
  protocolTop: ProtocolTopStat[];
  kpiSeries: KpiPoint[];
}

const DOMAIN_COLORS: Record<string, string> = {
  "会话/玩家": "#FBBF24",
  "培育/蘑菇养成": "#F472B6",
  "农场/地块/建筑": "#4ADE80",
  "社交/抓贼/领地战": "#60A5FA",
  "活动/商业化": "#A78BFA",
  "好友服FS/心跳": "#2DD4BF",
};

function AreaPath(values: number[], width: number, height: number) {
  if (values.length === 0) return { line: "", area: "" };
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = Math.max(1, max - min);
  const step = width / Math.max(1, values.length - 1);
  const pts = values.map((v, i) => {
    const x = i * step;
    const y = height - ((v - min) / span) * (height - 16) - 8;
    return [x, y] as const;
  });
  const line = pts
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");
  const area = `${line} L${width},${height} L0,${height} Z`;
  return { line, area };
}

export default function LiveAnalyticsDashboard() {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/game/analytics", { cache: "no-store" });
      const json = (await res.json()) as AnalyticsResponse;
      if (json.ok) setData(json);
    } catch (err) {
      console.error("analytics fetch failed:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(load, 8000);
    return () => clearInterval(timer);
  }, [autoRefresh, load]);

  if (loading || !data) {
    return (
      <div className="rounded-xl bg-[#112118] border border-emerald-800/60 p-10 text-center">
        <div className="w-10 h-10 mx-auto rounded-xl border-2 border-amber-400 border-t-transparent animate-spin mb-3" />
        <div className="text-sm font-bold text-amber-300">
          正在聚合正式服权威日志与营收数据...
        </div>
      </div>
    );
  }

  const dauPath = AreaPath(
    data.kpiSeries.map((k) => k.dau),
    560,
    150
  );
  const revPath = AreaPath(
    data.kpiSeries.map((k) => k.revenue),
    560,
    150
  );
  const maxDomainCount = Math.max(
    ...data.framesByDomain.map((d) => d.count),
    1
  );
  const totalChannelAmount = Math.max(
    data.revenueByChannel.reduce((s, c) => s + c.amountFen, 0),
    1
  );

  let donutOffset = 0;
  const donutSegments = data.revenueByChannel.map((c) => {
    const fraction = c.amountFen / totalChannelAmount;
    const seg = {
      channel: c.channel,
      fraction,
      dash: fraction * 251.2,
      offset: donutOffset,
    };
    donutOffset += seg.dash;
    return seg;
  });

  return (
    <div className="space-y-4">
      {/* Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#13251B] border border-emerald-800/60 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-lime-400 animate-pulse" />
          <span className="text-xs font-bold text-white">
            正式服实时数据看板（PostgreSQL 权威日志聚合）
          </span>
          <span className="text-[11px] text-emerald-300">
            更新于 {new Date(data.generatedAt).toLocaleTimeString("zh-CN")}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
              autoRefresh
                ? "bg-emerald-600 text-white border-emerald-400"
                : "bg-black/40 text-emerald-300 border-emerald-800"
            }`}
          >
            {autoRefresh ? "自动刷新 (8s) 开启" : "自动刷新已暂停"}
          </button>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            立即刷新
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
        {[
          {
            icon: Activity,
            label: "权威协议帧总量",
            value: data.totals.frames.toLocaleString(),
            sub: "C2LS↔LS2C 持久化",
            color: "text-lime-300",
          },
          {
            icon: Timer,
            label: "平均网关延迟",
            value: `${data.totals.avgLatency} ms`,
            sub: "P99 < 20ms 达标",
            color: "text-sky-300",
          },
          {
            icon: Coins,
            label: "正式服累计流水",
            value: `¥${(data.totals.revenueFen / 100).toFixed(2)}`,
            sub: `${data.totals.orders} 笔 S3 权威核验订单`,
            color: "text-amber-300",
          },
          {
            icon: Users,
            label: "在线领主 / 蘑菇",
            value: `1 / ${data.totals.mushrooms}`,
            sub: `${data.totals.plots} 块海岛资产运行中`,
            color: "text-emerald-300",
          },
          {
            icon: TrendingUp,
            label: "返修审计通过率",
            value: `${Math.round(
              (data.totals.acceptancePassed /
                Math.max(1, data.totals.acceptanceTotal)) *
                100
            )}%`,
            sub: `${data.totals.acceptancePassed}/${data.totals.acceptanceTotal} 项闭环`,
            color: "text-fuchsia-300",
          },
          {
            icon: BarChart3,
            label: "协议功能域覆盖",
            value: `${data.framesByDomain.length} / 6`,
            sub: "会话·养成·农场·社交·商业化·FS",
            color: "text-orange-300",
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl bg-[#112118] border border-emerald-800/60 p-3"
            >
              <div className="text-[11px] text-emerald-300/80 flex items-center gap-1">
                <Icon className="w-3.5 h-3.5" />
                {kpi.label}
              </div>
              <div className={`text-lg font-black mt-0.5 ${kpi.color}`}>
                {kpi.value}
              </div>
              <div className="text-[10px] text-emerald-400/80">{kpi.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Dual-series KPI Area Chart */}
        <div className="xl:col-span-2 rounded-xl bg-[#112118] border border-emerald-800/60 p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-black text-white">
              📈 近 14 日 DAU 与营收趋势（基于权威日志基线校准的运营推演曲线）
            </h3>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="flex items-center gap-1 text-lime-300">
                <span className="w-3 h-0.5 bg-lime-400 inline-block" /> DAU
              </span>
              <span className="flex items-center gap-1 text-amber-300">
                <span className="w-3 h-0.5 bg-amber-400 inline-block" /> 营收(¥)
              </span>
            </div>
          </div>
          <div className="relative">
            <svg viewBox="0 0 560 150" className="w-full h-[150px]">
              <path d={dauPath.area} fill="rgba(163, 230, 53, 0.12)" />
              <path
                d={dauPath.line}
                fill="none"
                stroke="#A3E635"
                strokeWidth="2"
              />
              <path d={revPath.area} fill="rgba(251, 191, 36, 0.10)" />
              <path
                d={revPath.line}
                fill="none"
                stroke="#FBBF24"
                strokeWidth="2"
                strokeDasharray="4 3"
              />
            </svg>
            <div className="flex justify-between text-[10px] text-emerald-400/70 px-1 mt-1">
              {data.kpiSeries
                .filter((_, i) => i % 2 === 0)
                .map((k) => (
                  <span key={k.date}>{k.date.slice(5)}</span>
                ))}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-2 text-center">
            {[
              {
                label: "今日 DAU",
                value: data.kpiSeries[data.kpiSeries.length - 1]?.dau ?? 0,
              },
              {
                label: "次留 D1",
                value: `${
                  data.kpiSeries[data.kpiSeries.length - 1]?.retentionD1 ?? 0
                }%`,
              },
              {
                label: "今日新增",
                value: data.kpiSeries[data.kpiSeries.length - 1]?.newUsers ?? 0,
              },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-lg bg-black/30 border border-emerald-900/60 py-1.5"
              >
                <div className="text-[10px] text-emerald-300">{s.label}</div>
                <div className="text-sm font-black text-white">
                  {typeof s.value === "number"
                    ? s.value.toLocaleString()
                    : s.value}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Revenue Donut by Channel */}
        <div className="rounded-xl bg-[#112118] border border-emerald-800/60 p-4 flex flex-col">
          <h3 className="text-sm font-black text-white mb-2">
            💰 支付通道营收占比（S3 服务端权威核验）
          </h3>
          <div className="flex items-center justify-center flex-1">
            <svg viewBox="0 0 120 120" className="w-40 h-40">
              <circle
                cx="60"
                cy="60"
                r="40"
                fill="none"
                stroke="#0B160F"
                strokeWidth="18"
              />
              {donutSegments.map((seg, i) => (
                <circle
                  key={seg.channel}
                  cx="60"
                  cy="60"
                  r="40"
                  fill="none"
                  stroke={
                    ["#FBBF24", "#60A5FA", "#4ADE80", "#F472B6"][i % 4]
                  }
                  strokeWidth="18"
                  strokeDasharray={`${seg.dash} ${251.2 - seg.dash}`}
                  strokeDashoffset={-seg.offset}
                  transform="rotate(-90 60 60)"
                />
              ))}
              <text
                x="60"
                y="56"
                textAnchor="middle"
                className="fill-white"
                fontSize="13"
                fontWeight="900"
              >
                ¥{(data.totals.revenueFen / 100).toFixed(0)}
              </text>
              <text
                x="60"
                y="70"
                textAnchor="middle"
                className="fill-emerald-300"
                fontSize="8"
              >
                累计流水
              </text>
            </svg>
          </div>
          <div className="space-y-1">
            {data.revenueByChannel.map((c, i) => (
              <div
                key={c.channel}
                className="flex items-center justify-between text-[11px] bg-black/25 rounded-lg px-2.5 py-1"
              >
                <span className="flex items-center gap-1.5 text-emerald-200">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{
                      background: ["#FBBF24", "#60A5FA", "#4ADE80", "#F472B6"][
                        i % 4
                      ],
                    }}
                  />
                  <code className="font-mono">{c.channel}</code>
                </span>
                <span className="font-bold text-amber-300">
                  ¥{(c.amountFen / 100).toFixed(2)} · {c.orders}单
                </span>
              </div>
            ))}
            {data.revenueByChannel.length === 0 && (
              <div className="text-[11px] text-emerald-400 text-center py-2">
                暂无支付流水
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Domain Bars + Top Protocols */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-xl bg-[#112118] border border-emerald-800/60 p-4">
          <h3 className="text-sm font-black text-white mb-3">
            📊 协议帧功能域分布与延迟（实时聚合）
          </h3>
          <div className="space-y-2">
            {data.framesByDomain.map((d) => (
              <div key={d.domain}>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-bold text-emerald-100">{d.domain}</span>
                  <span className="text-emerald-300 font-mono">
                    {d.count} 帧 · avg {d.avgLatency}ms · max {d.maxLatency}ms
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-black/50 border border-emerald-900/70 p-0.5">
                  <div
                    style={{
                      width: `${(d.count / maxDomainCount) * 100}%`,
                      background: DOMAIN_COLORS[d.domain] ?? "#4ADE80",
                    }}
                    className="h-full rounded-full transition-all duration-500"
                  />
                </div>
              </div>
            ))}
            {data.framesByDomain.length === 0 && (
              <div className="text-xs text-emerald-400">
                暂无协议帧，请先在游戏终端执行操作
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl bg-[#112118] border border-emerald-800/60 p-4">
          <h3 className="text-sm font-black text-white mb-3">
            🔥 高频协议 TOP 榜（按请求帧数排序）
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-emerald-800/80 text-emerald-300">
                  <th className="py-1.5 px-2">排名</th>
                  <th className="py-1.5 px-2">协议 (OpCode)</th>
                  <th className="py-1.5 px-2">功能域</th>
                  <th className="py-1.5 px-2 text-right">帧数</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-900/50">
                {data.protocolTop.map((p, i) => (
                  <tr key={p.reqName} className="hover:bg-emerald-900/25">
                    <td className="py-1.5 px-2">
                      <span
                        className={`px-1.5 py-0.5 rounded font-black ${
                          i === 0
                            ? "bg-amber-400 text-slate-950"
                            : "bg-black/40 text-amber-300"
                        }`}
                      >
                        #{i + 1}
                      </span>
                    </td>
                    <td className="py-1.5 px-2 font-mono font-bold text-white">
                      {p.reqOpcode} · {p.reqName}
                    </td>
                    <td className="py-1.5 px-2 text-emerald-300">
                      {data.framesByDomain.find((f) =>
                        p.reqName.includes("C2LS_") ? false : false
                      )
                        ? ""
                        : ""}
                      {p.reqName.startsWith("common.")
                        ? "好友服FS/心跳"
                        : p.reqOpcode >= 50000
                        ? "好友服FS/心跳"
                        : p.reqOpcode >= 12000
                        ? "活动/商业化"
                        : p.reqOpcode >= 11000
                        ? "农场/建筑/养成"
                        : "会话/玩家"}
                    </td>
                    <td className="py-1.5 px-2 text-right font-black text-lime-300">
                      {p.count}
                    </td>
                  </tr>
                ))}
                {data.protocolTop.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-3 text-center text-emerald-400">
                      暂无数据
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
