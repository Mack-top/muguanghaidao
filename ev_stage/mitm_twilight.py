#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""mitmproxy addon: decode Twilight Island (暮光海岛) game WebSocket frames.

Frame format (from MsgPacker.ts, big-endian):
  [0:4]   int32 ver
  [4:12]  int64 index
  [12:16] int32 code  (expected: OpCode)
  [16:]   protobuf payload

Writes JSONL: ts, flow_id, direction, ver, index, code, msg_name, payload_len
Only records flows to the game host; other traffic is passed through untouched.
"""
import json, struct, time, os
from pathlib import Path
from mitmproxy import ctx

REPO_ROOT = os.environ.get("MGHD_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TARGET_HOST = "game-mushroom.easygame2021.com"
OUT = Path(os.path.join(REPO_ROOT, "capture", "ws_frames.jsonl"))
OUT.parent.mkdir(parents=True, exist_ok=True)

# opcode -> message name maps (from protocol_raw.json)
OP2NAME = {"c2s": {}, "s2c": {}}
try:
    raw = json.load(open(os.path.join(REPO_ROOT, "protocol_dump", "protocol_raw.json"), encoding="utf-8"))
    for k, v in raw.items():
        ns, name = k.split(".", 1)
        op = v.get("opcode")
        if not op:
            continue
        if ns == "Client2Server":
            OP2NAME["c2s"][op] = name
        elif ns == "Server2Client":
            OP2NAME["s2c"][op] = name
    ctx.log.info(f"[twilight] opcode maps loaded: c2s={len(OP2NAME['c2s'])} s2c={len(OP2NAME['s2c'])}")
except Exception as e:
    ctx.log.warn(f"[twilight] failed to load opcode map: {e}")

F = open(OUT, "a", encoding="utf-8")

def decode_frame(data: bytes):
    if len(data) < 16:
        return None
    ver, index, code = struct.unpack(">iqi", data[:16])
    return ver, index, code, data[16:]

def log_frame(flow_id, direction, ver, index, code, plen, raw_first=None):
    ns = "s2c" if direction.startswith("S") else "c2s"
    name = OP2NAME[ns].get(code, "?")
    rec = {
        "ts": time.time(),
        "flow": flow_id,
        "dir": "S2C" if direction.startswith("S") else "C2S",
        "ver": ver, "index": index, "code": code,
        "msg": name,
        "plen": plen,
    }
    if raw_first is not None and name == "?":
        rec["head_hex"] = raw_first.hex()
    F.write(json.dumps(rec, ensure_ascii=False) + "\n")
    F.flush()

class TwilightLogger:
    def websocket_message(self, flow):
        try:
            ws = flow.websocket
            if ws is None:
                return
            host = flow.request.host
            if TARGET_HOST not in host:
                return
            msg = ws.messages[-1]
            if not isinstance(msg.content, (bytes, bytearray)):
                return  # ignore text frames
            data = bytes(msg.content)
            r = decode_frame(data)
            if not r:
                log_frame(id(flow), "C2S-short" if msg.from_client else "S2C-short", 0, 0, -1, len(data), data[:16])
                return
            ver, index, code, payload = r
            direction = "C2S" if msg.from_client else "S2C"
            log_frame(id(flow), direction, ver, index, code, len(payload))
        except Exception as e:
            ctx.log.warn(f"[twilight] frame decode error: {e}")

    def response(self, flow):
        # log the wss handshake itself
        if "websocket" in (flow.response.headers.get("upgrade", "") or "").lower():
            ctx.log.info(f"[twilight] WSS handshake: {flow.request.pretty_url} -> {flow.response.status_code}")

addons = [TwilightLogger()]
