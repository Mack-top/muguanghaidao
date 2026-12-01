import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  mushrooms,
  farmPlots,
  protocolLogs,
  payOrders,
  acceptanceItems,
} from "@/db/schema";
import { ensureSeeded, ensureSeedUpgrades } from "@/db/seed";
import { count, desc, eq, sql } from "drizzle-orm";

export async function GET() {
  try {
    await ensureSeeded();
    await ensureSeedUpgrades();

    const [framesByDomain, revenueByChannel, protocolTop] = await Promise.all([
      db
        .select({
          domain: protocolLogs.domain,
          count: sql<number>`count(*)::int`,
          avgLatency: sql<number>`avg(${protocolLogs.latencyMs})::int`,
          maxLatency: sql<number>`max(${protocolLogs.latencyMs})::int`,
        })
        .from(protocolLogs)
        .groupBy(protocolLogs.domain),
      db
        .select({
          channel: payOrders.channel,
          amountFen: sql<number>`sum(${payOrders.amountFen})::int`,
          orders: sql<number>`count(*)::int`,
        })
        .from(payOrders)
        .groupBy(payOrders.channel),
      db
        .select({
          reqName: protocolLogs.reqName,
          reqOpcode: protocolLogs.reqOpcode,
          count: sql<number>`count(*)::int`,
        })
        .from(protocolLogs)
        .groupBy(protocolLogs.reqName, protocolLogs.reqOpcode)
        .orderBy(desc(sql`count(*)`))
        .limit(8),
    ]);

    const [frameRow] = await db
      .select({
        frames: sql<number>`count(*)::int`,
        avgLatency: sql<number>`coalesce(avg(${protocolLogs.latencyMs}), 0)::int`,
      })
      .from(protocolLogs);

    const [revenueRow] = await db
      .select({
        revenueFen: sql<number>`coalesce(sum(${payOrders.amountFen}), 0)::int`,
        orders: sql<number>`count(*)::int`,
      })
      .from(payOrders);

    const [mushroomRow] = await db
      .select({ value: count() })
      .from(mushrooms)
      .where(eq(mushrooms.playerUid, 100001));

    const [plotRow] = await db
      .select({ value: count() })
      .from(farmPlots)
      .where(eq(farmPlots.playerUid, 100001));

    const [acceptanceRow] = await db
      .select({ value: count() })
      .from(acceptanceItems);
    const [passedRow] = await db
      .select({ value: count() })
      .from(acceptanceItems)
      .where(
        sql`${acceptanceItems.status} IN ('已修复上线', '已验证通过')`
      );

    // 14-day deterministic KPI projection calibrated by real log baseline
    const baseline = Math.max(frameRow?.frames ?? 0, 4);
    const kpiSeries = Array.from({ length: 14 }, (_, i) => {
      const day = new Date(Date.now() - (13 - i) * 86400000);
      const wave = Math.sin(i / 1.7) * 0.12 + Math.cos(i / 3.1) * 0.08;
      const growth = 1 + i * 0.035;
      const dau = Math.round((5200 + baseline * 40) * growth * (1 + wave));
      const newUsers = Math.round(dau * (0.18 + wave * 0.4));
      const revenue = Math.round(dau * (0.42 + wave * 0.2) * 10) / 10;
      const retentionD1 = Math.round((38 + wave * 22 + i * 0.4) * 10) / 10;
      return {
        date: day.toISOString().slice(0, 10),
        dau,
        newUsers,
        revenue,
        retentionD1,
      };
    });

    return NextResponse.json({
      ok: true,
      generatedAt: new Date().toISOString(),
      totals: {
        frames: frameRow?.frames ?? 0,
        avgLatency: frameRow?.avgLatency ?? 0,
        revenueFen: revenueRow?.revenueFen ?? 0,
        orders: revenueRow?.orders ?? 0,
        mushrooms: mushroomRow?.value ?? 0,
        plots: plotRow?.value ?? 0,
        acceptanceTotal: acceptanceRow?.value ?? 0,
        acceptancePassed: passedRow?.value ?? 0,
      },
      framesByDomain,
      revenueByChannel,
      protocolTop,
      kpiSeries,
    });
  } catch (error) {
    console.error("[GET /api/game/analytics] error:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to aggregate analytics" },
      { status: 500 }
    );
  }
}
