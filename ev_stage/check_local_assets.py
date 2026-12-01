#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Verify every vendor asset reference in the runnable deliverables resolves
locally (mirror file or clearly-marked local placeholder) — the regression
probe for the "原厂资料全本地运行" requirement.

2026-11-30 审计新增：本地化补丁中的 127.0.0.1:9234 资产 URL 必须逐一可在本地解析：
  * cdn_mirror/<path>            —— 原厂快照（首选）
  * local_fallback/<path>        —— 明确标注的本地占位（原厂散件未镜像时的兜底）
同时断言可运行副本（web/、local_project/ 的 js/json/html）中不再出现原厂静态 CDN
域名 incubator-static.easygame2021.com。任何一项失败 exit 1。

Run: python ev_stage/check_local_assets.py
"""
import json
import os
import re
import sys

REPO_ROOT = os.environ.get("MGHD_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MIRROR = os.path.join(REPO_ROOT, "cdn_mirror")
FALLBACK = os.path.join(REPO_ROOT, "local_fallback")
RUNNABLE = [
    "web/subpackages/script/game.js",
    "local_project/subpackages/script/game.js",
    "web/src/settings.f38d5.json",
    "local_project/src/settings.f38d5.json",
    "web/index.html",
    "web/acceptance.html",
    "web/wx-polyfill.js",
    "web/game.js",
]
URL_RE = re.compile(r"http://127\.0\.0\.1:9234/([A-Za-z0-9._/@-]+)")
VENDOR_STATIC_RE = re.compile(r"incubator-static\.easygame2021\.com")


def main():
    urls = set()
    for rel in RUNNABLE:
        p = os.path.join(REPO_ROOT, rel)
        if not os.path.exists(p):
            continue
        text = open(p, encoding="utf-8", errors="ignore").read()
        for m in URL_RE.finditer(text):
            path = m.group(1)
            if path.endswith("/"):              # 目录前缀（settings server 等）不算资产
                continue
            if "/" not in path:                 # 无路径结构（注释省略号等）不算资产
                continue
            urls.add(path)

    mirror_hit, fallback_hit, missing = [], [], []
    for path in sorted(urls):
        if os.path.isfile(os.path.join(MIRROR, path)):
            mirror_hit.append(path)
        elif os.path.isfile(os.path.join(FALLBACK, path)):
            fallback_hit.append(path)
        else:
            missing.append(path)

    vendor_static = []
    for rel in RUNNABLE:
        p = os.path.join(REPO_ROOT, rel)
        if not os.path.exists(p):
            continue
        text = open(p, encoding="utf-8", errors="ignore").read()
        n = len(VENDOR_STATIC_RE.findall(text))
        if n:
            vendor_static.append({"file": rel, "count": n})

    result = {
        "asset_urls_checked": len(urls),
        "mirror": len(mirror_hit),
        "local_fallback": len(fallback_hit),
        "missing": missing,
        "vendor_static_domain_remaining": vendor_static,
        "ok": not missing and not vendor_static,
    }
    print(json.dumps(result, ensure_ascii=False, indent=1))
    if not result["ok"]:
        print("CHECK FAILED: unresolved local asset URLs or vendor static-domain remnants", file=sys.stderr)
        return 1
    print("CHECK OK: all %d localized asset URLs resolve locally (%d mirror + %d placeholder); 0 vendor static-domain remnants"
          % (len(urls), len(mirror_hit), len(fallback_hit)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
