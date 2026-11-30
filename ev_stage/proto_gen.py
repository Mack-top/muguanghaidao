#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generate .proto files + protocol documentation from parsed messages."""
import json, re, os

REPO_ROOT = os.environ.get("MGHD_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(REPO_ROOT, "protocol_dump")
d = json.load(open(os.path.join(OUT, "protocol_raw.json"), encoding="utf-8"))

c2s = {k.split(".",1)[1]: v for k,v in d.items() if k.startswith("Client2Server.")}
s2c = {k.split(".",1)[1]: v for k,v in d.items() if k.startswith("Server2Client.")}
psh = {k.split(".",1)[1]: v for k,v in d.items() if k.startswith("protocol.")}
cmn = {k.split(".",1)[1]: v for k,v in d.items() if k.startswith("common.")}

# ---------------- .proto generation ----------------
SCALARS = {"string","bytes","bool","int32","int64","uint32","uint64","sint32","sint64",
           "fixed32","fixed64","sfixed32","sfixed64","float","double"}

def proto_type(f):
    t = f["type"]
    if t in SCALARS: return t
    ns = f.get("ref_ns")
    if ns and ns in ("common", "protocol") and t in (psh if ns=="protocol" else cmn):
        return f"{ns}.{t}"
    return t

def emit_msg(name, info, indent=1, ns=""):
    lines = []
    pad = "  " * indent
    comment = []
    if info.get("opcode"): comment.append(f"OpCode={info['opcode']}")
    hdr = f"{pad}message {name} {{"
    if comment:
        lines.append(f"{pad}// {', '.join(comment)}")
    lines.append(hdr)
    for en, vals in info.get("enums", {}).items():
        lines.append(f"{pad}  enum {en} {{")
        for i, v in enumerate(vals):
            lines.append(f"{pad}    {v} = {i};")
        lines.append(f"{pad}  }}")
    for f in info["fields"]:
        pre = "repeated " if f["repeated"] else ""
        typ = proto_type(f)
        base = typ.split(".")[-1]
        ok = (typ in SCALARS or base in psh or base in cmn or base in c2s or base in s2c
              or base in info.get("enums", {}) or base == name)
        mark = "" if ok else "  /* ??? */"
        num = f["num"] if f["num"] else 999
        lines.append(f"{pad}  {pre}{typ}{mark} {f['name']} = {num};")
    lines.append(f"{pad}}}")
    return lines

def emit_enum_top(name, vals, indent=0):
    pad = "  " * indent
    lines = [f"{pad}enum {name} {{"]
    for i, v in enumerate(vals):
        lines.append(f"{pad}  {v} = {i};")
    lines.append(f"{pad}}}")
    return lines

def gen_proto(ns_name, msgs, extra_types, fname):
    out = [f'// Twilight Island (wx40672c6f884bb771) recovered protocol - namespace {ns_name}',
           '// Generated from client bundle static analysis (script subpackage game.js, c68b8)',
           'syntax = "proto2";',
           'package %s;' % ns_name, ""]
    # top-level enums inside namespace (not captured per-message) skipped here
    keys = sorted(msgs.keys())
    for k in keys:
        out += emit_msg(k, msgs[k])
        out.append("")
    open(os.path.join(OUT, fname), "w", encoding="utf-8").write("\n".join(out))
    print(f"  {fname}: {len(keys)} messages")

gen_proto("Client2Server", c2s, psh, "client2server.proto")
gen_proto("Server2Client", s2c, psh, "server2client.proto")
gen_proto("protocol", psh, None, "common.proto")
gen_proto("common", cmn, None, "shared_common.proto")

# ---------------- request/response opcode pairing ----------------
req = {v["opcode"]: k for k, v in c2s.items() if v["opcode"]}
ack = {v["opcode"]: k for k, v in s2c.items() if v["opcode"]}
paired = sorted([(op, req[op], ack.get(op, "-")) for op in req])
print(f"\nrequests with opcode: {len(req)}; paired with same-opcode ack: {sum(1 for _,_,a in paired if a != '-')}")
json.dump({"c2s": c2s, "s2c": s2c, "protocol": psh, "common": cmn,
           "pairs": [{"opcode": op, "request": r, "response": a} for op, r, a in paired]},
          open(os.path.join(OUT, "protocol_map.json"), "w", encoding="utf-8"),
          ensure_ascii=False, indent=1)
print("saved protocol_map.json")
