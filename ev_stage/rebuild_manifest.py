#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Rebuild cdn_mirror/_manifest.json from what is actually on disk.

2026-11-30 审计复核结论：旧 _manifest.json 与磁盘的"差异"（4602 vs 4534）并非缺
文件，而是路径口径不同——旧清单用 URL 相对路径（remote/...），磁盘相对路径带
mix-game/mr_wx_online/ 前缀。本脚本以磁盘为准重建清单，统一采用与游戏 URL 一致
的 remote/... 口径（去掉 mix-game/mr_wx_online/ 前缀），排除 _missing.txt 等
记账文件，并把新旧口径差异摘要写入 _manifest_rebuild.json 供审计对照。

Run: python ev_stage/rebuild_manifest.py
"""
import json
import os
import sys

REPO_ROOT = os.environ.get("MGHD_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MIRROR = os.path.join(REPO_ROOT, "cdn_mirror")
MANIFEST = os.path.join(MIRROR, "_manifest.json")
PAYLOAD_PREFIX = "mix-game/mr_wx_online/"          # URL root of the game payload
BOOKKEEPING = {"_manifest.json", "_manifest_rebuild.json", "_missing.txt",
               "_missing_classified.json"}


def main():
    files = []          # URL-relative payload paths (remote/...)
    total = 0
    for dirpath, _dirnames, filenames in os.walk(MIRROR):
        for name in filenames:
            if name in BOOKKEEPING:
                continue
            fn = os.path.join(dirpath, name)
            rel = os.path.relpath(fn, MIRROR).replace(os.sep, "/")
            size = os.path.getsize(fn)
            total += size
            if rel.startswith(PAYLOAD_PREFIX):
                files.append(rel[len(PAYLOAD_PREFIX):])
            else:
                files.append(rel)
    files.sort()
    old = json.load(open(MANIFEST, encoding="utf-8"))
    new = {
        "files": files,
        "total_bytes": total,
        "bundles": old.get("bundles", {}),
        "regenerated": "2026-11-30",
        "path_convention": "URL-relative (remote/...), payload root mix-game/mr_wx_online/",
        "note": "rebuilt from disk by ev_stage/rebuild_manifest.py",
    }
    old_set = set(old.get("files", []))
    new_set = set(files)
    diff = {
        "old_count": len(old_set),
        "disk_count": len(files),
        "listed_but_not_on_disk": sorted(old_set - new_set),
        "on_disk_but_not_listed": sorted(new_set - old_set),
        "note": "paths normalized to URL-relative before comparison",
    }
    with open(MANIFEST, "w", encoding="utf-8") as f:
        json.dump(new, f, ensure_ascii=False, indent=1)
    with open(os.path.join(MIRROR, "_manifest_rebuild.json"), "w", encoding="utf-8") as f:
        json.dump(diff, f, ensure_ascii=False, indent=1)
    print("manifest: %d payload files, %d bytes (old listed %d, path-normalized)" % (len(files), total, len(old_set)))
    print("listed-but-not-on-disk: %d, on-disk-but-not-listed: %d" % (len(diff["listed_but_not_on_disk"]), len(diff["on_disk_but_not_listed"])))
    return 0


if __name__ == "__main__":
    sys.exit(main())
