#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Full HTTP boot-chain verification: request EVERY asset the game will load
through the real local server and assert all of them return 200.

回答"能不能正常运行/会不会卡资源加载"：引擎启动要取的资产逐个列出——
  * Web 构建链: /, wx-polyfill.js, game.js, settings, game.json, cocos-js wasm,
    subpackages/script/{game.js,config}, assets/{main,internal}/**（本地 bundle）
  * 镜像链: /mix-game/mr_wx_online/remote/{resources,label-plus}/ 全部 4536 个载荷
任何非 200 即退出码 1 并列出失败清单（正是"加载资源失败"的直接原因定位工具）。

用法:
  python ev_stage/verify_http_serve.py --url http://127.0.0.1:9234        # web/serve.py（页面+镜像）
  python ev_stage/verify_http_serve.py --url http://127.0.0.1:9234 --mirror-only
  python ev_stage/verify_http_serve.py --url http://127.0.0.1:PORT --cdn   # serve_cdn.py（仅镜像链）
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

REPO_ROOT = os.environ.get("MGHD_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MIRROR_ROOT = os.path.join(REPO_ROOT, "cdn_mirror")


def build_web_urls():
    """All files under web/ that the page/engine can request."""
    urls = []
    web = os.path.join(REPO_ROOT, "web")
    for dp, _dns, fns in os.walk(web):
        for fn in fns:
            rel = os.path.relpath(os.path.join(dp, fn), web).replace(os.sep, "/")
            urls.append("/" + urllib.parse.quote(rel))
    return urls


def build_boot_urls():
    """The explicit boot chain the engine walks before any gameplay asset."""
    return [
        "/", "/wx-polyfill.js", "/game.js", "/game.json",
        "/src/settings.f38d5.json",
        "/subpackages/script/game.js", "/subpackages/script/config.c68b8.json",
        "/cocos-js/assets/spine-17c81aa0.wasm", "/cocos-js/assets/meshopt_decoder.wasm-12c0a404.wasm",
        "/assets/main/config.73cd7.json", "/assets/internal/config.bb093.json",
    ]


def build_mirror_urls(prefix):
    """Every payload file of the local CDN mirror, as the engine requests it."""
    man = json.load(open(os.path.join(MIRROR_ROOT, "_manifest.json"), encoding="utf-8"))
    base = "/mix-game/mr_wx_online/"
    return [base + p for p in man["files"]]


def fetch(base, path, timeout=30):
    url = base.rstrip("/") + path
    req = urllib.request.Request(url, headers={"User-Agent": "boot-verify/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            n = len(r.read())
            return path, r.status, n, None
        # unreachable
    except urllib.error.HTTPError as e:
        return path, e.code, 0, str(e)
    except Exception as e:
        return path, None, 0, str(e)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--mirror-only", action="store_true", help="只验证镜像链（serve_cdn.py 模式）")
    ap.add_argument("--cdn", action="store_true", help="同 --mirror-only（别名）")
    ap.add_argument("--workers", type=int, default=12)
    args = ap.parse_args()
    if args.cdn:
        args.mirror_only = True

    base = args.url
    tasks = []
    if not args.mirror_only:
        tasks += build_boot_urls()
        tasks += build_web_urls()
    tasks += build_mirror_urls(base)
    # 去重保序
    seen = set()
    tasks = [t for t in tasks if not (t in seen or seen.add(t))]

    print("verify_http_serve: %d URLs against %s" % (len(tasks), base))
    fails = []
    ok = 0
    with ThreadPoolExecutor(max_workers=args.workers) as ex:
        for path, status, n, err in ex.map(lambda p: fetch(base, p), tasks):
            if status == 200:
                ok += 1
            else:
                fails.append((path, status, err))
                if len(fails) <= 40:
                    print("  FAIL %s -> %s %s" % (path, status, err or ""))
    print("----")
    print("ok=%d fail=%d / total=%d" % (ok, len(fails), len(tasks)))
    if fails:
        print("FAILURES (%d):" % len(fails))
        for path, status, err in fails[:80]:
            print("  %s -> %s %s" % (path, status, err or ""))
        if len(fails) > 80:
            print("  ... +%d more" % (len(fails) - 80))
        return 1
    print("BOOT-CHAIN OK: every asset the game requests is served with HTTP 200.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
