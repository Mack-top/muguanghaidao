@echo off
chcp 65001 >nul
title Twilight Isle - local CDN mirror (port 9234)
echo.
echo  [Twilight Isle] local CDN mirror
echo  Root : cdn_mirror\mix-game\mr_wx_online
echo  URL  : http://127.0.0.1:9234/mix-game/mr_wx_online/
echo  Missing files are auto-fetched from origin and cached locally.
echo  Keep this window open while playing in WeChat DevTools.
echo.
python serve_cdn.py
pause
