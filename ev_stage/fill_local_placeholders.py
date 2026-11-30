#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generate clearly-marked LOCAL placeholder images for vendor assets that are
referenced by the localized game code but absent from the vendor-CDN snapshot.

2026-11-30 审计发现（"原厂资料全本地化"轮）：本地化补丁把 31 处原厂 CDN 域名换成
本地镜像，但其中 21 个散件 URL（分享卡 wx_share_*、贸易船/远征分享图、支付横幅
payBanner、私域二维码 Subscriptions-QR-Code / General_Customer_Service2）位于原厂
CDN 的 /mix-game/ 根目录（不在 resources/label-plus bundle 清单内），本地化工具当年
未覆盖、lazy-mirror 也从未收到过请求 → cdn_mirror 无这些文件，运行时 404。

本脚本不伪造原厂资料：在 repo 根 `local_fallback/mix-game/...` 生成**主题插画占位图**
（底图为本仓自绘/生成的暮光海岛风格插画 `ev_stage/placeholder_assets/`，非原厂素材），
并统一叠加半透明 "LOCAL PLACEHOLDER · 本地占位图（原图未镜像）" 标注条，由两台本地
服务器在 /mix-game/ 未命中时回退提供（响应带 X-Local-Fallback: 1）。cdn_mirror/ 保持
纯原厂快照语义。清单写入 local_fallback/_local_placeholders.json 供审计。

Run: python ev_stage/fill_local_placeholders.py
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont, ImageEnhance

REPO_ROOT = os.environ.get("MGHD_ROOT") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FALLBACK = os.path.join(REPO_ROOT, "local_fallback")
ASSETS = os.path.join(REPO_ROOT, "ev_stage", "placeholder_assets")

# 主题底图（自绘/生成素材，非原厂资料）
BASE_ISLAND = os.path.join(ASSETS, "base_island.png")      # 通用：分享卡/二维码
BASE_SHIP = os.path.join(ASSETS, "base_ship.png")          # 贸易船分享
BASE_EXPEDITION = os.path.join(ASSETS, "base_expedition.png")  # 远征分享
BASE_BANNER = os.path.join(ASSETS, "base_banner.png")      # 支付/活动横幅

# (path under mix-game/, pixel size, 用途, 底图)
PLACEHOLDERS = [
    ("pay/mr_wx/payBanner.png", (750, 420), "客服消息卡·充值横幅", BASE_BANNER),
    ("privateDomain/General_Customer_Service2.png", (343, 343), "客服面板二维码占位", BASE_ISLAND),
    ("privateDomain/Subscriptions-QR-Code.png", (343, 343), "社区订阅二维码占位", BASE_ISLAND),
    ("share/mr_wx_share/wx_share_21.png", (500, 400), "分享卡占位", BASE_ISLAND),
    ("share/mr_wx_share/wx_share_22.png", (500, 400), "分享卡占位", BASE_ISLAND),
    ("share/mr_wx_share/wx_share_23.png", (500, 400), "分享卡占位", BASE_ISLAND),
    ("share/mr_wx_share/wx_share_24.png", (500, 400), "分享卡占位", BASE_ISLAND),
    ("share/mr_wx_share/wx_share_25.png", (500, 400), "分享卡占位", BASE_ISLAND),
    ("share/mr_wx_share/wx_share_26.png", (500, 400), "分享卡占位", BASE_ISLAND),
    ("share/mr_wx_share/wx_share_27.png", (500, 400), "分享卡占位", BASE_ISLAND),
    ("share/mr_wx_share/wx_share_28.png", (500, 400), "分享卡占位", BASE_ISLAND),
    ("share/mr_wx_share/wx_share_29.png", (500, 400), "分享卡占位", BASE_ISLAND),
    ("share/mr_wx_share/wx_share_101.png", (500, 400), "助威分享卡占位", BASE_ISLAND),
    ("share/mr_wx_share/wx_share_104.png", (500, 400), "助威分享卡占位", BASE_ISLAND),
    ("share/mr_wx_share/wx_share_105.png", (500, 400), "助威分享卡占位", BASE_ISLAND),
    ("share/mr_wx_share/wx_share_106.png", (500, 400), "助威分享卡占位", BASE_ISLAND),
    ("share/mr_wx_share/wx_share_107.png", (500, 400), "助威分享卡占位", BASE_ISLAND),
    ("share/mr_wx_share/wx_share_default.png", (500, 400), "默认分享卡占位", BASE_ISLAND),
    ("share/mr_ship_share", (500, 400), "贸易船分享占位(代码常量,无扩展名)", BASE_SHIP),
    ("share/mr_ship_share.png", (500, 400), "贸易船分享占位(带扩展名变体)", BASE_SHIP),
    ("share/mr_pure_share", (500, 400), "纯分享图占位(代码常量,无扩展名)", BASE_ISLAND),
    ("share/mr_pure_share.png", (500, 400), "纯分享图占位(带扩展名变体)", BASE_ISLAND),
    ("share/mr_expedition_share/mr_expedition_share", (500, 400), "远征分享占位(代码常量,无扩展名)", BASE_EXPEDITION),
    ("share/mr_expedition_share/mr_expedition_share.png", (500, 400), "远征分享占位(带扩展名变体)", BASE_EXPEDITION),
]

