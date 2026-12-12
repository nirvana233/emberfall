# 烬刃 · 苍穹遗迹

原创中文横版动作 RPG，使用 TypeScript 与 Phaser 3 开发。在落枫长桥选定你的冒险者，穿过低语之森，夺回苍穹火种，再乘船挑战冰潮海域。支持键鼠、触屏、手柄、同屏对战与联机组队。

**[下载完整包 · 739.7 MiB](https://github.com/nirvana233/emberfall/releases/download/v1.0.0/Emberfall-Running-Complete.zip)**　·　[单文件离线游戏](https://github.com/nirvana233/emberfall/releases/download/v1.0.0/Emberfall.html)　·　[全部发布文件](https://github.com/nirvana233/emberfall/releases/tag/v1.0.0)　·　[操作手册](emberfall/README.md)

![四位冒险者的游戏画面](media/Heroes.jpg)

## 开始游戏

手机适配请使用当前分支的 [联机版](Emberfall-server/) 或 [单文件游戏](Emberfall.html)。手机默认横屏，首次触摸战斗区域或操作摇杆、技能键后，支持的浏览器会尝试进入全屏。上方下载链接保留的是 v1.0.0 发布版。

下载并用桌面浏览器打开 `Emberfall.html`。开战前按 **N** 选人，用方向键与敌人对齐，长按 **X** 连击，按 **A** 挑空、**C** 跳跃，再按 **X** 空中追击。红色预警快满时按 **空格** 闪避。

| 冒险者 | 战斗特点 |
| --- | --- |
| 苍岚 · 逐风剑士 | 突进聚怪，衔接浮空追击 |
| 霜翎 · 凝霜剑姬 | 叠加霜痕，冻结敌人后触发破碎 |
| 曜鸣 · 雷霆拳师 | 通过攻击和完美闪避积累雷印 |
| 绯璃 · 星火术师 | 边移动边施法，穿透成排敌人 |

按 **Y** 进入竞技场练习连招，按 **O** 进入双人试炼。更换设备或游戏版本前，在设置中导出存档。联机请先阅读[服务器启动指南](Emberfall-server/开始游戏.txt)。

## 实机视频

[![七段实机镜头总览](media/Storyboard.jpg)](https://github.com/nirvana233/emberfall/releases/download/v1.0.0/Emberfall.mp4)

| 视频 | 时长 | 下载 |
| --- | --- | --- |
| 七段实机演示，含同屏对战、双人试炼和冰龙战 | 49.6 秒 | [原片](https://github.com/nirvana233/emberfall/releases/download/v1.0.0/Emberfall.mp4) · [轻量版](https://github.com/nirvana233/emberfall/releases/download/v1.0.0/Emberfall-small.mp4) |
| 四人跑步修复对比，左侧修改前，右侧修改后 | 28 秒 | [1080p60](https://github.com/nirvana233/emberfall/releases/download/v1.0.0/Emberfall-Running.mp4) · [落脚特写](media/Emberfall-Footwork.jpg) |

对比片从第 0、7、14、21 秒依次展示苍岚、霜翎、曜鸣和绯璃的起跑、直跑、折返与收步，每段都包含四分之一速回放。

## 工程与原稿

仓库保留完整交付包的目录结构，另附本页。进入各目录可查看制作和重建说明。

| 目录 | 内容 |
| --- | --- |
| [emberfall](emberfall/) | 前端、房间服务、运行资源、构建脚本和测试 |
| [Emberfall-server](Emberfall-server/) | 已构建的网页游戏与独立联机服务 |
| [artwork](artwork/) | 174 张 PNG 原稿、字体与许可文件 |
| [media](media/) | 实机演示、跑步对比、截图与镜头总览 |
| [video-project](video-project/) | 七段原始镜头、音效分轨、时间线和合成脚本 |
| [comparison-project](comparison-project/) | 跑步对比录制工具、旧版入口和测量数据 |

### 本地开发

安装 Node.js 22.12 或更高版本。从仓库根目录运行以下命令。

```sh
cd emberfall
npm ci
npm test
npm run dev
```

打开 [localhost:3000](http://localhost:3000)。生产构建使用 `npm run build`，然后运行 `npm start`。如果只需要开发游戏，可以单独下载[源码包](https://github.com/nirvana233/emberfall/releases/download/v1.0.0/Emberfall-source.zip)。

[交付说明](00-先读我.txt) · [验收报告](Verification.md) · [包内文件校验值](SHA256SUMS.txt) · [发布附件校验值](https://github.com/nirvana233/emberfall/releases/download/v1.0.0/SHA256SUMS-GitHub.txt)
