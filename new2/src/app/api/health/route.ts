import { db } from "@/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const rows = await db.execute(sql`
      select
        (select count(*) from players)::int as players,
        (select count(*) from protocol_logs)::int as frames,
        (select count(*) from mushrooms)::int as mushrooms,
        (select count(*) from farm_plots)::int as plots,
        (select count(*) from pay_orders)::int as orders,
        (select count(*) from acceptance_items)::int as acceptance_items
    `);
    const stats = (rows as unknown as { rows?: Record<string, number>[] }).rows?.[0];
    return Response.json({
      ok: true,
      status: "ok",
      service: "muguanghaidao-prod-platform",
      build: "2548-PROD",
      appId: "wx40672c6f884bb771",
      database: "connected",
      counts: stats ?? {},
      timestamp: new Date().toISOString(),
    });
  } catch {
    return Response.json(
      { ok: false, status: "degraded", database: "unreachable" },
      { status: 503 }
    );
  }
}
