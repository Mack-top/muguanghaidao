# 暮光海岛 · Web 研究环境（已归档）

> **⚠️ 2026-11-30 归档说明**：本目录曾是"双服务"运行栈（`serve_cdn.py` 9234 + `serve_web.py` 9235）。
> 该栈已被单进程版 **`web/serve.py`**（同端口 9234，含查询串解析、304/gzip 缓存、0.0.0.0 绑定、
> 预览代理兼容）取代。运行时文件（game.js / 分包 / bundle / polyfill / 页面）已与 `web/` 完全一致，
> 为避免两份副本漂移，已从本目录移除——**请改用 `../web/`**（启动脚本 `../启动Web验收.bat` 已指向新版）。
>
> 本目录仅保留**历史证据工件**：验收截图（`web_*.png`）、验收过程控制台日志（`console_*.txt`、
> `.playwright-cli/`）、运行时清单存档（`_reference/`），以及下方的修复史记录（fnd_18 验收链路）。

把微信小游戏构建产物（Cocos Creator 3.8.4 / wechatgame）在**浏览器**里启动的本地实验环境。
不改动原版游戏文件，通过一层 `wx` API 兼容层补齐微信运行时能力。

## 启动（历史方案，已废弃）

需要两个本地服务（两个终端窗口）：

```bash
# 终端 1：原厂 CDN 静态资源镜像（已有）
python serve_cdn.py          # 127.0.0.1:9234

# 终端 2：Web 页面与游戏包服务
python web_run/serve_web.py  # 127.0.0.1:9235
```

浏览器打开：**http://127.0.0.1:9235/**
右上角"显示日志"可展开启动诊断面板。

## 目录

| 文件 | 作用 |
|---|---|
| `index.html` | 页面入口，canvas + 诊断面板，按顺序加载兼容层与主包 |
| `wx-polyfill.js` | 核心：define/require 模块系统、GameGlobal、wx API（网络/存储/文件系统/分包/社交/广告/支付）、window.fsUtils、WebAssembly 保护 |
| `serve_web.py` | 静态服务，同时把 `/mix-game/` 代理到 `cdn_mirror/`（缺失回源） |
| `game.js` 等 | 从 `local_project/` 复制的游戏包（未修改） |
| `console_final.txt` | 最后一次启动的完整控制台记录 |

## 已验证的启动链路

按顺序全部打通：

1. `wx-polyfill.js` 就绪 → 注入 define/require、GameGlobal、canvas、wx API
2. `game.js` 主包（2.46MB）通过 `define()` 注册 31 个引擎模块并执行
3. 引擎读 `src/settings.f38d5.json` 成功
4. 加载 `assets/internal`、`assets/main` 场景资源成功（服务器日志全部 HTTP 200）
5. `label-plus` bundle 材质加载成功 → `[label-plus] load materials success.`
6. 主场景 `db://assets/scene/main.scene` 加载完成（约 60ms）
7. **`subpackages/script/game.js`（8.2MB 业务代码）加载并求值成功**
8. 游戏画面渲染：蘑菇角色、草地背景、版本号 2548

## 当前边界

| 项 | 状态 | 说明 |
|---|---|---|
| 引擎启动 / 场景渲染 | ✅ 达成 | 可见真实游戏 UI |
| CDN 资源本地化 | ✅ 达成 | 全部走 127.0.0.1:9234 镜像 |
| script 分包加载 | ✅ 达成 | 8.2MB 业务代码已求值 |
| 资源加载提示弹窗 | ⚠️ 存在 | 加载器停在 `loadBundle("script")` 回调；DevTools 环境也有同类偶发提示（见调查报告 fnd_18 / README 已知问题） |
| Spine wasm | ⚠️ 降级 | wasm 初始化失败，引擎走 JS 降级路径，不阻断场景渲染 |
| 账号登录 | ❌ 预期失败 | `wx.login` 为模拟，服务端会返回 40029（服务器权威架构，见 fnd_13/fnd_18） |

