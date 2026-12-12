# 《烬刃 · 苍穹遗迹》美术原稿

此包包含 174 张 PNG 原稿和三套有独立许可证的字体。项目源码包已包含网页运行所需的图集和音频。原稿用于重新绘制动作、调整人物定位、替换场景或扩展字体。

游戏角色、怪物、环境和图标是为本项目设计的图像，使用 AI 辅助绘制，随后通过项目内的脚本完成分帧、裁剪、定位、去背景、缩放与打包。原稿是平面位图，未提供分层绘画文件。每个制作者可在保留文件名和分格的基础上重绘原稿。

## 目录

| 文件夹 | 内容 | 原稿数 |
| --- | --- | --- |
| `hero` | 逐风剑士苍岚，含头像、立绘、奥义插画与 82 帧战斗图集的原稿 | 18 |
| `frost` | 凝霜剑姬霜翎，119 帧与界面插画 | 24 |
| `thunder` | 雷霆拳师曜鸣，113 帧与界面插画 | 22 |
| `astral` | 星火术师绯璃，132 帧与界面插画 | 26 |
| `foes` | 苍穹遗迹怪物与首领，112 帧 | 15 |
| `tide` | 冰潮海域怪物与首领，132 帧 | 22 |
| `places` | 两张大地图、十个主线区域、三段塔景、演武台、白曜城与两位居民 | 19 |
| `icons` | 基础技能、装备、药剂、菜单、攻击特效和传送门 | 8 |
| `frosticons`、`thundericons`、`astralicons` | 专属技能、装备与战斗特效 | 6、5、7 |
| `blessings`、`arenaicons` | 星辰祝福、竞技场图标 | 1、1 |
| `fonts` | 马善政楷体、Russo One、Noto Sans CJK 与各自许可文件 | 3 套字体 |

## 重新打包

先将两个文件夹并排放置。命令示例以 Bash 为准，建议使用 Node.js 22.12 或更新版本。

```text
工作目录/
  artwork/       ← 本包
  emberfall/     ← 源码包
    package.json
    tools/
    public/
```

```sh
cd emberfall
npm ci
npm run art -- ../artwork
npm test
npm run build
npm run offline
```

重建会替换游戏运行时资源。如果只调整部分图片，可按下列示例单独执行。完整的调用顺序在 `tools/rebuild-art.mjs`。

```sh
node tools/astral/pack.mjs ../artwork/astral
node tools/astral/panels.mjs ../artwork/astral
node tools/icons/astral-icons.mjs ../artwork/astralicons
node tools/icons/astral-vfx.mjs ../artwork/astralicons
node tools/places/pack.mjs ../artwork/places
```

- 人物动作与角色插画分别由各目录下的 `pack.mjs` 与 `panels.mjs` 处理。所有角色共用地面坐标约定。改变鞋底或掌心位置后，核对脚底是否滑动、发射点是否跟随手部。
- `tools/*/pivots.json` 保存绘制用锚点。动作序列在 `src/art/`，技能命中时间在 `src/combat/`。只换美术时保持动作名称、帧索引和判定时刻一致。
- 字体子集按项目中文用字生成。请在项目根目录执行 `bash tools/subset-fonts.sh ../artwork/fonts`，需要 Python 3 与 `fonttools[woff]`。显示数字的字体子集已按许可更名。
- 三组字体均附带原始授权文件。第三方软件和字体声明详见项目内 `public/THIRD_PARTY_NOTICES.txt`。
