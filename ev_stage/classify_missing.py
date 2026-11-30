#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Classify cdn_mirror/_missing.txt into expected-404 vs transient errors.

2026-11-30 审计修复：_missing.txt（4148 行）把"原厂 CDN 本身就不存在的资源"
（字体等，404 属预期）与"抓取时端口冲突等瞬时错误"（WinError 10048 等，可重试）
混在一起，无法判断镜像缺口。本脚本输出结构化摘要 _missing_classified.json。

Run: python ev_stage/classify_missing.py
"""
import json
import os
import re
import sys

REPO_ROOT = os.environ.get("MGHD_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MIRROR = os.path.join(REPO_ROOT, "cdn_mirror")
MISSING = os.path.join(MIRROR, "_missing.txt")
OUT = os.path.join(MIRROR, "_missing_classified.json")

TRANSIENT_PATTERNS = [
    (r"WinError 10048", "socket_bind_conflict"),
    (r"timed?\s?out|timeout", "timeout"),
    (r"Reset by peer|Connection reset", "connection_reset"),
    (r"urlopen error.*(Errno|WinError)", "other_socket_error"),
    (r"(?i)(certificate verify|ssl)", "ssl_error"),
]
KNOWN_404_PREFIX = "HTTP Error 404"


def classify(line):
    path, _, err = line.partition("\t")
    err = err.strip()
    if err.startswith(KNOWN_404_PREFIX):
        return path, err, "origin_404_expected"
    for pat, tag in TRANSIENT_PATTERNS:
        if re.search(pat, err):
            return path, err, tag
    return path, err, "other"


def main():
    if not os.path.exists(MISSING):
        print("no _missing.txt; nothing to classify")
        return 0
    buckets = {}
    rows = []
    with open(MISSING, encoding="utf-8") as f:
        for line in f:
            line = line.rstrip("\n")
            if not line:
                continue
            path, err, tag = classify(line)
            buckets.setdefault(tag, []).append(path)
            rows.append({"path": path, "error": err, "class": tag})
    summary = {tag: len(paths) for tag, paths in sorted(buckets.items())}
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump({"total": len(rows), "summary": summary,
                   "retryable_paths": buckets.get("socket_bind_conflict", []) + buckets.get("timeout", []),
                   "rows": rows}, f, ensure_ascii=False)
    print("classified %d entries:" % len(rows))
    for tag, n in summary.items():
        print("  %-24s %d" % (tag, n))
    print("written:", OUT)
    return 0


if __name__ == "__main__":
    sys.exit(main())
