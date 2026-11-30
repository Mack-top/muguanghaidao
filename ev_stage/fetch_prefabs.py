# Resolve Cocos 3.8 remote bundle imports: decompress uuids -> dashed filenames
import json, os, urllib.request, ssl

REPO_ROOT = os.environ.get("MGHD_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "https://incubator-static.easygame2021.com/mix-game/mr_wx_online/remote/resources"
CFG = os.path.join(REPO_ROOT, "cdn", "resources_config.json")
OUT = os.path.join(REPO_ROOT, "cdn", "prefabs")
os.makedirs(OUT, exist_ok=True)

B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"

def uuid_to_filename(c):
    """c = uuid as stored in config; return (dir2, filename_without_ext)."""
    if len(c) in (22, 23):
        reserved = 2 if len(c) == 22 else 5
        bits = 0
        hexstr = ""
        for ch in c[reserved:]:
            bits = (bits << 6) | B64.index(ch)
        nbits = 6 * (len(c) - reserved)
        total_hex = 32 - reserved
        for i in range(total_hex - 1, -1, -1):
            hexstr = "%x" % ((bits >> (4 * i)) & 0xF) + hexstr
        hex32 = c[:reserved] + hexstr
        dashed = f"{hex32[:8]}-{hex32[8:12]}-{hex32[12:16]}-{hex32[16:20]}-{hex32[20:]}"
        return hex32[:2], dashed
    return c[:2], c

cfg = json.load(open(CFG))
uuids, paths = cfg["uuids"], cfg["paths"]
vi = cfg["versions"]["import"]
hash_by_idx = {vi[i]: vi[i + 1] for i in range(0, len(vi), 2)}
path2uuid = {v[0]: int(k) for k, v in paths.items()}

WANT = ["prefab/login/GameLoginPanel","prefab/game-ui/shop/QrCodePayPanel",
 "prefab/game-ui/MainUI/EntryRank","prefab/game-ui/MainUI/BattlePassEntry",
 "prefab/game-ui/MainUI/UIQuestBar","prefab/game-ui/Cultivate/breed_friend/BreedFriendHall",
 "prefab/game-ui/Cultivate/breed_friend/BreedChooseFriend",
 "prefab/game-ui/Cultivate/breed_friend/BreedFriendItem",
 "prefab/common/TestPayPanel","prefab/game-ui/MainUI/entry/EntryDrawCardRoom",
 "prefab/mushroomNode/MushroomSpineRuntimeBootstrap","prefab/game-ui/main/MrNormalSpine",
 "prefab/game-ui/mrOrder/MrOrderPanel","prefab/game-ui/Social/SocialPanel",
 "prefab/game-ui/community/CommunityPanel","prefab/game-ui/contest/ContestPanel",
 "prefab/game-ui/expedition/ExpeditionPanel","prefab/game-ui/battlePass/BattlePassPanel",
 "prefab/game-ui/shop/ShopPanel","prefab/game-ui/Cultivate/CultivatePanel",
 "prefab/game-ui/MainUI/MainUIPanel","prefab/scene/LandPanel","prefab/game-ui/box/BoxPanel",
 "prefab/game-ui/mine/MinePanel","prefab/game-ui/ship/ShipPanel",
 "prefab/common/SoftGuidePanel","prefab/game-ui/mail/MailDetailsNewPanel"]

ctx = ssl.create_default_context(); ctx.check_hostname = False; ctx.verify_mode = ssl.CERT_NONE
def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=25, context=ctx) as r:
        return r.read()

ok = fail = miss = 0
seen = set()
for want in WANT:
    base = want.split("/")[-1].lower()
    matches = sorted(set(p for p in path2uuid if base in p.lower() and "/" in p[len(p)-len(base)-1:] or p.lower().endswith("/" + base) or p.lower() == want.lower()))
    exact = [p for p in path2uuid if p.lower() == want.lower()]
    matches = exact or matches
    if not matches:
        print("MISS", want); miss += 1
        continue
    for p in matches[:2]:
        idx = path2uuid[p]
        h = hash_by_idx.get(idx)
        if not h:
            print("NOHASH", p); continue
        d2, fname = uuid_to_filename(uuids[idx])
        url = f"{BASE}/import/{d2}/{fname}.{h}.json"
        fn = os.path.join(OUT, p.replace("/", "_") + ".json")
        if fn in seen: continue
        seen.add(fn)
        try:
            data = fetch(url)
            open(fn, "wb").write(data)
            ok += 1
            print("OK", f"{len(data):>7}", p)
        except Exception as e:
            fail += 1
            print("FAIL", p, "->", url.rsplit("/", 1)[-1], str(e)[:60])
print(f"ok={ok} fail={fail} miss={miss}")
