# 暮光海岛（wx40672c6f884bb771）逆向调查与本地化研究环境

对微信小游戏《暮光海岛》（Cocos Creator 3.8.4 + wechatgame，主体江西贪玩）的完整逆向调查、
协议还原与本地化运行环境。仅限本地安全研究与学习，请勿分发、商用或用于违反
《暮光海岛用户协议》的用途。

> **最新交付复审（基线 `011244f`）**：[审计报告](audit/交付复审报告.md)。现有回归通过不等于可上线：新增 3 项 P1、3 项 P2、2 项 P3 待处理发现，真实后端/公网入口/运营条件仍待验收。原始输出见 [复审证据](audit/交付复审证据.json)。

## 一键上手

```bash
# Web 浏览器验收（推荐，单进程）
python web/serve.py            # http://127.0.0.1:9234/ ｜ 验收台 /acceptance.html
# 或双击 启动Web验收.bat（Windows，检查 Python / HTTP 就绪，保持窗口打开）

# 微信开发者工具验收
python serve_cdn.py            # 本地 CDN 镜像 127.0.0.1:9234，然后用开发者工具导入 local_project/
```

回归自检：

```bash
python audit/reproduce_python.py && node audit/reproduce_polyfill.cjs && python ev_stage/check_local_assets.py
python ev_stage/verify_http_serve.py --url http://127.0.0.1:9234   # 启动链全量 HTTP 实测（需先启动 web/serve.py）
```

## 目录导览

| 路径 | 内容 |
|---|---|
| `web/` | **独立 Web 验收环境（canonical）**：`serve.py` 单进程 + `wx-polyfill.js` 兼容层 + 引擎/分包 |
| `web_run/` | 旧双服务栈**归档**（仅验收截图、控制台日志、运行时清单存档；运行时文件已并入 `web/`） |
| `local_project/` | 微信开发者工具导入工程（本地化补丁 + 实测登录墙记录） |
| `unpacked_main/` `unpacked_script/` `unpacked_plugin/` | 解密解包后的原始产物（未污染基线） |
| `cdn_mirror/` | 原厂 CDN 全量本地镜像（~4536 载荷文件 / 174.6MB；`_manifest.json` 为 URL 口径索引，`_missing_classified.json` 为缺口分类） |
| `local_fallback/` | 明确标注的主题占位图（自绘暮光海岛插画 + LOCAL PLACEHOLDER 标注条，原厂散件未镜像的兜底；`fill_local_placeholders.py` 生成，`check_local_assets.py` 校验全可解析） |
| `ev_stage/` | 工具链：`decrypt2.py`（V1MMWX 解密）、`localize_cdn.py` / `verify_mirror.py`（镜像与核验）、`proto_parse.py → proto_gen.py → proto_doc.py`（协议还原）、`rebuild_manifest.py`、`classify_missing.py`、`ledger_round4.py` |
| `protocol_dump/` | 协议数据：`protocol_raw.json` / `protocol_map.json` + 4 个 `.proto` |
| `audit/` | 代码审计报告与两条回归探针（`reproduce_python.py` / `reproduce_polyfill.cjs`） |
| `investigation.cany/` | 证据账本（21 条结论 fnd_1~fnd_21、35 条工件证据，可复查） |
| `tools_automator/` | Node 自动化子项目（overrides 已钉死易受攻击传递依赖） |
| `serve_cdn.py` | 镜像服务器（DevTools 流程用；**默认离线不回源**，缺失散件走 `local_fallback/` 占位层） |
| `暮光海岛_调查报告.md` | 主调查报告（5 轮，全部论断可追溯至账本证据） |
| `暮光海岛_协议还原.md` | 756 消息 / 2280 字段协议文档（由 `proto_doc.py` 生成，配对规律实时计算） |
| `暮光海岛_项目审计报告.md` | 2026-11-29 静态审计 + 2026-11-30 修复执行记录 |
| `暮光海岛_安全观察报告.md` | S1–S6 安全观察（面向项目方，纯静态、无验证性利用） |
| `暮光海岛_原厂资源描述报告.md` | 原厂描述编目：出版合规信息/资源命名体系/载荷构成/散件用途/字体/UI文本 + 库存保全声明 |
| `docs/local_reference/` | 本地知识引用库（外链替代：测试号申请、第三方技术与算法出处） |

## 关键口径（2026-11-30 审计统一）

- 协议面：**259 C2S + 311 S2C + 155 protocol + 31 common = 756 消息 / 2280 字段**；
  旧口径 257/290 为第 2 轮类名粗查值（报告内已标注）。
- 配对规律：Ack OpCode ≈ 请求 OpCode +10000，**233/237 精确吻合、4 条差 1**（`proto_doc.py` 实时计算，非硬编码）。
- 分包本地化副本 `subpackages/script/game.js`：MD5 `42de216b65b8f52c6d7f8c18740970ee` / 8,215,364 B，
  LF 行尾，改动 = 31 处 CDN 域名替换 + 1 处 DevTools require 补丁；原始文件在 `unpacked_script/`。
- 镜像缺口：3 个 TTF 字体原厂 CDN 本就 404（真机走系统字体兜底）；`_missing.txt` 已分类
  （3741 预期 404 / 407 瞬时端口冲突 / 1 其他）。
- **原厂资料全本地运行（fnd_21）**：31 处 CDN 域名替换覆盖的 21 个散件 URL（分享图/支付横幅/
  二维码）当年未镜像，现已由明确标注的本地占位层兜底；`serve_cdn.py` 默认离线不回源
  （`MGHD_ALLOW_ORIGIN=1` 才开）；DEMO 白名单按主机锚定判断，外部主机携带 /mix-game/ 一律拦截。
- 登录墙：服务器权威架构，测试号 code 无法通过原厂 AppID 的 jscode2session 校验（40029），
  属预期而非缺陷。
