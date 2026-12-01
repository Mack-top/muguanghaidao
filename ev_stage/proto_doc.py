#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generate the full protocol documentation (Markdown)."""
import json, re, os

REPO_ROOT = os.environ.get("MGHD_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(REPO_ROOT, "protocol_dump")
d = json.load(open(os.path.join(OUT, "protocol_raw.json"), encoding="utf-8"))

c2s = {k.split(".",1)[1]: v for k,v in d.items() if k.startswith("Client2Server.")}
s2c = {k.split(".",1)[1]: v for k,v in d.items() if k.startswith("Server2Client.")}
psh = {k.split(".",1)[1]: v for k,v in d.items() if k.startswith("protocol.")}

# name-based pairing with opcode info
def ack_of(base):
    for c in (f"LS2C_{base}_Ack", f"LS2C_{base}Ack", f"LS2C_{base}"):
        if c in s2c and s2c[c]["opcode"]:
            return c, s2c[c]["opcode"]
    return None, None

rows = []
for name, v in sorted(c2s.items(), key=lambda kv: kv[1]["opcode"] or 0):
    if not v["opcode"]:
        continue
    base = name[5:]
    an, aop = ack_of(base)
    off = (aop - v["opcode"]) if aop else None
    rows.append({"req": name, "req_op": v["opcode"], "ack": an, "ack_op": aop,
                 "off": off, "fields": len(v["fields"]),
                 "ack_fields": len(s2c[an]["fields"]) if an else 0})

# computed statistics (2026-11-30 audit: replace hardcoded 259/311/233/237/ranges)
paired = [r for r in rows if r["ack_op"]]
exact = [r for r in paired if r["off"] == 10000]
off1 = [r for r in paired if r["off"] not in (10000,)]
off1_op = sorted({r["off"] for r in off1})
s2c_ops = [v["opcode"] for v in s2c.values() if v["opcode"]]
c2s_ops = [r["req_op"] for r in rows]
STATS = {
    "c2s": len(c2s), "s2c": len(s2c),   # 口径：全部消息数（含少量无 OpCode 条目）
    "c2s_op_min": min(c2s_ops), "c2s_op_max": max(c2s_ops),
    "s2c_op_count": len(s2c_ops),
    "s2c_op_min": min(s2c_ops), "s2c_op_max": max(s2c_ops),
    "paired": len(paired), "exact": len(exact),
    "off1": len(off1), "off1_ops": off1_op,
    "protocol": len(psh),
    "common": len({k.split(".", 1)[1] for k in d if k.startswith("common.")}),
    "fields": sum(len(v["fields"]) for v in d.values()),
}
shared_op = [v["opcode"] for k, v in d.items()
             if (k.startswith("protocol.") or k.startswith("common.")) and v.get("opcode")]
STATS["shared_op"] = len(shared_op)

# functional domain by keyword
DOMAINS = [
    ("会话/玩家", ["Player", "Login", "Session", "Heart", "Kick", "SetUserInfo", "SetAuthorize", "ServerTime", "Func", "Newbie", "Guide", "Subscription", "Entitlement"]),
    ("培育/蘑菇养成", ["Cultivate", "Mushroom", "Gacha", "UpRarity", "Decompose", "Adopt", "Population", "GrowthLab", "Codex", "Collection", "Reset"]),
    ("农场/地块/建筑", ["Farm", "MapTile", "Building", "Farmland", "ExpandMap", "ClearMap", "Home", "Production", "Plot", "UnlockFarm", "CollectFarm", "MapItem", "GetHome", "SyncHome"]),
    ("社交互动(偷/抓/访)", ["Steal", "Thief", "Visit", "Arrest", "Enemy", "WaterCoin", "RandomMushroom", "RandomReward"]),
    ("好友培育", ["Friend"]),
    ("沙滩", ["Beach"]),
    ("矿区", ["Mine", "Miner"]),
    ("领地战", ["TerritoryWar"]),
    ("赛事/锦标赛/拉锯", ["Match", "Tournament", "TugLane", "Battle", "Cheer", "Embattled", "Camp", "DailyMatch", "Rank"]),
    ("贸易船", ["TradeShip", "Cargo", "Order", "Deliver"]),
    ("远征", ["Expedition"]),
    ("任务/活动/签到/邮件", ["Task", "WeekTask", "Sign", "Mail", "Activity", "Draw", "RedPoint", "LevelReward", "Claim"]),
    ("商店/支付/兑换", ["Shop", "Pay", "Sku", "Gift", "Item_Exchange", "Redeem", "Exchange", "ConsumeItem", "UseItem", "Item", "GetOrder"]),
    ("其他", []),
]
def domain_of(name):
    for dn, kws in DOMAINS[:-1]:
        for kw in kws:
            if kw.lower() in name.lower():
                return dn
    return "其他"

doc = []
doc.append("# 《暮光海岛》通信协议还原\n")
doc.append("> 来源：script 分包 `game.js`（版本 c68b8，sha256 `96b9a444…d88`）内嵌 protobuf.js 消息定义（12,177 处 `.proto` 关键词），静态解析生成。")
doc.append("> 工具链：`ev_stage/proto_parse.py`（解析）→ `ev_stage/proto_gen.py`（文档生成）；原始数据 `protocol_dump/protocol_raw.json`。\n")
doc.append("## 1. 协议结构\n")
doc.append("| 属性 | 值 |")
doc.append("|---|---|")
doc.append("| 传输 | WebSocket 二进制（`wss://game-mushroom.easygame2021.com/mushroom/ws/player`） |")
doc.append("| 序列化 | protobuf（proto2 风格，内嵌 protobuf.js 全量运行时） |")
doc.append(f"| 上行消息 | Client2Server 命名空间，{STATS['c2s']} 条，OpCode **{STATS['c2s_op_min']}–{STATS['c2s_op_max']}** |")
doc.append(f"| 下行消息 | Server2Client 命名空间，{STATS['s2c']} 条，OpCode **{STATS['s2c_op_min']}–{STATS['s2c_op_max']}** |")
doc.append(f"| 配对规律 | Ack OpCode ≈ 请求 OpCode **+10000**（实测 {STATS['exact']}/{STATS['paired']} 精确吻合，{STATS['off1']} 条为编号插入偏移（差 {'/'.join(str(o-10000) for o in STATS['off1_ops'])}），由本脚本对 protocol_raw.json 实时计算） |")
doc.append(f"| 共享类型 | protocol 命名空间 {STATS['protocol']} 个 + common 命名空间 {STATS['common']} 个复合数据结构（主体无 OpCode、嵌在各消息中；{STATS['shared_op']} 条例外——好友服 FS/C2FS/FS2C/FS2LS 等自带 1001–1005/50000–50025 独立 OpCode） |")
doc.append("| 鉴权 | authToken（LS2C_LoginSuccess 返回 sessionId）+ 断线重连/踢下线机制 |\n")
doc.append("上行 Opcode 千位段划分（观察值）：10000–10099 玩家与会话、11000–11099 农场与蘑菇、11100–11499 商店/背包/建筑、11500–11999 社交与玩法、12000–12351 活动与运营。\n")

doc.append("## 2. 请求 ↔ 响应对照表（按功能域分组）\n")
doc.append("字段数为消息含有的协议字段数量（含 repeated）。\n")
# group by domain first, then sort by opcode inside each domain
by_dom = {}
for r in rows:
    by_dom.setdefault(domain_of(r["req"]), []).append(r)
for dom in [dn for dn, _ in DOMAINS]:
    grp = by_dom.get(dom)
    if not grp: continue
    doc.append(f"\n### {dom}\n")
    doc.append("| OpCode | 请求 C2LS_* | 响应 LS2C_*（OpCode） | 请求字段 | 响应字段 |")
    doc.append("|---|---|---|---|---|")
    for r in grp:
        doc.append(f"| {r['req_op']} | {r['req']} | {r['ack'] or '—'}{(' ('+str(r['ack_op'])+')') if r['ack_op'] else ''} | {r['fields']} | {r['ack_fields']} |")

doc.append("\n## 3. 独立下行推送（无同名请求）\n")
req_names = {r["ack"] for r in rows}
pushes = []
for name, v in sorted(s2c.items(), key=lambda kv: kv[1]["opcode"] or 0):
    if not v["opcode"]: continue
    base = name[5:]
    has_req = any(f"C2LS_{base}" == rn or f"C2LS_{base}_Ack" == rn for rn in req_names) or any(r["ack"] == name for r in rows)
    if not has_req:
        pushes.append((v["opcode"], name, len(v["fields"])))
doc.append("\n服务端主动推送/异步消息（客户端无对应请求消息名）：\n")
doc.append("| OpCode | 消息 | 字段数 |")
doc.append("|---|---|---|")
for op, n, fc in pushes:
    doc.append(f"| {op} | {n} | {fc} |")

doc.append("\n## 4. 关键消息字段定义（样例）\n")
SAMPLES = ["LS2C_LoginSuccess", "C2LS_Cultivate", "LS2C_Cultivate_Ack", "C2LS_CreatePayOrder",
           "protocol.MushroomInfo", "protocol.FarmInfo", "C2LS_MushroomGachaDraw", "LS2C_MushroomGachaDraw_Ack"]
for k in SAMPLES:
    v = d.get("Client2Server." + k) or d.get("Server2Client." + k) or d.get("protocol." + k)
    if not v: continue
    doc.append(f"\n**{k}**（OpCode: {v['opcode'] or '—'}）\n")
    doc.append("| # | 字段 | 类型 | 重复 |")
    doc.append("|---|---|---|---|")
    for f in v["fields"]:
        doc.append(f"| {f['num']} | {f['name']} | {f['type']} | {'是' if f['repeated'] else '否'} |")

doc.append(f"\n## 5. 完整消息清单\n")
doc.append(f"- Client2Server：{STATS['c2s']} 条（client2server.proto）")
doc.append(f"- Server2Client：{STATS['s2c']} 条（server2client.proto，其中 {STATS['s2c'] - STATS['s2c_op_count']} 条无 OpCode）")
doc.append(f"- protocol 共享类型：{STATS['protocol']} 条（common.proto）")
doc.append(f"- common 共享类型：{STATS['common']} 条（shared_common.proto）")
doc.append(f"- 全部消息的机器可读定义：`protocol_dump/protocol_raw.json`、配对表 `protocol_dump/protocol_map.json`\n")

# 附：共享类型中的独立 OpCode（好友服 FS 子协议）——2026-11-30 审计 P2-7 落地
shared_rows = sorted(
    ((k.split(".", 1)[1], v["opcode"], len(v["fields"]))
     for k, v in d.items()
     if (k.startswith("protocol.") or k.startswith("common.")) and v["opcode"]),
    key=lambda x: x[1])
doc.append("\n## 附. 共享类型中的独立 OpCode（好友服 FS 子协议）\n")
doc.append("protocol/common 两命名空间的复合类型主体不带 OpCode、嵌入各消息中；以下 "
           f"{len(shared_rows)} 条例外，自带独立 OpCode（1001–1005 会话类与 50000–50025 好友服），"
           "走独立连接/子协议通道：\n")
doc.append("| OpCode | 消息 | 字段数 |")
doc.append("|---|---|---|")
for _name, _op, _fc in shared_rows:
    doc.append(f"| {_op} | {_name} | {_fc} |")
doc.append("")

open(os.path.join(REPO_ROOT, "暮光海岛_协议还原.md"), "w", encoding="utf-8").write("\n".join(doc))
print("saved 暮光海岛_协议还原.md")
print("push-only messages:", len(pushes))
