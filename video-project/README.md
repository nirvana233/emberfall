# 《烬刃 · 苍穹遗迹》实机视频工程

原片位于 [media/Emberfall.mp4](../media/Emberfall.mp4)。视频长度 49.6 秒，1280 × 720，30 fps，共 1,488 帧。轻量版位于 [media/Emberfall-small.mp4](../media/Emberfall-small.mp4)。[镜头总览](../media/Storyboard.jpg) 按行展示七段内容。

## 直接剪辑

- `clips/` 中的七个 H.264 镜头带有现场音效，已按时间线剪好，可以直接导入剪辑软件。
- `stems/` 中每段都是单独的音效分轨，格式为 44.1 kHz、立体声、32 位小端浮点 PCM，左右声道交错。使用独立音轨时请关闭同一镜头的内嵌声音，避免重叠。
- 配乐来自 `../emberfall/public/sound/arena.mp3`。混音脚本会根据动作和节拍安排乐段。
- `logs/sequence.json` 记录起始帧及时长。其他同名 JSON 保存对局状态和 573 次声音事件。`shots/` 中有每个镜头的预览图。

| 顺序 | 镜头名 | 起止时间（秒） | 内容 |
| --- | --- | --- | --- |
| 1 | bridge | 0.0–5.6 | 苍岚，落枫长桥 |
| 2 | transition | 5.6–13.6 | 选择角色，霜翎进入珊瑚圣堂 |
| 3 | lion | 13.6–20.0 | 曜鸣，星陨之塔 |
| 4 | mage | 20.0–26.4 | 绯璃，星月回廊 |
| 5 | duel | 26.4–33.6 | 同屏对战，赤霞演武台 |
| 6 | party | 33.6–38.4 | 双人试炼，暮钟城垣 |
| 7 | dragon | 38.4–49.6 | 寒渊龙宫，冰龙与通关结算 |

## 用交付素材重建原片

安装 Node.js 22.12 或新版，并确保终端能运行 `ffmpeg` 和 `ffprobe`。保持本目录和游戏工程 `emberfall/` 并列。在本目录执行以下命令。

```sh
node join.mjs
node verify.mjs
```

结果写入当前目录的 `emberfall.mp4`，保留 `../media/` 中的交付原片。此流程使用七段成品镜头和音轨，无需启动游戏。打包前已实际重建，结果与交付原片的 SHA-256 一致。不同 FFmpeg 版本可能造成编码字节差异。

需要在剪辑软件中打开某个独立音轨时，可先转成 WAV。例如转换第四段的音效。

```sh
ffmpeg -f f32le -ar 44100 -ac 2 -i stems/mage.f32 -c:a pcm_f32le mage.wav
```

## 可选操作，修改并重录镜头

`timeline.mjs` 记录角色、存档、随机种子、操作和镜头时长。原始录屏过程的逐帧 JPEG 与临时编码缓存未放入包内。重新录制会在 `raw/` 生成相应帧图。操作前建议复制本目录，避免覆盖原镜头。

在游戏工程目录 `emberfall/` 中运行 `npm ci`，再运行 `npx playwright install chromium`，或设置环境变量 `CHROME_PATH` 指向现有 Chromium。执行 `npm run build` 和 `npm start` 启动游戏。默认访问本机 3000 端口，也可用 `BASE_URL` 指向自己的游戏服务。

在另一个终端进入本目录，以下示例只重录绯璃。完整重录可向各脚本传入全部七个镜头名称。

```sh
node capture.mjs mage
node review.mjs mage
node render.mjs mage
node join.mjs
node verify.mjs
```

录制时使用独立的临时浏览器上下文。合成验证将检查各镜头、音轨长度、事件记录、画面时间戳和音画总时长，并生成 `shots/master.jpg` 和 `logs/verify.log`。
