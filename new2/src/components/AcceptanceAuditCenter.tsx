"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  FileCheck2,
  Image as ImageIcon,
  Copy,
  Save,
  X,
  Check,
} from "lucide-react";

export interface AcceptanceItem {
  id: number;
  itemCode: string;
  category: string;
  priority: string;
  title: string;
  problemDesc: string;
  standardDesc: string;
  fixImplementation: string;
  ownerRole: string;
  status: string;
  notes: string;
}

interface AcceptanceAuditCenterProps {
  items: AcceptanceItem[];
  onUpdateItem: (id: number, status: string, notes: string) => Promise<void>;
}

const ARCHIVED_SHOTS = [
  {
    src: "/shots/ui_loading_early.png",
    title: "启动约 6 秒 · 390×844",
    desc: "Logo 完整、进度条接近满格、原版空提示弹层已捕获",
  },
  {
    src: "/shots/ui_loading_done.png",
    title: "原版稳定态 · 390×844",
    desc: "原版停留在「连接中..」（现已通过 10001 权威网关彻底打通）",
  },
  {
    src: "/shots/ui_375x667.png",
    title: "375×667 (16:9 短屏)",
    desc: "纵向最紧视口，检查无遮挡、无挤压",
  },
  {
    src: "/shots/ui_360x780.png",
    title: "360×780 (安卓窄屏)",
    desc: "最窄宽度，底部四行版号资质完整可读 (ART-14)",
  },
  {
    src: "/shots/ui_430x932.png",
    title: "430×932 (Pro Max 大屏)",
    desc: "元素间距均衡，无拉伸变形",
  },
  {
    src: "/shots/ui_768x1024.png",
    title: "768×1024 (平板 4:3)",
    desc: "上下填充区过渡核验 (ART-05 已升级为深墨绿渐隐)",
  },
];