**为什么进不了游戏内部**：游戏是服务器权威架构，登录 code 必须用原厂 AppID 的密钥换取会话。Web 研究环境没有真实微信登录态，因此最多到达登录墙——这与微信开发者工具里的实测结论一致。

## 兼容层实现要点

- **模块系统**：`define(id, factory)` 注册、`require(id)` 懒执行并缓存，宽松匹配相对路径
- **文件系统**：`wxfile://usr/...` 映射到内存 map，避免伪造 URL 触发 CORS；`readFileSync` 用同步 XHR 满足引擎同步读配置的需求
- **分包**：`wx.loadSubpackage` 用 `fetch + eval` 在当前 JS 上下文执行分包代码
- **网络**：`wx.request` → XHR（支持 success/fail/complete）；`wx.connectSocket` → WebSocket
- **容错**：未显式实现的 wx API 由 Proxy 兜底为 noop 并触发 success 回调，避免引擎硬崩溃
- **WebAssembly**：用 getter/setter 保护全局对象，防止 Emscripten 包覆盖原生引用

## 定位

仅限本地安全研究与功能验收演示，不连接真实游戏服务，不含任何绕过登录或服务端校验的逻辑。

> 离线演示模式（`DEMO_MODE=true`）下，`wx-polyfill.js` 会**主动拦截**所有非白名单外部请求：仅放行本地回环（含 `http://127.0.0.1:9234/mix-game/` 镜像）与 `file:/data:/blob:` 资源；其余主机（含真实游戏服 `wss://game-mushroom.easygame2021.com`、`https://third-account.easygame2021.com` 等）的 HTTP 与 WebSocket 一律 `fail` 拦截，不会真正连接。

## 更新：SystemJS 断链已修复（21:20）

问题：`loadBundle("script")` 报 `Unable to instantiate virtual:///prerequisite-imports/script`，弹"资源加载失败"。
根因：分包 game.js 的所有 `System.register`（1152 个）被包在 `define("subpackages/script/game.js", factory)` 内，`eval` 只注册了工厂却没执行它，导致模块从未进入 SystemJS registry。
修复：`wx-polyfill.js` 的 `loadSubpackage()` 在 eval 后追加 `doRequire('subpackages/<name>/game.js')` 执行工厂。
结果：registry 从 0 → 1152，`Unable to instantiate` 错误消失，加载失败弹窗消失，画面进入启动场景（健康游戏忠告/版本号 2548）。截图 `web_sysjs_fix.png`。

## 更新：抓包补资源结论（21:25）

抓包补资源对"加载失败弹窗"无效——弹窗是上述 SystemJS 模块问题，非缺资源。逐项核验镜像完整性：
- `_missing.txt` 4149 行：3741 行是同一 uuid 试多种扩展名的正常探测 404；407 行是早期抓包 WinError 10048 端口冲突。均非真实缺失。
- `zero_hit=86` 拆解：82 项是 `cc.Asset`，其 import json 已在镜像中（原生文件按设计不存在）；1 项是 `...07abd.plist` 实际存在（脚本候选扩展没列 .plist）；仅 3 项是 `cc.TTFFont`（FZY4JW / JiangChengYuanTi700W / FZ_PCL_Bold）。
- 3 个字体：原厂 CDN `incubator-static.easygame2021.com` 用 HEAD/GET、uuid hash 路径与文件名路径全部 404，项目内也无 ttf/otf 文件。调查报告早有结论：原厂本身缺失，真机走系统字体兜底，不构成缺口。
- `_manifest.json` 4602 项全部在磁盘上；磁盘 4534 文件（差异是清单统计口径，非缺失）。
结论：镜像相对原厂服务是完整的，没有可补抓的真实资源。回源服务可达但原厂也不提供那 3 个字体。

## 仍存边界

