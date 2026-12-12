# 《烬刃》音频

十二首原创配乐和四组音效均由本目录中的乐谱和合成器生成。运行游戏只需要 `public/sound` 中的 MP3、`src/audio` 中的播放代码和时间表，以及 `src/util/asset.ts` 中的资源路径解析函数。

| 文件 | 场景 | 节拍 | 循环时长 |
| --- | --- | --- | --- |
| day.mp3 | 落枫长桥、低语之森 | 4/4 | 68.57 秒 |
| dusk.mp3 | 暮钟城垣 | 6/8 | 67.50 秒 |
| night.mp3 | 星月回廊 | 4/4 | 60.95 秒 |
| boss.mp3 | 烬王祭坛 | 4/4 | 70.24 秒 |
| haven.mp3 | 白曜城 | 3/4 | 52.36 秒 |
| surf.mp3 | 沐阳浅滩 | 6/8 | 67.20 秒 |
| reef.mp3 | 珊瑚圣堂、沉日神殿 | 4/4 | 69.68 秒 |
| aurora.mp3 | 极夜冻港 | 3/4 | 65.45 秒 |
| dragon.mp3 | 寒渊龙宫 | 4/4 | 73.85 秒 |
| tower.mp3 | 星陨之塔普通层 | 4/4 | 61.54 秒 |
| eclipse.mp3 | 星陨之塔第 4、8、12 层 | 4/4、7/8、9/8 | 59.26 秒 |
| arena.mp3 | 赤霞演武台 | 4/4 | 64.00 秒 |
| events.mp3 | 苍岚、魔物、演武台与界面，共 48 类、79 段音效 | 按事件触发 | 单次播放 |
| frost.mp3 | 霜翎专属，共 18 类、28 段音效 | 按事件触发 | 单次播放 |
| thunder.mp3 | 曜鸣专属，共 30 类、51 段音效 | 按事件触发 | 单次播放 |
| astral.mp3 | 绯璃专属，共 31 类、50 段音效 | 按事件触发 | 单次播放 |

第一章用笛、拨弦和弓弦展开主题，配合鼓组、吉他和铜管推进战斗。第二章从手风琴、锡笛和钢鼓的海员吉格舞曲出发，经由水下的马林巴与电钢琴，进入北地提琴舞曲。龙王战用双吉他、管风琴、铜管与合唱回应开场旋律。

星陨之塔的钟摆主题从 B 小调开始，小提琴与钢片琴同奏上行五度、下行四度的开场动机，英国管与扬琴接续。首领战把动机上移全音，合成器、铜管和弦乐在破裂的月光下交替。7/8 和 9/8 小节成对出现，擒纵机构仍按固定间隔走动。选择星祝时，`sound.play('blessing')` 会用钢片琴重现开场三音。战斗暂停时仍可播放。

赤霞演武台以琵琶轮指起奏，二胡和竹笛轮流接过主旋律。电吉他与摇滚鼓组在中段让出四个小节，交给左右两侧的堂鼓和拍板对答。胜局乐句重现开场的 A、D、E、升 F 四音。

曜鸣的拳击、腿法和落地各有独立的破风与接触音。呼喝声通过气流、声带脉冲和变化的共振峰合成，低音区的第二套共振峰用于狮灵咆哮。蓄雷时拳套以 D、A、高八度 D 依次回应。连锁闪电的后两次回击略微错开，声像跟随每个目标。

绯璃使用女中音音域的无词吟唱。气流、声带振动和元音共振峰共同塑造发声，火焰、玻璃泛音与振翅声构成法术音色。施法、发射与命中各自跟随战斗事件，打空时只听到前两段。施放奥义时先吟唱，第一道冲击唤出凤凰，八次掠翼后由最后一次重击收尾。

## 重建

在项目根目录运行以下命令。需要 Python 3.10 以上、NumPy、SciPy 和带 libmp3lame 的 FFmpeg。游戏本身不依赖这些离线工具。

```sh
python tools/audio/render.py
python tools/audio/verify.py
```

`themes.py`、`tide_themes.py` 和 `tower_themes.py` 保存主旋律与和声，`score.py`、`tide_score.py` 和 `tower_score.py` 编排声部、空间效果与混音。乐器合成器在 `instruments.py`、`maritime.py` 和 `observatory.py` 中，事件音效位于 `sfx.py`、`frost.py`、`thunder.py` 和 `astral.py`。`dsp.py` 提供共用的信号处理。

`arena_score.py` 保存演武台的乐谱与编排，`arena_band.py` 合成丝竹、堂鼓、铜锣和看台声音。可运行 `python tools/audio/render.py events arena` 重建公共音效与演武台配乐，或运行 `python tools/audio/render.py tower eclipse` 重建两首塔内配乐。每次重建都会同步更新 `src/audio/manifest.ts` 中的片段位置和配乐循环点。

若只需重建绯璃，请运行 `python tools/audio/render.py astral`。这会单独生成 `public/sound/astral.mp3` 并更新时间表。校验脚本会逐段检查四组音效的响度、静音间隔与总采样数。

## 播放与复查

浏览器在场景加载时预解码公共音效，首次点击或按键后启用声音。角色出战时可调用 `sound.prepare(style)` 预取专属音效，双人队伍可分别传入两人的职业。未预取时，首次请求会自动载入并使用已有音效及时反馈。配乐按场景载入，切换时交叉淡化。打开面板会降低音乐音量，隐藏页面会挂起音频。

`sound.combat(event, pan, style)` 根据角色选择音效。苍岚默认使用 `wind`，霜翎使用 `frost`，曜鸣使用 `thunder`，绯璃使用 `astral`。魔物受击或演武台对决命中时按 `sourceId` 选择出招者，其余情况按 `id` 选择角色。每次攻击、命中和死亡分别触发，终结音跟随奥义最后一击。

游戏收到霜痕破碎事件后调用 `sound.play('freeze', pan)`。曜鸣放电时，主目标的 `hit` 事件含 `charge === 0`，此时调用一次 `sound.play('thunder', pan)`。蓄雷与两次跳跃电弧均由 `sound.combat` 自动播放。

绯璃第三段星焰弹首次命中时，`sound.combat` 读取 `hit` 事件中的 `reflux` 标记，自动播放一次星火回流，调用方无需重复播放。

对战使用 `sound.music('arena')`。入场、开战、击倒和赢下一局依次可调用 `sound.play('round')`、`sound.play('bell')`、`sound.play('knockout')` 和 `sound.play('point')`。四个信号在战斗暂停时仍可播放，连续多局无需重启配乐。

```sh
npx tsx --test tests/audio.test.ts
node tools/audio/browser.mjs
SAMPLE_RATE=48000 node tools/audio/browser.mjs
```

浏览器检查使用 Playwright 和 Chromium。可通过 `CHROMIUM` 指定可执行文件。测试直接读取项目内的音频，检查首次按键、角色音效切换与双人叠加、离线 Blob 地址、短时间重复触发、星祝选择、对战信号、星焰弹与凤凰的释放时机、暂停与静音、满音量叠加峰值、标签页切换、网络恢复和循环接缝。
