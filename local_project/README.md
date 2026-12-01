# 暮光海岛 — 本地工程目录

> 来源：微信小游戏《暮光海岛》（AppID `wx40672c6f884bb771`，主体：江西贪玩信息技术有限公司）。
> 由微信 PC 客户端缓存中的加密代码包（V1MMWX 格式）解密、解包后原样重组而成。
> **已全部本地化**：原厂 CDN 静态资源（174.6 MB / 4534 文件）已镜像到本地磁盘，
> 运行不再依赖 `incubator-static.easygame2021.com`；代码仅改动 2 处本地化补丁（见第五节）。
> ⚠️ 仅限本地安全研究与学习，请勿分发、商用或用于违反《暮光海岛用户协议》的用途。

## 一、目录结构

```
local_project/                       ← 微信开发者工具导入这个目录
├── game.js                2.46 MB   Cocos Creator 3.8.4 引擎层（原版，未修改）
├── game.json                        小游戏配置（由 _reference/app-config.json 合成）
├── project.config.json              开发者工具配置（游客 AppID + 关闭域名校验）
├── logo.60ff9.png
├── src/settings.f38d5.json          Cocos 工程设置（CDN 地址 / bundle 版本）
├── cocos-js/assets/                 引擎 wasm（spine 骨骼动画 351KB、meshopt 解码器）
├── assets/main/                     主场景 bundle（config.73cd7 + import/native）
├── assets/internal/                 内部 bundle
├── subpackages/script/              ★ 游戏业务逻辑分包（8.2 MB，全部玩法代码）
│   ├── game.js                      业务代码 + 12,177 处内嵌 protobuf 协议定义
│   └── config.c68b8.json            script bundle 配置
└── _reference/                      运行时产物存档（不参与运行）
    ├── app-config.json              微信运行时生成的配置（game.json 的合成来源）
    └── _manifest.json               运行时包清单
```

## 二、怎么跑（两步：先起镜像服务器，再开 DevTools）

**第 1 步 — 启动本地资源镜像**（双击仓库根的 `start_mirror.bat`，或命令行 `python serve_cdn.py`（在仓库根执行））：

```
镜像服务: http://127.0.0.1:9234/mix-game/mr_wx_online/
根目录  : cdn_mirror/  （174.6 MB / 4534 文件，全量 bundle 资源）
```

- **默认完全离线**（2026-11-30 起）：缺失文件不再回源原厂 CDN，而是由 `local_fallback/` 本地占位层兜底（明确标注的占位图，响应带 `X-Local-Fallback: 1`）；确需回源补抓时显式设 `MGHD_ALLOW_ORIGIN=1`
- 窗口保持开着即可；跑完游戏 Ctrl+C 关闭

**第 2 步 — 微信开发者工具**：

1. 打开**微信开发者工具** → **导入项目**
2. 目录选：仓库根下的 `local_project`（本目录）
3. AppID：测试号已预置（`wxde2c6ed32b38722d`，游客模式无小游戏模式）
4. 确认详情面板里 **「不校验合法域名」** 已勾选（已预置 `urlCheck: false`）
5. 编译运行

> 不起镜像服务器直接跑会卡在资源加载（CDN 地址已指向 127.0.0.1:9234）。

## 三、预期行为与已知限制（先看再跑）

| 环节 | 预期 | 原因 |
|---|---|---|
| 引擎启动 | ✅ 正常 | game.js 纯引擎层，无需插件即可 polyfill `requirePlugin` |
| 远程资源 | ✅ 本地镜像 | `resources`/`label-plus` bundle 从 `127.0.0.1:9234`（本地镜像）加载，不再连原厂 CDN |
| script 分包 | ✅ 本地加载 | 已随包内置，不再依赖微信服务器 |
| 登录 | ⚠️ 大概率卡登录页 | 游客模式 `wx.login` 返回假 code，正式账号服 `game-account.easygame2021.com POST /user/login` 会拒绝；只能看 UI/场景/资源加载与协议日志 |
| 广告/支付/插件 | ⚠️ 自动降级 | 游客模式无 MiniGameCommon 插件；代码内置 try/catch（`createIaaPlugins`）失败仅 `console.error`，不阻塞启动 |
| 完整进游戏 | ❌ 需真实环境 | 服务器权威架构（fnd_13）：一切玩法状态由服务端计算，本地无法伪造 |