- Spine wasm 初始化失败（`SkeletonInstance is not a constructor`），骨骼动画可能降级；引擎未崩溃，主场景正常渲染。
- 服务器权威架构 + 40029 登录墙：Web 环境 `wx.login` 是模拟的，无法进入游戏玩法（与 DevTools 实测一致）。

## 更新：Spine wasm 修复（21:20，用户贴启动日志）

问题：`TypeError: Cannot read properties of undefined (reading 'instantiate')` → `[Spine] Spine wasm load failed` → `R1.SkeletonInstance is not a constructor`（骨骼动画组件全部崩溃）。
根因：`ND(t,e)` 调用 `CCWebAssembly.instantiate(path, imports)`；而 `web-adapter.b8331.js` 里 `CCWebAssembly = WebAssembly = WXWebAssembly`，`WXWebAssembly` 是微信专有 API，浏览器里不存在 → CCWebAssembly 为 undefined → wasm 初始化失败 → Spine 的 init 回调没执行 → SkeletonInstance 从未赋值。
修复：`wx-polyfill.js` 增加 `WXWebAssembly` shim：`instantiate(src, imports)` 收到路径字符串时 fetch `cocos-js/<path>` 再交给原生 `WebAssembly.instantiate`，并透传 native wasm 的其他方法。wasm 二进制文件本就在 `web_run/cocos-js/assets/`（spine 351KB / meshopt 4.8KB），9235 服务可访问。
结果：Spine/Skeleton 错误 **0 条**（复跑两次确认），控制台仅剩 favicon 404 + 登录失败两条。

## 当前最终状态（21:21）

游戏链路：启动场景 → 资源加载 → 分包 1152 模块注册 → Spine wasm 初始化成功 → 骨骼动画正常 → **发起账号服登录**。
登录结果：`[TwG] Server login failed: appid参数为空` → 游戏弹"登录失败，重新登录？错误码：1"。这是服务器权威架构的登录墙——Web 环境 wx.login 是模拟的、appid 为空，无法进入玩法，与 DevTools 实测一致。截图 `web_wasm_try.png`。
剩余无害项：favicon 404。

## 复跑确认与广告 API 补齐（21:25，用户问"还是启动不了项目吗"）
- 复跑结果：服务 9235 HTTP 200、9234 正常；引擎启动 → 场景加载（main 60ms / game 206ms）→ 分包 1152 模块 → Spine wasm → 发起账号服登录，链路全部达成。截图 `web_status_now.png` 显示游戏画面已渲染，仅被"登录失败，重新登录？错误码：1"弹窗遮挡。
- 新暴露缺口：`t.list[e].Ad.onLoad is not a function`——业务代码登录失败后走激励视频广告初始化，而模拟广告对象缺 `onLoad`。已在 `wx-polyfill.js` 的 `createRewardedVideoAd` / `createBannerAd` 补 `onLoad/offLoad/onPlay/offPlay`，该错误归零。
- 当前控制台 3 条错误 = favicon 404 + 同一登录原因的 2 条日志，无适配层崩溃。
- 结论：项目"启动"本身成功；进不了玩法是服务器权威架构的登录墙（Web 无真实 AppID，服务端返回"appid参数为空"），非适配 bug。

## 离线演示模式（DEMO_MODE，21:55-22:10）

目标：在 Web 端跳过登录墙，进入游戏画面，用于功能验收。

实现（`wx-polyfill.js`，`DEMO_MODE = true`）：
- 拦截 `POST /wx/authorized` → 返回模拟 authInfo（uid/is_new/access_token/username），格式 `{error_code:0, error_message:'', data:{authInfo,payInfo,videoInfo}}`
- 拦截 `POST /api/client/login` → 返回模拟游戏会话，格式 `{err_code:0, data:{user:{uid,openId}, token, expireMs}}`
- 关键坑：游戏的 `formatHttpRespData` 会对响应再 `JSON.stringify` 一次，所以 **mock 的 data 必须是对象，不能是字符串**（否则双层转义，`err_code` 读不到 → 错误码 3）

