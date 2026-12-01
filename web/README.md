# 暮光海岛 · 独立 Web 验收环境（canonical）

把微信小游戏《暮光海岛》构建产物（Cocos Creator 3.8.4 / wechatgame）在**浏览器**里运行的
单进程本地环境。不改动原版游戏文件：通过一层 `wx` API 兼容层（`wx-polyfill.js`）补齐微信
运行时能力，并从本地 CDN 镜像（`../cdn_mirror/`）加载全部远程资源。

> 本目录是**唯一权威运行副本**（2026-11-30 审计裁定）。旧双服务栈 `web_run/` 已归档为纯
> 证据工件目录，其运行时文件已删除，防止两份副本漂移。

## 启动

```bash
python web/serve.py            # 默认绑定 0.0.0.0:9234（容器/预览环境）
MGHD_HOST=127.0.0.1 python web/serve.py   # 仅本机使用
MGHD_PORT=9235 python web/serve.py        # 自定义端口
```

或双击仓库根的 **`启动Web验收.bat`**（检查 Python 3.8+、必要文件及 HTTP 就绪后才打开验收台）。
也可运行 `python web/start.py` 使用同样的启动检查。启动窗口保持前台，关闭它会停止服务。

### 浏览器提示 ERR_CONNECTION_REFUSED（尚未进入游戏）

此错误表示浏览器未连上 HTTP 服务，不是游戏画布白屏、登录失败或资源 404。

1. 在**打开浏览器的同一台电脑**上，解压/更新完整仓库后双击根目录 `启动Web验收.bat`。
2. 保持控制台窗口打开，等待出现 `Ready. Game:`，浏览器会自动打开。
3. 若提示 `Python 3.8+ was not found`，先安装 Python 3 并启用 PATH，再重试。
4. 若提示 `Port may be occupied`，9234 可能被旧镜像服务 `serve_cdn.py` 或其他程序占用。
   先在相应旧窗口按 Ctrl+C 停止，再重启 Web 验收。不要仅凭端口监听就认为游戏网页可用。
5. 若仍失败，请复制启动窗口里 `START FAILED` 附近的报错；窗口现在不会闪退。

`127.0.0.1` 永远指浏览器所在的电脑；Arena 沙箱内启动服务并不等于在你的 Windows 上启动。
使用 Arena 时应打开平台提供的 **LIVE PREVIEW**，不要手工输入本机回环地址。
以上仅保证启动链可诊断；不代表已绕过登录墙或完成玩法验收。

| 入口 | 地址 |
|---|---|
| 游戏页面 | http://127.0.0.1:9234/ |
| 功能验收台（截图 + 探针 + 自检） | http://127.0.0.1:9234/acceptance.html |
| 镜像资源 | http://127.0.0.1:9234/mix-game/...（映射 `../cdn_mirror/mix-game/...`） |

## 服务器行为（2026-11-30 审计修复后）

- **路径解析**：容忍查询串（`?v=123`）、URL 片段与百分号编码；`realpath` 包含性检查阻断
  `..`/兄弟目录穿越（读取与下载两条路都堵死）。
- **缓存协商**：每个响应带 `ETag` + `Last-Modified`，命中返回 304——2.46MB 引擎与 174MB
  镜像不再每次全量重拉；`Cache-Control: public, max-age=300`。
- **gzip**：html/js/json/css/txt 等文本资产按 `Accept-Encoding` 压缩传输（game.js 2.46MB →
  ~0.59MB）。
- **安全头**：`X-Content-Type-Options: nosniff`；CDN 回源保持默认 TLS 校验（无 CERT_NONE）。
- **本地占位层**：镜像未命中的原厂散件（分享图/支付横幅/私域二维码，当年未随 bundle 镜像）
  由 `../local_fallback/` 提供**明确标注的主题占位图**（自绘暮光海岛风格插画 + "LOCAL PLACEHOLDER"
  标注条，底图在 `../ev_stage/placeholder_assets/`，非原厂资料；响应带 `X-Local-Fallback: 1`），
  保证静态资料 100% 本地可解析、运行零外联；无扩展名散件按 PNG magic 识别为 image/png。
- **单进程**：同时服务 Web 页面（`web/`）与镜像（`cdn_mirror/`），不再需要 9235 二号服务。
  `serve_cdn.py`（DevTools 流程）同样默认不回源原厂（`MGHD_ALLOW_ORIGIN=1` 才开）。

## 浏览器侧（wx-polyfill.js）

- **离线演示模式（`DEMO_MODE = true`）**：拦截平台登录并注入模拟会话；非白名单外联
  （真实账号服 / 游戏服 / 第三方）一律 `demo-blocked`，只放行本地回环与 `/mix-game/` 镜像。
  **登录墙属预期**：`wx.login` 返回假 code，正式账号服会以 40029 拒绝——服务器权威架构
  （调查报告 fnd_13），本地无法伪造。
- **URL 归一化（2026-11-30 新增）**：游戏配置硬编码的 `http://127.0.0.1:9234/...` 会被改写为
  源相对路径——本机运行时解析到 127.0.0.1:9234，在反向代理预览环境（如沙箱
  `https://{port}-{id}.e2b.app`）解析到代理主机，两种场景均可用。
- **DEMO 白名单按主机锚定（2026-11-30 收紧）**：仅放行回环主机 / 源相对路径（拒绝协议相对
  `//host`）；外部主机即使携带 `/mix-game/` 路径（如原厂 CDN 全 URL）也一律拦截。
- 其余修复史（WXWebAssembly 原生构造器、WS send 解包、存储持久化、HTTP 一次结算、
  分包失败上报等）见 `../audit/代码审计报告.md` 与 `../audit/reproduce_polyfill.cjs` 回归探针。

## 回归验证

```bash
python audit/reproduce_python.py     # 服务器行为 + 穿越阻断 + 校验器断言
node audit/reproduce_polyfill.cjs    # polyfill 行为断言（含 URL 归一化、白名单收紧）
python ev_stage/check_local_assets.py  # 原厂资料全本地化：21 个散件 URL 全可解析 + 0 静态域名残留
```

两条探针全绿 = 本环境当前交付口径。

## 已知边界

- 完整进游戏需真实微信环境（服务器权威），本环境用于 UI/资源/协议/引擎启动验收。
- `tools_automator/`（Node 自动化）是独立子项目，与浏览器验收互不依赖。
