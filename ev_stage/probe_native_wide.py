# -*- coding: utf-8 -*-
# Probe wider extension candidates for native assets that got zero hits.
import json, os, ssl, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "cdn_mirror/mix-game/mr_wx_online")
CDN = "https://incubator-static.easygame2021.com/mix-game/mr_wx_online/"
B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
WIDE = [".skel", ".atlas", ".ccon", ".bin", ".json", ".txt", ".png", ".jpg", ".mp3", ".wav", ".m4a", ".ttf", ".webp", ".plist", ".fnt", ".csv", ".xml", ".lua"]

def decomp(c):
    if len(c) in (22, 23):
        r = 2 if len(c) == 22 else 5
        bits = 0
        for ch in c[r:]:
            bits = (bits << 6) | B64.index(ch)
        hx = ""
        for i in range((32 - r) - 1, -1, -1):
            hx += "%x" % ((bits >> (4 * i)) & 0xF)
        h = c[:r] + hx
        return f"{h[:8]}-{h[8:12]}-{h[12:16]}-{h[16:20]}-{h[20:]}"
    return c

def name(s):
    if "@" in s:
        p, sub = s.split("@", 1)
        return decomp(p) + "@" + sub
    return decomp(s)

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=20, context=ctx) as r:
        return r.read()

def save(rel, data):
    fn = os.path.join(OUT, rel.replace("/", os.sep))
    os.makedirs(os.path.dirname(fn), exist_ok=True)
    with open(fn, "wb") as f:
        f.write(data)

cfg = json.load(open(os.path.join(ROOT, "cdn/resources_config.json"), encoding="utf-8"))
uuids, paths = cfg["uuids"], cfg["paths"]
types = cfg.get("types", [])
extmap = cfg.get("extensionMap", {})
ccon = set(extmap.get(".ccon", []))
NATIVE_BY_TYPE = {
    "cc.ImageAsset": [".astc", ".png", ".webp", ".jpg"],
    "cc.AudioClip": [".mp3", ".ogg", ".wav", ".m4a", ".bin"],
    "cc.TTFFont": [".ttf", ".bin"],
    "cc.BufferAsset": [".bin"],
    "sp.SkeletonData": [".ccon", ".json", ".bin", ".atlas", ".txt"],
}
DEF = [".bin", ".json", ".png", ".jpg", ".mp3", ".ttf", ".txt"]
vn = cfg["versions"]["native"]
nat_h = {int(vn[i]): vn[i + 1] for i in range(0, len(vn), 2)}

targets = []
for idx, h in nat_h.items():
    na = name(str(uuids[idx]))
    pre = f"remote/resources/native/{na[:2]}/{na}.{h}"
    p = paths.get(str(idx))
    tname = types[p[1]] if p and isinstance(p[1], int) and p[1] < len(types) else None
    exts = [".ccon", ".png", ".jpg"] if idx in ccon else (NATIVE_BY_TYPE.get(tname) or DEF)
    if not any(os.path.isfile(os.path.join(OUT, pre + e)) for e in exts):
        targets.append((idx, h, na, pre, p[0] if p else "?", tname))
print(f"zero-hit targets: {len(targets)}")
t0 = time.time()
got = 0
hits_summary = {}
missing_final = []
def probe(item):
    idx, h, na, pre, pth, tname = item
    out = []
    for ext in WIDE:
        rel = pre + ext
        try:
            data = fetch(CDN + rel)
            save(rel, data)
            out.append((rel, len(data), None))
        except Exception as e:
            out.append((rel, 0, str(e)[:60] or type(e).__name__))
    return item, out

with ThreadPoolExecutor(max_workers=12) as ex:
    for item, results in ex.map(probe, targets):
        idx, h, na, pre, pth, tname = item
        hit = [r for r in results if r[2] is None]
        if hit:
            got += 1
            exts_found = [os.path.splitext(r[0])[1] for r in hit]
            hits_summary.setdefault(tuple(exts_found), []).append(pth)
        else:
            missing_final.append((idx, pth, tname, pre))
print(f"resolved {got}/{len(targets)} in {time.time()-t0:.0f}s")
print("=== extension combos found ===")
for combo, names in sorted(hits_summary.items(), key=lambda x: -len(x[1])):
    print(f"  {'+'.join(combo)} x{len(names)}  e.g. {names[0]}")
print(f"=== still missing: {len(missing_final)} ===")
for m in missing_final[:10]:
    print("  ", m[0], m[1], m[2])
