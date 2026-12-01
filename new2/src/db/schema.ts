import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
} from "drizzle-orm/pg-core";

export const players = pgTable("players", {
  id: serial("id").primaryKey(),
  uid: integer("uid").notNull().unique(),
  openId: text("open_id").notNull(),
  nickName: text("nick_name").notNull(),
  avatar: text("avatar").notNull().default("/logo.60ff9.png"),
  level: integer("level").notNull().default(15),
  exp: integer("exp").notNull().default(4280),
  coins: integer("coins").notNull().default(168500),
  diamonds: integer("diamonds").notNull().default(4200),
  mushroomEggs: integer("mushroom_eggs").notNull().default(52),
  speedupCards: integer("speedup_cards").notNull().default(24),
  fertilizer: integer("fertilizer").notNull().default(36),
  combatPower: integer("combat_power").notNull().default(62400),
  gachaLevel: integer("gacha_level").notNull().default(5),
  gachaPityCount: integer("gacha_pity_count").notNull().default(8),
  battlePassLevel: integer("battle_pass_level").notNull().default(18),
  battlePassClaimed: boolean("battle_pass_claimed").notNull().default(false),
  signInDays: integer("sign_in_days").notNull().default(6),
  signedInToday: boolean("signed_in_today").notNull().default(false),
  territoryScore: integer("territory_score").notNull().default(15800),
  status: text("status").notNull().default("active"),
  channel: text("channel").notNull().default("onlineWx"),
  buildVersion: text("build_version").notNull().default("2548"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const mushrooms = pgTable("mushrooms", {
  id: serial("id").primaryKey(),
  playerUid: integer("player_uid").notNull().default(100001),
  speciesId: text("species_id").notNull(),
  name: text("name").notNull(),
  rarity: text("rarity").notNull(), // N, R, SR, SSR, UR
  level: integer("level").notNull().default(1),
  stars: integer("stars").notNull().default(1),
  power: integer("power").notNull().default(1200),
  coinOutputPerMin: integer("coin_output_per_min").notNull().default(150),
  status: text("status").notNull().default("idle"), // cultivating, ready, deployed_plot, deployed_building, deployed_territory, idle
  assignedSlot: text("assigned_slot").notNull().default(""),
  description: text("description").notNull().default(""),
  cultivateEndAt: integer("cultivate_end_at").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const farmPlots = pgTable("farm_plots", {
  id: serial("id").primaryKey(),
  playerUid: integer("player_uid").notNull().default(100001),
  slotKey: text("slot_key").notNull().unique(),
  slotType: text("slot_type").notNull(), // farmland | building
  name: text("name").notNull(),
  level: integer("level").notNull().default(1),
  unlocked: boolean("unlocked").notNull().default(true),
  unlockCost: integer("unlock_cost").notNull().default(8000),
  deployedMushroomId: integer("deployed_mushroom_id").notNull().default(0),
  deployedMushroomName: text("deployed_mushroom_name").notNull().default(""),
  deployedRarity: text("deployed_rarity").notNull().default("SSR"),
  storedCoins: integer("stored_coins").notNull().default(1200),
  maxStorage: integer("max_storage").notNull().default(6000),
  outputRate: integer("output_rate").notNull().default(240),
  hasThief: boolean("has_thief").notNull().default(false),
  thiefName: text("thief_name").notNull().default(""),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const protocolLogs = pgTable("protocol_logs", {
  id: serial("id").primaryKey(),
  reqOpcode: integer("req_opcode").notNull(),
  reqName: text("req_name").notNull(),
  ackOpcode: integer("ack_opcode").notNull(),
  ackName: text("ack_name").notNull(),
  domain: text("domain").notNull(),
  playerUid: integer("player_uid").notNull().default(100001),
  reqPayload: text("req_payload").notNull(),
  resPayload: text("res_payload").notNull(),
  latencyMs: integer("latency_ms").notNull().default(11),
  status: text("status").notNull().default("OK_200"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const redeemCodes = pgTable("redeem_codes", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  title: text("title").notNull(),
  rewardCoins: integer("reward_coins").notNull().default(15000),
  rewardDiamonds: integer("reward_diamonds").notNull().default(600),
  rewardEggs: integer("reward_eggs").notNull().default(10),
  maxUses: integer("max_uses").notNull().default(5000),
  usedCount: integer("used_count").notNull().default(128),
  claimedByCurrentPlayer: boolean("claimed_by_current_player")
    .notNull()
    .default(false),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const payOrders = pgTable("pay_orders", {
  id: serial("id").primaryKey(),
  orderNo: text("order_no").notNull().unique(),
  playerUid: integer("player_uid").notNull().default(100001),
  skuId: text("sku_id").notNull(),
  productName: text("product_name").notNull(),
  amountFen: integer("amount_fen").notNull(),
  diamondsGranted: integer("diamonds_granted").notNull(),
  eggsGranted: integer("eggs_granted").notNull(),
  channel: text("channel").notNull().default("midas_wx"),
  serverVerified: boolean("server_verified").notNull().default(true),
  status: text("status").notNull().default("PAID"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const announcements = pgTable("announcements", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  badge: text("badge").notNull().default("正式服公告"),
  content: text("content").notNull(),
  versionTag: text("version_tag").notNull().default("v2548-PROD"),
  active: boolean("active").notNull().default(true),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const mails = pgTable("mails", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  title: text("title").notNull(),
  sender: text("sender").notNull().default("暮光海岛运营组"),
  content: text("content").notNull(),
  rewardCoins: integer("reward_coins").notNull().default(0),
  rewardDiamonds: integer("reward_diamonds").notNull().default(0),
  rewardEggs: integer("reward_eggs").notNull().default(0),
  rewardSpeedupCards: integer("reward_speedup_cards").notNull().default(0),
  claimed: boolean("claimed").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const acceptanceItems = pgTable("acceptance_items", {
  id: serial("id").primaryKey(),
  itemCode: text("item_code").notNull().unique(),
  category: text("category").notNull(),
  priority: text("priority").notNull(),
  title: text("title").notNull(),
  problemDesc: text("problem_desc").notNull(),
  standardDesc: text("standard_desc").notNull(),
  fixImplementation: text("fix_implementation").notNull(),
  ownerRole: text("owner_role").notNull(),
  status: text("status").notNull().default("已修复上线"),
  notes: text("notes").notNull().default(""),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
