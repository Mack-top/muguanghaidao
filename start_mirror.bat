@echo off
chcp 65001 >nul
title Twilight Isle - local CDN mirror (port 9234)
echo.
echo  [Twilight Isle] local CDN mirror
echo  Root : cdn_mirror\mix-game\mr_wx_online
echo  URL  : http://127.0.0.1:9234/mix-game/mr_wx_online/
echo  Mode : LOCAL-ONLY (default) - never contacts the vendor CDN.
echo  Missing vendor assets are served from local_fallback\ (clearly marked placeholders).
echo  Optional origin re-fetch: set MGHD_ALLOW_ORIGIN=1 before running serve_cdn.py.
echo  Keep this window open while playing in WeChat DevTools.
echo.
python serve_cdn.py
pause
