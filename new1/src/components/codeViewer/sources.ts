import battleSrc from '../../game/battleEngine.ts?raw';
import powerSrc from '../../game/power.ts?raw';
import saveSrc from '../../game/saveStore.ts?raw';
import schemaSrc from '../../reference/schema.sql?raw';
import saveDocSrc from '../../reference/save-document.ts?raw';

export const TARGET_REPO = 'Mack-top/--muguanghaidao';

/** 以下为通过 GitHub 公开接口实测可访问的同账号公开仓库（描述取自仓库自身描述） */
export const PUBLIC_REPOS: { fullName: string; note: string }[] = [
  { fullName: 'Mack-top/daluandou', note: '食灵月城 · 灵界幻想（前后端分离版）' },
  { fullName: 'Mack-top/-1', note: '小小美食家 Little Gourmet（Godot + Python）' },
  { fullName: 'Mack-top/cyberpunk-cooking-game', note: '量子配送:觉醒纪元' },
  { fullName: 'Mack-top/Game', note: '游戏开发平台（项目管理 / 资源 / 构建）' },
  { fullName: 'Mack-top/Little-Gourmet', note: '小小美食家，做饭游戏' },
];

export interface SampleFile {
  path: string;
  title: string;
  summary: string;
  /** true：内置示例游戏实际调用的模块；false：配套的服务端参考片段，未在本工具中运行 */
  runs: boolean;
  text: string;
}

export const SAMPLE_FILES: SampleFile[] = [
  {
    path: 'game/battleEngine.ts',
    title: '确定性海战引擎',
    summary: 'Mulberry32 伪随机数、回合推演、职业被动、伤害公式与战利品结算。',
    runs: true,
    text: battleSrc,
  },
  {
    path: 'game/power.ts',
    title: '属性与战力公式',
    summary: '等级 / 星级 / 灯塔科技的成长系数、单舰战力、舰队羁绊与阵型修正。',
    runs: true,
    text: powerSrc,
  },
  {
    path: 'game/saveStore.ts',
    title: '存档与乐观锁',
    summary: '本地存档的解析、校验、版本化写入（版本落后时拒绝覆盖）以及全部游戏动作的 reducer。',
    runs: true,
    text: saveSrc,
  },
  {
    path: 'server/schema.sql',
    title: '服务端表结构（参考）',
    summary: '账号、资源、乐观锁存档快照、海战记录与审计表的 SQLite 建表示意。',
    runs: false,
    text: schemaSrc,
  },
  {
    path: 'server/save-document.ts',
    title: '服务端存档校验（参考）',
    summary: 'expectedVersion 乐观锁、服务端 HMAC 签名、离线产出复算与上限约束。',
    runs: false,
    text: saveDocSrc,
  },
];

export const SAMPLE_ENTRIES = SAMPLE_FILES.map((f) => ({ path: f.path, size: f.text.length }));

export const SAMPLE_NOTE =
  '这里显示的是本工具自带的示例工程源码，用来演示代码浏览功能，并配套一个可玩的小游戏（顶部可切换）。它不是 GitHub 仓库的内容，与目标仓库无关。';