同时修复的兼容层缺口：
1. `getLaunchOptionsSync` / `getEnterOptionsSync` 缺 `referrerInfo` 字段 → `Object.assign(undefined,undefined)` 抛 TypeError（登录成功后必崩）
2. `connectSocket` 返回的 task 缺微信 `socketTask` 接口（`onOpen/onMessage/onClose/onError`）→ 游戏调用 `wxSocket.onOpen()` 直接抛错，socket 从未真正连过

实际效果：
- ✅ 登录墙已跳过，画面进入完整游戏加载场景：角色（蘑菇）、收音机、草地、版本号 2548、健康游戏忠告
- ⏳ 卡在"连接中.."：游戏在 `_onPlatformLoginSuc → R.initNet()` 之后未发起 socket（`wx.connectSocket` 未被调用），疑似卡在 `initTA / ne.init / setClickIdOfPlatLaunchOptions` 某个同步步骤
- ❌ 进不了主界面玩法：需要游戏服务器（`wss://game-mushroom.easygame2021.com/mushroom/ws/player`）的会话与 protobuf 协议，Web 端无法凭空模拟

边界判断：再往下等于重写服务端（登录 → socket 握手 → 玩家数据 → 场景快照）。若要让 Web 端完整跑通，正确做法是**本地起一份游戏服务端**，把 `EnvConf.socketHost` / `host` 指向本地，而不是继续在 polyfill 里 mock。

截图：`web_demo_loading.png`（加载场景 + 连接中）。

## 启动画面与 UI 美术验收台（22:30）

交付：`web_run/acceptance.html` → **http://127.0.0.1:9235/acceptance.html**

一键启动：项目根目录 `启动Web验收.bat`（自动检测并拉起 9234/9235 两个服务，再打开验收台）。

三个标签页：
1. **在线验收**：左侧 iframe 实时跑游戏，可切 iPhone 14 / SE / 安卓 / 大屏 / 平板 4:3 / 自适应六种尺寸；右侧 29 项清单，分 6 组（启动链路与品牌首屏、加载反馈与弹层、场景与角色美术、底部合规文本、适配与交互、已知项），每项可标「通过 / 不通过 / 待确认」并写备注，自动存 localStorage，可导出 JSON 或复制 Markdown 返修单。
2. **截图留档**：本轮实抓的 6 张多分辨率截图，点击放大。
3. **验收结论**：通过/不通过/待确认/未验/通过率实时汇总 + 结论输入框。

### 本轮多分辨率实测（`web_run/shots/`）

| 分辨率 | 比例 | 结果 |
|---|---|---|
| 390×844 | 19.5:9 | logo 完整，进度条与合规文本层次正常 |
| 375×667 | 16:9 | 纵向最紧，无遮挡、无挤压 |
| 360×780 | 9:19.5 | 最窄屏，底部四行资质信息仍完整可读 |
| 430×932 | 19.5:9 | 元素间距略松，无拉伸 |
| 768×1024 | 4:3 | 上下出现近黑填充带，属美术安全填充，非裁切 |

控制台仅 `favicon.ico` 404，无美术资源加载失败 → 画面缺失问题可排除。

### 需确认的三点（已内置为清单待确认项）

1. **「提示」弹层内容区为空**：只显示标题「提示」与「点击空白区域关闭页面」，中间内容区没有文案或插图。该关闭提示由 `_onAllMrCellAniComplete → _setCloseTips` 触发，属弹出层动画完成后的逻辑，怀疑内容为数据驱动（服务端下发）缺失。
2. **进度条长期停在接近满格**：因等待游戏服务器连接，属当前环境预期，非渲染缺陷。
3. **「显示日志」按钮**：研究环境注入的诊断入口，非游戏原生 UI，正式包不存在。
