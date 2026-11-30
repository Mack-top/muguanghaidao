#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generate clearly-marked LOCAL placeholder images for vendor assets that are
referenced by the localized game code but absent from the vendor-CDN snapshot.

2026-11-30 审计发现（"原厂资料全本地化"轮）：本地化补丁把 31 处原厂 CDN 域名换成
本地镜像，但其中 23 个散件 URL（分享卡 wx_share_*、贸易船/远征分享图、支付横幅
payBanner、私域二维码 Subscriptions-QR-Code / General_Customer_Service2）位于原厂
CDN 的 /mix-game/ 根目录（不在 resources/label-plus bundle 清单内），本地化工具当年
未覆盖、lazy-mirror 也从未收到过请求 → cdn_mirror 无这些文件，运行时 404。

本脚本不伪造原厂资料：在 repo 根 `local_fallback/mix-game/...` 生成中性灰底、
明确标注 "LOCAL PLACEHOLDER · 原图未镜像" 的 PNG，由两台本地服务器在 /mix-game/
未命中时回退提供（响应带 X-Local-Fallback: 1），cdn_mirror/ 保持纯原厂快照语义。
清单写入 local_fallback/_local_placeholders.json 供审计。

Run: python ev_stage/fill_local_placeholders.py
"""
import json
import os
import sys

REPO_ROOT = os.environ.get("MGHD_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FALLBACK = os.path.join(REPO_ROOT, "local_fallback")

# (path under mix-game/, pixel size, 用途)
PLACEHOLDERS = [
    ("pay/mr_wx/payBanner.png", (750, 420), "客服消息卡·充值横幅"),
    ("privateDomain/General_Customer_Service2.png", (343, 343), "客服面板二维码"),
    ("privateDomain/Subscriptions-QR-Code.png", (343, 343), "社区订阅二维码"),
    ("share/mr_wx_share/wx_share_21.png", (500, 400), "分享卡"),
    ("share/mr_wx_share/wx_share_22.png", (500, 400), "分享卡"),
    ("share/mr_wx_share/wx_share_23.png", (500, 400), "分享卡"),
    ("share/mr_wx_share/wx_share_24.png", (500, 400), "分享卡"),
    ("share/mr_wx_share/wx_share_25.png", (500, 400), "分享卡"),
    ("share/mr_wx_share/wx_share_26.png", (500, 400), "分享卡"),
    ("share/mr_wx_share/wx_share_27.png", (500, 400), "分享卡"),
    ("share/mr_wx_share/wx_share_28.png", (500, 400), "分享卡"),
    ("share/mr_wx_share/wx_share_29.png", (500, 400), "分享卡"),
    ("share/mr_wx_share/wx_share_101.png", (500, 400), "助威分享卡"),
    ("share/mr_wx_share/wx_share_104.png", (500, 400), "助威分享卡"),
    ("share/mr_wx_share/wx_share_105.png", (500, 400), "助威分享卡"),
    ("share/mr_wx_share/wx_share_106.png", (500, 400), "助威分享卡"),
    ("share/mr_wx_share/wx_share_107.png", (500, 400), "助威分享卡"),
    ("share/mr_wx_share/wx_share_default.png", (500, 400), "默认分享卡"),
    ("share/mr_ship_share", (500, 400), "贸易船分享图(代码常量,无扩展名)"),
    ("share/mr_ship_share.png", (500, 400), "贸易船分享图(带扩展名变体)"),
    ("share/mr_pure_share", (500, 400), "纯分享图(代码常量,无扩展名)"),
    ("share/mr_pure_share.png", (500, 400), "纯分享图(带扩展名变体)"),
    ("share/mr_expedition_share/mr_expedition_share", (500, 400), "远征分享图(代码常量,无扩展名)"),
    ("share/mr_expedition_share/mr_expedition_share.png", (500, 400), "远征分享图(带扩展名变体)"),
]


def make_placeholder(size, label_zh, path):
    from PIL import Image, ImageDraw, ImageFont
    w, h = size
    img = Image.new("RGB", (w, h), (36, 41, 51))
    d = ImageDraw.Draw(img)
    # 深灰棋盘底纹，明显区别于原厂素材
    step = max(24, w // 16)
    for y in range(0, h, step):
        for x in range(0, w, step):
            if (x // step + y // step) % 2 == 0:
                d.rectangle([x, y, x + step - 1, y + step - 1], fill=(44, 51, 63))
    try:
        f_big = ImageFont.load_default(size=max(14, min(w, h) // 9))
        f_small = ImageFont.load_default(size=max(10, min(w, h) // 20))
    except TypeError:  # Pillow<10 无 size 参数
        f_big = f_small = ImageFont.load_default()
    def center(y, text, font, fill):
        bbox = d.textbbox((0, 0), text, font=font)
        d.text(((w - (bbox[2] - bbox[0])) / 2, y), text, font=font, fill=fill)
    center(h * 0.34, "LOCAL PLACEHOLDER", f_big, (240, 198, 116))
    center(h * 0.52, "原图未镜像 (vendor asset not captured)", f_small, (170, 184, 204))
    center(h * 0.62, label_zh, f_small, (170, 184, 204))
    out = os.path.join(FALLBACK, "mix-game")
    os.makedirs(os.path.join(out, os.path.dirname(path) or "."), exist_ok=True)
    fn = os.path.join(out, path)
    img.save(fn, "PNG")
    return fn


def main():
    manifest = {"regenerated": "2026-11-30",
                "note": "clearly-marked local placeholders for vendor assets absent from cdn_mirror; served via X-Local-Fallback",
                "files": []}
    made = 0
    for path, size, label in PLACEHOLDERS:
        fn = make_placeholder(size, label, path)
        manifest["files"].append({"path": "mix-game/" + path, "size": os.path.getsize(fn), "purpose": label})
        made += 1
    with open(os.path.join(FALLBACK, "_local_placeholders.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print("generated %d placeholder images under local_fallback/mix-game/" % made)
    return 0


if __name__ == "__main__":
    sys.exit(main())
