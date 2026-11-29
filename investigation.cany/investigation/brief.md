# Brief

**Question:** 微信小游戏《暮光海岛》(appid wx40672c6f884bb771) 是如何工作的：技术栈、包结构、核心逻辑与网络行为

**Purpose:** 用户要求基于证据的可追溯逆向调查报告

**Targets:**
- D:/Work/git_xiaoyouxi/暮光海岛/ev_stage/wx40672c6f884bb771_222.wxapkg (主包 3218500B sha256=678b926382413a443277a5c2d0876260123515894e4b54d233afd3ad8cf4d8e2)
- D:/Work/git_xiaoyouxi/暮光海岛/ev_stage/wxaed5ace05d92b218_43.wxapkg (插件包 141705B sha256=747d1a15e026f04344e3dc6846564eaf450768978a9fa2be6f535dbaa331f2b8)
- C:/Users/Administrator/AppData/Roaming/Tencent/xwechat/radium/users/f200848efa24091dc67d934fa6e0f9f9/applet/ (WeChat 小程序缓存与运行痕迹)

**Constraints:**
- 不运行目标代码，仅静态分析
- 全程记录证据编号 (ev_...)
- 不把密钥/个人数据写入报告
- 需要读取包内部文件：使用 Deep 模式（用户明确要求分析程序如何工作）

**Done when:** 产出一份 Markdown 调查报告：每个结论附证据编号，覆盖技术栈识别/包结构/玩法逻辑/网络行为/插件分析
