# -*- coding: utf-8 -*-
# Full-mirror remote bundles (resources + label-plus) from the original CDN
# into cdn_mirror/, preserving the exact CDN path structure:
#   cdn_mirror/mix-game/mr_wx_online/remote/{bundle}/config.{ver}.json
#   cdn_mirror/mix-game/mr_wx_online/remote/{bundle}/import/{2}/{uuid}.{hash}.json
#   cdn_mirror/mix-game/mr_wx_online/remote/{bundle}/native/{2}/{uuid}.{hash}.{ext}
# After this, serve_cdn.py serves the mirror on http://127.0.0.1:9234/.
import json, os, ssl, time, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor

REPO_ROOT = os.environ.get("MGHD_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CDN_BASE = "https://incubator-static.easygame2021.com/mix-game/mr_wx_online/"
OUTBASE = os.path.join(REPO_ROOT, "cdn_mirror/mix-game/mr_wx_online")
SRC = {
    "resources": ("cdn/resources_config.json", "1be56"),
    "label-plus": ("cdn/label-plus_config.json", "b5d00"),
}
B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"

def decomp(c):
    """22/23-char compressed uuid -> dashed 36-char; others as-is."""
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

def split_uuid(c):
    """compressed uuid (+ optional @subasset) -> (dashed36 or as-is, sub or '')"""
    if "@" in c:
        p, sub = c.split("@", 1)
        return decomp(p), sub
    return decomp(c), ""

def asset_name(c):
    """URL uuid part: decompressed parent + optional @sub suffix"""
    u, sub = split_uuid(c)
    return u + (f"@{sub}" if sub else "")

ctx = ssl.create_default_context(); ctx.check_hostname = False; ctx.verify_mode = ssl.CERT_NONE
HDRS = {"User-Agent": "Mozilla/5.0"}

def fetch(url):
    req = urllib.request.Request(url, headers=HDRS)
    with urllib.request.urlopen(req, timeout=25, context=ctx) as r:
        return r.read()

def save(rel, data):
    fn = os.path.join(OUTBASE, rel.replace("/", os.sep))
    os.makedirs(os.path.dirname(fn), exist_ok=True)
    if os.path.exists(fn) and os.path.getsize(fn) == len(data):
        return "SKIP"
    with open(fn, "wb") as f:
        f.write(data)
    return "OK"

def dl(rel, retries=1):
    url = CDN_BASE + rel
    for attempt in range(retries + 1):
        try:
            data = fetch(url)
            save(rel, data)
            return (rel, len(data), None)
        except Exception as e:
            if attempt >= retries:
                return (rel, 0, str(e)[:80] or type(e).__name__)
            time.sleep(0.5)

# probe multiple candidate extensions for a native asset; keep every hit
def dl_native_multi(rel_prefix, exts):
    out = []
    for ext in exts:
        r, sz, err = dl(rel_prefix + ext, retries=0)
        out.append((r, sz, err))
        if err is None:
            # first hit found; keep probing the rest for dual-format (astc+png)
            continue
    return out

NATIVE_EXT_DEFAULT = [".bin", ".json", ".png", ".jpg", ".mp3", ".ttf", ".txt"]
NATIVE_BY_TYPE = {
    "cc.ImageAsset": [".astc", ".png", ".webp", ".jpg"],
    "cc.AudioClip": [".mp3", ".ogg", ".wav", ".m4a", ".bin"],
    "cc.TTFFont": [".ttf", ".bin"],
    "cc.BufferAsset": [".bin"],
    "sp.SkeletonData": [".ccon", ".json", ".bin", ".atlas", ".txt"],
}

def build_tasks(bundle, cfgpath, ver):
    cfg = json.load(open(os.path.join(ROOT, cfgpath), encoding="utf-8"))
    uuids, paths = cfg["uuids"], cfg["paths"]
    types = cfg.get("types", [])
    extmap = cfg.get("extensionMap", {})
    ccon_idx = set(extmap.get(".ccon", []))
    packs = cfg.get("packs", {})
    packed = set()
    for members in packs.values():
        packed.update(members)
    vi, vn = cfg["versions"]["import"], cfg["versions"]["native"]
    imp_h = {int(vi[i]): vi[i+1] for i in range(0, len(vi), 2)}
    nat_h = {int(vn[i]): vn[i+1] for i in range(0, len(vn), 2)}
    tasks = []
    # 1. bundle config itself
    tasks.append((f"remote/{bundle}/config.{ver}.json", "single", None))
    # 2. imports not covered by packs
    n_imp = 0
    for idx, h in imp_h.items():
        if idx in packed:
            continue
        u_at = asset_name(str(uuids[idx]))
        tasks.append((f"remote/{bundle}/import/{u_at[:2]}/{u_at}.{h}.json", "single", None))
        n_imp += 1
    # 3. pack files (key stays as-is, verified pattern)
    n_pack = 0
    for key in packs:
        idx = int(str(uuids.index(key)))
        h = imp_h.get(idx)
        if h is None:
            continue
        tasks.append((f"remote/{bundle}/import/{key[:2]}/{key}.{h}.json", "single", None))
        n_pack += 1
    # 4. natives
    n_nat = 0
    for idx, h in nat_h.items():
        u_at = asset_name(str(uuids[idx]))
        rel_prefix = f"remote/{bundle}/native/{u_at[:2]}/{u_at}.{h}"
        p = paths.get(str(idx))
        tname = types[p[1]] if p and isinstance(p[1], int) and p[1] < len(types) else None
        if idx in ccon_idx:
            exts = [".ccon", ".png", ".jpg"]  # skeleton + its image sibling
        elif tname in NATIVE_BY_TYPE:
            exts = NATIVE_BY_TYPE[tname]
        else:
            exts = NATIVE_EXT_DEFAULT
        tasks.append((rel_prefix, "multi", exts))
        n_nat += 1
    return tasks, n_imp, n_pack, n_nat

def main():
    all_tasks = []
    for bundle, (cfgpath, ver) in SRC.items():
        tasks, n_imp, n_pack, n_nat = build_tasks(bundle, cfgpath, ver)
        print(f"[{bundle}] config=1 imports={n_imp} packs={n_pack} native_assets={n_nat}")
        all_tasks.extend(tasks)
    print(f"TOTAL task units: {len(all_tasks)}")
    t0 = time.time()
    done = fail = skipped = 0
    total_bytes = 0
    failures = []
    ok_files = []
    with ThreadPoolExecutor(max_workers=12) as ex:
        futs = []
        for rel, kind, exts in all_tasks:
            if kind == "single":
                futs.append(ex.submit(dl, rel))
            else:
                futs.append(ex.submit(dl_native_multi, rel, exts))
        for f in futs:
            res = f.result()
            items = res if isinstance(res, list) else [res]
            for rel, sz, err in items:
                if err is None:
                    if sz == 0:
                        skipped += 1
                    else:
                        ok_files.append(rel)
                        done += 1
                        total_bytes += sz
                else:
                    fail += 1
                    failures.append(f"{rel}\t{err}")
    print(f"DONE new={done} skip={skipped} fail={fail} bytes={total_bytes/1e6:.1f}MB in {time.time()-t0:.0f}s")
    if failures:
        miss = os.path.join(ROOT, "cdn_mirror/_missing.txt")
        with open(miss, "w", encoding="utf-8") as f:
            f.write("\n".join(failures))
        print(f"failures written to {miss} ({len(failures)})")
    with open(os.path.join(ROOT, "cdn_mirror/_manifest.json"), "w", encoding="utf-8") as f:
        json.dump({"files": ok_files, "total_bytes": total_bytes,
                   "bundles": {b: v[1] for b, v in SRC.items()}}, f, ensure_ascii=False, indent=1)
    print("manifest: cdn_mirror/_manifest.json")

if __name__ == "__main__":
    main()
