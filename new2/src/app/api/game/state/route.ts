import { NextResponse } from "next/server";
import { db } from "@/db";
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
} from "@/db/schema";
import { ensureSeeded, ensureSeedUpgrades } from "@/db/seed";
import { desc, asc, eq } from "drizzle-orm";
import {
  PROTOCOL_CATALOG,
  PROTOCOL_SUMMARY_METRICS,
  MUSHROOM_SPECIES_POOL,
  SHOP_SKUS,
} from "@/lib/protocol-catalog";

export async function GET() {
  try {
    await ensureSeeded();
    await ensureSeedUpgrades();

    const [player] = await db
      .select()
      .from(players)
      .where(eq(players.uid, 100001));

    const mushroomList = await db
      .select()
      .from(mushrooms)
      .where(eq(mushrooms.playerUid, 100001))
      .orderBy(desc(mushrooms.power), asc(mushrooms.id));

    const plotList = await db
      .select()
      .from(farmPlots)
      .where(eq(farmPlots.playerUid, 100001))
      .orderBy(asc(farmPlots.id));

    const logs = await db
      .select()
      .from(protocolLogs)
      .orderBy(desc(protocolLogs.id))
      .limit(35);

    const codes = await db
      .select()
      .from(redeemCodes)
      .orderBy(asc(redeemCodes.id));

    const orders = await db
      .select()
      .from(payOrders)
      .orderBy(desc(payOrders.id))
      .limit(20);

    const announcementList = await db
      .select()
      .from(announcements)
      .orderBy(desc(announcements.id));

    const acceptanceList = await db
      .select()
      .from(acceptanceItems)
      .orderBy(asc(acceptanceItems.id));

    const mailList = await db.select().from(mails).orderBy(desc(mails.id));

    return NextResponse.json({
      mails: mailList,
      ok: true,
      serverTime: Math.floor(Date.now() / 1000),
      player,
      mushrooms: mushroomList,
      farmPlots: plotList,
      protocolLogs: logs,
      redeemCodes: codes,
      payOrders: orders,
      announcements: announcementList,
      acceptanceItems: acceptanceList,
      protocolSummary: PROTOCOL_SUMMARY_METRICS,
      protocolCatalog: PROTOCOL_CATALOG,
      speciesPool: MUSHROOM_SPECIES_POOL,
      shopSkus: SHOP_SKUS,
    });
  } catch (error) {
    console.error("[GET /api/game/state] error:", error);
    return NextResponse.json(
      { ok: false, error: "Failed to load authoritative game state" },
      { status: 500 }
    );
  }
}
