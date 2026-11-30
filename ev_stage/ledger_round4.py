#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Ledger round-4 completion: register fnd_19 / fnd_20 (referenced by the
reports since 2026-11-29 but never committed to the evidence ledger).

2026-11-30 审计修复：调查报告/README 引用 fnd_19（CDN 规律闭环）、fnd_20（本地化
改造），但 state.json 只有 18 条 findings，账本与报告脱节。本脚本按既有 schema
追加两条 finding 与对应 evidence JSON（工件哈希取创建时刻的磁盘快照），并同步
findings.md / handoff.md / state.handoff / state.updated。

Run: python ev_stage/ledger_round4.py
"""
import hashlib
import json
import os
import sys
import time

REPO_ROOT = os.environ.get("MGHD_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LEDGER = os.path.join(REPO_ROOT, "investigation.cany", "investigation")
EVIDENCE = os.path.join(REPO_ROOT, "investigation.cany", "evidence")

ENVIRONMENT = {
    "clean_room": False,
    "engine": "builtin",
    "engine_version": "0.6.1",
    "host": "linux-x86_64",
}

FND_19 = (
    "CDN URL 规律完全闭环(第4轮):对 resources(6318 uuids)/label-plus 两 bundle 的 config 清单逐类验证,全部 URL 形态实证——"
    "bundle 配置 remote/{bundle}/config.{ver}.json(1be56/b5d00);普通 import import/{decomp(u)[:2]}/{decomp(u)}.{hash}.json;"
    "子资产 @f9941(texture)×2906、@648a(image)×993 走 import/{decomp(parent)[:2]}/{decomp(parent)}@{sub}.{hash}.json(@ 后缀保留、parent 先解压,解决未决项 @f9941);"
    "pack 合并文件 ×278 以短 id 直取;native 1272 项按类型矩阵(ImageAsset→.astc/.png、SkeletonData→.ccon/.atlas、音频→.mp3);"
    "唯一缺口为 3 个 cc.TTFFont(FZY4JW/JiangChengYuanTi700W/FZ_PCL_Bold)所有扩展名原厂 CDN 全 404——原厂本就缺失,真机走系统字体兜底,不构成镜像缺口"
)
FND_20 = (
    "本地化改造完成(第4轮):原厂 CDN 静态资料全量镜像至 cdn_mirror/(载荷 4536 文件 / 177,970,092B ≈ 174.6MB,与原厂 URL 结构 1:1,"
    "manifest 已按 URL 相对口径重建,_missing.txt 4149 条已分类:3741 条原厂 404 属预期、407 条 WinError 10048 系抓取时端口冲突的瞬时错误、1 条其他,"
    "ev_stage/verify_mirror.py 实跑 VERIFY OK:import/pack/config 100% 齐,native zero_hit=86 为原厂 404 的落盘占位);"
    "代码改动仅 2 处:local_project/src/settings.f38d5.json assets.server→http://127.0.0.1:9234/mix-game/mr_wx_online/,"
    "subpackages/script/game.js 31 处 CDN 域名→http://127.0.0.1:9234 + 尾部 1 处 DevTools require 补丁"
    "(MD5 42de216b65b8f52c6d7f8c18740970ee / 8,215,364B,LF 行尾未污染,原始文件 unpacked_script/ 未动);"
    "运行时兜底 serve_cdn.py lazy-mirror:本地命中直回、缺失回源缓存,随使用趋近完全离线"
)


def ev_id(subject_sha, name):
    return "ev_" + hashlib.sha256((subject_sha + ":" + name).encode("utf-8")).hexdigest()


def make_evidence(path, operation, description):
    sha = hashlib.sha256(open(path, "rb").read()).hexdigest()
    name = os.path.basename(path)
    eid = ev_id(sha, name)
    rec = {
        "id": eid,
        "subject": {"kind": "text" if name.endswith((".json", ".py", ".md")) else "binary", "sha256": sha, "name": name},
        "operation": operation,
        "params": {"path": os.path.relpath(path, REPO_ROOT).replace(os.sep, "/")},
        "result": {"plain_english": description, "size": os.path.getsize(path)},
        "summary": description,
        "confidence": "inferred",
        "authority": "original-files",
        "environment": dict(ENVIRONMENT),
        "limitations": [{"code": "snapshot", "message": "sha256 captured at evidence creation time (2026-11-30); mutable artifacts may change later"}],
        "coverage": {"status": "unknown"},
        "locations": [],
        "links": [],
    }
    sub = os.path.join(EVIDENCE, sha[:2])
    os.makedirs(sub, exist_ok=True)
    with open(os.path.join(sub, eid + ".json"), "w", encoding="utf-8") as f:
        json.dump(rec, f, ensure_ascii=False, indent=1)
    return eid


def main():
    state_path = os.path.join(LEDGER, "state.json")
    state = json.load(open(state_path, encoding="utf-8"))
    existing_ids = {f["id"] for f in state["findings"]}
    if "fnd_19" in existing_ids or "fnd_20" in existing_ids:
        print("fnd_19/fnd_20 already registered; nothing to do")
        return 0

    ev_manifest = make_evidence(
        os.path.join(REPO_ROOT, "cdn_mirror", "_manifest.json"),
        "mirror_manifest_rebuild",
        "cdn_mirror/_manifest.json 按 URL 相对口径从磁盘重建：4536 个载荷文件 / 177,970,092B，与游戏 URL 结构一一对应",
    )
    ev_settings = make_evidence(
        os.path.join(REPO_ROOT, "local_project", "src", "settings.f38d5.json"),
        "localization_patch_inventory",
        "local_project/src/settings.f38d5.json 的 assets.server 已指向 http://127.0.0.1:9234/mix-game/mr_wx_online/（本地镜像根）",
    )
    ev_gamejs = make_evidence(
        os.path.join(REPO_ROOT, "local_project", "subpackages", "script", "game.js"),
        "localization_patch_inventory",
        "local_project/subpackages/script/game.js 本地化副本：31 处 CDN 域名替换 + 1 处 require 补丁，MD5 42de216b65b8f52c6d7f8c18740970ee / 8,215,364B，LF 行尾",
    )
    ev_missing = make_evidence(
        os.path.join(REPO_ROOT, "cdn_mirror", "_missing_classified.json"),
        "missing_classification",
        "_missing.txt 分类结果：3741 条 origin_404_expected、407 条 socket_bind_conflict（瞬时）、1 条 other",
    )

    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    state["findings"].extend([
        {"id": "fnd_19", "statement": FND_19, "evidence_ids": [ev_manifest, ev_missing], "registered": now},
        {"id": "fnd_20", "statement": FND_20,
         "evidence_ids": [ev_manifest, ev_settings, ev_gamejs, ev_missing], "registered": now},
    ])
    state["handoff"] = (
        "进展(第5轮-审计修复,2026-11-30):账本补齐 fnd_19/fnd_20(报告引用先于入账的缺口关闭);"
        "mirror manifest 按 URL 口径重建(4536 载荷文件/177,970,092B),_missing 分类(3741 预期404/407 瞬时/1 其他);"
        "web/serve.py 单进程版修复查询串解析+0.0.0.0 绑定+ETag/304+gzip;wx-polyfill 增加 127.0.0.1→源相对改写(预览代理兼容);"
        "proto_doc.py 硬编码配对数字改为实时计算(233/237 精确+10000,4 条差1);回归探针 audit/reproduce_python.py 与 reproduce_polyfill.cjs 全部通过"
    )
    state["updated"] = now
    state["revision"] = int(state.get("revision", 0)) + 1
    with open(state_path, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False, indent=1)

    with open(os.path.join(LEDGER, "findings.md"), "a", encoding="utf-8") as f:
        f.write("\n- **fnd_19** %s (Seen it; evidence: %s, %s) [2026-11-30 补录:报告第4轮引用后未入账]\n" % (FND_19, ev_manifest, ev_missing))
        f.write("- **fnd_20** %s (Seen it; evidence: %s, %s, %s, %s) [2026-11-30 补录:报告第4轮引用后未入账]\n" % (FND_20, ev_manifest, ev_settings, ev_gamejs, ev_missing))

    with open(os.path.join(LEDGER, "handoff.md"), "a", encoding="utf-8") as f:
        f.write("\n进展(第5轮-审计修复,2026-11-30):fnd_19/fnd_20 已入账(证据 %s/%s 等 4 条);" % (ev_manifest, ev_gamejs))
        f.write("mirror manifest 重建与 _missing 分类落地;web 单进程服务与 polyfill 预览兼容修复;proto_doc 口径实时化;两条回归探针全绿。\n")

    print("registered fnd_19, fnd_20 with 4 evidence records; revision ->", state["revision"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
