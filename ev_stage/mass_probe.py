# Mass-probe clean prefab uuids on CDN, download everything that returns 200
import json, os, time, urllib.request, ssl
from concurrent.futures import ThreadPoolExecutor

B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
def decomp(c):
    if len(c) in (22, 23):
        r = 2 if len(c) == 22 else 5
        bits = 0
        for ch in c[r:]:
            bits = (bits << 6) | B64.index(ch)
        hx = ""
        for i in range((32 - r) - 1, -1, -1):
            hx += "%x" % ((bits >> (4 * i)) & 0xF)
        return c[:r] + hx
    return c

REPO_ROOT = os.environ.get("MGHD_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "https://incubator-static.easygame2021.com/mix-game/mr_wx_online/remote/resources"
OUT = os.path.join(REPO_ROOT, "cdn", "prefabs")
os.makedirs(OUT, exist_ok=True)
cfg = json.load(open(os.path.join(REPO_ROOT, "cdn", "resources_config.json")))
u, paths = cfg["uuids"], cfg["paths"]
vi = cfg["versions"]["import"]
hashes = {vi[i]: vi[i + 1] for i in range(0, len(vi), 2)}
packs = cfg.get("packs", {})
packed = set()
for mem in packs.values():
    packed.update(mem)

# candidates: prefab paths, clean uuid, not packed, has import hash
cands = []
for k, v in paths.items():
    idx = int(k)
    c = str(u[idx])
    if v[0].startswith("prefab/") and "@" not in c and len(c) in (22, 23) and idx not in packed and idx in hashes:
        cands.append((v[0], idx, c, hashes[idx]))
print("prefab candidates:", len(cands))

ctx = ssl.create_default_context(); ctx.check_hostname = False; ctx.verify_mode = ssl.CERT_NONE
def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=20, context=ctx) as r:
        return r.read()

def work(item):
    p, idx, c, h = item
    full = decomp(c)
    dashed = f"{full[:8]}-{full[8:12]}-{full[12:16]}-{full[16:20]}-{full[20:]}"
    url = f"{BASE}/import/{full[:2]}/{dashed}.{h}.json"
    try:
        data = fetch(url)
        fn = os.path.join(OUT, p.replace("/", "_") + ".json")
        if not os.path.exists(fn):
            open(fn, "wb").write(data)
        return ("OK", p, len(data))
    except Exception as e:
        return ("NO", p, getattr(e, "code", 0))

t0 = time.time()
with ThreadPoolExecutor(max_workers=10) as ex:
    results = list(ex.map(work, cands))
okr = [r for r in results if r[0] == "OK"]
print(f"OK={len(okr)} FAIL={len(results)-len(okr)} in {time.time()-t0:.1f}s")
for r in okr[:50]:
    print("  OK", f"{r[2]:>7}", r[1])