FONT_CJK = os.path.join(ASSETS, "NotoSansSC.ttf")   # Noto Sans SC（OFL 许可，见 NotoSansSC-OFL.txt）
_font_cache = {}


def _font(px):
    px = max(11, int(px))
    if px not in _font_cache:
        try:
            _font_cache[px] = ImageFont.truetype(FONT_CJK, px)
        except Exception:
            try:
                _font_cache[px] = ImageFont.load_default(size=px)
            except TypeError:
                _font_cache[px] = ImageFont.load_default()
    return _font_cache[px]


BAND_FILL = (12, 10, 24, 200)        # 半透明深紫黑
BAND_EDGE = (240, 198, 116, 255)     # 暖金描边
TEXT_MAIN = (245, 225, 180, 255)
TEXT_SUB = (200, 205, 225, 220)


def _load_base(path, size):
    """Center-crop + resize the base illustration to exactly `size`."""
    img = Image.open(path).convert("RGB")
    tw, th = size
    sw, sh = img.size
    scale = max(tw / sw, th / sh)
    nw, nh = int(sw * scale + 0.5), int(sh * scale + 0.5)
    img = img.resize((nw, nh), Image.LANCZOS)
    left = (nw - tw) // 2
    top = (nh - th) // 2
    return img.crop((left, top, left + tw, top + th))


def make_placeholder(size, label_zh, path, base_path):
    w, h = size
    img = _load_base(base_path, size)
    # 轻微压暗，保证标注条可读
    img = ImageEnhance.Brightness(img).enhance(0.92)

    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    f_big = _font(min(w, h) / 10)
    f_small = _font(min(w, h) / 22)

    def center(draw, y, text, font, fill, max_w=None):
        # 自适应：超宽时逐级缩小字号，保证不溢出画布
        limit = max_w if max_w else w * 0.94
        while True:
            bbox = draw.textbbox((0, 0), text, font=font)
            tw = bbox[2] - bbox[0]
            if tw <= limit or getattr(font, "size", 8) <= 9:
                break
            font = _font(int(getattr(font, "size", 12) * limit / tw))
        draw.text(((w - tw) / 2, y), text, font=font, fill=fill)

    # 底部标注条：LOCAL PLACEHOLDER + 中文说明（不可错认为原厂素材）
    band_h = max(52, h // 5)
    band_top = h - band_h
    d.rectangle([0, band_top, w, h], fill=BAND_FILL)
    d.line([(0, band_top), (w, band_top)], fill=BAND_EDGE, width=2)
    center(d, band_top + band_h * 0.13, "LOCAL PLACEHOLDER", f_big, TEXT_MAIN, max_w=w * 0.82)
    center(d, band_top + band_h * 0.53, "本地占位图 · 原图未镜像 · " + label_zh, f_small, TEXT_SUB, max_w=w * 0.94)

    out = os.path.join(FALLBACK, "mix-game")
    os.makedirs(os.path.join(out, os.path.dirname(path) or "."), exist_ok=True)
    fn = os.path.join(out, path)
    Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB").save(fn, "PNG", optimize=True)
    return fn


def main():
    for base in (BASE_ISLAND, BASE_SHIP, BASE_EXPEDITION, BASE_BANNER):
        if not os.path.exists(base):
            print("missing base asset: %s (run image generation first)" % base, file=sys.stderr)
            return 1
    manifest = {"regenerated": "2026-11-30",
                "note": "themed local placeholders (original illustration from ev_stage/placeholder_assets, NOT vendor assets) "
                        "with a mandatory LOCAL PLACEHOLDER band; served via X-Local-Fallback",
                "base_assets": ["ev_stage/placeholder_assets/base_island.png",
                                 "ev_stage/placeholder_assets/base_ship.png",
                                 "ev_stage/placeholder_assets/base_expedition.png",
                                 "ev_stage/placeholder_assets/base_banner.png"],
                "files": []}
    made = 0
    for path, size, label, base_path in PLACEHOLDERS:
        fn = make_placeholder(size, label, path, base_path)
        manifest["files"].append({"path": "mix-game/" + path, "size": os.path.getsize(fn), "purpose": label})
        made += 1
    with open(os.path.join(FALLBACK, "_local_placeholders.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print("generated %d themed placeholder images under local_fallback/mix-game/" % made)
    return 0


if __name__ == "__main__":
    sys.exit(main())
