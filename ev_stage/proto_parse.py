#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Protocol-level recovery for WeChat mini-game Twilight Island
Parses protobuf.js message definitions from the unpacked script subpackage game.js
Extracts: message fields (field number, name, type), OpCode map, nested enums
Outputs: .proto files + Markdown protocol documentation"""
import re, json, os

REPO_ROOT = os.environ.get("MGHD_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_PATH = os.path.join(REPO_ROOT, "unpacked_script", "subpackages", "script", "game.js")
OUT_DIR = os.path.join(REPO_ROOT, "protocol_dump")
os.makedirs(OUT_DIR, exist_ok=True)

src = open(SRC_PATH, encoding="utf-8", errors="ignore").read()
print(f"source: {len(src)} chars")

def find_balanced_block(start_idx):
    """Given index of '=function(){' start (at the '='), return (block_text, end_idx) with balanced braces"""
    i = src.find('{', start_idx)
    depth = 0
    j = i
    while j < len(src):
        c = src[j]
        if c == '{': depth += 1
        elif c == '}':
            depth -= 1
            if depth == 0:
                return src[i+1:j], j
        j += 1
    return None, j

# ---- locate namespace definitions ----
NS_PATTERNS = {
    "Client2Server": r'[,=(]\s*\w+\.\s*Client2Server\s*=\s*function\s*\(\)\s*\{',
    "Server2Client": r'[,=(]\s*\w+\.\s*Server2Client\s*=\s*function\s*\(\)\s*\{',
    "protocol":      r'[,=(]\s*\w+\.\s*protocol\s*=\s*function\s*\(\)\s*\{',
    "common":        r'[,=(]\s*\w+\.\s*common\s*=\s*function\s*\(\)\s*\{',
}
ns_blocks = []  # (ns, start_body, end)
for ns, pat in NS_PATTERNS.items():
    for m in re.finditer(pat, src):
        body, end = find_balanced_block(m.start() + m.group(0).rfind('{'))
        if body:
            ns_blocks.append((ns, m.start(), body))
# dedupe: keep the largest body per namespace (rollup duplicates)
best = {}
for ns, pos, body in ns_blocks:
    if ns not in best or len(body) > len(best[ns][1]):
        best[ns] = (pos, body)
for ns, (pos, body) in best.items():
    print(f"namespace {ns}: at {pos}, body {len(body)} chars")

# ---- message definitions inside a namespace body ----
MSG_RE = re.compile(r'[,.\s]\w+\.(\w+)=function\(\)\{')
def parse_message(name, body):
    """Parse one message definition body -> dict(fields, opcode, enums)"""
    info = {"name": name, "fields": [], "opcode": None, "enums": {}}

    # OpCode: t[e[11001]="OpCode"]=11001  /  t[2e4]="OpCode" (sci-notation)  / [t[N]="OpCode"]=N
    mo = re.search(r'\[\w+\[(\d+(?:e\d+)?)\]\s*=\s*"OpCode"\]\s*=\s*(\d+(?:e\d+)?)', body)
    if mo:
        info["opcode"] = int(float(mo.group(1)))
        assert int(float(mo.group(2))) == info["opcode"], f"opcode mismatch {mo.group(1)} vs {mo.group(2)}"

    # decode switch-case fields
    fields = {}
    def ref_ns(path):
        """namespace of a ref like a.common.X / a.protocol.X / a.Server2Client.X"""
        if not path: return None
        parts = path.split(".")
        for cand in ("common", "protocol", "Client2Server", "Server2Client"):
            if cand in parts[:-1]:
                return cand
        return None
    def add(nm, fn, typ, rep=False, label="", ref=None):
        if fn == 0 or not nm: return
        f = {"name": nm, "num": fn, "type": typ, "repeated": rep, "label": label}
        if ref:
            f["ref"] = ref
            ns = ref_ns(ref)
            if ns: f["ref_ns"] = ns
        # decode pass wins; encode fallback only fills gaps
        if nm in fields and fields[nm]["num"] != 0:
            fields[nm].update({k: v for k, v in f.items() if v or k == "repeated"})
        else:
            fields[nm] = f
    if dec := re.search(r'switch\(\w+>>>3\)\{(.*?)\}\s*return\s+\w+\}', body, re.S):
        seg = dec.group(1)
        # scalar: case N:o.name=e.TYPE();break;
        for m in re.finditer(r'case (\d+):\s*\w+\.(\w+)=\w+\.(\w+)\(\)\s*;\s*break', seg):
            add(m.group(2), int(m.group(1)), m.group(3))
        # message: case N:o.name=PATH.decode(e,e.uint32());break;
        for m in re.finditer(r'case (\d+):\s*\w+\.(\w+)=([\w.$"\']+)\.decode\(\w+,\s*\w+\.uint32\(\)\)\s*;\s*break', seg):
            add(m.group(2), int(m.group(1)), m.group(3).split(".")[-1], label="message", ref=m.group(3))
        # repeated scalar: case N:o.x&&o.x.length||(o.x=[]),o.x.push(e.TYPE());break;
        for m in re.finditer(r'case (\d+):\s*\w+\.(\w+)&&\w+\.\2\.length\|\|\(\w+\.\2=\[\]\),\s*\w+\.\2\.push\(\w+\.(\w+)\(\)\)\s*;\s*break', seg):
            add(m.group(2), int(m.group(1)), m.group(3), rep=True)
        # repeated message: case N:o.x&&o.x.length||(o.x=[]),o.x.push(PATH.decode(e,e.uint32()));break;
        for m in re.finditer(r'case (\d+):\s*\w+\.(\w+)&&\w+\.\2\.length\|\|\(\w+\.\2=\[\]\),\s*\w+\.\2\.push\(([\w.$"\']+)\.decode\(\w+,\s*\w+\.uint32\(\)\)\)\s*;\s*break', seg):
            add(m.group(2), int(m.group(1)), m.group(3).split(".")[-1], rep=True, label="message", ref=m.group(3))
    # fallback: encode tags  e.uint32(TAG).TYPE(t.field)
    if not fields:
        for m in re.finditer(r'\.uint32\((\d+)\)\.(\w+)\(\s*\w+\.(\w+)\)', body):
            tag, typ, nm = int(m.group(1)), m.group(2), m.group(3)
            fn = tag >> 3
            if typ == "uint32" and fn == tag:  # uint32(N) is the tag writer itself
                continue
            add(nm, fn, typ if typ != "uint32" else "varint?")
        # message encode: XXX.encode(t.field, ...)
        for m in re.finditer(r'([\w.]+)\.encode\(\s*\w+\.(\w+)\s*,', body):
            tname, nm = m.group(1).split(".")[-1], m.group(2)
            if nm not in fields:
                add(nm, 0, tname, label="message", ref=m.group(1))
    info["fields"] = sorted(fields.values(), key=lambda f: f["num"])

    # nested enums: e.AckCode=function(){var e={},t=Object.create(e);return t[e[0]="Fail"]=0,t[e[1]="Success"]=1,t}()
    for m in re.finditer(r'\.(\w+)=function\(\)\{\s*var\s+\w+,\w+=(\w+\.create\(e\)|\{\});\s*return\s+\w+\[\w+\[0\]="([^"]+)"\]=0,(.*?)\w+\}', body):
        ename, _, first, rest = m.group(1), m.group(2), m.group(3), m.group(4)
        vals = [first]
        for vm in re.finditer(r'\w+\[\w+\[(\d+)\]="(\w+)"\]=\1', rest):
            vals.append(vm.group(2))
        info["enums"][ename] = vals
    return info

def parse_namespace(body):
    """Extract all message definitions from a namespace body."""
    msgs = {}
    # find all .Name=function(){ starts
    for m in MSG_RE.finditer(body):
        name = m.group(1)
        if not re.match(r'^(C2LS_|LS2C_|C2FS_|LS2FS_|[A-Z][a-zA-Z0-9_]*)$', name):
            continue
        bstart = body.find('{', m.start())
        # balanced brace scan within body
        depth = 0; j = bstart
        while j < len(body):
            c = body[j]
            if c == '{': depth += 1
            elif c == '}':
                depth -= 1
                if depth == 0: break
            j += 1
        blk = body[bstart+1:j]
        if "decode=function" not in blk and "encode=function" not in blk:
            continue  # not a message (probably namespace-level enum or garbage)
        msgs[name] = parse_message(name, blk)
    return msgs

all_msgs = {}
for ns in ["Client2Server", "Server2Client", "protocol", "common"]:
    if ns not in best:
        print(f"namespace {ns}: not found"); continue
    parsed = parse_namespace(best[ns][1])
    for name, info in parsed.items():
        key = f"{ns}.{name}"
        if key in all_msgs and len(all_msgs[key]["fields"]) > len(info["fields"]):
            continue
        all_msgs[key] = info
    print(f"{ns}: {len(parsed)} message definitions parsed")

c2s = {k: v for k, v in all_msgs.items() if k.startswith("Client2Server.")}
s2c = {k: v for k, v in all_msgs.items() if k.startswith("Server2Client.")}
psh = {k: v for k, v in all_msgs.items() if k.startswith("protocol.")}
print(f"\nC2LS: {len(c2s)}   LS2C: {len(s2c)}   protocol shared: {len(psh)}")
# stats: fields recovered
tot = sum(len(v["fields"]) for v in all_msgs.values())
with_op = sum(1 for v in all_msgs.values() if v["opcode"])
print(f"total fields recovered: {tot}; messages with opcode: {with_op}")
json.dump(all_msgs, open(os.path.join(OUT_DIR, "protocol_raw.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("saved protocol_raw.json")