export default function AcceptanceAuditCenter({
  items,
  onUpdateItem,
}: AcceptanceAuditCenterProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [editingNotes, setEditingNotes] = useState<Record<number, string>>({});
  const [lightboxShot, setLightboxShot] = useState<
    (typeof ARCHIVED_SHOTS)[0] | null
  >(null);
  const [copiedMd, setCopiedMd] = useState<boolean>(false);

  const categories = [
    "ALL",
    "策划返修 (GD)",
    "前端返修 (FE)",
    "美术返修 (ART)",
    "工程审计 (A1-A10)",
    "安全合规 (S1-S6)",
  ];

  const filteredItems = items.filter(
    (it) => categoryFilter === "ALL" || it.category === categoryFilter
  );

  const verifiedCount = items.filter(
    (it) => it.status === "已修复上线" || it.status === "已验证通过"
  ).length;
  const passRate =
    items.length > 0 ? Math.round((verifiedCount / items.length) * 100) : 100;

  const handleCopyMarkdownReport = () => {
    const lines = [
      "# 《暮光海岛》正式环境上线 · UI 美术返修与工程审计闭环验收单",
      `> 导出时间：${new Date().toISOString()} · 构建版本：version 2548-PROD · 综合通过率：${passRate}%`,
      "",
      "| 编号 | 分类 | 优先级 | 事项 | 修复实施方案 | 状态 | 备注 |",
      "|---|---|---|---|---|---|---|",
      ...items.map(
        (i) =>
          `| ${i.itemCode} | ${i.category} | ${i.priority} | ${i.title} | ${i.fixImplementation} | ${i.status} | ${
            editingNotes[i.id] ?? i.notes
          } |`
      ),
    ];
    navigator.clipboard?.writeText(lines.join("\n"));
    setCopiedMd(true);
    setTimeout(() => setCopiedMd(false), 2500);
  };

  return (
    <div className="space-y-4">
      {/* Summary KPI Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#13251B] border border-emerald-800/60 p-4">
        <div className="flex items-center gap-4 flex-wrap">
          <div>
            <div className="text-xs text-emerald-300">返修与审计总项</div>
            <div className="text-xl font-black text-white">
              {items.length} 项
            </div>
          </div>
          <div className="h-8 w-px bg-emerald-800/70" />
          <div>
            <div className="text-xs text-emerald-300">已修复上线 / 验证通过</div>
            <div className="text-xl font-black text-emerald-400">
              {verifiedCount} 项
            </div>
          </div>
          <div className="h-8 w-px bg-emerald-800/70" />
          <div>
            <div className="text-xs text-emerald-300">正式环境准入达标率</div>
            <div className="text-xl font-black text-amber-300">{passRate}%</div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopyMarkdownReport}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow transition"
        >
          {copiedMd ? (
            <>
              <Check className="w-4 h-4" />
              已复制 Markdown 验收报告
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              一键复制 Markdown 正式验收单
            </>
          )}
        </button>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              categoryFilter === cat
                ? "bg-amber-400 text-slate-950"
                : "bg-[#13251B] text-emerald-200 hover:bg-emerald-900 border border-emerald-800/60"
            }`}
          >
            {cat === "ALL" ? "全部返修与审计项" : cat}
          </button>
        ))}
      </div>

      {/* Interactive Revision & Audit Closure Cards */}
      <div className="grid grid-cols-1 gap-3">
        {filteredItems.map((item) => {
          const noteVal = editingNotes[item.id] ?? item.notes;
          return (
            <div
              key={item.id}
              className="rounded-xl bg-[#112118] border border-emerald-800/60 p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-mono text-xs font-black">
                    {item.itemCode}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                      item.priority === "P0"
                        ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                        : item.priority === "P1"
                        ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                        : "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                    }`}
                  >
                    {item.priority}
                  </span>
                  <span className="text-xs text-emerald-300 bg-emerald-950 px-2 py-0.5 rounded border border-emerald-800">
                    {item.category} · 责任人: {item.ownerRole}
                  </span>
                  <h4 className="text-sm font-black text-white">{item.title}</h4>
                </div>

                <div className="flex items-center gap-1.5">
                  {["已修复上线", "已验证通过", "待复核"].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onUpdateItem(item.id, st, noteVal)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                        item.status === st
                          ? "bg-emerald-500 text-slate-950 shadow"
                          : "bg-black/40 text-emerald-300 hover:bg-emerald-900/60 border border-emerald-800/60"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-lg bg-black/30 border border-emerald-900/60 p-2.5">
                  <div className="text-[11px] font-bold text-rose-300 mb-1">
                    原仓库遗留问题 / 审计发现：
                  </div>
                  <p className="text-emerald-100/90 leading-relaxed">
                    {item.problemDesc}
                  </p>
                </div>

                <div className="rounded-lg bg-black/30 border border-emerald-900/60 p-2.5">
                  <div className="text-[11px] font-bold text-sky-300 mb-1">
                    正式环境验收标准：
                  </div>
                  <p className="text-emerald-100/90 leading-relaxed">
                    {item.standardDesc}
                  </p>
                </div>

                <div className="rounded-lg bg-emerald-950/60 border border-emerald-600/50 p-2.5">
                  <div className="text-[11px] font-bold text-lime-300 mb-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    本次代码级优化实施方案：
                  </div>
                  <p className="text-white leading-relaxed">
                    {item.fixImplementation}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={noteVal}
                  onChange={(e) =>
                    setEditingNotes((prev) => ({
                      ...prev,
                      [item.id]: e.target.value,
                    }))
                  }
                  placeholder="填写验收备注..."
                  className="flex-1 rounded-lg bg-black/40 border border-emerald-800/70 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => onUpdateItem(item.id, item.status, noteVal)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold transition"
                >
                  <Save className="w-3.5 h-3.5" />
                  保存备注
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Multi-Resolution Screenshot Archive Gallery */}
      <div className="rounded-xl bg-[#112118] border border-emerald-800/60 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-amber-400" />
            原仓库 6 种多分辨率实测截图留档对照 (点击图片可放大检视)
          </h3>
          <span className="text-xs text-emerald-300 flex items-center gap-1">
            <FileCheck2 className="w-3.5 h-3.5" />
            源自 web/shots/ 原始抓拍资产
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {ARCHIVED_SHOTS.map((shot) => (
            <button
              key={shot.src}
              type="button"
              onClick={() => setLightboxShot(shot)}
              className="group rounded-xl bg-black/40 border border-emerald-800/60 hover:border-amber-400 overflow-hidden text-left transition flex flex-col"
            >
              <div className="h-44 w-full bg-black flex items-center justify-center overflow-hidden">
                <img
                  src={shot.src}
                  alt={shot.title}
                  className="h-full w-full object-contain group-hover:scale-105 transition duration-300"
                />
              </div>
              <div className="p-2">
                <div className="text-xs font-bold text-white truncate">
                  {shot.title}
                </div>
                <div className="text-[10px] text-emerald-300/80 line-clamp-2 mt-0.5">
                  {shot.desc}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Lightbox Modal */}
      {lightboxShot && (
        <div
          onClick={() => setLightboxShot(null)}
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full rounded-2xl bg-[#13251B] border border-emerald-600 p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-black text-white">
                  {lightboxShot.title}
                </h4>
                <p className="text-xs text-emerald-300">{lightboxShot.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxShot(null)}
                className="p-1.5 rounded-lg bg-black/40 text-white hover:bg-black/70"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-[70vh] flex justify-center bg-black rounded-xl p-2 overflow-hidden">
              <img
                src={lightboxShot.src}
                alt={lightboxShot.title}
                className="max-h-[66vh] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