**想完整跑进游戏**：走真实客户端抓包方案（mitmproxy 已搭好，代理一开即可），或让项目方把你加入体验成员（不现实）。

## 四、证据可追溯

- 解密方法：V1MMWX 格式，AES-256-CBC 密钥 = `PBKDF2-SHA1(AppID, 'saltiest', 1000, 32)`，iv = `the iv: 16 bytes`，尾部 XOR `0x37`（fnd_2 / `../ev_stage/decrypt2.py` 可复现）
- 主包 53 文件全提取（fnd_3）、script 分包 2 文件（fnd_12）、SHA-256 均已登记
- 技术栈：Cocos Creator 3.8.4 + wechatgame + Spine/meshopt wasm（fnd_4）
- 后端架构与协议还原（259 请求 + 311 推送/响应，756 消息 / 2280 字段；OpCode+10000 配对规律，233/237 精确吻合：fnd_13~fnd_17。旧口径 257/290 为第 2 轮按消息类名粗查值，已废弃）
- 完整报告：`../暮光海岛_调查报告.md` ｜ 协议文档：`../暮光海岛_协议还原.md` + `../protocol_dump/*.proto`
- 调查证据账本：`../investigation.cany/`（35 条工件证据、21 条结论 fnd_1~fnd_21，可复查；2026-11-30 补录 fnd_19/fnd_20/fnd_21）

## 五、本地化改造清单（2026-11-29，原厂资料 → 本地）

原厂 CDN 静态资源已 100% 镜像到 `../cdn_mirror/`（174.6 MB / 4534 文件），游戏运行不再请求 `incubator-static.easygame2021.com`。改动共 2 处：

| # | 文件 | 改动 | 作用 |
|---|---|---|---|
| 1 | `src/settings.f38d5.json` | `assets.server`: `https://incubator-static.easygame2021.com/mix-game/mr_wx_online/` → `http://127.0.0.1:9234/mix-game/mr_wx_online/` | 引擎加载 `resources`/`label-plus` 两个远程 bundle 的根地址切到本地镜像 |
| 2 | `subpackages/script/game.js` | 31 处硬编码 `https://incubator-static.easygame2021.com` → `http://127.0.0.1:9234` | 业务代码引用的散资源（图集、运营图、字体等）同样走本地镜像 |

本地 DevTools 兼容补丁（第 2251 行 require 路径，沿用上一轮）仍保留。

**镜像内容**（`../cdn_mirror/mix-game/mr_wx_online/remote/`）：

- `resources/config.1be56.json` + 2357 个 import + 278 个 pack（合并资源）+ 1269 个 native（纹理 astc/png、spine .atlas/.ccon、音频 mp3）
- `label-plus/config.b5d00.json` + import/pack
- 与原厂 CDN 路径结构 1:1 对应；`@f9941`（texture 子资产）×2906、`@6c48a`（image 子资产）×993 全部按原 URL 规律镜像
- 唯一缺口：3 个 cc.TTFFont 字体（`FZY4JW`/`JiangChengYuanTi700W`/`FZ_PCL_Bold`）**原厂 CDN 上本来就不存在**（所有扩展名 404，真机引擎也不加载、走系统字体兜底）——与镜像无关

**工具链**（可复现）：

- `../ev_stage/localize_cdn.py` — 按 bundle config 清单全量下载镜像（断点续传）
- `../ev_stage/verify_mirror.py` — 对清单核验完整性
- `../serve_cdn.py` — 镜像服务器（本地命中直回，默认不回源原厂；占位兜底见 `../local_fallback/`）
- `../start_mirror.bat` — 一键启动

# ## 六、本地化之外仍需联网的部分（无法静态本地化）

