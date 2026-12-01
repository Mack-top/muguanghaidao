"use client";

import React, { useMemo } from "react";
import {
  Trophy,
  BookOpen,
  Medal,
  Crown,
  Star,
  Sparkles,
  Lock,
} from "lucide-react";
import { MUSHROOM_SPECIES_POOL } from "@/lib/protocol-catalog";
import { MushroomItem, PlayerData } from "./GameClientCanvas";

const RARITY_STYLE: Record<string, string> = {
  UR: "bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-500 text-slate-950 font-black border-amber-300",
  SSR: "bg-gradient-to-r from-rose-500 to-amber-500 text-white font-bold border-rose-300",
  SR: "bg-gradient-to-r from-purple-600 to-indigo-500 text-white font-bold border-purple-300",
  R: "bg-emerald-600 text-white font-semibold border-emerald-400",
  N: "bg-slate-600 text-slate-100 border-slate-400",
};

const RIVAL_LORDS = [
  { name: "白鹭·极光之主", score: 42800, power: 186400 },
  { name: "河马·肥沃海湾", score: 38150, power: 172900 },
  { name: "海豚·深潮歌者", score: 33620, power: 158700 },
  { name: "松鼠·橡果大亨", score: 29480, power: 149300 },
  { name: "寒鸟·月村守望", score: 24310, power: 131800 },
  { name: "果子狸·星夜旅人", score: 19870, power: 112500 },
  { name: "八爪鱼·珊瑚统领", score: 15420, power: 98600 },
  { name: "袋鼠·跳跳庄园", score: 11260, power: 84200 },
];

interface CodexRankingPanelProps {
  player: PlayerData;
  mushrooms: MushroomItem[];
  onGameAction: (action: string, payload?: Record<string, unknown>) => Promise<void>;
}

export default function CodexRankingPanel({
  player,
  mushrooms,
  onGameAction,
}: CodexRankingPanelProps) {
  const ownedSpecies = useMemo(
    () => new Set(mushrooms.map((m) => m.speciesId)),
    [mushrooms]
  );
  const ownedCount = ownedSpecies.size;
  const totalCount = MUSHROOM_SPECIES_POOL.length;
  const progressPct = Math.round((ownedCount / totalCount) * 100);

  const leaderboard = useMemo(
    () =>
      [
        ...RIVAL_LORDS,
        {
          name: player.nickName,
          score: player.territoryScore,
          power: player.combatPower,
          isSelf: true,
        },
      ]
        .sort((a, b) => b.score - a.score)
        .slice(0, 10),
    [player.nickName, player.territoryScore, player.combatPower]
  );

  return (
    <div className="space-y-2.5">
      {/* Mushroom Codex (OpCode 11018 / 11020) */}
      <div className="rounded-xl border border-amber-400/50 bg-gradient-to-b from-[#2A3B24] to-[#17281B] p-3">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h4 className="text-sm font-black text-white flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-amber-400" />
              暮光蘑菇图鉴 (OpCode 11020 / 11018)
            </h4>
            <p className="text-[11px] text-emerald-300">
              已点亮 {ownedCount} / {totalCount} 个菌株 · 收集度 {progressPct}%
            </p>
          </div>
          <button
            type="button"
            onClick={() => onGameAction("CLAIM_CODEX_REWARD")}
            className="min-h-[42px] px-3 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-slate-950 font-black text-xs shadow transition flex items-center gap-1"
          >
            <Sparkles className="w-3.5 h-3.5" />
            领取图鉴奖励
          </button>
        </div>

        {/* Progress Bar */}
        <div className="h-2.5 w-full rounded-full bg-black/50 border border-emerald-800/70 p-0.5 overflow-hidden mb-2.5">
          <div
            style={{ width: `${progressPct}%` }}
            className="h-full rounded-full bg-gradient-to-r from-[#67B246] to-[#A7F070] transition-all duration-500"
          />
        </div>

        <div className="grid grid-cols-1 gap-1.5">
          {MUSHROOM_SPECIES_POOL.map((sp) => {
            const owned = ownedSpecies.has(sp.speciesId);
            return (
              <div
                key={sp.speciesId}
                className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 ${
                  owned
                    ? "bg-black/35 border-emerald-700/60"
                    : "bg-black/25 border-slate-700/60 opacity-70"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] border ${
                        RARITY_STYLE[sp.rarity] || RARITY_STYLE.R
                      }`}
                    >
                      {sp.rarity}
                    </span>
                    <span
                      className={`text-xs font-bold truncate ${
                        owned ? "text-white" : "text-slate-300"
                      }`}
                    >
                      {owned ? sp.name : "？？？ 未发现菌株"}
                    </span>
                    {owned ? (
                      <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                    ) : (
                      <Lock className="w-3 h-3 text-slate-500" />
                    )}
                  </div>
                  <div className="text-[10px] text-emerald-300/80 mt-0.5 truncate">
                    {owned
                      ? sp.description
                      : "通过孵化池十连或温室培育有几率解锁该图鉴条目"}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[11px] font-bold text-amber-300">
                    战力 {sp.basePower.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-emerald-300">
                    产币 {sp.baseCoinPerMin}/分
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-2 rounded-lg bg-amber-400/10 border border-amber-400/30 px-2.5 py-1.5 text-[11px] text-amber-200">
          🎁 图鉴星级奖励规则：每收集 1 个菌株 = 200 晶钻，领取额外赠 3 枚孵化蛋 +
          5,000 金币（每 24 小时一个领奖周期，OpCode 11018）。
        </div>
      </div>

      {/* Territory Leaderboard (OpCode 12057 GetRankMushroomDetail) */}
      <div className="rounded-xl bg-[#1A3525] border border-emerald-700/60 p-3">
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-sm font-black text-white flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-amber-400" />
            暮光群岛领地战排行榜 (OpCode 12057)
          </h4>
          <span className="text-[10px] text-emerald-300">赛季 S1 · 冬日童话</span>
        </div>

        <div className="space-y-1">
          {leaderboard.map((row, idx) => (
            <div
              key={row.name}
              className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 border ${
                "isSelf" in row && row.isSelf
                  ? "bg-amber-400/15 border-amber-400/60 shadow"
                  : "bg-black/25 border-emerald-900/50"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {idx === 0 ? (
                  <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                ) : idx < 3 ? (
                  <Medal
                    className={`w-4 h-4 shrink-0 ${
                      idx === 1 ? "text-slate-300" : "text-orange-400"
                    }`}
                  />
                ) : (
                  <span className="w-4 text-center text-[11px] font-black text-emerald-400 shrink-0">
                    {idx + 1}
                  </span>
                )}
                <span
                  className={`text-xs font-bold truncate ${
                    "isSelf" in row && row.isSelf
                      ? "text-amber-300"
                      : "text-white"
                  }`}
                >
                  {row.name}
                  {"isSelf" in row && row.isSelf && " (本服领主·您)"}
                </span>
              </div>
              <div className="text-right shrink-0">
                <div className="text-xs font-black text-amber-300">
                  {row.score.toLocaleString()} 分
                </div>
                <div className="text-[10px] text-emerald-300">
                  战力 {row.power.toLocaleString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