> **2026-11-30 更新（fnd_21）**：原厂 CDN 散件（分享图 wx_share_*、贸易船/远征/纯分享图、
> 支付横幅 payBanner、私域二维码）当年未随 bundle 清单镜像，本地运行时会 404。
> 现由仓库根 `local_fallback/` 明确标注的本地占位图兜底（`X-Local-Fallback: 1`，非原厂资料），
> 且 `serve_cdn.py` 默认不再回源原厂——**静态资料已 100% 本地可解析**（探针：
> `python ev_stage/check_local_assets.py`）。下表为服务类端点，属服务器权威，无法静态本地化：

| 域名 | 用途 | 能否本地化 |
|---|---|---|
| `game-account.easygame2021.com` | 登录鉴权 POST /user/login | ❌ 服务端代码不在我方 |
| `wss://game-mushroom.easygame2021.com` | 游戏核心 WebSocket（protobuf 帧） | ❌ 服务器权威架构，玩法状态全在服务端 |
| `joyo-api` / `joyo-event` / `joyo-game-ops.easygame2021.com` | API / 埋点 / 运营开关配置 | ❌ 同上；运营开关拉取失败时代码有默认值兜底 |
| `api.datanexus.qq.com` / `thirdwx.qlogo.cn` | 腾讯官方数据 / 微信头像 | ❌ 官方服务 |
| `*.tanwan.com` | 渠道联运 SDK（支付/日志/广告） | ❌ 小游戏端实际不调用（残留代码） |

**想完整跑进游戏**：走真实客户端抓包方案（mitmproxy 已搭好，代理一开即可），或让项目方把你加入体验成员（不现实）。

## 七、实测记录（2026-11-29，微信开发者工具 Stable 2.01.2510280 / 基础库 3.18.1）

### 实测结论：可以跑到登录墙，墙后无法逾越（符合预期）

```
引擎启动 ✅ → 主场景加载 ✅ → CDN 远程资源（label-plus）✅ → script 分包业务代码执行 ✅
（Console 出现游戏自身日志：广告SDK初始化 / recharge_flags / videoRewardPoints 等）
→ 账号服通信 ✅（服务端真实响应）→ 登录鉴权 ❌ 40029 invalid code
```

登录失败是**必然且不可绕过**的：游戏后端用原厂 AppID（wx40672c6f884bb771）的密钥调
`jscode2session` 校验 code，测试号的 code 换任何环境都无法通过——服务器权威架构（调查报告 fnd_13）的实证。
模拟器用途 = 看引擎启动/场景/UI 资源/协议日志；完整进游戏只能用真实客户端。

### 本地运行的三个必要条件（均已应用）

1. **小游戏测试号 AppID**（游客模式 touristappid 不提供小游戏模式）：
   实测步骤见本地知识引用 `../docs/local_reference/01_微信小游戏测试号申请.md`
   （原出处为微信官方测试号申请页面，离线可按本地文档复现），取「小游戏测试号」的 AppID，
   填入 `project.config.json → appid`（当前已填 `wxde2c6ed32b38722d`）。
2. **subpackages/script/game.js 尾部有 1 行 DevTools 兼容补丁**（已应用，仅本地副本）：
   - 原版第 2251 行 `require("subpackages/script/game.js")` → 改为 `require("game.js")`
   - 原因：DevTools 子包上下文（WAGameSubContext）会给 require 参数再叠加一次分包 root 前缀，
     原版自引导 require 被解析成 `subpackages/script/subpackages/script/game.js` 而报
     `module ... is not defined`。真实微信运行时无此问题，原版文件存于 `../unpacked_script/` 未动。
3. **关闭域名校验**（urlCheck: false，已配置），CDN 直连 `incubator-static.easygame2021.com`。

### 已知小问题

- `resources` 大包偶发「资源加载失败」弹窗（label-plus 正常）——点「重试」即可，属模拟器下载大包超时类问题。
- `Make directory failed: http://usr/gamecaches/...` 日志为引擎重复建目录的无害警告。
- SourceMap 解析失败警告无害（minified 产物无 map）。
